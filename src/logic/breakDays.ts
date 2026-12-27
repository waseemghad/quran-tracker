// Break days: weekdays with no long-term revision. They only change what is
// shown and what counts as missed. The loop never looks at them: it waits for
// the next portion to be completed, on whatever day that is.

import { addDays, weekdayOf, type LocalDate } from './dates';
import type { BreakDayChange } from './types';

/** Never all seven, so there is always a day for revising. */
export const MOST_BREAK_DAYS = 6;

/** The weekdays that were break days on this date, from the latest change up to then. */
export function breakWeekdaysOn(date: LocalDate, changes: BreakDayChange[] = []): number[] {
  const upToThen = changes.filter((change) => change.date <= date);
  if (upToThen.length === 0) return [];
  return upToThen.reduce((latest, change) => (change.date > latest.date ? change : latest)).weekdays;
}

export function isBreakDay(date: LocalDate, changes: BreakDayChange[] | undefined): boolean {
  return breakWeekdaysOn(date, changes).includes(weekdayOf(date));
}

/** The first day after this one that is not a break day. */
export function nextRevisionDay(date: LocalDate, changes: BreakDayChange[] | undefined): LocalDate {
  let next = addDays(date, 1);
  while (isBreakDay(next, changes)) next = addDays(next, 1);
  return next;
}
