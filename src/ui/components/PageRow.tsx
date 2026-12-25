import type { LocalDate } from '../../logic/dates';
import { partHeading } from '../../logic/format';
import type { PageSection } from '../../logic/pageDetails';
import type { RunPage } from '../../logic/statusRuns';
import { briefDate } from '../displayDate';

/** A page in a juz, with its most useful dates in a line or two. Everything else is a tap away. */
export function PageRow({ page, today, onOpen }: { page: RunPage; today: LocalDate; onOpen: () => void }) {
  const inParts = page.details.sections.length > 1;
  return (
    <button className="page-row" onClick={onOpen}>
      {page.sections.map((section, index) => (
        <span key={section.part.start} className="page-line">
          <span className="line">
            {index === 0 && <span className="page-title">Page {page.details.page}</span>}
            {inParts && <span className="small">{partHeading(section.part)}</span>}
          </span>
          <Dates section={section} today={today} />
        </span>
      ))}
    </button>
  );
}

function Dates({ section, today }: { section: PageSection; today: LocalDate }) {
  const { memorised, shortTermEnd, lastRevised, status } = section;
  if (!memorised || (!memorised.date && !lastRevised)) return null;
  return (
    <span className="line small page-row-dates">
      {memorised.date && <span className="memorise job-ink">Memorised {briefDate(memorised.date, today)}</span>}
      {status.kind === 'short-term' && shortTermEnd && (
        <span className="job-ink">Ends {briefDate(shortTermEnd, today)}</span>
      )}
      {status.kind === 'long-term' && lastRevised && (
        <span className="job-ink">Revised {briefDate(lastRevised, today)}</span>
      )}
    </span>
  );
}
