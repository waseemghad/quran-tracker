import { setBreakDay } from '../../db/actions';
import { breakWeekdaysOn, MOST_BREAK_DAYS } from '../../logic/breakDays';
import type { LocalDate } from '../../logic/dates';
import type { BreakDayChange } from '../../logic/types';
import { weekdayName } from '../displayDate';

/** Monday first, as in a British calendar. 0 is Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];

interface Props {
  today: LocalDate;
  changes: BreakDayChange[] | undefined;
  onClose: () => void;
}

/** Choose the weekdays without long-term revision. Each tick is saved straight away. */
export function BreakDaysScreen({ today, changes, onClose }: Props) {
  const chosen = breakWeekdaysOn(today, changes);
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onClose}>
          ← Portions
        </button>
        <h1>Break days</h1>
        <p className="muted">Days without long-term revision. Everything else carries on.</p>
      </header>

      <section className="card">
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
    </main>
  );
}
