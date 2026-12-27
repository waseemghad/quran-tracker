import { beforeEach, describe, expect, it } from 'vitest';
import { MOST_ROWS, type CloudRow, type PullAnswer, type PushRequest } from '../src/logic/cloudMessages';
import type { Env } from './cloudflare';
import { fakeD1 } from './fakeD1';
import { pull, push } from './sync';

// Made up for these tests; they open nothing.
const CODE = 'a-made-up-code-only-for-these-tests';
const AHMEDS_CODE = 'another-made-up-code-only-for-tests';
const APP = 'quran-tracker';

let db: ReturnType<typeof fakeD1>;
let env: Env;
beforeEach(() => {
  db = fakeD1();
  env = { DB: db, SYNC_CODE: CODE };
});

function ask(body: unknown, code: string | null = CODE): Request {
  const headers: Record<string, string> = code === null ? {} : { Authorization: `Bearer ${code}` };
  return new Request('https://example.test/api', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });
}

const row = (id: string, content = `{"about":"${id}"}`): CloudRow => ({ id, content });
const everything = { app: APP, after: { revision: 0, id: '' } };

async function pullAll(after = everything.after, code = CODE): Promise<PullAnswer> {
  const response = await pull(ask({ app: APP, after }, code), env);
  expect(response.status).toBe(200);
  return response.json();
}

async function send(changes: Partial<PushRequest>, code = CODE): Promise<boolean> {
  const { store, revision } = await pullAll(everything.after, code);
  const response = await push(ask({ app: APP, store, base: revision, put: [], remove: [], ...changes }, code), env);
  expect(response.status).toBe(200);
  return (await response.json()).accepted;
}

describe('the sync code', () => {
  const tables = () => db.sqlite.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all();

  it.each([
    ['no code', null],
    ['an empty code', ''],
    ['a wrong code', 'something-else-that-is-long-enough'],
    ['part of the code', CODE.slice(0, -1)],
    ['the code and more', `${CODE}x`],
  ])('refuses %s, without touching the database', async (_name, code) => {
    for (const handle of [pull, push]) {
      const response = await handle(ask(everything, code), env);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ problem: 'wrong-code' });
    }
    expect(tables()).toEqual([]);
  });

  it.each([['missing', undefined], ['empty', ''], ['too short to be safe', 'short']])(
    'lets nobody in while the secret is %s',
    async (_name, secret) => {
      const response = await pull(ask(everything, secret ?? ''), { DB: db, SYNC_CODE: secret });
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({ problem: 'not-set-up' });
      expect(tables()).toEqual([]);
    },
  );

  it('ignores a line break pasted along with the secret', async () => {
    expect((await pull(ask(everything), { DB: db, SYNC_CODE: `${CODE}\n` })).status).toBe(200);
  });

  it('says so when the database is not connected', async () => {
    expect((await pull(ask(everything), { SYNC_CODE: CODE })).status).toBe(503);
  });
});

