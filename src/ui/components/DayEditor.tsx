import { useState } from 'react';
import {
  addMemorisation,
  changeMemorised,
  changeRevisionDate,
  completeLongTermPortion,
  deleteRevision,
  forgetMemorised,
  setShortTermRevised,
} from '../../db/actions';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { describeParts } from '../../logic/format';
import { portionDisplayName } from '../../logic/history';
import { longTermPartsOn } from '../../logic/pageStatus';
import { wholePage, type PagePart } from '../../logic/parts';
import { buildLoopPortions } from '../../logic/portions';
import { shortTermRevisedOn } from '../../logic/shortTerm';
import { isValidPage, TOTAL_PAGES } from '../../quran/quran';
import { displayDate } from '../displayDate';
import { DateInput } from './DateInput';
import { Sheet } from './Sheet';

interface Props {
  date: LocalDate;
  data: StoredData;
  onClose: () => void;
}

/** Add, change or remove what was memorised and revised on one date. */
export function DayEditor({ date, data, onClose }: Props) {
  const { facts } = data;
  const memorised = facts.memorisations.filter((record) => record.date === date);
  const shortTerm = shortTermRevisedOn(date, facts);
  const longTerm = facts.revisions.filter((revision) => revision.date === date && revision.kind === 'long-term');

  return (
    <Sheet title={`Edit ${displayDate(date)}`} onClose={onClose}>
      <div className="edit-block">
        <h3>Memorised</h3>
        {memorised.length === 0 && <p className="muted small">Nothing recorded.</p>}
        {memorised.map((record) => (
          <MemorisationRow key={record.id} part={record.part} date={date} />
        ))}
        <AddPage
          buttonLabel="Add memorised page"
          onAdd={async (page) => ((await addMemorisation(wholePage(page), date)) ? '' : `Page ${page} is already recorded. Change its date from the page itself.`)}
        />
      </div>

      <div className="edit-block">
        <h3>Short-term revision</h3>
        {shortTerm.length === 0 && <p className="muted small">Nothing recorded.</p>}
        {shortTerm.map((part) => (
          <div key={`${part.page}:${part.start}`} className="list-row">
            <span>{describeParts([part])}</span>
            <button
              className="link danger"
              onClick={() =>
                confirmThen(`Remove the short-term revision of ${describeParts([part]).toLowerCase()}?`, () =>
                  setShortTermRevised(date, [part], false),
                )
              }
            >
              Remove
            </button>
          </div>
        ))}
        <AddPage buttonLabel="Add revised page" onAdd={async (page) => (await setShortTermRevised(date, [wholePage(page)], true), '')} />
      </div>

      <div className="edit-block">
        <h3>Long-term revision</h3>
        {longTerm.length === 0 && <p className="muted small">Nothing recorded.</p>}
        {longTerm.map((revision) => (
          <RevisionRow
            key={revision.id}
            id={revision.id}
            date={date}
            label={`${portionDisplayName(revision.portionId, facts.customPortions)} · ${describeParts(revision.parts)}`}
          />
        ))}
        <AddLongTerm date={date} data={data} />
      </div>
    </Sheet>
  );
}

async function confirmThen(question: string, action: () => Promise<void>) {
  if (window.confirm(question)) await action();
}

function MemorisationRow({ part, date }: { part: PagePart; date: LocalDate }) {
  const [newPage, setNewPage] = useState(String(part.page));
  const [newDate, setNewDate] = useState(date);
  const [message, setMessage] = useState('');
  const changed = Number(newPage) !== part.page || newDate !== date;

  async function save() {
    const ok = await changeMemorised(part, { part: { ...part, page: Number(newPage) }, date: newDate });
    setMessage(ok ? '' : `Page ${newPage} is already recorded.`);
  }

  return (
    <div className="form-row bordered">
      <label>
        <span className="label">Page</span>
        <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={newPage} onChange={(e) => setNewPage(e.target.value)} />
      </label>
      <DateInput label="Date" value={newDate} onChange={setNewDate} />
      <button className="secondary" disabled={!changed || !isValidPage(Number(newPage))} onClick={save}>
        Save
      </button>
      <button
        className="link danger"
        onClick={() => confirmThen(`Remove ${describeParts([part]).toLowerCase()} from memorised pages?`, () => forgetMemorised([part]))}
      >
        Remove
      </button>
      {message && <p className="warning">{message}</p>}
    </div>
  );
}

function RevisionRow({ id, date, label }: { id: string; date: LocalDate; label: string }) {
  const [newDate, setNewDate] = useState(date);
  return (
    <div className="form-row bordered">
      <span className="row-label">{label}</span>
      <DateInput label="Date" value={newDate} onChange={setNewDate} />
      <button className="secondary" disabled={newDate === date} onClick={() => changeRevisionDate(id, newDate)}>
        Move
      </button>
      <button className="link danger" onClick={() => confirmThen('Remove this long-term revision?', () => deleteRevision(id))}>
        Remove
      </button>
    </div>
  );
}

function AddPage({ buttonLabel, onAdd }: { buttonLabel: string; onAdd: (page: number) => Promise<string> }) {
  const [page, setPage] = useState('');
  const [message, setMessage] = useState('');
  const valid = isValidPage(Number(page));

  async function add() {
    const problem = await onAdd(Number(page));
    setMessage(problem);
    if (!problem) setPage('');
  }

  return (
    <>
      <div className="form-row">
        <label>
          <span className="label">Page</span>
          <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={page} onChange={(e) => setPage(e.target.value)} />
        </label>
        <button className="secondary" disabled={!valid} onClick={add}>
          {buttonLabel}
        </button>
      </div>
      {message && <p className="warning">{message}</p>}
    </>
  );
}

/** Records a completed portion on this date, choosing from the portions as they were that day. */
function AddLongTerm({ date, data }: { date: LocalDate; data: StoredData }) {
  const { facts, settings } = data;
  const portions = buildLoopPortions(
    longTermPartsOn(date, facts, settings.shortTermDays),
    facts.customPortions,
    settings.portionOrder,
  );
  const [portionId, setPortionId] = useState('');

  if (portions.length === 0) return <p className="muted small">Nothing was in long-term revision on this date.</p>;

  async function add() {
    const portion = portions.find((candidate) => candidate.id === portionId);
    if (portion) await completeLongTermPortion(date, portion);
    setPortionId('');
  }

  return (
    <div className="form-row">
      <label>
        <span className="label">Portion</span>
        <select value={portionId} onChange={(event) => setPortionId(event.target.value)}>
          <option value="">Choose…</option>
          {portions.map((portion) => (
            <option key={portion.id} value={portion.id}>
              {portion.name} · {describeParts(portion.parts)}
            </option>
          ))}
        </select>
      </label>
      <button className="secondary" disabled={!portionId} onClick={add}>
        Add completed portion
      </button>
    </div>
  );
}
