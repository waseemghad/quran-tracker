// The Progress screen: how much is memorised, overall and per juz.

import type { LocalDate } from './dates';
import { pageStatusOn, type PageStatus } from './pageStatus';
import type { Facts } from './types';
import { pagesOfJuz, TOTAL_JUZ, TOTAL_PAGES } from '../quran/quran';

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
  const juzs: JuzProgress[] = [];
  for (let juz = 1; juz <= TOTAL_JUZ; juz++) {
    const statuses: PageStatus['kind'][] = pagesOfJuz(juz).map(
      (page) => pageStatusOn(page, date, facts, shortTermDays).kind,
    );
    const shortTerm = statuses.filter((kind) => kind === 'short-term').length;
    const longTerm = statuses.filter((kind) => kind === 'long-term').length;
    juzs.push({ juz, totalPages: statuses.length, memorised: shortTerm + longTerm, shortTerm, longTerm });
  }

  const memorisedPages = juzs.reduce((sum, juz) => sum + juz.memorised, 0);
  return {
    memorisedPages,
    totalPages: TOTAL_PAGES,
    percent: Math.round((memorisedPages / TOTAL_PAGES) * 1000) / 10,
    juzs,
  };
}
