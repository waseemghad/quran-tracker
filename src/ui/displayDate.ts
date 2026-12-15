import type { LocalDate } from '../logic/dates';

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
