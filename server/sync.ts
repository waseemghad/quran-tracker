// The sync server: keeps one copy of a person's records for their devices to
// share. Several people can use the same database, each with a code of their own.
// The code alone decides whose records a request can reach, so every query below
// names the person.
//
// It checks the sync code before anything else, then only stores rows and
// hands them out. It never merges. A device brings itself up to date first and
// says which revision its changes are based on; if another device has written
// since, nothing is saved and the device starts again. So the merge function
// in src/logic/merge.ts is the only one there is.
//
// Each person can store a limited amount, so nobody can use up the database
// for the others.

import {
  isDeletion,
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

/** The most one person can store: 10 MB. Years of records take up far less, so this only stops misuse. */
export const MOST_BYTES = 10_000_000;
/**
 * Deleting must work even when the storage is full, but the note that a record
 * was deleted can be a little bigger than the record. It is never twice as big,
 * so with this much room everything can be deleted, and it still ends somewhere.
 */
const MOST_BYTES_WHEN_DELETING = 2 * MOST_BYTES;

const STATUS: Record<Problem, number> = {
  'bad-request': 400,
  'wrong-code': 401,
  'wrong-app': 409,
  'storage-full': 507,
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
  return answer(request, env, async (db, person, message): Promise<PullAnswer> => {
    if (!isPullRequest(message)) throw new Refusal('bad-request');
    const { revision, id } = message.after;
    const { store, rows } = await readStore<CloudRow & { revision: number }>(
      db,
      person,
      message.app,
      // One more than fits, to know whether there are more.
      db
        .prepare(
          `SELECT id, content, revision FROM person_records
           WHERE person = ?1 AND (revision, id) > (?2, ?3) ORDER BY revision, id LIMIT ${MOST_ROWS + 1}`,
        )
        .bind(person, revision, id),
    );
    return { store: store.name, revision: store.revision, rows: rows.slice(0, MOST_ROWS), more: rows.length > MOST_ROWS };
  });
}

/** Saves a device's changes, unless another device has written since it last looked. */
export function push(request: Request, env: Env): Promise<Response> {
  return answer(request, env, async (db, person, message): Promise<PushAnswer> => {
    if (!isPushRequest(message)) throw new Refusal('bad-request');
    const { store, base } = message;
    const { put, remove } = withoutRepeats(message);
    const { store: current, rows: sizes } = await readStore<Sizes>(db, person, message.app, sizesBefore(db, person, base, put, remove));
    if (current.name !== store || current.revision !== base) return { accepted: false };

    const { total, replaced } = sizes[0];
    const newTotal = total - replaced + sizeOf(put);
    const isTooMuch = newTotal > MOST_BYTES && newTotal > total;
    if (isTooMuch && (newTotal > MOST_BYTES_WHEN_DELETING || !put.every(isDeletion))) throw new Refusal('storage-full');

    // Checked again in every statement, as another device may have written since.
    const unchanged = '(SELECT revision FROM stores WHERE person = ?2 AND name = ?3) = ?4';
    const results = await db.batch([
      db
        .prepare(
          `INSERT INTO person_records (person, id, content, revision)
           SELECT ?2, value ->> 'id', value ->> 'content', ?4 + 1 FROM json_each(?1) WHERE ${unchanged}
           ON CONFLICT (person, id) DO UPDATE SET content = excluded.content, revision = excluded.revision`,
        )
        .bind(JSON.stringify(put), person, store, base),
      db
        .prepare(`DELETE FROM person_records WHERE person = ?2 AND id IN (SELECT value FROM json_each(?1)) AND ${unchanged}`)
        .bind(JSON.stringify(remove), person, store, base),
      db
        .prepare(
          `INSERT INTO stored_sizes (person, revision, bytes) SELECT ?2, ?4 + 1, ?1 WHERE ${unchanged}
           ON CONFLICT (person) DO UPDATE SET revision = excluded.revision, bytes = excluded.bytes`,
        )
        .bind(newTotal, person, store, base),
      db
        .prepare('UPDATE stores SET revision = revision + 1 WHERE person = ?1 AND name = ?2 AND revision = ?3')
        .bind(person, store, base),
    ]);
    return { accepted: results[3].meta.changes === 1 };
  });
}

/** In bytes: everything the person has stored, and the part of it that a push replaces or removes. */
interface Sizes {
  total: number;
  replaced: number;
}

/**
 * Adding up all of someone's rows for every push would soon use up the free
 * plan. So the total is kept, with the revision it belongs to, and only the rows
 * a push touches are read. Everything is added up only if there is no total for
 * this revision: the first time, or after an older version of the server wrote.
 */
function sizesBefore(db: Database, person: string, base: number, put: CloudRow[], remove: string[]) {
  const bytes = 'SUM(length(CAST(id AS BLOB)) + length(CAST(content AS BLOB)))';
  return db
    .prepare(
      `SELECT
         COALESCE(
           (SELECT bytes FROM stored_sizes WHERE person = ?1 AND revision = ?2),
           (SELECT ${bytes} FROM person_records WHERE person = ?1),
           0
         ) AS total,
         COALESCE((SELECT ${bytes} FROM person_records WHERE person = ?1 AND id IN (SELECT value FROM json_each(?3))), 0) AS replaced`,
    )
    .bind(person, base, JSON.stringify([...put.map((row) => row.id), ...remove]));
}

function sizeOf(rows: CloudRow[]): number {
  const encoder = new TextEncoder();
  return rows.reduce((bytes, { id, content }) => bytes + encoder.encode(id).length + encoder.encode(content).length, 0);
}

/** Each row once, as it will be in the end, so that its size is not counted twice. */
function withoutRepeats({ put, remove }: PushRequest): { put: CloudRow[]; remove: string[] } {
  const last = new Map(put.map((row) => [row.id, row]));
  for (const id of remove) last.delete(id);
  return { put: [...last.values()], remove };
}

type Work = (db: Database, person: string, message: unknown) => Promise<object>;

/** Checks the sync code, then does the work and turns the result, or what went wrong, into an answer. */
async function answer(request: Request, env: Env, work: Work): Promise<Response> {
  try {
    const person = await whoseCode(request.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '', env);
    if (!env.DB) throw new Refusal('not-set-up');
    return reply(200, await work(env.DB, person, await readMessage(request)));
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
 * The person a code belongs to, named by the secret that holds it: SYNC_CODE, or
 * SYNC_CODE_ and a name. As it is the name that counts, a code can be changed
 * without losing the records.
 */
async function whoseCode(given: string, env: Env): Promise<string> {
  const codes = Object.entries(env)
    .filter(([name]) => name === 'SYNC_CODE' || name.startsWith('SYNC_CODE_'))
    .map(([person, secret]) => ({ person, code: typeof secret === 'string' ? secret.trim() : '' }))
    .filter(({ code }) => code.length >= SHORTEST_CODE);
  if (codes.length === 0) throw new Refusal('not-set-up');

  const matches = await Promise.all(codes.map(({ code }) => isSameText(given, code)));
  const people = codes.filter((_, index) => matches[index]).map(({ person }) => person);
  if (people.length === 0) throw new Refusal('wrong-code');
  // The same code set for two people: refuse, or their records would be mixed up.
  if (people.length > 1) throw new Refusal('not-set-up');
  return people[0];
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

/** Creates the tables and the person's store the first time, then reads its state together with `query`. */
async function readStore<Row = never>(
  db: Database,
  person: string,
  app: string,
  query?: ReturnType<Database['prepare']>,
): Promise<{ store: { name: string; revision: number }; rows: Row[] }> {
  await db.batch([
    db.prepare(
      `CREATE TABLE IF NOT EXISTS person_records
       (person TEXT NOT NULL, id TEXT NOT NULL, content TEXT NOT NULL, revision INTEGER NOT NULL, PRIMARY KEY (person, id)) WITHOUT ROWID`,
    ),
    db.prepare('CREATE INDEX IF NOT EXISTS person_records_by_revision ON person_records (person, revision, id)'),
    // One row for each person: their store's own random name, the app it belongs to, and how often it has changed.
    db.prepare('CREATE TABLE IF NOT EXISTS stores (person TEXT PRIMARY KEY, name TEXT NOT NULL, app TEXT NOT NULL, revision INTEGER NOT NULL)'),
    // How much each person has stored, and the revision at which that was right.
    db.prepare('CREATE TABLE IF NOT EXISTS stored_sizes (person TEXT PRIMARY KEY, revision INTEGER NOT NULL, bytes INTEGER NOT NULL)'),
    // The whole database belongs to the first app that used it, whoever the person is.
    db
      .prepare(
        `INSERT OR IGNORE INTO stores
         SELECT ?1, lower(hex(randomblob(16))), ?2, 0 WHERE NOT EXISTS (SELECT 1 FROM stores WHERE app <> ?2)`,
      )
      .bind(person, app),
  ]);
  const [state, rows] = await db.batch<unknown>([
    db.prepare('SELECT name, app, revision FROM stores WHERE person = ?1').bind(person),
    ...(query ? [query] : []),
  ]);
  const store = state.results[0] as { name: string; app: string; revision: number } | undefined;
  if (store?.app !== app) throw new Refusal('wrong-app');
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
