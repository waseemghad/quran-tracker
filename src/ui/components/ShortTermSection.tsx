import { setShortTermRevised } from '../../db/actions';
import { describeParts } from '../../logic/format';
import { describeDays, partsDue } from '../../logic/shortTerm';
import type { TodayView } from '../../logic/today';
import { getPage } from '../../quran/quran';
import { SurahNames } from './SurahNames';

export function ShortTermSection({ view }: { view: TodayView }) {
  const items = view.shortTerm;
  const notYetTicked = items.filter((item) => !item.revisedToday);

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
                    onChange={(event) => setShortTermRevised(view.date, partsDue(item), event.target.checked)}
                  />
                  <span className="tick-text">
                    <span className="page-title">
                      {describeParts(partsDue(item))} <span className="muted">· Juz {getPage(item.page).juz}</span>
                    </span>
                    <span className="muted small">
                      <SurahNames numbers={getPage(item.page).surahs} />
                    </span>
                    {/* Two parts on different days are too long to fit beside the page. */}
                    {item.parts.length > 1 && <span className="progress-tag">{describeDays(item)}</span>}
                  </span>
                  {item.parts.length === 1 && <span className="progress-tag">{describeDays(item)}</span>}
                </label>
              </li>
            ))}
          </ul>
          {notYetTicked.length > 1 && (
            <div className="buttons">
              <button className="secondary" onClick={() => setShortTermRevised(view.date, notYetTicked.flatMap(partsDue), true)}>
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
