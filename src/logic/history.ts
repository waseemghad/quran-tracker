// The History screen: what happened on each day, worked out from the facts.
// "Missed" is never stored; it is the absence of a revision on a day one was due.

import { addDays, datesInRange, type LocalDate } from './dates';
import { longTermPagesOn, shortTermPeriodsOf } from './pageStatus';
import { isJuzPortionId } from './portions';
import type { CustomPortion, Facts } from './types';
import { juzOfPage } from '../quran/quran';

export interface RecordedPage {
  /** The stored record this came from, so it can be edited or deleted. */
  recordId: string;
  page: number;
}

export interface LongTermEntry {
  recordId: string;
  portionName: string;
  pages: number[];
}

export interface HistoryDay {
  date: LocalDate;
  memorised: RecordedPage[];
  shortTermRevised: RecordedPage[];
  longTermRevised: LongTermEntry[];
  /** Pages due for short-term revision that day but not ticked. */
  shortTermMissed: number[];
  /** True if long-term revision was due (something was in the loop) but nothing was completed. */
  longTermMissed: boolean;
  /** Pages whose short-term revision ended that day (the last of their days). */
  finishedShortTerm: number[];
}

export function portionDisplayName(portionId: string | undefined, customPortions: CustomPortion[]): string {
  if (portionId && isJuzPortionId(portionId)) return `Juz ${portionId.slice('juz-'.length)}`;
  return customPortions.find((portion) => portion.id === portionId)?.name ?? 'A deleted portion';
}

/**
 * The first day the app was in use: the earliest date in any record.
 * Days before it are never counted as missed.
 */
export function trackingStartDate(facts: Facts, otherDates: LocalDate[], today: LocalDate): LocalDate {
  const dates = [
    ...facts.memorisations.map((record) => record.date).filter((date): date is LocalDate => date !== null),
    ...facts.shortTermEvents.map((event) => event.date),
    ...facts.revisions.map((revision) => revision.date),
    ...facts.loopStarts.map((start) => start.date),
    ...otherDates,
  ];
  return dates.reduce((earliest, date) => (date < earliest ? date : earliest), today);
}

interface HistoryOptions {
  firstDate: LocalDate;
  lastDate: LocalDate;
  /** Days from today onwards are never "missed": there is still time. */
  today: LocalDate;
  trackingStart: LocalDate;
  shortTermDays: number;
  /** Only show pages in this juz (null shows everything). */
  juzFilter: number | null;
}

/** One entry per day that has anything to show, newest first. */
export function buildHistory(facts: Facts, options: HistoryOptions): HistoryDay[] {
  const { firstDate, lastDate, today, trackingStart, shortTermDays, juzFilter } = options;
  const inJuz = (page: number) => juzFilter === null || juzOfPage(page) === juzFilter;

  const shortTermPages = new Set([
    ...facts.memorisations.map((record) => record.page),
    ...facts.shortTermEvents.map((event) => event.page),
  ]);
  const periods = [...shortTermPages].filter(inJuz).flatMap((page) => shortTermPeriodsOf(page, facts, shortTermDays));

  const days: HistoryDay[] = [];
  for (const date of datesInRange(firstDate, lastDate).reverse()) {
    const revisionsToday = facts.revisions.filter((revision) => revision.date === date);
    const shortTermRevised = revisionsToday
      .filter((revision) => revision.kind === 'short-term')
      .flatMap((revision) => revision.pages.map((page) => ({ recordId: revision.id, page })))
      .filter((entry) => inJuz(entry.page));
    const revisedPagesToday = new Set(shortTermRevised.map((entry) => entry.page));

    const longTermToday = revisionsToday.filter((revision) => revision.kind === 'long-term');
    const longTermRevised = longTermToday
      .map((revision) => ({
        recordId: revision.id,
        portionName: portionDisplayName(revision.portionId, facts.customPortions),
        pages: revision.pages.filter(inJuz),
      }))
      .filter((entry) => entry.pages.length > 0);

    const canBeMissed = date < today && date >= trackingStart;
    const shortTermMissed = canBeMissed
      ? periods
          .filter((period) => period.startDate <= date && date <= period.endDate && !revisedPagesToday.has(period.page))
          .map((period) => period.page)
      : [];

    // Whether long-term was due depends on the whole loop, not one juz, so
    // it is only shown when History is not filtered.
    const longTermMissed =
      juzFilter === null &&
      canBeMissed &&
      longTermToday.length === 0 &&
      longTermPagesOn(date, facts, shortTermDays).length > 0;

    const day: HistoryDay = {
      date,
      memorised: facts.memorisations
        .filter((record) => record.date === date && inJuz(record.page))
        .map((record) => ({ recordId: record.id, page: record.page })),
      shortTermRevised,
      longTermRevised,
      shortTermMissed: [...new Set(shortTermMissed)].sort((a, b) => a - b),
      longTermMissed,
      finishedShortTerm: [...new Set(periods.filter((period) => period.endDate === date).map((p) => p.page))].sort(
        (a, b) => a - b,
      ),
    };

    const hasAnything =
      day.memorised.length + day.shortTermRevised.length + day.longTermRevised.length +
        day.shortTermMissed.length + day.finishedShortTerm.length > 0 || day.longTermMissed;
    if (hasAnything) days.push(day);
  }
  return days;
}

/** The window of days History shows at first, and how far "Show earlier" goes back each time. */
export const HISTORY_PAGE_DAYS = 30;

export function historyWindowStart(lastDate: LocalDate, windows: number): LocalDate {
  return addDays(lastDate, -(HISTORY_PAGE_DAYS * windows) + 1);
}