describe('storing and handing out rows', () => {
  it('starts empty, and keeps its name', async () => {
    const first = await pullAll();
    expect(first).toMatchObject({ revision: 0, rows: [], more: false });
    expect(first.store).toMatch(/^[0-9a-f]{32}$/);
    expect((await pullAll()).store).toBe(first.store);
  });

  it('hands out only what changed since a revision', async () => {
    await send({ put: [row('a'), row('b')] });
    await send({ put: [row('b', 'changed'), row('c')] });
    const answer = await pullAll({ revision: 2, id: '' });
    expect(answer.revision).toBe(2);
    expect(answer.rows).toEqual([
      { ...row('b', 'changed'), revision: 2 },
      { ...row('c'), revision: 2 },
    ]);
  });

  it('removes rows', async () => {
    await send({ put: [row('a'), row('b')] });
    await send({ remove: ['a', 'never-there'] });
    expect((await pullAll()).rows.map(({ id }) => id)).toEqual(['b']);
  });

  it('hands out a lot in several answers, missing nothing', async () => {
    const all = Array.from({ length: MOST_ROWS + 20 }, (_, index) => row(`row-${String(index).padStart(4, '0')}`));
    await send({ put: all.slice(0, MOST_ROWS) });
    await send({ put: all.slice(MOST_ROWS) });
    const first = await pullAll();
    expect([first.rows.length, first.more]).toEqual([MOST_ROWS, true]);
    const { revision, id } = first.rows[MOST_ROWS - 1];
    const second = await pullAll({ revision, id });
    expect([second.rows.length, second.more]).toEqual([20, false]);
    expect([...first.rows, ...second.rows].map((each) => each.id)).toEqual(all.map((each) => each.id));
  });

  it('saves nothing at all when another device got there first', async () => {
    await send({ put: [row('a')] });
    expect(await send({ base: 0, put: [row('a', 'late'), row('b')], remove: ['a'] })).toBe(false);
    const { revision, rows } = await pullAll();
    expect(revision).toBe(1);
    expect(rows).toEqual([{ ...row('a'), revision: 1 }]);
  });

  it('saves nothing meant for another database', async () => {
    expect(await send({ store: 'some-other-store', put: [row('a')] })).toBe(false);
    expect((await pullAll()).rows).toEqual([]);
  });

  it('keeps the test app out of the real database', async () => {
    await send({ put: [row('a')] });
    for (const handle of [pull, push]) {
      const response = await handle(ask({ ...everything, app: 'quran-tracker-test', store: '', base: 1, put: [], remove: ['a'] }), env);
      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({ problem: 'wrong-app' });
    }
    expect((await pullAll()).rows).toHaveLength(1);
  });

  it('refuses messages that make no sense', async () => {
    const { store } = await pullAll();
    const good = { app: APP, store, base: 0, put: [], remove: [] };
    const bad = ['not json', '[]', { ...good, base: '0' }, { ...good, put: [{ id: 5, content: '' }] }, { ...good, put: 'all' },
      { ...good, remove: Array(MOST_ROWS + 1).fill('x') }];
    for (const body of bad) expect((await push(ask(body), env)).status).toBe(400);
    expect((await pull(ask({ app: APP }), env)).status).toBe(400);
  });

  it('never lets an answer be kept in a cache', async () => {
    expect((await pull(ask(everything), env)).headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('several people sharing one database', () => {
  const ahmed = {
    pull: () => pullAll(everything.after, AHMEDS_CODE),
    send: (changes: Partial<PushRequest>) => send(changes, AHMEDS_CODE),
  };
  const contents = ({ rows }: PullAnswer) => rows.map(({ id, content }) => ({ id, content }));
  beforeEach(() => {
    env.SYNC_CODE_AHMED = AHMEDS_CODE;
  });

  it('gives each their own store, even for a record with the same id', async () => {
    await send({ put: [row('a', 'mine')] });
    await ahmed.send({ put: [row('a', 'his'), row('b')] });
    expect(contents(await pullAll())).toEqual([row('a', 'mine')]);
    expect(contents(await ahmed.pull())).toEqual([row('a', 'his'), row('b')]);
    expect((await ahmed.pull()).store).not.toBe((await pullAll()).store);
  });

  it('removes only their own record', async () => {
    await send({ put: [row('a')] });
    await ahmed.send({ put: [row('a')] });
    await ahmed.send({ remove: ['a'] });
    expect(contents(await pullAll())).toEqual([row('a')]);
    expect(contents(await ahmed.pull())).toEqual([]);
  });

  it('counts revisions separately, so nobody has to wait for anybody else', async () => {
    await send({ put: [row('a')] });
    await send({ put: [row('b')] });
    expect((await ahmed.pull()).revision).toBe(0);
    expect(await ahmed.send({ put: [row('a')] })).toBe(true);
    expect((await pullAll()).revision).toBe(2);
  });

  it("saves nothing in someone else's store, even if its name is known", async () => {
    await send({ put: [row('a')] });
    const { store, revision } = await pullAll();
    expect(await ahmed.send({ store, base: revision, put: [row('a', 'changed'), row('b')], remove: ['a'] })).toBe(false);
    expect(contents(await pullAll())).toEqual([row('a')]);
    expect(contents(await ahmed.pull())).toEqual([]);
    expect((await pullAll()).revision).toBe(revision);
  });

  it('keeps the records when their code is changed, and refuses the old code', async () => {
    await ahmed.send({ put: [row('a')] });
    env.SYNC_CODE_AHMED = 'a-newer-made-up-code-only-for-tests';
    expect(contents(await pullAll(everything.after, env.SYNC_CODE_AHMED))).toEqual([row('a')]);
    expect((await pull(ask(everything, AHMEDS_CODE), env)).status).toBe(401);
  });

  it('refuses someone whose code was taken away, and nobody else', async () => {
    delete env.SYNC_CODE_AHMED;
    expect((await pull(ask(everything, AHMEDS_CODE), env)).status).toBe(401);
    expect((await pull(ask(everything), env)).status).toBe(200);
  });

  it('works without a plain SYNC_CODE, when everyone has a named one', async () => {
    env = { DB: db, SYNC_CODE_AHMED: AHMEDS_CODE };
    expect(await ahmed.send({ put: [row('a')] })).toBe(true);
  });

  it('refuses a code given to two people, rather than mixing them up', async () => {
    env.SYNC_CODE_AHMED = `${CODE}\n`;
    const response = await pull(ask(everything), env);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ problem: 'not-set-up' });
  });

  it('never lets in a code that is too short, while the others work', async () => {
    env.SYNC_CODE_AHMED = 'short';
    expect((await pull(ask(everything, 'short'), env)).status).toBe(401);
    expect((await pull(ask(everything), env)).status).toBe(200);
  });

  it('takes no other setting for a code', async () => {
    const other = { ...env, OTHER_SECRET: 'long-enough-but-not-a-sync-code-at-all' };
    expect((await pull(ask(everything, other.OTHER_SECRET), other)).status).toBe(401);
  });

  it('keeps the test app out of the real database for a new person too', async () => {
    await send({ put: [row('a')] });
    const response = await pull(ask({ ...everything, app: 'quran-tracker-test' }, AHMEDS_CODE), env);
    expect(response.status).toBe(409);
  });

  it('works in a database from before there were several people', async () => {
    db.sqlite.exec(`CREATE TABLE records (id TEXT PRIMARY KEY, content TEXT NOT NULL, revision INTEGER NOT NULL) WITHOUT ROWID;
      CREATE TABLE store (only INTEGER PRIMARY KEY, name TEXT NOT NULL, app TEXT NOT NULL, revision INTEGER NOT NULL);
      INSERT INTO store VALUES (1, 'old-name', '${APP}', 7);`);
    expect(await pullAll()).toMatchObject({ revision: 0, rows: [] });
    expect(await send({ put: [row('a')] })).toBe(true);
  });
});
