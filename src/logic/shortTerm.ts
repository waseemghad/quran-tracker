// Short-term revision: which recently memorised pages are due on a date.

import { daysBetween, type LocalDate } from './dates';
import { activeShortTermPeriod } from './pageStatus';
import type { Facts } from './types';

export interface ShortTermItem {
  page: number;
  startDate: LocalDate;
  endDate: LocalDate;
  /** 1 on the first day of revision, up to totalDays on the last. */
  dayNumber: number;
  totalDays: number;
  revisedToday: boolean;
}

/**
 * Every page due for short-term revision on this date, oldest first
 * (by the day its revision started, then by page number).
 */
export function shortTermDueOn(date: LocalDate, facts: Facts, shortTermDays: number): ShortTermItem[] {
  const candidatePages = new Set<number>([
    ...facts.memorisations.map((record) => record.page),
    ...facts.shortTermEvents.map((event) => event.page),
  ]);

  const revisedToday = new Set(
    facts.revisions
      .filter((revision) => revision.kind === 'short-term' && revision.date === date)
      .flatMap((revision) => revision.pages),
  );

  const items: ShortTermItem[] = [];
  for (const page of candidatePages) {
    const period = activeShortTermPeriod(page, date, facts, shortTermDays);
    if (!period) continue;
    items.push({
      page,
      startDate: period.startDate,
      endDate: period.endDate,
      dayNumber: daysBetween(period.startDate, date) + 1,
      totalDays: daysBetween(period.startDate, period.endDate) + 1,
      revisedToday: revisedToday.has(page),
    });
  }

  return items.sort((a, b) => a.startDate.localeCompare(b.startDate) || a.page - b.page);
}

/**
 * The words shown above the short-term list, such as
 * "Start from page 241, up to page 242".
 */
export function describeShortTerm(items: ShortTermItem[]): string {
  if (items.length === 0) return "There's nothing to revise (short-term) today.";
  if (items.length === 1) return `Page ${items[0].page}`;
  return `Start from page ${items[0].page}, up to page ${items[items.length - 1].page}`;
}
