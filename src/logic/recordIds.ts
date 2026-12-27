// Each record's id is built from the fact it records. If two devices both
// tick page 241 on the same day, both make a record with the same id, so
// putting their data together gives one tick, not two.

import type { LocalDate } from './dates';
import type { PagePart } from './parts';
import type { LoopStart, ShortTermEvent, TableName } from './types';

/** Names the one deletion that stands for everything, made when all data is replaced by a save file. */
export const EVERYTHING = 'everything';

/** "241:0-6" is the first half of page 241. */
function partId(part: PagePart): string {
  return `${part.page}:${part.start}-${part.end}`;
}

/** The date is not in the id: correcting a date changes the record, it does not make another one. */
export function memorisationId(part: PagePart): string {
  return partId(part);
}

export function shortTermRevisionId(date: LocalDate, part: PagePart): string {
  return `short-term|${date}|${partId(part)}`;
}

export function longTermRevisionId(date: LocalDate, portionId: string | undefined): string {
  return `long-term|${date}|${portionId ?? 'unknown'}`;
}

export function shortTermEventId(date: LocalDate, part: PagePart, type: ShortTermEvent['type']): string {
  return `${date}|${partId(part)}|${type}`;
}

export function loopStartId(date: LocalDate, portionId: string, reason: LoopStart['reason']): string {
  return `${date}|${portionId}|${reason}`;
}

export function deletionId(table: TableName, recordId: string): string {
  return `${table}/${recordId}`;
}
