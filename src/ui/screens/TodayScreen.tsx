import type { StoredData } from '../../db/loadAll';
import { answeredOn } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { buildTodayView } from '../../logic/today';
import { displayDate } from '../displayDate';
import { LongTermSection } from '../components/LongTermSection';
import { MemorisationSection } from '../components/MemorisationSection';
import { SaveProgressButton } from '../components/SaveProgressButton';
import { ShortTermSection } from '../components/ShortTermSection';
import type { CloudSync } from '../useCloudSync';
import type { SaveProgress } from '../useSaveProgress';

interface Props {
  today: LocalDate;
  data: StoredData;
  progress: SaveProgress;
  sync: CloudSync;
  onOpenSetup: () => void;
}

export function TodayScreen({ today, data, progress, sync, onOpenSetup }: Props) {
  const view = buildTodayView(today, data.facts, data.settings, answeredOn(today, data));

  return (
    <main className="screen">
      <header className="screen-header today-header">
        <h1>{displayDate(today)}</h1>
      </header>

      {!view.hasAnyMemorised && (
        <section className="card welcome">
          <p>Already know some of the Quran? Add those pages first, and they go straight into long-term revision.</p>
          <button className="primary" onClick={onOpenSetup}>
            Add pages I already know
          </button>
        </section>
      )}

      <MemorisationSection
        view={view}
        settings={data.settings}
        learned={data.facts.memorisations.map((record) => record.part)}
      />
      <ShortTermSection view={view} />
      <LongTermSection key={today} view={view} />

      <footer className="today-footer">
        <SaveProgressButton progress={progress} look="secondary" />
        {view.hasAnyMemorised && (
          <button className="link" onClick={onOpenSetup}>
            Add pages I already know
          </button>
        )}
        {progress.message && (
          <p className="muted" role="status">
            {progress.message}
          </p>
        )}
        {sync.message && <p className="muted">{sync.message}</p>}
      </footer>
    </main>
  );
}
