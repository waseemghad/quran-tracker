// Backup files: everything in the database as one JSON file, with a version
// number, checked carefully before anything is replaced on import.

import { isLocalDate } from '../logic/dates';
import { isValidPage } from '../quran/quran';
import { db, type DailyAnswer, type SettingsRecord } from './database';
import type { CustomPortion, LoopStart, Memorisation, RevisionRecord, ShortTermEvent } from '../logic/types';

/**
 * The backup file format version. Raise it only if the file's shape changes,
 * and teach `upgradeBackup` to convert older files, so old backups still load.
 */
export const BACKUP_VERSION = 1;
const APP_NAME = 'quran-tracker';

export interface BackupData {
  memorisations: Memorisation[];
  shortTermEvents: ShortTermEvent[];
  revisions: RevisionRecord[];
  customPortions: CustomPortion[];
  loopStarts: LoopStart[];
  dailyAnswers: DailyAnswer[];
  settings: SettingsRecord[];
}

export interface BackupFile {
  app: typeof APP_NAME;
  backupVersion: number;
  exportedAt: string;
  data: BackupData;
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
  }));
  return { app: APP_NAME, backupVersion: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

/** Replaces everything on this device with the backup. Call `parseBackup` first. */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  const { data } = backup;
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    await db.memorisations.bulkAdd(data.memorisations);
    await db.shortTermEvents.bulkAdd(data.shortTermEvents);
    await db.revisions.bulkAdd(data.revisions);
    await db.customPortions.bulkAdd(data.customPortions);
    await db.loopStarts.bulkAdd(data.loopStarts);
    await db.dailyAnswers.bulkAdd(data.dailyAnswers);
    await db.settings.bulkAdd(data.settings);
  });
}

export async function clearEverything(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
  });
}

// ---- Checking a file before importing it ----

export class BackupError extends Error {}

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
  const backup = upgradeBackup(parsed);
  checkData(backup.data);
  return backup;
}

/** Converts older backup versions to the current one. Only version 1 exists so far. */
function upgradeBackup(file: Record<string, unknown>): BackupFile {
  return file as unknown as BackupFile;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isString = (value: unknown) => typeof value === 'string';
const isPageList = (value: unknown) => Array.isArray(value) && value.every((page) => isValidPage(page as number));
const isNumberList = (value: unknown) => Array.isArray(value) && value.every((n) => Number.isInteger(n));

type Check = (record: Record<string, unknown>) => boolean;

const RECORD_CHECKS: Record<keyof BackupData, Check> = {
  memorisations: (r) => isString(r.id) && isValidPage(r.page as number) && (r.date === null || isLocalDate(r.date)),
  shortTermEvents: (r) =>
    isString(r.id) && isValidPage(r.page as number) && isLocalDate(r.date) && (r.type === 'add' || r.type === 'remove'),
  revisions: (r) =>
    isString(r.id) && isLocalDate(r.date) && (r.kind === 'short-term' || r.kind === 'long-term') && isPageList(r.pages),
  customPortions: (r) =>
    isString(r.id) &&
    isString(r.name) &&
    isObject(r.selection) &&
    isNumberList(r.selection.juzs) &&
    isNumberList(r.selection.surahs) &&
    isPageList(r.selection.pages),
  loopStarts: (r) =>
    isString(r.id) && isLocalDate(r.date) && isString(r.portionId) && isPageList(r.pages) && (r.reason === 'setup' || r.reason === 'swap'),
  dailyAnswers: (r) => isLocalDate(r.date) && (r.answer === 'yes' || r.answer === 'not-yet'),
  // Older backups may not have a theme yet; the default fills it in.
  settings: (r) => r.id === 'settings' && (r.theme === undefined || ['system', 'light', 'dark'].includes(r.theme as string)),
};

function checkData(data: unknown): asserts data is BackupData {
  if (!isObject(data)) throw new BackupError('This backup has no data in it.');
  for (const [table, check] of Object.entries(RECORD_CHECKS) as [keyof BackupData, Check][]) {
    const records = data[table];
    if (!Array.isArray(records)) throw new BackupError(`This backup is missing its ${table}.`);
    const badIndex = records.findIndex((record) => !isObject(record) || !check(record));
    if (badIndex !== -1) throw new BackupError(`Record ${badIndex + 1} in ${table} is damaged.`);
  }
}

/** The file name for a backup made today, e.g. quran-tracker-backup-2026-12-15.json */
export function backupFileName(today: string): string {
  return `quran-tracker-backup-${today}.json`;
}
