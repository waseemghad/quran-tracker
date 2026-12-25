import type { LocalDate } from '../../logic/dates';
import type { PageSection } from '../../logic/pageDetails';
import type { Status } from '../../logic/pageStatus';
import { displayDate } from '../displayDate';

const NOT_RECORDED = 'Not recorded';

const shortDate = (date: LocalDate) => displayDate(date, false);

function statusLabel(status: Status): string {
  if (status.kind === 'not-memorised') return 'Not memorised';
  if (status.kind === 'long-term') return 'Long-term revision';
  if (status.period === null) return 'Short-term revision (starts tomorrow)';
  return 'Short-term revision';
}

/** The status and dates of a page, or of a part of it. The same in Progress and History. */
export function PageDates({ section }: { section: PageSection }) {
  const { memorised, shortTermEnd, lastRevised } = section;
  const neverHadShortTerm = memorised && shortTermEnd === null;
  // Something added without a date and never revised has nothing recorded at
  // all, so its whole row is greyed and the pages with real dates stand out.
  const nothingRecorded = memorised?.date === null && !lastRevised;
  return (
    <dl className={nothingRecorded ? 'dates nothing-recorded' : 'dates'}>
      <dt>Status</dt>
      <dd>{statusLabel(section.status)}</dd>
      <dt>Memorised</dt>
      <DateValue text={!memorised ? '—' : memorised.date ? shortDate(memorised.date) : NOT_RECORDED} />
      <dt>{section.shortTermEndIsFuture ? 'Short-term ends' : 'Short-term ended'}</dt>
      <DateValue text={shortTermEnd ? shortDate(shortTermEnd) : neverHadShortTerm ? NOT_RECORDED : '—'} />
      <dt>Last revised</dt>
      <DateValue text={lastRevised ? shortDate(lastRevised) : lastRevisedFallback(section)} />
    </dl>
  );
}

// Pages added in setup have no history, so their dates are "not recorded";
// something with a date that has simply not been revised yet says "not yet".
function lastRevisedFallback({ memorised }: PageSection): string {
  if (!memorised) return '—';
  return memorised.date === null ? NOT_RECORDED : 'Not yet';
}

/** A date row's value; "Not recorded" is greyed so the real dates stand out. */
function DateValue({ text }: { text: string }) {
  return <dd className={text === NOT_RECORDED ? 'not-recorded' : undefined}>{text}</dd>;
}
