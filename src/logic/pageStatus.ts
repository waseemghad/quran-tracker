// Works out where each part of each page stands on a given date: not
// memorised, short-term or long-term. These functions never read the clock:
// the date is always passed in.

import { addDays, type LocalDate } from './dates';
import { cutPageAtEdges, joinParts, partCovers, type PagePart } from './parts';
import type { Facts, Memorisation, ShortTermEvent } from './types';

/** One stretch of daily short-term revision. Both dates are included. */
export interface ShortTermPeriod {
  startDate: LocalDate;
  endDate: LocalDate;
  /** The date of the fact that created this period (memorised, or manually added). */
  createdOn: LocalDate;
}

/**
 * A piece of a page with the same facts from top to bottom, so it always has
 * a single status. A page known as a whole is one piece; a page learned in
 * two halves is two.
 */
export interface Piece {
  part: PagePart;
  /** Null when only a short-term change is recorded for it, or nothing at all. */
  memorised: Memorisation | null;
  /** Every short-term period the piece has ever had, oldest first. */
  shortTermPeriods: ShortTermPeriod[];
}

export type Status =
  | { kind: 'not-memorised' }
  | { kind: 'short-term'; period: ShortTermPeriod | null }
  | { kind: 'long-term' };

export interface PartStatus {
  part: PagePart;
  status: Status;
}

interface FactsOnPage {
  memorisations: Memorisation[];
  events: ShortTermEvent[];
}

/** Sorts the facts by page once, so nothing has to search every record for every page. */
function groupFactsByPage(facts: Facts): Map<number, FactsOnPage> {
  const byPage = new Map<number, FactsOnPage>();
  const onPage = (page: number): FactsOnPage => {
    const existing = byPage.get(page);
    if (existing) return existing;
    const created: FactsOnPage = { memorisations: [], events: [] };
    byPage.set(page, created);
    return created;
  };
  for (const record of facts.memorisations) onPage(record.part.page).memorisations.push(record);
  for (const event of facts.shortTermEvents) onPage(event.part.page).events.push(event);
  return byPage;
}

/** Every piece of every page that has any facts, in page order. */
export function piecesOf(facts: Facts, shortTermDays: number): Piece[] {
  return [...groupFactsByPage(facts)]
    .sort(([pageA], [pageB]) => pageA - pageB)
    .flatMap(([page, factsOnPage]) => cutIntoPieces(page, factsOnPage, shortTermDays));
}

/**
 * The pieces of one page, including any part of it with no facts.
 * `alsoCutAt` adds more places to cut, for example where a revision ended.
 */
export function piecesOfPage(page: number, facts: Facts, shortTermDays: number, alsoCutAt: PagePart[] = []): Piece[] {
  const factsOnPage = {
    memorisations: facts.memorisations.filter((record) => record.part.page === page),
    events: facts.shortTermEvents.filter((event) => event.part.page === page),
  };
  return cutIntoPieces(page, factsOnPage, shortTermDays, alsoCutAt);
}

function cutIntoPieces(page: number, factsOnPage: FactsOnPage, shortTermDays: number, alsoCutAt: PagePart[] = []): Piece[] {
  const { memorisations, events } = factsOnPage;
  const edges = [...memorisations, ...events].map((record) => record.part);
  return cutPageAtEdges(page, [...edges, ...alsoCutAt]).map((part) => {
    const memorised = newestCovering(part, memorisations);
    const eventsHere = events.filter((event) => partCovers(event.part, part));
    return { part, memorised, shortTermPeriods: shortTermPeriods(memorised, eventsHere, shortTermDays) };
  });
}

/**
 * The memorisation that counts for a piece. The app never records the same
 * part twice, but two devices can each do so before they sync. Then the
 * newest change wins, the same rule as everywhere else.
 */
function newestCovering(part: PagePart, memorisations: Memorisation[]): Memorisation | null {
  let newest: Memorisation | null = null;
  for (const record of memorisations) {
    if (!partCovers(record.part, part)) continue;
    if (!newest || isNewer(record, newest)) newest = record;
  }
  return newest;
}

