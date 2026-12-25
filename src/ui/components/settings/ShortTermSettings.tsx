import { useState } from 'react';
import { updateSettings } from '../../../db/settings';
import type { Settings } from '../../../logic/types';

const MIN_SHORT_TERM_DAYS = 1;
const MAX_SHORT_TERM_DAYS = 60;

export function ShortTermSettings({ settings }: { settings: Settings }) {
  const [days, setDays] = useState(String(settings.shortTermDays));
  const daysValid =
    Number.isInteger(Number(days)) && Number(days) >= MIN_SHORT_TERM_DAYS && Number(days) <= MAX_SHORT_TERM_DAYS;

  return (
    <section className="card">
      <h2>Short-term revision</h2>
      <p className="muted small">
        How many days a new page is revised daily before it moves to long-term revision. Changing this
        recalculates every page, including past ones.
      </p>
      <div className="form-row">
        <label>
          <span className="label">Days</span>
          <input
            type="number"
            inputMode="numeric"
            min={MIN_SHORT_TERM_DAYS}
            max={MAX_SHORT_TERM_DAYS}
            value={days}
            onChange={(event) => setDays(event.target.value)}
          />
        </label>
        <button
          className="secondary"
          disabled={!daysValid || Number(days) === settings.shortTermDays}
          onClick={() => updateSettings({ shortTermDays: Number(days) })}
        >
          Save
        </button>
      </div>
    </section>
  );
}
