import { useState } from 'react';
import {
  addMemorisation,
  addShortTermChange,
  changeMemorisation,
  deleteMemorisation,
  deleteShortTermChange,
} from '../../db/actions';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { pageDetailsOn, type PageDetails } from '../../logic/pageDetails';
import { getPage } from '../../quran/quran';
import { displayDate } from '../displayDate';
import { DateInput } from './DateInput';
import { Sheet } from './Sheet';
import { SurahNames } from './SurahNames';

interface Props {
  page: number;
  today: LocalDate;
  data: StoredData;
  onClose: () => void;
}

const shortDate = (date: LocalDate) => displayDate(date, false);

/** A page's dates (the same in Progress and History) and the ways to correct them. */
export function PageSheet({ page, today, data, onClose }: Props) {
  const details = pageDetailsOn(page, today, data.facts, data.settings.shortTermDays);
  const info = getPage(page);

  return (
    <Sheet title={`Page ${page}`} onClose={onClose}>
      <p className="muted">
        Juz {info.juz} · <SurahNames numbers={info.surahs} />
      </p>
      <PageDates details={details} />
      <MemorisationEditor details={details} today={today} />
      {details.memorisation && (
        <ShortTermEditor details={details} today={today} shortTermDays={data.settings.shortTermDays} />
      )}
    </Sheet>
  );
}

export function statusLabel(details: PageDetails): string {
  const status = details.status;
  if (status.kind === 'not-memorised') return 'Not memorised';
  if (status.kind === 'long-term') return 'Long-term revision';
  if (status.period === null) return 'Short-term revision (starts tomorrow)';
  return 'Short-term revision';
}

export function PageDates({ details }: { details: PageDetails }) {
  const memorised = details.memorisation;
  const neverHadShortTerm = memorised && details.shortTermEnd === null;
  // A page added without a date and never revised has nothing recorded at
  // all, so its whole row is greyed and the pages with real dates stand out.
  const nothingRecorded = memorised?.date === null && !details.lastRevised;
  return (
    <dl className={nothingRecorded ? 'dates nothing-recorded' : 'dates'}>
      <dt>Status</dt>
      <dd>{statusLabel(details)}</dd>
      <dt>Memorised</dt>
      <DateValue text={!memorised ? '—' : memorised.date ? shortDate(memorised.date) : NOT_RECORDED} />
      <dt>{details.shortTermEndIsFuture ? 'Short-term ends' : 'Short-term ended'}</dt>
      <DateValue text={details.shortTermEnd ? shortDate(details.shortTermEnd) : neverHadShortTerm ? NOT_RECORDED : '—'} />
      <dt>Last revised</dt>
      <DateValue text={details.lastRevised ? shortDate(details.lastRevised) : lastRevisedFallback(details)} />
    </dl>
  );
}

// Pages added in setup have no history, so their dates are "not recorded";
// a dated page that has simply not been revised yet says "not yet".
function lastRevisedFallback(details: PageDetails): string {
  if (!details.memorisation) return '—';
  return details.memorisation.date === null ? NOT_RECORDED : 'Not yet';
}

function MemorisationEditor({ details, today }: { details: PageDetails; today: LocalDate }) {
  const record = details.memorisation;
  const [date, setDate] = useState<LocalDate>(record?.date ?? today);
  const [noDate, setNoDate] = useState(record ? record.date === null : false);

  async function save() {
    const newDate = noDate ? null : date;
    if (record) await changeMemorisation(record.id, { date: newDate });
    else await addMemorisation(details.page, newDate);
  }

  async function remove() {
    if (!record) return;
    if (!window.confirm(`Remove page ${details.page} from memorised pages? Its revision history stays.`)) return;
    await deleteMemorisation(record.id);
  }

  const unchanged = record && (noDate ? record.date === null : record.date === date);

  return (
    <div className="edit-block">
      <h3>{record ? 'Memorised date' : 'Record as memorised'}</h3>
      <div className="form-row">
        {!noDate && <DateInput label="Date memorised" value={date} onChange={setDate} />}
        <label className="inline-check">
          <input type="checkbox" checked={noDate} onChange={(event) => setNoDate(event.target.checked)} />
          No date (known from before)
        </label>
      </div>
      <div className="buttons">
        <button className="primary" disabled={unchanged} onClick={save}>
          {record ? 'Save date' : 'Record'}
        </button>
        {record && (
          <button className="secondary danger" onClick={remove}>
            Remove memorisation
          </button>
        )}
      </div>
    </div>
  );
}

function ShortTermEditor({
  details,
  today,
  shortTermDays,
}: {
  details: PageDetails;
  today: LocalDate;
  shortTermDays: number;
}) {
  const [date, setDate] = useState<LocalDate>(today);
  const inShortTerm = details.status.kind === 'short-term';

  async function undo(id: string) {
    if (!window.confirm('Undo this change to short-term revision?')) return;
    await deleteShortTermChange(id);
  }

  return (
    <div className="edit-block">
      <h3>Short-term revision</h3>
      <p className="muted small">
        {inShortTerm
          ? 'Stop revising this page daily. It moves to long-term revision from the date you choose.'
          : `If this page has become weak, revise it daily again for ${shortTermDays} days. It leaves its long-term portion meanwhile and returns afterwards.`}
      </p>
      <div className="form-row">
        <DateInput label={inShortTerm ? 'Stop from' : 'Revise daily again from'} value={date} onChange={setDate} />
        <button className="secondary" onClick={() => addShortTermChange(details.page, date, inShortTerm ? 'remove' : 'add')}>
          {inShortTerm ? 'Take out of short-term' : 'Put into short-term'}
        </button>
      </div>
      {details.manualShortTermChanges.length > 0 && (
        <ul className="plain-list">
          {details.manualShortTermChanges.map((change) => (
            <li key={change.id} className="list-row">
              <span>
                {change.type === 'add' ? 'Revised daily again' : 'Taken out of short-term'} from {shortDate(change.date)}
              </span>
              <button className="link" onClick={() => undo(change.id)}>
                Undo
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const NOT_RECORDED = 'Not recorded';

/** A date row's value; "Not recorded" is greyed so the real dates stand out. */
function DateValue({ text }: { text: string }) {
  return <dd className={text === NOT_RECORDED ? 'not-recorded' : undefined}>{text}</dd>;
}
