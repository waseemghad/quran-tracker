import { setShortTermRevised } from '../../db/actions';
import { countPages, describeParts } from '../../logic/format';
import { describeDays, partsDue } from '../../logic/shortTerm';
import type { TodayView } from '../../logic/today';
import { getPage } from '../../quran/quran';
import { JobCard } from './JobCard';
import { SurahNames } from './SurahNames';

export function ShortTermSection({ view }: { view: TodayView }) {
  const items = view.shortTerm;
  const notYetTicked = items.filter((item) => !item.revisedToday);

  if (items.length === 0) {
    return (
      <JobCard job="short-term" title="Short-term revision">
        <p className="muted">{view.shortTermSummary}</p>
      </JobCard>
    );
  }

  return (
    <JobCard
      job="short-term"
      title="Short-term revision"
      finished={notYetTicked.length === 0 ? countPages(items.length) : null}
      aside={
        notYetTicked.length > 1 && (
          <button className="compact" onClick={() => setShortTermRevised(view.date, notYetTicked.flatMap(partsDue), true)}>
            Tick all
          </button>
        )
      }
    >
      <p className="summary small">{view.shortTermSummary}</p>
      <ul className="tick-list">
        {items.map((item) => (
          <li key={item.page}>
            <label className={item.revisedToday ? 'tick-row ticked' : 'tick-row'}>
              <input
                type="checkbox"
                checked={item.revisedToday}
                onChange={(event) => setShortTermRevised(view.date, partsDue(item), event.target.checked)}
              />
              <span className="tick-text title-and-tiles">
                <span>
                  <span className="page-title">{describeParts(partsDue(item))}</span>
                  <span className="progress-tag">
                    Juz {getPage(item.page).juz} · {describeDays(item)}
                  </span>
                </span>
                <SurahNames numbers={getPage(item.page).surahs} />
              </span>
            </label>
          </li>
        ))}
      </ul>
    </JobCard>
  );
}
