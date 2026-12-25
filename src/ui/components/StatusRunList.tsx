import type { LocalDate } from '../../logic/dates';
import type { StatusRun } from '../../logic/statusRuns';
import { useOpenPage } from '../openPage';
import { PageRow } from './PageRow';

const STATUS_NAMES = { 'not-memorised': 'Not memorised', 'short-term': 'Short-term', 'long-term': 'Long-term' };

/** Neighbouring pages joined by a line in their status's colour, with the status named once. */
export function StatusRunList({ run, today }: { run: StatusRun; today: LocalDate }) {
  const openPage = useOpenPage();
  return (
    <section className={`run ${run.kind}`}>
      <h2 className="run-heading">
        <span className="job-label">{STATUS_NAMES[run.kind]}</span>
      </h2>
      <ul className="plain-list">
        {run.pages.map((page) => (
          <li key={page.details.page}>
            <PageRow page={page} today={today} onOpen={() => openPage(page.details.page)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
