import { Fragment, useState } from 'react';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { formatPageCount, partHeading } from '../../logic/format';
import { pageDetailsOn } from '../../logic/pageDetails';
import { progressSummary, type JuzProgress } from '../../logic/progress';
import { pagesOfJuz, surahsOnPages } from '../../quran/quran';
import { PageDates } from '../components/PageDates';
import { SurahNames } from '../components/SurahNames';
import { useOpenPage } from '../openPage';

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
  const openPage = useOpenPage();
  const pages = pagesOfJuz(juz);

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onBack}>
          ← All juz
        </button>
        <h1>Juz {juz}</h1>
        <p className="muted small">
          <SurahNames numbers={surahsOnPages(pages)} />
        </p>
      </header>
      <section className="card">
        <ul className="plain-list">
          {pages.map((page) => {
            const { sections } = pageDetailsOn(page, today, data.facts, data.settings.shortTermDays);
            const learned = sections.filter((section) => section.status.kind !== 'not-memorised');
            const status = learned[0]?.status.kind ?? 'not-memorised';
            return (
              <li key={page}>
                <button className={`page-row status-${status}`} onClick={() => openPage(page)}>
                  <span className="page-title">Page {page}</span>
                  {learned.length === 0 && <span className="muted small">Not memorised</span>}
                  {learned.length > 0 &&
                    sections.map((section) => (
                      <Fragment key={section.part.start}>
                        {sections.length > 1 && <span className="small">{partHeading(section.part)}</span>}
                        {section.memorised ? (
                          <PageDates section={section} />
                        ) : (
                          <span className="muted small">Not memorised</span>
                        )}
                      </Fragment>
                    ))}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
