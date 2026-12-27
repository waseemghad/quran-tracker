import { breakWeekdaysOn, MOST_BREAK_DAYS } from '../../logic/breakDays';
import type { LocalDate } from '../../logic/dates';
import { db } from '../database';
import { change, saveRecord } from '../records';

/** Makes a weekday a break day, or a normal day again, from `date` on. Earlier days stay as they were. */
export async function setBreakDay(date: LocalDate, weekday: number, isBreak: boolean): Promise<void> {
  await change(async () => {
    const others = breakWeekdaysOn(date, await db.breakDays.toArray()).filter((other) => other !== weekday);
    const weekdays = isBreak ? [...others, weekday].sort() : others;
    if (weekdays.length > MOST_BREAK_DAYS) return;
    await saveRecord('breakDays', { id: date, date, weekdays });
  });
}
