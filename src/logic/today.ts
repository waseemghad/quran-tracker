// Everything the Today screen shows, worked out in one place from the facts
// and today's date. Keeping it here (not in the screen) means it can be tested.

import { isBreakDay, nextRevisionDay } from './breakDays';
import type { LocalDate } from './dates';
import { loopStateOn, type LoopState } from './loop';
import { nextPartToMemorise } from './nextPage';
import { longTermPartsOn, piecesOf } from './pageStatus';
import { joinParts, type PagePart } from './parts';
import { buildAllPortions, buildLoopPortions, type Portion } from './portions';
import { describeShortTerm, shortTermDueOn, type ShortTermItem } from './shortTerm';
import type { Facts, Settings } from './types';

export interface TodayView {
  date: LocalDate;
  askDailyQuestion: boolean;
  /** The next part to memorise: a whole page, or the rest of one already started. */
  nextPart: PagePart | null;
  memorisedToday: PagePart[];
  hasAnyMemorised: boolean;
  shortTerm: ShortTermItem[];
  shortTermSummary: string;
  loop: LoopState | null;
  /** No long-term revision today, unless I choose to. */
  isBreakDay: boolean;
  /** The next day after today that is not a break day. */
  nextRevisionDay: LocalDate;
  /** The loop's portions in order, for choosing a swap. */
  loopPortions: Portion[];
}

export function buildTodayView(date: LocalDate, facts: Facts, settings: Settings, answeredToday: boolean): TodayView {
  const shortTerm = shortTermDueOn(date, facts, settings.shortTermDays);
  const longTermParts = longTermPartsOn(date, facts, settings.shortTermDays);
  const allPortions = buildAllPortions(longTermParts, facts.customPortions, settings.portionOrder);
  const loopPortions = buildLoopPortions(longTermParts, facts.customPortions, settings.portionOrder);

  return {
    date,
    askDailyQuestion: !answeredToday,
    nextPart: nextPartToMemorise(facts, settings),
    memorisedToday: joinParts(
      piecesOf(facts, settings.shortTermDays)
        .filter((piece) => piece.memorised?.date === date)
        .map((piece) => piece.part),
    ),
    hasAnyMemorised: facts.memorisations.length > 0,
    shortTerm,
    shortTermSummary: describeShortTerm(shortTerm),
    loop: loopStateOn(date, facts, loopPortions, allPortions),
    isBreakDay: isBreakDay(date, facts.breakDays),
    nextRevisionDay: nextRevisionDay(date, facts.breakDays),
    loopPortions,
  };
}
