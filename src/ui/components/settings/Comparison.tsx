import type { LocalDate } from '../../../logic/dates';
import { countPages } from '../../../logic/format';
import { progressSummary } from '../../../logic/progress';
import { settingsFrom } from '../../../logic/settings';
import type { AllRecords } from '../../../logic/types';

interface Props {
  /** The other side, such as "In the file". */
  label: string;
  note: string;
  theirs: AllRecords;
  here: AllRecords;
  today: LocalDate;
}

/** How much is on each side, shown before the two are merged. */
export function Comparison({ label, note, theirs, here, today }: Props) {
  return (
    <dl className="compare">
      <div>
        <dt>{label}</dt>
        <dd>{countPages(pagesMemorised(theirs, today))}</dd>
        <dd className="muted small">{note}</dd>
      </div>
      <div>
        <dt>On this device</dt>
        <dd>{countPages(pagesMemorised(here, today))}</dd>
        <dd className="muted small">now</dd>
      </div>
    </dl>
  );
}

function pagesMemorised(records: AllRecords, today: LocalDate): number {
  return progressSummary(today, records, settingsFrom(records.settings).shortTermDays).memorisedPages;
}
