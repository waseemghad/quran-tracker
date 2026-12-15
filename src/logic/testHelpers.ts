// Small builders that keep the tests short and readable. Not used by the app.

import type { Facts, Memorisation, RevisionRecord, ShortTermEvent, CustomPortion, LoopStart } from './types';
import type { LocalDate } from './dates';

let counter = 0;
const nextId = () => `id-${++counter}`;
// A steadily increasing timestamp, so records made "later" in a test sort later.
const nextRecordedAt = () => new Date(Date.UTC(2020, 0, 1) + ++counter * 1000).toISOString();

export function emptyFacts(): Facts {
  return { memorisations: [], shortTermEvents: [], revisions: [], customPortions: [], loopStarts: [] };
}

export function memorised(page: number, date: LocalDate | null): Memorisation {
  return { id: nextId(), page, date, recordedAt: nextRecordedAt() };
}

export function memorisedInSetup(pages: number[]): Memorisation[] {
  return pages.map((page) => memorised(page, null));
}

export function shortTermEvent(page: number, date: LocalDate, type: 'add' | 'remove'): ShortTermEvent {
  return { id: nextId(), page, date, type, recordedAt: nextRecordedAt() };
}

export function longTermCompleted(date: LocalDate, portionId: string, pages: number[], advancesLoop = true): RevisionRecord {
  return { id: nextId(), date, kind: 'long-term', pages, portionId, advancesLoop, recordedAt: nextRecordedAt() };
}

export function customPortion(name: string, selection: Partial<CustomPortion['selection']>): CustomPortion {
  return { id: nextId(), name, selection: { juzs: [], surahs: [], pages: [], ...selection } };
}

export function loopStart(
  date: LocalDate,
  portionId: string,
  pages: number[] = [],
  reason: LoopStart['reason'] = 'setup',
): LoopStart {
  return { id: nextId(), date, portionId, pages, reason, recordedAt: nextRecordedAt() };
}

export function range(first: number, last: number): number[] {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}
