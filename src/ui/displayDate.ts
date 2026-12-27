import { daysBetween, weekdayOf, type LocalDate } from '../logic/dates';

/** "Tuesday 15 December 2026", from a stored "2026-12-15". */
export function displayDate(date: LocalDate, withWeekday = true): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: withWeekday ? 'long' : undefined,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, day));
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function weekdayName(weekday: number): string {
  return WEEKDAYS[weekday];
}

/** "tomorrow", or "on Monday" for a day later in the coming week. */
export function dayAhead(date: LocalDate, today: LocalDate): string {
  return daysBetween(today, date) === 1 ? 'tomorrow' : `on ${weekdayName(weekdayOf(date))}`;
}

/** "16 Dec", with the year only when it is six months away or more. */
export function briefDate(date: LocalDate, today: LocalDate): string {
  const [year, month, day] = date.split('-').map(Number);
  const nearby = Math.abs(daysBetween(today, date)) < 180;
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: nearby ? undefined : 'numeric',
  });
}
