import { setBreakDay } from '../../../db/actions';
import { breakWeekdaysOn, MOST_BREAK_DAYS } from '../../../logic/breakDays';
import type { LocalDate } from '../../../logic/dates';
import type { BreakDayChange } from '../../../logic/types';
import { weekdayName } from '../../displayDate';

/** Monday first, as in a British calendar. 0 is Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

export function BreakDaySettings({ today, changes }: { today: LocalDate; changes: BreakDayChange[] | undefined }) {
  const chosen = breakWeekdaysOn(today, changes);
  return (
    <section className="card">
      <h2>Break days</h2>
      <p className="muted small">Days without long-term revision. Everything else carries on.</p>
      <fieldset className="choice weekdays">
        <legend className="visually-hidden">Break days</legend>
        {WEEK.map((weekday) => {
          const isChosen = chosen.includes(weekday);
          return (
            <label key={weekday}>
              <input
                type="checkbox"
                checked={isChosen}
                disabled={!isChosen && chosen.length >= MOST_BREAK_DAYS}
                onChange={(event) => setBreakDay(today, weekday, event.target.checked)}
              />
              {weekdayName(weekday)}
            </label>
          );
        })}
      </fieldset>
    </section>
  );
}
