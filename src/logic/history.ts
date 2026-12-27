// The History screen: what happened on each day, worked out from the facts.
// "Missed" is never stored; it is the absence of a revision on a day one was due.

import { isBreakDay } from './breakDays';
import { addDays, datesInRange, type LocalDate } from './dates';
import { activeShortTermPeriod, piecesOf, statusOn } from './pageStatus';
import { joinParts, subtractParts, type PagePart } from './parts';
import { isJuzPortionId } from './portions';
import { shortTermRevisedOn } from './shortTerm';
import type { CustomPortion, Facts } from './types';
import { juzOfPage } from '../quran/quran';

export interface LongTermEntry {
  recordId: string;
  portionName: string;
  parts: PagePart[];
}

export interface HistoryDay {
  date: LocalDate;
  memorised: PagePart[];
  shortTermRevised: PagePart[];
  longTermRevised: LongTermEntry[];
  /** Due for short-term revision that day but not ticked. */
  shortTermMissed: PagePart[];
  /** True if long-term revision was due (something was in the loop) but nothing was completed. */
  longTermMissed: boolean;
  /** The same, but on a break day, so nothing was missed. */
  longTermBreak: boolean;
  /** What finished short-term revision that day (the last of its days). */
  finishedShortTerm: PagePart[];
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
  const inJuz = (part: PagePart) => juzFilter === null || juzOfPage(part.page) === juzFilter;

  const allPieces = piecesOf(facts, shortTermDays);
  const pieces = allPieces.filter((piece) => inJuz(piece.part));

  const days: HistoryDay[] = [];
  for (const date of datesInRange(firstDate, lastDate).reverse()) {
    const shortTermRevised = joinParts(shortTermRevisedOn(date, facts)).filter(inJuz);

    const longTermToday = facts.revisions.filter((revision) => revision.date === date && revision.kind === 'long-term');
    const longTermRevised = longTermToday
      .map((revision) => ({
        recordId: revision.id,
        portionName: portionDisplayName(revision.portionId, facts.customPortions),
        parts: revision.parts.filter(inJuz),
      }))
      .filter((entry) => entry.parts.length > 0);

    const canBeMissed = date < today && date >= trackingStart;
    const shortTermDue = pieces.filter((piece) => activeShortTermPeriod(piece, date)).map((piece) => piece.part);
    const shortTermMissed = canBeMissed ? subtractParts(shortTermDue, shortTermRevised) : [];

    // Whether long-term was due depends on the whole loop, not one juz, so
    // it is only shown when History is not filtered.
    const longTermWaiting =
      juzFilter === null &&
      date >= trackingStart &&
      longTermToday.length === 0 &&
      allPieces.some((piece) => statusOn(piece, date).kind === 'long-term');
    const breakDay = isBreakDay(date, facts.breakDays);

    const day: HistoryDay = {
      date,
      memorised: joinParts(pieces.filter((piece) => piece.memorised?.date === date).map((piece) => piece.part)),
      shortTermRevised,
      longTermRevised,
      shortTermMissed,
      longTermMissed: longTermWaiting && canBeMissed && !breakDay,
      longTermBreak: longTermWaiting && breakDay,
      finishedShortTerm: joinParts(
        pieces.filter((piece) => piece.shortTermPeriods.some((period) => period.endDate === date)).map((piece) => piece.part),
      ),
    };

    const hasAnything =
      day.memorised.length + day.shortTermRevised.length + day.longTermRevised.length +
        day.shortTermMissed.length + day.finishedShortTerm.length > 0 || day.longTermMissed || day.longTermBreak;
    if (hasAnything) days.push(day);
  }
  return days;
}

/** The window of days History shows at first, and how far "Show earlier" goes back each time. */
export const HISTORY_PAGE_DAYS = 30;

export function historyWindowStart(lastDate: LocalDate, windows: number): LocalDate {
  return addDays(lastDate, -(HISTORY_PAGE_DAYS * windows) + 1);
}
