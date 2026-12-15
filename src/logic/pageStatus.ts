// Works out where each page stands on a given date: not memorised,
// short-term or long-term. These functions never read the clock: the date
// is always passed in.

import { addDays, type LocalDate } from './dates';
import type { Facts, Memorisation } from './types';
import { TOTAL_PAGES } from '../quran/quran';

/** One stretch of daily short-term revision for a page. Both dates are included. */
export interface ShortTermPeriod {
  page: number;
  startDate: LocalDate;
  endDate: LocalDate;
  /** The date of the fact that created this period (memorised, or manually added). */
  createdOn: LocalDate;
}

export type PageStatus =
  | { kind: 'not-memorised' }
  | { kind: 'short-term'; period: ShortTermPeriod | null }
  | { kind: 'long-term' };

export function memorisationOf(page: number, facts: Facts): Memorisation | undefined {
  return facts.memorisations.find((record) => record.page === page);
}

/** A page with no date (added in setup) counts as memorised on every date. */
export function isMemorisedOn(page: number, date: LocalDate, facts: Facts): boolean {
  const record = memorisationOf(page, facts);
  if (!record) return false;
  return record.date === null || record.date <= date;
}

/**
 * Every short-term period a page has ever had, oldest first.
 *
 * A memorised page is revised for `shortTermDays` days, starting the day
 * after it was memorised. A manual "add" starts on its own date. A "remove"
 * cuts short every period that already existed on its date, so the page is
 * no longer revised from that date onwards.
 */
export function shortTermPeriodsOf(page: number, facts: Facts, shortTermDays: number): ShortTermPeriod[] {
  const periods: ShortTermPeriod[] = [];

  const memorisation = memorisationOf(page, facts);
  if (memorisation?.date) {
    periods.push({
      page,
      startDate: addDays(memorisation.date, 1),
      endDate: addDays(memorisation.date, shortTermDays),
      createdOn: memorisation.date,
    });
  }

  const eventsForPage = facts.shortTermEvents.filter((event) => event.page === page);
  for (const event of eventsForPage.filter((e) => e.type === 'add')) {
    periods.push({
      page,
      startDate: event.date,
      endDate: addDays(event.date, shortTermDays - 1),
      createdOn: event.date,
    });
  }

  for (const removal of eventsForPage.filter((e) => e.type === 'remove')) {
    for (const period of periods) {
      if (period.createdOn <= removal.date && period.endDate >= removal.date) {
        period.endDate = addDays(removal.date, -1);
      }
    }
  }

  return periods
    .filter((period) => period.endDate >= period.startDate)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/** The period that has the page revised on this date, if any. */
export function activeShortTermPeriod(
  page: number,
  date: LocalDate,
  facts: Facts,
  shortTermDays: number,
): ShortTermPeriod | null {
  const periods = shortTermPeriodsOf(page, facts, shortTermDays);
  return periods.find((period) => period.startDate <= date && date <= period.endDate) ?? null;
}

export function pageStatusOn(page: number, date: LocalDate, facts: Facts, shortTermDays: number): PageStatus {
  const active = activeShortTermPeriod(page, date, facts, shortTermDays);
  if (active) return { kind: 'short-term', period: active };

  if (!isMemorisedOn(page, date, facts)) return { kind: 'not-memorised' };

  // Memorised today: its daily revision starts tomorrow, but it is not yet
  // long-term either, so it counts as short-term with no period running.
  const memorisation = memorisationOf(page, facts);
  if (memorisation?.date === date) {
    const upcoming = shortTermPeriodsOf(page, facts, shortTermDays).find((p) => p.createdOn === date);
    if (upcoming) return { kind: 'short-term', period: null };
  }

  return { kind: 'long-term' };
}

/** All pages in long-term revision on this date, in page order. */
export function longTermPagesOn(date: LocalDate, facts: Facts, shortTermDays: number): number[] {
  const memorisedPages = [...new Set(facts.memorisations.map((record) => record.page))].sort((a, b) => a - b);
  return memorisedPages.filter((page) => pageStatusOn(page, date, facts, shortTermDays).kind === 'long-term');
}

/** How many pages are memorised on this date (out of TOTAL_PAGES). */
export function memorisedPageCount(date: LocalDate, facts: Facts): number {
  let count = 0;
  for (let page = 1; page <= TOTAL_PAGES; page++) {
    if (isMemorisedOn(page, date, facts)) count++;
  }
  return count;
}

/** The last day of the page's most recent short-term period: shown in Progress and History. */
export function shortTermEndDate(page: number, facts: Facts, shortTermDays: number): LocalDate | null {
  const periods = shortTermPeriodsOf(page, facts, shortTermDays);
  return periods.length > 0 ? periods[periods.length - 1].endDate : null;
}

/** The most recent date the page was revised (short-term or long-term), if ever. */
export function lastRevisedDate(page: number, facts: Facts): LocalDate | null {
  let latest: LocalDate | null = null;
  for (const revision of facts.revisions) {
    if (revision.pages.includes(page) && (latest === null || revision.date > latest)) {
      latest = revision.date;
    }
  }
  return latest;
}
