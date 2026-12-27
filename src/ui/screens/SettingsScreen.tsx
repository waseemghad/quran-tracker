import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { AppearanceSettings } from '../components/settings/AppearanceSettings';
import { DirectionSettings } from '../components/settings/DirectionSettings';
import { SaveSettings } from '../components/settings/SaveSettings';
import { ShortTermSettings } from '../components/settings/ShortTermSettings';
import type { SaveProgress } from '../useSaveProgress';

interface Props {
  today: LocalDate;
  data: StoredData;
  progress: SaveProgress;
  onOpenSetup: () => void;
}

/** One card per setting. Each card looks after itself in components/settings. */
export function SettingsScreen({ today, data, progress, onOpenSetup }: Props) {
  const { settings } = data;
  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Settings</h1>
      </header>

      <AppearanceSettings settings={settings} />
      <DirectionSettings settings={settings} />
      <ShortTermSettings settings={settings} />

      <section className="card">
        <h2>Pages I already know</h2>
        <p className="muted small">Add juz, surahs or pages straight to long-term revision, without a date.</p>
        <div className="buttons">
          <button className="secondary" onClick={onOpenSetup}>
            Add pages I already know
          </button>
        </div>
      </section>

      <SaveSettings today={today} progress={progress} />
    </main>
  );
}
