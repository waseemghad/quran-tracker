// Checks that what is read from a backup file really is backup data, record
// by record, so a broken or unrelated file never reaches the database.

import { MOST_BREAK_DAYS } from '../logic/breakDays';
import { isLocalDate } from '../logic/dates';
import { isPagePart } from '../logic/parts';
import { EVERYTHING } from '../logic/recordIds';
import { defaultSettings } from '../logic/settings';
import { isTimestamp } from '../logic/timestamps';
import type { AllRecords } from '../logic/types';
import type { Version1Data } from '../logic/upgradeVersion1';
import { isValidPage } from '../quran/quran';

export class BackupError extends Error {}

type UnknownRecord = Record<string, unknown>;
type Check = (record: UnknownRecord) => boolean;

export function isObject(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isString = (value: unknown) => typeof value === 'string';
const isDateOrNull = (value: unknown) => value === null || isLocalDate(value);
const isListOf = (value: unknown, isRight: (item: unknown) => boolean) => Array.isArray(value) && value.every(isRight);
const isPage = (value: unknown) => isValidPage(value as number);
const isOneOf = (value: unknown, ...allowed: string[]) => allowed.includes(value as string);

const isSelection = (value: unknown, hasRightPages: (selection: UnknownRecord) => boolean) =>
  isObject(value) && isListOf(value.juzs, Number.isInteger) && isListOf(value.surahs, Number.isInteger) && hasRightPages(value);

// The newest change wins, so a time that can't be compared must never get in.
const isVersion1Event: Check = (r) => isString(r.id) && isTimestamp(r.recordedAt);

const VERSION_1_CHECKS: Record<keyof Version1Data, Check> = {
  memorisations: (r) => isVersion1Event(r) && isPage(r.page) && isDateOrNull(r.date),
  shortTermEvents: (r) => isVersion1Event(r) && isPage(r.page) && isLocalDate(r.date) && isOneOf(r.type, 'add', 'remove'),
  revisions: (r) =>
    isVersion1Event(r) && isLocalDate(r.date) && isOneOf(r.kind, 'short-term', 'long-term') && isListOf(r.pages, isPage),
  customPortions: (r) =>
    isString(r.id) && isString(r.name) && isSelection(r.selection, (selection) => isListOf(selection.pages, isPage)),
  loopStarts: (r) =>
    isVersion1Event(r) && isLocalDate(r.date) && isString(r.portionId) && isListOf(r.pages, isPage) && isOneOf(r.reason, 'setup', 'swap'),
  dailyAnswers: (r) => isLocalDate(r.date) && isOneOf(r.answer, 'yes', 'not-yet'),
  // Older backups may not have a theme yet; the default fills it in.
  settings: (r) => r.id === 'settings' && (r.theme === undefined || isOneOf(r.theme, 'system', 'light', 'dark')),
};

const isWeekday = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;
/** Never the whole week, or there would be no next day to revise on. */
const isPartOfWeek = (value: unknown) => isListOf(value, isWeekday) && new Set(value as number[]).size <= MOST_BREAK_DAYS;

const isStored: Check = (r) => isString(r.id) && isTimestamp(r.updatedAt);

const CHECKS: Record<keyof AllRecords, Check> = {
  breakDays: (r) => isStored(r) && isLocalDate(r.date) && isPartOfWeek(r.weekdays),
  memorisations: (r) => isStored(r) && isPagePart(r.part) && isDateOrNull(r.date),
  shortTermEvents: (r) => isStored(r) && isPagePart(r.part) && isLocalDate(r.date) && isOneOf(r.type, 'add', 'remove'),
  revisions: (r) =>
    isStored(r) && isLocalDate(r.date) && isOneOf(r.kind, 'short-term', 'long-term') && isListOf(r.parts, isPagePart),
  customPortions: (r) =>
    isStored(r) && isString(r.name) && isSelection(r.selection, (selection) => isListOf(selection.parts, isPagePart)),
  loopStarts: (r) =>
    isStored(r) && isLocalDate(r.date) && isString(r.portionId) && isListOf(r.parts, isPagePart) && isOneOf(r.reason, 'setup', 'swap'),
  dailyAnswers: (r) => isStored(r) && isLocalDate(r.date) && isOneOf(r.answer, 'yes', 'not-yet'),
  settings: (r) => isStored(r) && Object.keys(defaultSettings()).includes(r.id as string) && r.value !== undefined,
  deletions: (r) =>
    isString(r.id) && isString(r.recordId) && isTimestamp(r.deletedAt) && isOneOf(r.table, EVERYTHING, ...Object.keys(CHECKS)),
};

export function checkVersion1Data(data: unknown): asserts data is Version1Data {
  checkEveryRecord(data, VERSION_1_CHECKS);
}

export function checkData(data: unknown): asserts data is AllRecords {
  checkEveryRecord(data, CHECKS);
}

/** Throws a BackupError saying, in plain English, what is wrong. */
function checkEveryRecord(data: unknown, checks: Record<string, Check>): void {
  if (!isObject(data)) throw new BackupError('This backup has no data in it.');
  for (const [table, check] of Object.entries(checks)) {
    const records = data[table];
    if (!Array.isArray(records)) throw new BackupError(`This backup is missing its ${table}.`);
    const badIndex = records.findIndex((record) => !isObject(record) || !check(record));
    if (badIndex !== -1) throw new BackupError(`Record ${badIndex + 1} in ${table} is damaged.`);
  }
}
