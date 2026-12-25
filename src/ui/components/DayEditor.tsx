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
import { describeParts, partHeading } from '../../logic/format';
import { portionDisplayName } from '../../logic/history';
import { longTermPartsOn } from '../../logic/pageStatus';
import { choicesWithin, keepOrSuggest } from '../../logic/partChoices';
import { isSamePart, isWholePage, joinParts, overlapOf, subtractParts, wholePage, type PagePart } from '../../logic/parts';
import { buildLoopPortions } from '../../logic/portions';
import { shortTermRevisedOn } from '../../logic/shortTerm';
import { isValidPage, TOTAL_PAGES } from '../../quran/quran';
import { confirmLoss } from '../confirmLoss';
import { displayDate } from '../displayDate';
import { DateInput } from './DateInput';
import { PageDetails } from './PageDetails';
import { PartPicker } from './PartPicker';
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
  const learned = facts.memorisations.map((record) => record.part);
  const notLearned = (page: number) => subtractParts([wholePage(page)], learned);
  const learnedOn = (page: number) => joinParts(overlapOf([wholePage(page)], learned));
  const longTerm = facts.revisions.filter((revision) => revision.date === date && revision.kind === 'long-term');

  return (
    <Sheet title={`Edit ${displayDate(date)}`} onClose={onClose}>
      <div className="edit-block memorise">
        <h3>Memorised</h3>
        {memorised.length === 0 && <p className="muted small">Nothing recorded.</p>}
        {memorised.map((record) => (
          <MemorisationRow key={record.id} part={record.part} date={date} notLearned={notLearned} />
        ))}
        <AddPage
          buttonLabel="Add memorised page"
          availableOn={notLearned}
          onAdd={async (part) =>
            (await addMemorisation(part, date))
              ? ''
              : `${describeParts([part])} is already recorded. Change its date from the page itself.`
          }
        />
      </div>

      <div className="edit-block short-term">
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
        <AddPage
          buttonLabel="Add revised page"
          availableOn={learnedOn}
          restLabel="All learned so far"
          onAdd={async (part) => (await setShortTermRevised(date, [part], true), '')}
        />
      </div>

      <div className="edit-block long-term">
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

interface MemorisationRowProps {
  part: PagePart;
  date: LocalDate;
  notLearned: (page: number) => PagePart[];
}

function MemorisationRow({ part, date, notLearned }: MemorisationRowProps) {
  const [newPage, setNewPage] = useState(String(part.page));
  const [newDate, setNewDate] = useState(date);
  const [chosen, setChosen] = useState<PagePart>(part);
  const [message, setMessage] = useState('');

  // What it could become: anything not learned, or what it already is. The
  // same half or third is kept when only the page number is corrected.
  const page = Number(newPage);
  const available = !isValidPage(page) ? [] : joinParts([...notLearned(page), ...(page === part.page ? [part] : [])]);
  const newPart = keepOrSuggest({ ...chosen, page }, available) ?? { ...part, page };
  const allOfIt = available.length > 0 ? partHeading(available[0]) : undefined;
  const changed = !isSamePart(newPart, part) || newDate !== date;

  async function save() {
    if (!confirmLoss(part, newPart)) return;
    const ok = await changeMemorised(part, { part: newPart, date: newDate });
    setMessage(ok ? '' : `${describeParts([newPart])} is already recorded.`);
  }

  return (
    <div className="form-row bordered">
      {!isWholePage(part) && <span className="row-label">{describeParts([part])}</span>}
      <label>
        <span className="label">Page</span>
        <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={newPage} onChange={(e) => setNewPage(e.target.value)} />
      </label>
      <DateInput label="Date" value={newDate} onChange={setNewDate} />
      <PartPicker choices={choicesWithin(available, allOfIt)} value={newPart} onChange={setChosen} />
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

interface AddPageProps {
  buttonLabel: string;
  /** The parts of a page that make sense to add here. */
  availableOn: (page: number) => PagePart[];
  restLabel?: string;
  /** Returns what went wrong, or '' if it was added. */
  onAdd: (part: PagePart) => Promise<string>;
}

function AddPage({ buttonLabel, availableOn, restLabel, onAdd }: AddPageProps) {
  const [page, setPage] = useState('');
  const [chosen, setChosen] = useState<PagePart | null>(null);
  const [message, setMessage] = useState('');
  const valid = isValidPage(Number(page));
  const available = valid ? availableOn(Number(page)) : [];
  const part = keepOrSuggest(chosen, available) ?? wholePage(Number(page));

  async function add() {
    const problem = await onAdd(part);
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
        {available.length > 0 && <PageDetails part={part} />}
        {available.length > 0 && <PartPicker choices={choicesWithin(available, restLabel)} value={part} onChange={setChosen} />}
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
