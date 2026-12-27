// The sync server: keeps one copy of the records for my devices to share.
//
// It checks the sync code before anything else, then only stores rows and
// hands them out. It never merges. A device brings itself up to date first and
// says which revision its changes are based on; if another device has written
// since, nothing is saved and the device starts again. So the merge function
// in src/logic/merge.ts is the only one there is.

import {
  MOST_ROWS,
  type CloudRow,
  type Problem,
  type PullAnswer,
  type PullRequest,
  type PushAnswer,
  type PushRequest,
} from '../src/logic/cloudMessages';
import type { Database, Env } from './cloudflare';

/** Shorter codes could be guessed, so they count as no code at all. */
const SHORTEST_CODE = 20;
const LONGEST_ID = 200;
const LONGEST_CONTENT = 200_000;

const STATUS: Record<Problem, number> = {
  'bad-request': 400,
  'wrong-code': 401,
  'wrong-app': 409,
  server: 500,
  'not-set-up': 503,
};

class Refusal extends Error {
  readonly problem: Problem;
  constructor(problem: Problem) {
    super(problem);
    this.problem = problem;
  }
}

/** Hands out the rows that changed after the point the device has reached. */
export function pull(request: Request, env: Env): Promise<Response> {
  return answer(request, env, async (db, message): Promise<PullAnswer> => {
    if (!isPullRequest(message)) throw new Refusal('bad-request');
    const { revision, id } = message.after;
    const { store, rows } = await readStore<CloudRow & { revision: number }>(
      db,
      message.app,
      // One more than fits, to know whether there are more.
      db
        .prepare(
          `SELECT id, content, revision FROM records
           WHERE (revision, id) > (?1, ?2) ORDER BY revision, id LIMIT ${MOST_ROWS + 1}`,
        )
        .bind(revision, id),
    );
    return { store: store.name, revision: store.revision, rows: rows.slice(0, MOST_ROWS), more: rows.length > MOST_ROWS };
  });
}

/** Saves a device's changes, unless another device has written since it last looked. */
export function push(request: Request, env: Env): Promise<Response> {
  return answer(request, env, async (db, message): Promise<PushAnswer> => {
    if (!isPushRequest(message)) throw new Refusal('bad-request');
    await readStore(db, message.app);

    const { store, base, put, remove } = message;
    const unchanged = '(SELECT revision FROM store WHERE name = ?2) = ?3';
    const results = await db.batch([
      db
        .prepare(
          `INSERT INTO records (id, content, revision)
           SELECT value ->> 'id', value ->> 'content', ?3 + 1 FROM json_each(?1) WHERE ${unchanged}
           ON CONFLICT (id) DO UPDATE SET content = excluded.content, revision = excluded.revision`,
        )
        .bind(JSON.stringify(put), store, base),
      db
        .prepare(`DELETE FROM records WHERE id IN (SELECT value FROM json_each(?1)) AND ${unchanged}`)
        .bind(JSON.stringify(remove), store, base),
      db.prepare('UPDATE store SET revision = revision + 1 WHERE name = ?1 AND revision = ?2').bind(store, base),
    ]);
    return { accepted: results[2].meta.changes === 1 };
  });
}

/** Checks the sync code, then does the work and turns the result, or what went wrong, into an answer. */
async function answer(request: Request, env: Env, work: (db: Database, message: unknown) => Promise<object>): Promise<Response> {
  try {
    const secret = env.SYNC_CODE?.trim() ?? '';
    if (secret.length < SHORTEST_CODE) throw new Refusal('not-set-up');
    const given = request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
    if (!(await isSameText(given, secret))) throw new Refusal('wrong-code');
    if (!env.DB) throw new Refusal('not-set-up');
    return reply(200, await work(env.DB, await readMessage(request)));
  } catch (error) {
    if (error instanceof Refusal) return reply(STATUS[error.problem], { problem: error.problem });
    // Only the database's own message. Never the request: it holds the code.
    console.error('Sync failed:', error instanceof Error ? error.message : 'unknown');
    return reply(STATUS.server, { problem: 'server' satisfies Problem });
  }
}

function reply(status: number, body: object): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/**
 * Compares two texts without giving away, by how long it takes, how much of a
 * guess was right.
 */
async function isSameText(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all(
    [a, b].map(async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))),
  );
  return hashA.reduce((difference, byte, index) => difference | (byte ^ hashB[index]), 0) === 0;
}

/** Creates the tables the first time, then reads the store's state together with `query`. */
async function readStore<Row = never>(
  db: Database,
  app: string,
  query?: ReturnType<Database['prepare']>,
): Promise<{ store: { name: string; revision: number }; rows: Row[] }> {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS records (id TEXT PRIMARY KEY, content TEXT NOT NULL, revision INTEGER NOT NULL) WITHOUT ROWID'),
    db.prepare('CREATE INDEX IF NOT EXISTS records_by_revision ON records (revision, id)'),
    // One row: this database's own random name, the app it belongs to, and how often it has changed.
    db.prepare('CREATE TABLE IF NOT EXISTS store (only INTEGER PRIMARY KEY, name TEXT NOT NULL, app TEXT NOT NULL, revision INTEGER NOT NULL)'),
    db.prepare('INSERT OR IGNORE INTO store VALUES (1, lower(hex(randomblob(16))), ?1, 0)').bind(app),
  ]);
  const [state, rows] = await db.batch<unknown>([db.prepare('SELECT name, app, revision FROM store'), ...(query ? [query] : [])]);
  const store = state.results[0] as { name: string; app: string; revision: number };
  if (store.app !== app) throw new Refusal('wrong-app');
  return { store, rows: (rows?.results ?? []) as Row[] };
}

async function readMessage(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new Refusal('bad-request');
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isText = (value: unknown, longest: number) => typeof value === 'string' && value.length <= longest;
const isRevision = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const isShortListOf = (value: unknown, isRight: (item: unknown) => boolean) =>
  Array.isArray(value) && value.length <= MOST_ROWS && value.every(isRight);

function isPullRequest(message: unknown): message is PullRequest {
  return (
    isObject(message) && isText(message.app, LONGEST_ID) &&
    isObject(message.after) && isRevision(message.after.revision) && isText(message.after.id, LONGEST_ID)
  );
}

function isPushRequest(message: unknown): message is PushRequest {
  return (
    isObject(message) && isText(message.app, LONGEST_ID) && isText(message.store, LONGEST_ID) && isRevision(message.base) &&
    isShortListOf(message.put, (row) => isObject(row) && isText(row.id, LONGEST_ID) && isText(row.content, LONGEST_CONTENT)) &&
    isShortListOf(message.remove, (id) => isText(id, LONGEST_ID))
  );
}
