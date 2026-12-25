import { useState } from 'react';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { formatPageCount } from '../../logic/format';
import { pageDetailsOn } from '../../logic/pageDetails';
import { progressSummary, type JuzProgress } from '../../logic/progress';
import { statusRuns } from '../../logic/statusRuns';
import { pagesOfJuz, surahsOnPages } from '../../quran/quran';
import { PortionSurahs } from '../components/PortionSurahs';
import { StatusRunList } from '../components/StatusRunList';

interface Props {
  today: LocalDate;
  data: StoredData;
}

export function ProgressScreen({ today, data }: Props) {
  const [openJuz, setOpenJuz] = useState<number | null>(null);
  const summary = progressSummary(today, data.facts, data.settings.shortTermDays);

  if (openJuz !== null) {
    return <JuzPages juz={openJuz} today={today} data={data} onBack={() => setOpenJuz(null)} />;
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Progress</h1>
        <p className="big-number">
          {formatPageCount(summary.memorisedPages)} <span className="muted">of {summary.totalPages} pages</span>
        </p>
        <p className="muted">{summary.percent}% memorised</p>
      </header>

      <section className="card">
        <ul className="plain-list">
          {summary.juzs.map((juz) => (
            <li key={juz.juz}>
              <button className="juz-row" onClick={() => setOpenJuz(juz.juz)}>
                <span className="juz-row-name">Juz {juz.juz}</span>
                <JuzBar juz={juz} />
                <span className="muted small juz-row-count">
                  {formatPageCount(juz.memorised)}/{juz.totalPages}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <p className="muted small legend">
        <span className="swatch long-term" /> Long-term <span className="swatch short-term" /> Short-term
      </p>
    </main>
  );
}

/** A thin bar showing the share of the juz in long-term and short-term revision. */
function JuzBar({ juz }: { juz: JuzProgress }) {
  const percent = (count: number) => `${(count / juz.totalPages) * 100}%`;
  return (
    <span className="bar" aria-hidden="true">
      <span className="bar-part long-term" style={{ width: percent(juz.longTerm) }} />
      <span className="bar-part short-term" style={{ width: percent(juz.shortTerm) }} />
    </span>
  );
}

function JuzPages({ juz, today, data, onBack }: { juz: number; today: LocalDate; data: StoredData; onBack: () => void }) {
  const pages = pagesOfJuz(juz);
  const runs = statusRuns(pages.map((page) => pageDetailsOn(page, today, data.facts, data.settings.shortTermDays)));

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onBack}>
          ← All juz
        </button>
        <h1>Juz {juz}</h1>
        <PortionSurahs surahs={surahsOnPages(pages)} />
      </header>
      <section className="card page-list">
        {runs.map((run) => (
          <StatusRunList key={run.pages[0].details.page + run.kind} run={run} today={today} />
        ))}
      </section>
    </main>
  );
}
