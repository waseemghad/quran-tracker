// Short-term revision: what was recently memorised and is due on a date.

import { daysBetween, type LocalDate } from './dates';
import { describeParts, partName } from './format';
import { activeShortTermPeriod, joinNeighbours, piecesOf } from './pageStatus';
import { subtractParts, type PagePart } from './parts';
import type { Facts } from './types';

/** A part of a page due for revision, with its own place in its own 14 days. */
export interface ShortTermPart {
  part: PagePart;
  startDate: LocalDate;
  endDate: LocalDate;
  /** 1 on the first day of revision, up to totalDays on the last. */
  dayNumber: number;
  totalDays: number;
}

/** One page to revise today: one row and one tick, however many parts of it are due. */
export interface ShortTermItem {
  page: number;
  /** From the top of the page. Parts on the same day of revision are joined. */
  parts: ShortTermPart[];
  /** True once every part listed has been ticked. */
  revisedToday: boolean;
}

/** Every part ticked for short-term revision on this date. */
export function shortTermRevisedOn(date: LocalDate, facts: Facts): PagePart[] {
  return facts.revisions
    .filter((revision) => revision.kind === 'short-term' && revision.date === date)
    .flatMap((revision) => revision.parts);
}

/**
 * Every page with something due for short-term revision on this date, oldest
 * first (by the day its earliest part started, then by page number).
 */
export function shortTermDueOn(date: LocalDate, facts: Facts, shortTermDays: number): ShortTermItem[] {
  const due: ShortTermPart[] = [];
  for (const piece of piecesOf(facts, shortTermDays)) {
    const period = activeShortTermPeriod(piece, date);
    if (!period) continue;
    due.push({
      part: piece.part,
      startDate: period.startDate,
      endDate: period.endDate,
      dayNumber: daysBetween(period.startDate, date) + 1,
      totalDays: daysBetween(period.startDate, period.endDate) + 1,
    });
  }

  const partsByPage = new Map<number, ShortTermPart[]>();
  for (const each of joinNeighbours(due, (a, b) => a.startDate === b.startDate && a.endDate === b.endDate)) {
    partsByPage.set(each.part.page, [...(partsByPage.get(each.part.page) ?? []), each]);
  }

  const revised = shortTermRevisedOn(date, facts);
  return [...partsByPage]
    .map(([page, parts]) => ({
      page,
      parts,
      revisedToday: subtractParts(partsDue({ parts }), revised).length === 0,
    }))
    .sort((a, b) => earliestStart(a).localeCompare(earliestStart(b)) || a.page - b.page);
}

/** Just the parts of the page an item covers: what ticking it records. */
export function partsDue(item: Pick<ShortTermItem, 'parts'>): PagePart[] {
  return item.parts.map((due) => due.part);
}

/** "day 5 of 14", or "first half: day 9, second half: day 7" when the parts are on different days. */
export function describeDays(item: Pick<ShortTermItem, 'parts'>): string {
  const [first] = item.parts;
  if (item.parts.length === 1) return `day ${first.dayNumber} of ${first.totalDays}`;
  return item.parts.map((due) => `${partName(due.part)}: day ${due.dayNumber}`).join(', ');
}

function earliestStart(item: ShortTermItem): LocalDate {
  return item.parts.reduce((earliest, due) => (due.startDate < earliest ? due.startDate : earliest), item.parts[0].startDate);
}

/**
 * The words shown above the short-term list, such as
 * "Start from page 241, up to page 242".
 */
export function describeShortTerm(items: ShortTermItem[]): string {
  if (items.length === 0) return "There's nothing to revise (short-term) today.";
  const first = describeParts(partsDue(items[0]));
  if (items.length === 1) return first;
  const last = describeParts(partsDue(items[items.length - 1]));
  return `Start from ${first.toLowerCase()}, up to ${last.toLowerCase()}`;
}
