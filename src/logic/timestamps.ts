// The moments records were changed, written like "2026-03-12T08:00:00.000Z".
// They only ever decide which of two changes came last, never which day
// something belongs to (see dates.ts for that). Written this way, comparing
// them as text also puts them in order of time.

/** Checks something read from a file is a moment written exactly this way, so comparing it is safe. */
export function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}

/**
 * `now`, but always later than the change being replaced. The newest change
 * wins, so without this a device whose clock had once run fast could have its
 * next edit ignored.
 */
export function stampAfter(previous: string | undefined, now: string): string {
  if (!previous || now > previous) return now;
  return new Date(new Date(previous).getTime() + 1).toISOString();
}