function isNewer(a: Memorisation, b: Memorisation): boolean {
  // The id settles an exact tie, so both devices always agree.
  return a.updatedAt !== b.updatedAt ? a.updatedAt > b.updatedAt : a.id > b.id;
}

/**
 * Something memorised is revised for `shortTermDays` days, starting the day
 * after. A manual "add" starts on its own date. A "remove" cuts short every
 * period that already existed on its date, so there is no more daily
 * revision from that date onwards.
 */
function shortTermPeriods(memorised: Memorisation | null, events: ShortTermEvent[], shortTermDays: number): ShortTermPeriod[] {
  const periods: ShortTermPeriod[] = [];

  if (memorised?.date) {
    periods.push({
      startDate: addDays(memorised.date, 1),
      endDate: addDays(memorised.date, shortTermDays),
      createdOn: memorised.date,
    });
  }

  for (const event of events.filter((e) => e.type === 'add')) {
    periods.push({
      startDate: event.date,
      endDate: addDays(event.date, shortTermDays - 1),
      createdOn: event.date,
    });
  }

  for (const removal of events.filter((e) => e.type === 'remove')) {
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

/** The period that has the piece revised on this date, if any. */
export function activeShortTermPeriod(piece: Piece, date: LocalDate): ShortTermPeriod | null {
  return piece.shortTermPeriods.find((period) => period.startDate <= date && date <= period.endDate) ?? null;
}

export function statusOn(piece: Piece, date: LocalDate): Status {
  const active = activeShortTermPeriod(piece, date);
  if (active) return { kind: 'short-term', period: active };

  // Something with no date (added in setup) counts as memorised on every date.
  const { memorised } = piece;
  if (!memorised || (memorised.date !== null && memorised.date > date)) return { kind: 'not-memorised' };

  // Memorised today: its daily revision starts tomorrow, but it is not yet
  // long-term either, so it counts as short-term with no period running.
  if (memorised.date === date && piece.shortTermPeriods.some((period) => period.createdOn === date)) {
    return { kind: 'short-term', period: null };
  }

  return { kind: 'long-term' };
}

/** How each part of a page stands, from top to bottom. Neighbours with the same status are joined. */
export function partStatusesOn(page: number, date: LocalDate, facts: Facts, shortTermDays: number): PartStatus[] {
  const statuses = piecesOfPage(page, facts, shortTermDays).map((piece) => ({
    part: piece.part,
    status: statusOn(piece, date),
  }));
  return joinNeighbours(statuses, (a, b) => isSameStatus(a.status, b.status));
}

export function isSameStatus(a: Status, b: Status): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind !== 'short-term' || b.kind !== 'short-term') return true;
  return a.period?.startDate === b.period?.startDate && a.period?.endDate === b.period?.endDate;
}

/**
 * Joins items for neighbouring parts of the same page when `isSame` says
 * there is nothing to tell them apart. Items must be in page order.
 */
export function joinNeighbours<Item extends { part: PagePart }>(items: Item[], isSame: (a: Item, b: Item) => boolean): Item[] {
  const joined: Item[] = [];
  for (const item of items) {
    const last = joined[joined.length - 1];
    const touches = last && last.part.page === item.part.page && last.part.end === item.part.start;
    if (touches && isSame(last, item)) {
      joined[joined.length - 1] = { ...last, part: { ...last.part, end: item.part.end } };
    } else {
      joined.push(item);
    }
  }
  return joined;
}

/** Everything in long-term revision on this date, in page order. */
export function longTermPartsOn(date: LocalDate, facts: Facts, shortTermDays: number): PagePart[] {
  const longTerm = piecesOf(facts, shortTermDays).filter((piece) => statusOn(piece, date).kind === 'long-term');
  return joinParts(longTerm.map((piece) => piece.part));
}
