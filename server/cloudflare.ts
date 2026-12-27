// The small part of Cloudflare's Pages Functions and D1 that the server uses.
// Written out here because Cloudflare's own types would clash with the
// browser's, which the rest of the project uses.

export interface Statement {
  bind(...values: (string | number)[]): Statement;
}

export interface Database {
  prepare(sql: string): Statement;
  /** Runs the statements in order as one transaction: all of them, or none. */
  batch<Row>(statements: Statement[]): Promise<{ results: Row[]; meta: { changes: number } }[]>;
}

/** Set in the Cloudflare dashboard, separately for the live app and for previews. See HOSTING.md. */
export interface Env {
  DB?: Database;
  SYNC_CODE?: string;
}

export interface FunctionContext {
  request: Request;
  env: Env;
}
