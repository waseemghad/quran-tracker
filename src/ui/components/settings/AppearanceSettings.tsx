import { updateSettings } from '../../../db/settings';
import type { Settings, Theme } from '../../../logic/types';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Match this device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export function AppearanceSettings({ settings }: { settings: Settings }) {
  return (
    <section className="card">
      <h2>Appearance</h2>
      <fieldset className="choice">
        <legend className="visually-hidden">Colours</legend>
        {THEMES.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              checked={settings.theme === option.value}
              onChange={() => updateSettings({ theme: option.value })}
            />
            {option.label}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
