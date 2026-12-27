// The only two ways a stored record changes: saved or removed. Going through
// here means every change is stamped with its time and every deletion is
// remembered, which is what lets two devices be put together correctly.

import { deletionId, EVERYTHING } from '../logic/recordIds';
import { stampAfter } from '../logic/timestamps';
import type { AllRecords, TableName } from '../logic/types';
import { db } from './database';

type RecordIn<Name extends TableName> = NonNullable<AllRecords[Name]>[number];

/** Runs several changes together: either all of them are saved, or none. */
export function change<Result>(work: () => Promise<Result>): Promise<Result> {
  return db.transaction('rw', db.tables, work);
}

/** Adds the record, or replaces the one with the same id. */
export async function saveRecord<Name extends TableName>(
  table: Name,
  record: Omit<RecordIn<Name>, 'updatedAt'> & { id: string },
): Promise<void> {
  await change(async () => {
    const previous = (await db.table(table).get(record.id)) as RecordIn<Name> | undefined;
    const deletion = await db.deletions.get(deletionId(table, record.id));
    const replacement = await db.deletions.get(EVERYTHING);
    const updatedAt = stampAfter(previous?.updatedAt ?? deletion?.deletedAt ?? replacement?.deletedAt, now());
    await db.table(table).put({ ...record, updatedAt });
    await db.deletions.delete(deletionId(table, record.id));
  });
}

export async function removeRecord(table: TableName, recordId: string): Promise<void> {
  await change(async () => {
    const previous = (await db.table(table).get(recordId)) as { updatedAt: string } | undefined;
    if (!previous) return;
    await db.table(table).delete(recordId);
    await db.deletions.put({ id: deletionId(table, recordId), table, recordId, deletedAt: stampAfter(previous.updatedAt, now()) });
  });
}

/** Only used to order records made on the same date, never for day logic. */
export function now(): string {
  return new Date().toISOString();
}
