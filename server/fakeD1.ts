// Stands in for Cloudflare's D1 in the tests, using the SQLite that comes with
// Node. D1 is SQLite too, so the tests run the server's real SQL.

import { DatabaseSync } from 'node:sqlite';
import type { Database, Statement } from './cloudflare';

interface FakeStatement extends Statement {
  run: () => { results: never[]; meta: { changes: number } };
}

export function fakeD1(): Database & { sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');

  const prepare = (sql: string, values: (string | number)[] = []): FakeStatement => ({
    bind: (...bound) => prepare(sql, bound),
    run: () => {
      const statement = sqlite.prepare(sql);
      if (/^\s*select/i.test(sql)) return { results: statement.all(...values) as never[], meta: { changes: 0 } };
      return { results: [], meta: { changes: Number(statement.run(...values).changes) } };
    },
  });

  return {
    sqlite,
    prepare,
    // Like D1: in order, in one transaction, all or nothing.
    async batch<Row>(statements: Statement[]) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((statement) => (statement as FakeStatement).run());
        sqlite.exec('COMMIT');
        return results as { results: Row[]; meta: { changes: number } }[];
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
