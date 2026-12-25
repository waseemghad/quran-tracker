// The only two ways a stored record changes: saved or removed. Going through
// here means every change is stamped with its time and every deletion is
// remembered, which is what lets two devices be put together correctly.

import { deletionId } from '../logic/recordIds';
import type { AllRecords, TableName } from '../logic/types';
import { db } from './database';

type RecordIn<Name extends TableName> = AllRecords[Name][number];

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
    const updatedAt = timeAfter(previous?.updatedAt ?? deletion?.deletedAt);
    await db.table(table).put({ ...record, updatedAt });
    await db.deletions.delete(deletionId(table, record.id));
  });
}

export async function removeRecord(table: TableName, recordId: string): Promise<void> {
  await change(async () => {
    const previous = (await db.table(table).get(recordId)) as { updatedAt: string } | undefined;
    if (!previous) return;
    await db.table(table).delete(recordId);
    await db.deletions.put({ id: deletionId(table, recordId), table, recordId, deletedAt: timeAfter(previous.updatedAt) });
  });
}

/** Only used to order records made on the same date, never for day logic. */
export function now(): string {
  return new Date().toISOString();
}

/**
 * The time now, but always later than the change being replaced. The newest
 * change wins, so without this a device whose clock had once run fast could
 * have its next edit ignored.
 */
function timeAfter(previous: string | undefined): string {
  const current = now();
  if (!previous || current > previous) return current;
  return new Date(new Date(previous).getTime() + 1).toISOString();
}
