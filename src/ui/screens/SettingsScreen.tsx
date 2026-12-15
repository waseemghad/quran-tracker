import { useState, type ChangeEvent } from 'react';
import { backupFileName, BackupError, createBackup, parseBackup, restoreBackup } from '../../db/backup';
import type { StoredData } from '../../db/loadAll';
import { updateSettings } from '../../db/settings';
import type { LocalDate } from '../../logic/dates';
import type { MemorisingDirection, Theme } from '../../logic/types';
import { TOTAL_PAGES } from '../../quran/quran';
import { displayDate } from '../displayDate';

const THEMES: { value: Theme; label: string }[] = [
  { value: 'system', label: 'Match this device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const MIN_SHORT_TERM_DAYS = 1;
const MAX_SHORT_TERM_DAYS = 60;

interface Props {
  today: LocalDate;
  data: StoredData;
  onOpenSetup: () => void;
}

export function SettingsScreen({ today, data, onOpenSetup }: Props) {
  const { settings } = data;
  const [days, setDays] = useState(String(settings.shortTermDays));
  const [message, setMessage] = useState('');
  const daysValid = Number.isInteger(Number(days)) && Number(days) >= MIN_SHORT_TERM_DAYS && Number(days) <= MAX_SHORT_TERM_DAYS;

  async function exportBackup() {
    const backup = await createBackup();
    const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = backupFileName(today);
    link.click();
    URL.revokeObjectURL(link.href);
    setMessage(`Saved ${link.download}. Keep it somewhere safe, such as your cloud storage.`);
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // so choosing the same file again still works
    if (!file) return;
    try {
      const backup = parseBackup(await file.text());
      const madeOn = displayDate(backup.exportedAt.slice(0, 10), false);
      const question = `Replace everything in the app with the backup from ${madeOn}? What is here now will be lost.`;
      if (!window.confirm(question)) return;
      await restoreBackup(backup);
      setMessage(`Restored the backup from ${madeOn}.`);
    } catch (error) {
      setMessage(error instanceof BackupError ? error.message : 'That file could not be read.');
    }
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Settings</h1>
      </header>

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

      <section className="card">
        <h2>Memorising direction</h2>
        <p className="muted small">Which way the suggested next page moves through the Quran.</p>
        <fieldset className="choice">
          <legend className="visually-hidden">Direction</legend>
          <label>
            <input
              type="radio"
              checked={settings.direction === 'forwards'}
              onChange={() => updateSettings({ direction: 'forwards' as MemorisingDirection })}
            />
            Forwards (towards page {TOTAL_PAGES})
          </label>
          <label>
            <input
              type="radio"
              checked={settings.direction === 'backwards'}
              onChange={() => updateSettings({ direction: 'backwards' as MemorisingDirection })}
            />
            Backwards (towards page 1)
          </label>
        </fieldset>
      </section>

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

      <section className="card">
        <h2>Pages I already know</h2>
        <p className="muted small">Add juz, surahs or pages straight to long-term revision, without a date.</p>
        <div className="buttons">
          <button className="secondary" onClick={onOpenSetup}>
            Add pages I already know
          </button>
        </div>
      </section>

      <section className="card">
        <h2>Backup</h2>
        <p className="muted small">
          Everything is stored only on this device. Save a backup file now and then, and use it to move to a new
          phone or laptop.
        </p>
        <div className="buttons">
          <button className="primary" onClick={exportBackup}>
            Save a backup file
          </button>
          <label className="file-button secondary">
            Restore from a backup
            <input type="file" accept="application/json,.json" onChange={importBackup} />
          </label>
        </div>
        {message && <p className="done-note">{message}</p>}
      </section>
    </main>
  );
}
