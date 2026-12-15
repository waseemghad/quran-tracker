import { setShortTermRevised, tickAllShortTerm } from '../../db/actions';
import type { TodayView } from '../../logic/today';
import { getPage } from '../../quran/quran';
import { SurahNames } from './SurahNames';

export function ShortTermSection({ view }: { view: TodayView }) {
  const items = view.shortTerm;
  const notYetTicked = items.filter((item) => !item.revisedToday).map((item) => item.page);

  return (
    <section className="card">
      <h2>Short-term revision</h2>
      <p className={items.length === 0 ? 'muted' : 'summary'}>{view.shortTermSummary}</p>

      {items.length > 0 && (
        <>
          <ul className="tick-list">
            {items.map((item) => (
              <li key={item.page}>
                <label className={item.revisedToday ? 'tick-row ticked' : 'tick-row'}>
                  <input
                    type="checkbox"
                    checked={item.revisedToday}
                    onChange={(event) => setShortTermRevised(view.date, item.page, event.target.checked)}
                  />
                  <span className="tick-text">
                    <span className="page-title">
                      Page {item.page} <span className="muted">· Juz {getPage(item.page).juz}</span>
                    </span>
                    <span className="muted small">
                      <SurahNames numbers={getPage(item.page).surahs} />
                    </span>
                  </span>
                  <span className="progress-tag">
                    day {item.dayNumber} of {item.totalDays}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {notYetTicked.length > 1 && (
            <div className="buttons">
              <button className="secondary" onClick={() => tickAllShortTerm(view.date, notYetTicked)}>
                Tick all
              </button>
            </div>
          )}
          {notYetTicked.length === 0 && <p className="done-note">All done for today.</p>}
        </>
      )}
    </section>
  );
}
