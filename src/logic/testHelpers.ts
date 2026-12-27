// Small builders that keep the tests short and readable. Not used by the app.

import type { LocalDate } from './dates';
import { partStatusesOn, type PartStatus } from './pageStatus';
import { wholePage, wholePages, type PagePart } from './parts';
import type { AllRecords, BreakDayChange, CustomPortion, Facts, LoopStart, Memorisation, RevisionRecord, ShortTermEvent } from './types';

let counter = 0;
const nextId = () => `id-${++counter}`;
// A steadily increasing timestamp, so records made "later" in a test sort later.
const nextTimestamp = () => new Date(Date.UTC(2020, 0, 1) + ++counter * 1000).toISOString();
const stamps = () => {
  const time = nextTimestamp();
  return { recordedAt: time, updatedAt: time };
};

/** Part of a page, in twelfths: part(241, 0, 6) is its first half. */
export function part(page: number, start: number, end: number): PagePart {
  return { page, start, end };
}

export const firstHalf = (page: number) => part(page, 0, 6);
export const secondHalf = (page: number) => part(page, 6, 12);
export const firstThird = (page: number) => part(page, 0, 4);

/** A page number means the whole page, so tests about whole pages stay short. */
const asPart = (page: number | PagePart) => (typeof page === 'number' ? wholePage(page) : page);

export function emptyFacts(): Facts {
  return { memorisations: [], shortTermEvents: [], revisions: [], customPortions: [], loopStarts: [] };
}

/** An app nobody has used yet. */
export function noRecords(): AllRecords {
  return { ...emptyFacts(), dailyAnswers: [], breakDays: [], settings: [], deletions: [] };
}

export function memorised(page: number | PagePart, date: LocalDate | null): Memorisation {
  return { id: nextId(), part: asPart(page), date, ...stamps() };
}

export function memorisedInSetup(pages: number[]): Memorisation[] {
  return pages.map((page) => memorised(page, null));
}

export function shortTermEvent(page: number | PagePart, date: LocalDate, type: 'add' | 'remove'): ShortTermEvent {
  return { id: nextId(), part: asPart(page), date, type, ...stamps() };
}

export function shortTermRevised(date: LocalDate, page: number | PagePart): RevisionRecord {
  return { id: nextId(), date, kind: 'short-term', parts: [asPart(page)], ...stamps() };
}

export function longTermCompleted(date: LocalDate, portionId: string, parts: PagePart[], advancesLoop = true): RevisionRecord {
  return { id: nextId(), date, kind: 'long-term', parts, portionId, advancesLoop, ...stamps() };
}

export function customPortion(name: string, selection: Partial<CustomPortion['selection']>): CustomPortion {
  return { id: nextId(), name, selection: { juzs: [], surahs: [], parts: [], ...selection }, updatedAt: nextTimestamp() };
}

export function loopStart(
  date: LocalDate,
  portionId: string,
  pages: number[] = [],
  reason: LoopStart['reason'] = 'setup',
): LoopStart {
  return { id: nextId(), date, portionId, parts: wholePages(pages), reason, ...stamps() };
}

/** From `date`, these weekdays are breaks (0 is Sunday). */
export function breakDaysFrom(date: LocalDate, weekdays: number[]): BreakDayChange {
  return { id: date, date, weekdays, updatedAt: nextTimestamp() };
}

export function range(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

/** The status of a page that has the same status from top to bottom. */
export function pageStatusOn(page: number, date: LocalDate, facts: Facts, shortTermDays: number): PartStatus['status'] {
  const statuses = partStatusesOn(page, date, facts, shortTermDays);
  if (statuses.length !== 1) throw new Error(`Page ${page} has ${statuses.length} parts with different statuses`);
  return statuses[0].status;
}
