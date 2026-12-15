// Everything the Today screen shows, worked out in one place from the facts
// and today's date. Keeping it here (not in the screen) means it can be tested.

import type { LocalDate } from './dates';
import { loopStateOn, type LoopState } from './loop';
import { nextPageToMemorise } from './nextPage';
import { longTermPagesOn } from './pageStatus';
import { buildAllPortions, buildLoopPortions, type Portion } from './portions';
import { describeShortTerm, shortTermDueOn, type ShortTermItem } from './shortTerm';
import type { Facts, Settings } from './types';

export interface TodayView {
  date: LocalDate;
  askDailyQuestion: boolean;
  nextPage: number | null;
  memorisedToday: number[];
  hasAnyMemorised: boolean;
  shortTerm: ShortTermItem[];
  shortTermSummary: string;
  loop: LoopState | null;
  /** The loop's portions in order, for choosing a swap. */
  loopPortions: Portion[];
}

export function buildTodayView(date: LocalDate, facts: Facts, settings: Settings, answeredToday: boolean): TodayView {
  const shortTerm = shortTermDueOn(date, facts, settings.shortTermDays);
  const longTermPages = longTermPagesOn(date, facts, settings.shortTermDays);
  const allPortions = buildAllPortions(longTermPages, facts.customPortions, settings.portionOrder);
  const loopPortions = buildLoopPortions(longTermPages, facts.customPortions, settings.portionOrder);

  return {
    date,
    askDailyQuestion: !answeredToday,
    nextPage: nextPageToMemorise(facts, settings),
    memorisedToday: facts.memorisations
      .filter((record) => record.date === date)
      .map((record) => record.page)
      .sort((a, b) => a - b),
    hasAnyMemorised: facts.memorisations.length > 0,
    shortTerm,
    shortTermSummary: describeShortTerm(shortTerm),
    loop: loopStateOn(date, facts, loopPortions, allPortions),
    loopPortions,
  };
}
