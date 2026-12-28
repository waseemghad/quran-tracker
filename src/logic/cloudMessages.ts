// What the app and the sync server say to each other. The server only stores
// rows and hands them out; what they mean, and how to merge them, is known to
// the app alone.

/** One stored record, or the note that it was deleted. */
export interface CloudRow {
  /** The table and record together, see deletionId in recordIds.ts. */
  id: string;
  /** The record itself, as text. */
  content: string;
}

/** True for the note that a record was deleted. It takes the place of the record, in the same row. */
export function isDeletion(row: CloudRow): boolean {
  try {
    const content: unknown = JSON.parse(row.content);
    return typeof content === 'object' && content !== null && 'deletedAt' in content;
  } catch {
    return false;
  }
}

/**
 * Every accepted change gives the store the next revision number, and marks
 * the rows it touched with it. So "what is new since revision 12?" is quick to
 * answer.
 */
export interface PullRequest {
  /** Which app is asking, so the test app and the real one can never share a database. */
  app: string;
  /** Rows after this point, in order of revision and then id. */
  after: { revision: number; id: string };
}

export interface PullAnswer {
  /** Names this person's store in the cloud. If it changes, everything known about the old one is worthless. */
  store: string;
  revision: number;
  rows: (CloudRow & { revision: number })[];
  /** True if there are more rows to ask for. */
  more: boolean;
}

export interface PushRequest {
  app: string;
  store: string;
  /** The revision these changes are based on. If the store has moved on, nothing is saved. */
  base: number;
  put: CloudRow[];
  remove: string[];
}

export interface PushAnswer {
  accepted: boolean;
}

/** Why the server refused. */
export type Problem = 'wrong-code' | 'not-set-up' | 'wrong-app' | 'storage-full' | 'bad-request' | 'server';

/**
 * The most rows in one message. Cloudflare's free plan allows 10 ms of work for
 * each request, so a lot of data is sent as several small messages.
 */
export const MOST_ROWS = 500;
