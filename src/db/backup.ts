// Backup files: everything in the database as one JSON file, with a version
// number, checked carefully before anything is replaced on import.

import type { AllRecords } from '../logic/types';
import { upgradeVersion1 } from '../logic/upgradeVersion1';
import { BackupError, checkData, checkVersion1Data, isObject } from './backupChecks';
import { db } from './database';

export { BackupError };

/**
 * The backup file format version. Raise it only if the file's shape changes,
 * and teach `readData` to convert older files, so old backups still load.
 */
export const BACKUP_VERSION = 2;
const APP_NAME = 'quran-tracker';

export interface BackupFile {
  app: typeof APP_NAME;
  backupVersion: number;
  exportedAt: string;
  data: AllRecords;
}

export async function createBackup(): Promise<BackupFile> {
  const data = await db.transaction('r', db.tables, async () => ({
    memorisations: await db.memorisations.toArray(),
    shortTermEvents: await db.shortTermEvents.toArray(),
    revisions: await db.revisions.toArray(),
    customPortions: await db.customPortions.toArray(),
    loopStarts: await db.loopStarts.toArray(),
    dailyAnswers: await db.dailyAnswers.toArray(),
    settings: await db.settings.toArray(),
    deletions: await db.deletions.toArray(),
  }));
  return { app: APP_NAME, backupVersion: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

/** Replaces everything on this device with the backup. Call `parseBackup` first. */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  const { data } = backup;
  await db.transaction('rw', db.tables, async () => {
    await clearEverything();
    for (const name of Object.keys(data) as (keyof AllRecords)[]) await db.table(name).bulkAdd(data[name]);
  });
}

export async function clearEverything(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}

/**
 * Reads a backup file's text and checks every record. Throws a BackupError
 * with a plain-English reason if anything is wrong, so nothing is replaced
 * by a broken or unrelated file.
 */
export function parseBackup(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new BackupError('This file is not a backup: it is not valid JSON.');
  }
  if (!isObject(parsed) || parsed.app !== APP_NAME) {
    throw new BackupError('This file is not a Quran Tracker backup.');
  }
  if (typeof parsed.backupVersion !== 'number' || parsed.backupVersion > BACKUP_VERSION) {
    throw new BackupError('This backup was made by a newer version of the app. Update the app first.');
  }
  return {
    app: APP_NAME,
    backupVersion: BACKUP_VERSION,
    exportedAt: String(parsed.exportedAt),
    data: readData(parsed.backupVersion, parsed.data),
  };
}

/** Checks the records as the version that wrote them, then converts them to the current one. */
function readData(version: number, data: unknown): AllRecords {
  if (version === 1) {
    checkVersion1Data(data);
    return upgradeVersion1(data);
  }
  checkData(data);
  // Only the known tables, so nothing unexpected in a file reaches the database.
  const { memorisations, shortTermEvents, revisions, customPortions, loopStarts, dailyAnswers, settings, deletions } = data;
  return { memorisations, shortTermEvents, revisions, customPortions, loopStarts, dailyAnswers, settings, deletions };
}

/** The file name for a backup made today, e.g. quran-tracker-backup-2026-12-15.json */
export function backupFileName(today: string): string {
  return `quran-tracker-backup-${today}.json`;
}
