import { useState } from 'react';
import { addMemorisation, changeMemorised, forgetMemorised } from '../../db/actions';
import type { LocalDate } from '../../logic/dates';
import { describeParts } from '../../logic/format';
import type { PageSection } from '../../logic/pageDetails';
import { DateInput } from './DateInput';

/** Records part of a page as memorised, corrects its date, or removes it. */
export function MemorisationEditor({ section, today }: { section: PageSection; today: LocalDate }) {
  const { part, memorised } = section;
  const [date, setDate] = useState<LocalDate>(memorised?.date ?? today);
  const [noDate, setNoDate] = useState(memorised ? memorised.date === null : false);

  async function save() {
    const newDate = noDate ? null : date;
    if (memorised) await changeMemorised(part, { part, date: newDate });
    else await addMemorisation(part, newDate);
  }

  async function remove() {
    const name = describeParts([part]).toLowerCase();
    if (!window.confirm(`Remove ${name} from memorised pages? Its revision history stays.`)) return;
    await forgetMemorised([part]);
  }

  const unchanged = memorised !== null && (noDate ? memorised.date === null : memorised.date === date);

  return (
    <div className="edit-block">
      <h3>{memorised ? 'Memorised date' : 'Record as memorised'}</h3>
      <div className="form-row">
        {!noDate && <DateInput label="Date memorised" value={date} onChange={setDate} />}
        <label className="inline-check">
          <input type="checkbox" checked={noDate} onChange={(event) => setNoDate(event.target.checked)} />
          No date (known from before)
        </label>
      </div>
      <div className="buttons">
        <button className="primary" disabled={unchanged} onClick={save}>
          {memorised ? 'Save date' : 'Record'}
        </button>
        {memorised && (
          <button className="secondary danger" onClick={remove}>
            Remove memorisation
          </button>
        )}
      </div>
    </div>
  );
}
