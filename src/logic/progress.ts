// The Progress screen: how much is memorised, overall and per juz.

import type { LocalDate } from './dates';
import { piecesOf, statusOn, type Status } from './pageStatus';
import { totalPages, type PagePart } from './parts';
import type { Facts } from './types';
import { juzOfPage, pagesOfJuz, TOTAL_JUZ, TOTAL_PAGES } from '../quran/quran';

/** Counts are in pages and include part pages, so half a page counts as 0.5. */
export interface JuzProgress {
  juz: number;
  totalPages: number;
  memorised: number;
  shortTerm: number;
  longTerm: number;
}

export interface ProgressSummary {
  memorisedPages: number;
  totalPages: number;
  /** Rounded to one decimal place. */
  percent: number;
  juzs: JuzProgress[];
}

export function progressSummary(date: LocalDate, facts: Facts, shortTermDays: number): ProgressSummary {
  const partsByJuz = Array.from({ length: TOTAL_JUZ }, () => ({
    'short-term': [] as PagePart[],
    'long-term': [] as PagePart[],
    'not-memorised': [] as PagePart[],
  }) satisfies Record<Status['kind'], PagePart[]>);

  for (const piece of piecesOf(facts, shortTermDays)) {
    partsByJuz[juzOfPage(piece.part.page) - 1][statusOn(piece, date).kind].push(piece.part);
  }

  const juzs = partsByJuz.map((parts, index) => ({
    juz: index + 1,
    totalPages: pagesOfJuz(index + 1).length,
    memorised: totalPages([...parts['short-term'], ...parts['long-term']]),
    shortTerm: totalPages(parts['short-term']),
    longTerm: totalPages(parts['long-term']),
  }));

  const memorisedPages = totalPages(partsByJuz.flatMap((parts) => [...parts['short-term'], ...parts['long-term']]));
  return {
    memorisedPages,
    totalPages: TOTAL_PAGES,
    percent: Math.round((memorisedPages / TOTAL_PAGES) * 1000) / 10,
    juzs,
  };
}
