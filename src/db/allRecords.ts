// Everything in the database at once: reading it, merging other data into it
// and replacing it. Single changes go through records.ts instead.

import { hasSameRecords, mergeRecords, replaceRecords } from '../logic/merge';
import type { AllRecords } from '../logic/types';
import { db } from './database';
import { change, now } from './records';

export async function readAllRecords(): Promise<AllRecords> {
  return db.transaction('r', db.tables, async () => ({
    memorisations: await db.memorisations.toArray(),
    shortTermEvents: await db.shortTermEvents.toArray(),
    revisions: await db.revisions.toArray(),
    customPortions: await db.customPortions.toArray(),
    loopStarts: await db.loopStarts.toArray(),
    dailyAnswers: await db.dailyAnswers.toArray(),
    breakDays: await db.breakDays.toArray(),
    settings: await db.settings.toArray(),
    deletions: await db.deletions.toArray(),
  }));
}

/** Makes the database hold exactly these records, just as they are. */
export async function writeAllRecords(records: AllRecords): Promise<void> {
  await change(async () => {
    await clearEverything();
    for (const name of Object.keys(records) as (keyof AllRecords)[]) await db.table(name).bulkAdd(records[name] ?? []);
  });
}

/** Merges records from another device or a file into this one. Returns whether anything here changed. */
export async function mergeIn(theirs: AllRecords): Promise<boolean> {
  return change(async () => {
    const ours = await readAllRecords();
    const merged = mergeRecords(ours, theirs);
    if (hasSameRecords(ours, merged)) return false;
    await writeAllRecords(merged);
    return true;
  });
}

/** Replaces everything here with the chosen records, in a way other devices will follow. */
export async function replaceEverything(chosen: AllRecords): Promise<void> {
  await change(async () => {
    await writeAllRecords(replaceRecords(await readAllRecords(), chosen, now()));
  });
}

export async function clearEverything(): Promise<void> {
  await change(async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}
