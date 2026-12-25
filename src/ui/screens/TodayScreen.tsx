import type { StoredData } from '../../db/loadAll';
import { answeredOn } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { buildTodayView } from '../../logic/today';
import { displayDate } from '../displayDate';
import { LongTermSection } from '../components/LongTermSection';
import { MemorisationSection } from '../components/MemorisationSection';
import { ShortTermSection } from '../components/ShortTermSection';

interface Props {
  today: LocalDate;
  data: StoredData;
  onOpenSetup: () => void;
}

export function TodayScreen({ today, data, onOpenSetup }: Props) {
  const view = buildTodayView(today, data.facts, data.settings, answeredOn(today, data));

  return (
    <main className="screen">
      <header className="screen-header">
        <p className="muted">Today</p>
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
      <LongTermSection view={view} />

      {view.hasAnyMemorised && (
        <p className="footer-link">
          <button className="link" onClick={onOpenSetup}>
            Add pages I already know
          </button>
        </p>
      )}
    </main>
  );
}
