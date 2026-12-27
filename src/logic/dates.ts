// Dates are stored as local calendar dates ("YYYY-MM-DD") rather than
// timestamps, so a time zone or clock change can never move a record to a
// different day. All arithmetic below works on the calendar date alone.

/** A calendar date written as "YYYY-MM-DD". */
export type LocalDate = string;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function isLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  return formatUtcDate(parseAsUtc(value)) === value; // rejects e.g. 2026-02-30
}

/** Today's date on this device, in its own time zone. */
export function localDateOf(moment: Date): LocalDate {
  const year = moment.getFullYear();
  const month = String(moment.getMonth() + 1).padStart(2, '0');
  const day = String(moment.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Doing the arithmetic in UTC means there are no daylight-saving jumps,
// so adding one day always moves exactly one calendar day.
function parseAsUtc(date: LocalDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDate(moment: Date): LocalDate {
  return moment.toISOString().slice(0, 10);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return formatUtcDate(new Date(parseAsUtc(date).getTime() + days * MILLISECONDS_PER_DAY));
}

/** 0 is Sunday, 6 is Saturday. */
export function weekdayOf(date: LocalDate): number {
  return parseAsUtc(date).getUTCDay();
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((parseAsUtc(to).getTime() - parseAsUtc(from).getTime()) / MILLISECONDS_PER_DAY);
}

/** Every date from `first` to `last`, both included. */
export function datesInRange(first: LocalDate, last: LocalDate): LocalDate[] {
  const dates: LocalDate[] = [];
  for (let date = first; date <= last; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
}
