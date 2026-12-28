// Keeps this device and the cloud the same. The device's own records always
// come first: they are saved here at once, and this catches up afterwards.

import { SAVE_NAME } from '../config';
import type { Problem, PullAnswer, PullRequest, PushAnswer, PushRequest } from '../logic/cloudMessages';
import { changesToSend, deletionsFirst, inSmallMessages, recordsOf, rowsOf, UnreadableRows } from '../logic/cloudRows';
import { followsReplacement } from '../logic/merge';
import type { AllRecords } from '../logic/types';
import { mergeIn, readAllRecords } from './allRecords';
import { BackupError, createBackup } from './backup';
import { checkData } from './backupChecks';
import { recallFromDevice, rememberOnDevice, type CloudCopy } from './device';

/** 'offline' and 'server' pass by themselves; the others need something doing. */
export type SyncProblem = 'offline' | 'unreadable' | Exclude<Problem, 'bad-request'>;

export class SyncError extends Error {
  readonly reason: SyncProblem;
  constructor(reason: SyncProblem) {
    super(`Syncing did not work: ${reason}`);
    this.reason = reason;
  }
}

const NOTHING_SEEN: CloudCopy = { store: '', revision: 0, rows: [] };
const GIVE_UP_AFTER_MS = 20_000;
/** Each try only fails if another device saved in that same second, so more than a few never happens. */
const TRIES = 5;

/** Spaces, quotes and the like mean something else was pasted. The server decides whether it is the right code. */
export function looksLikeSyncCode(text: string): boolean {
  return /^[A-Za-z0-9+/=_-]{20,200}$/.test(text);
}

/** Everything in the cloud, changing nothing on either side. Also shows whether the code is right. */
export async function lookInCloud(code: string): Promise<AllRecords> {
  return readRecords(await catchUp(code, NOTHING_SEEN));
}

/** Brings in what is new in the cloud, then sends what is new here. */
export async function syncWithCloud(code: string): Promise<void> {
  const known = (await recallFromDevice('cloudCopy')) ?? NOTHING_SEEN;
  let copy = known;
  let isFull = false;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    copy = await catchUp(code, copy);
    const inCloud = readRecords(copy);
    if (followsReplacement(await readAllRecords(), inCloud)) await rememberOnDevice('beforeReplacement', await createBackup());
    await mergeIn(inCloud);

    try {
      const sent = await send(code, copy, await readAllRecords(), isFull);
      if (sent) {
        if (sent !== known) await rememberOnDevice('cloudCopy', sent);
        return;
      }
      // Another device saved something in between, so look again first.
    } catch (error) {
      if (!(error instanceof SyncError && error.reason === 'storage-full')) throw error;
      if (isFull) {
        // It may stay full for long, so don't fetch the same rows again every time.
        if (copy !== known) await rememberOnDevice('cloudCopy', copy);
        throw error;
      }
      // Once more, with the deletions first: they are always accepted, and may make enough room.
      isFull = true;
    }
  }
  throw new SyncError('server');
}

/** Adds whatever changed in the cloud since `copy` was made. Returns the same copy if nothing did. */
async function catchUp(code: string, copy: CloudCopy): Promise<CloudCopy> {
  const rows = new Map(copy.rows.map((row) => [row.id, row]));
  let after = { revision: copy.revision + 1, id: '' }; // no row's id is empty, so this is where the next revision starts
  for (;;) {
    const answer = await ask<PullRequest, PullAnswer>('pull', code, { app: SAVE_NAME, after });
    const isAnotherStore = answer.store !== copy.store || answer.revision < copy.revision;
    if (copy !== NOTHING_SEEN && isAnotherStore) return catchUp(code, NOTHING_SEEN);

    for (const { id, content } of answer.rows) rows.set(id, { id, content });
    if (!answer.more) {
      if (copy.store === answer.store && copy.revision === answer.revision) return copy;
      return { store: answer.store, revision: answer.revision, rows: [...rows.values()] };
    }
    const last = answer.rows[answer.rows.length - 1];
    after = { revision: last.revision, id: last.id };
  }
}

/** Makes the cloud hold `records`. Returns what it holds then, or null if another device saved first. */
async function send(code: string, copy: CloudCopy, records: AllRecords, isFull: boolean): Promise<CloudCopy | null> {
  const rows = rowsOf(records);
  const changes = changesToSend(rows, copy.rows);
  const messages = (isFull ? deletionsFirst(changes) : [changes]).flatMap((step) => inSmallMessages(step));
  let { revision } = copy;
  for (const part of messages) {
    const message = { app: SAVE_NAME, store: copy.store, base: revision, ...part };
    const { accepted } = await ask<PushRequest, PushAnswer>('push', code, message);
    if (!accepted) return null;
    revision += 1;
  }
  return messages.length === 0 ? copy : { store: copy.store, revision, rows };
}

/** Checked as strictly as a save file, so nothing damaged gets from the cloud into the database. */
function readRecords(copy: CloudCopy): AllRecords {
  try {
    const records = recordsOf(copy.rows);
    checkData(records);
    return records;
  } catch (error) {
    if (!(error instanceof BackupError || error instanceof UnreadableRows)) throw error;
    console.error('The cloud could not be read:', error.message);
    throw new SyncError('unreadable');
  }
}

async function ask<Message, Answer>(what: 'pull' | 'push', code: string, message: Message): Promise<Answer> {
  let response: Response;
  let body: { problem?: Problem } | null;
  try {
    response = await fetch(`/api/${what}`, {
      method: 'POST', // never kept by the browser or the offline copy, and nothing ends up in an address
      headers: { Authorization: `Bearer ${code}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(message),
      cache: 'no-store',
      signal: AbortSignal.timeout(GIVE_UP_AFTER_MS),
    });
    body = await response.json().catch(() => null);
  } catch {
    throw new SyncError('offline');
  }
  if (response.ok && body) return body as Answer;
  // An address without the server answers "not found" or "not allowed".
  if (response.status === 404 || response.status === 405) throw new SyncError('not-set-up');
  const problem = body?.problem;
  throw new SyncError(problem && problem !== 'bad-request' ? problem : 'server');
}
