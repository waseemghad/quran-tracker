import { updateSettings } from '../../../db/settings';
import type { Settings } from '../../../logic/types';
import { TOTAL_PAGES } from '../../../quran/quran';

export function DirectionSettings({ settings }: { settings: Settings }) {
  return (
    <section className="card">
      <h2>Memorising direction</h2>
      <p className="muted small">Which way the suggested next page moves through the Quran.</p>
      <fieldset className="choice">
        <legend className="visually-hidden">Direction</legend>
        <label>
          <input
            type="radio"
            checked={settings.direction === 'forwards'}
            onChange={() => updateSettings({ direction: 'forwards' })}
          />
          Forwards (towards page {TOTAL_PAGES})
        </label>
        <label>
          <input
            type="radio"
            checked={settings.direction === 'backwards'}
            onChange={() => updateSettings({ direction: 'backwards' })}
          />
          Backwards (towards page 1)
        </label>
      </fieldset>
    </section>
  );
}
