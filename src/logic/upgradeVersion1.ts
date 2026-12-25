// Converts version 1 data to version 2. Version 1 knew only whole pages, used
// random ids, and kept every setting in a single record.
//
// The database upgrade and version 1 backup files both use this one
// function, so they can never give different results. The types below
// describe data already saved on real devices, so they must never change.

import type { LocalDate } from './dates';
import { joinParts, wholePage, wholePages } from './parts';
import { longTermRevisionId, loopStartId, memorisationId, shortTermEventId, shortTermRevisionId } from './recordIds';
import { defaultSettings } from './settings';
import type { AllRecords, RevisionRecord, SettingRecord, Settings } from './types';

export interface Version1Data {
  memorisations: { id: string; page: number; date: LocalDate | null; recordedAt: string }[];
  shortTermEvents: { id: string; page: number; date: LocalDate; type: 'add' | 'remove'; recordedAt: string }[];
  revisions: {
    id: string;
    date: LocalDate;
    kind: 'short-term' | 'long-term';
    pages: number[];
    portionId?: string;
    advancesLoop?: boolean;
    recordedAt: string;
  }[];
  customPortions: { id: string; name: string; selection: { juzs: number[]; surahs: number[]; pages: number[] } }[];
  loopStarts: {
    id: string;
    date: LocalDate;
    portionId: string;
    pages: number[];
    reason: 'setup' | 'swap';
    recordedAt: string;
  }[];
  dailyAnswers: { date: LocalDate; answer: 'yes' | 'not-yet' }[];
  /** At most one record. Backups from before a setting existed do not have it. */
  settings: ({ id: string } & Partial<Settings>)[];
}

const LONG_AGO = '1970-01-01T00:00:00.000Z';

export function upgradeVersion1(old: Version1Data): AllRecords {
  // Version 1 did not note when portions, answers and settings last changed.
  // The last time anything was recorded on this device is the best guess: if
  // two devices disagree, the one used most recently is then believed.
  const lastUsed = [...old.memorisations, ...old.shortTermEvents, ...old.revisions, ...old.loopStarts]
    .map((record) => record.recordedAt)
    .reduce((latest, time) => (time > latest ? time : latest), LONG_AGO);

  return {
    memorisations: onePerId(
      old.memorisations.map(({ page, date, recordedAt }) => {
        const part = wholePage(page);
        return { id: memorisationId(part), part, date, recordedAt, updatedAt: recordedAt };
      }),
    ),
    shortTermEvents: onePerId(
      old.shortTermEvents.map(({ page, date, type, recordedAt }) => {
        const part = wholePage(page);
        return { id: shortTermEventId(date, part, type), part, date, type, recordedAt, updatedAt: recordedAt };
      }),
    ),
    revisions: upgradeRevisions(old.revisions),
    customPortions: old.customPortions.map(({ id, name, selection }) => ({
      id,
      name,
      selection: { juzs: selection.juzs, surahs: selection.surahs, parts: wholePages(selection.pages) },
      updatedAt: lastUsed,
    })),
    loopStarts: onePerId(
      old.loopStarts.map(({ date, portionId, pages, reason, recordedAt }) => ({
        id: loopStartId(date, portionId, reason),
        date,
        portionId,
        parts: wholePages(pages),
        reason,
        recordedAt,
        updatedAt: recordedAt,
      })),
    ),
    dailyAnswers: old.dailyAnswers.map(({ date, answer }) => ({ id: date, date, answer, updatedAt: lastUsed })),
    settings: old.settings.flatMap((saved) => changedSettings(saved, lastUsed)),
    deletions: [],
  };
}

/** Short-term revisions become one record per page; long-term ones stay one per portion. */
function upgradeRevisions(old: Version1Data['revisions']): RevisionRecord[] {
  const revisions = old.flatMap(({ date, kind, pages, portionId, advancesLoop, recordedAt }): RevisionRecord[] => {
    const stamps = { recordedAt, updatedAt: recordedAt };
    if (kind === 'short-term') {
      return wholePages(pages).map((part) => ({ id: shortTermRevisionId(date, part), date, kind, parts: [part], ...stamps }));
    }
    return [{ id: longTermRevisionId(date, portionId), date, kind, parts: wholePages(pages), portionId, advancesLoop, ...stamps }];
  });
  // The same portion marked complete twice in a day is one record, holding the pages of both.
  return onePerId(revisions).map((revision) => ({
    ...revision,
    parts: joinParts(revisions.filter((other) => other.id === revision.id).flatMap((other) => other.parts)),
  }));
}

/** Where the same fact was recorded more than once, keeps the latest record of it. */
function onePerId<Item extends { id: string; recordedAt: string }>(records: Item[]): Item[] {
  const byId = new Map<string, Item>();
  for (const record of records) {
    const existing = byId.get(record.id);
    if (!existing || record.recordedAt > existing.recordedAt) byId.set(record.id, record);
  }
  return [...byId.values()];
}

/**
 * Only settings that differ from the defaults. Version 1 saved all of them
 * whenever any one was changed, so an untouched default says nothing, and
 * must not later override a real choice made on another device.
 */
function changedSettings(saved: Partial<Settings>, updatedAt: string): SettingRecord[] {
  const defaults = defaultSettings();
  return (Object.keys(defaults) as (keyof Settings)[])
    .filter((name) => saved[name] !== undefined && JSON.stringify(saved[name]) !== JSON.stringify(defaults[name]))
    .map((name) => ({ id: name, value: saved[name]!, updatedAt }));
}
