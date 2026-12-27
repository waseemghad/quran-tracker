// Save files and backups: everything in the database as one JSON file, with a
// version number, checked carefully before any of it is used. Both are the
// same kind of file; only their names differ.

import { SAVE_NAME } from '../config';
import { isTimestamp } from '../logic/timestamps';
import type { AllRecords } from '../logic/types';
import { upgradeVersion1 } from '../logic/upgradeVersion1';
import { readAllRecords, writeAllRecords } from './allRecords';
import { BackupError, checkData, checkVersion1Data, isObject } from './backupChecks';

export { BackupError };

/** The file was made by a newer version of the app, so it must not be written over. */
export class NewerVersionError extends BackupError {}

/**
 * The backup file format version. Raise it only if the file's shape changes,
 * and teach `readData` to convert older files, so old backups still load.
 */
export const BACKUP_VERSION = 3;
const APP_NAME = 'quran-tracker';

export interface BackupFile {
  app: typeof APP_NAME;
  backupVersion: number;
  exportedAt: string;
  data: AllRecords;
}

export async function createBackup(): Promise<BackupFile> {
  return {
    app: APP_NAME,
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: await readAllRecords(),
  };
}

/** The text of the file itself. */
export function backupText(backup: BackupFile): string {
  return JSON.stringify(backup, null, 1);
}

/** Makes this device hold exactly what the backup does. Call `parseBackup` first. */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  await writeAllRecords(backup.data);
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
    throw new NewerVersionError('This backup was made by a newer version of the app. Update the app first.');
  }
  if (!isTimestamp(parsed.exportedAt)) {
    throw new BackupError('This backup does not say when it was made.');
  }
  return {
    app: APP_NAME,
    backupVersion: BACKUP_VERSION,
    exportedAt: parsed.exportedAt,
    data: readData(parsed.backupVersion, parsed.data),
  };
}

/** Checks the records as the version that wrote them, then converts them to the current one. */
function readData(version: number, data: unknown): AllRecords {
  if (version === 1) {
    checkVersion1Data(data);
    return upgradeVersion1(data);
  }
  // Version 2 files are from before break days, so they have none.
  if (version === 2 && isObject(data)) data = { ...data, breakDays: [] };
  checkData(data);
  // Only the known tables, so nothing unexpected in a file reaches the database.
  const { memorisations, shortTermEvents, revisions, customPortions, loopStarts, dailyAnswers, breakDays, settings, deletions } = data;
  return { memorisations, shortTermEvents, revisions, customPortions, loopStarts, dailyAnswers, breakDays, settings, deletions };
}

/** The save file's name never changes, so each save takes the place of the one before. */
export const SAVE_FILE_NAME = `${SAVE_NAME}-save.json`;
export const PREVIOUS_SAVE_FILE_NAME = `${SAVE_NAME}-save-previous.json`;

/** The file name for a backup made today, e.g. quran-tracker-backup-2026-12-15.json */
export function backupFileName(today: string): string {
  return `${SAVE_NAME}-backup-${today}.json`;
}

/** Kept in the save folder before this device follows a replacement made on the other one. */
export function safetyBackupFileName(today: string): string {
  return `${SAVE_NAME}-backup-before-replace-${today}.json`;
}
