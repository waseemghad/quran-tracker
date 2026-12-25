import { useState } from 'react';
import { addMemorisation, changeMemorised, forgetMemorised } from '../../db/actions';
import type { LocalDate } from '../../logic/dates';
import { describeParts, partHeading } from '../../logic/format';
import type { PageSection } from '../../logic/pageDetails';
import { choicesWithin, keepOrSuggest } from '../../logic/partChoices';
import { isSamePart, joinParts, partCovers, type PagePart } from '../../logic/parts';
import { confirmLoss } from '../confirmLoss';
import { DateInput } from './DateInput';
import { PartPicker } from './PartPicker';

interface Props {
  section: PageSection;
  /** The parts of this page not memorised yet, which this section could grow into. */
  notLearned: PagePart[];
  today: LocalDate;
}

/** Records part of a page as memorised, corrects its date or how much it covers, or removes it. */
export function MemorisationEditor({ section, notLearned, today }: Props) {
  const { memorised } = section;
  const [date, setDate] = useState<LocalDate>(memorised?.date ?? today);
  const [noDate, setNoDate] = useState(memorised ? memorised.date === null : false);
  const [chosen, setChosen] = useState<PagePart | null>(memorised ? section.part : null);

  // The unbroken stretch this section sits in, without touching any other memorised part.
  const available = joinParts([...notLearned, section.part]).filter((part) => partCovers(part, section.part));
  const part = keepOrSuggest(chosen, available) ?? section.part;

  async function save() {
    if (memorised && !confirmLoss(section.part, part)) return;
    const newDate = noDate ? null : date;
    if (memorised) await changeMemorised(section.part, { part, date: newDate });
    else await addMemorisation(part, newDate);
  }

  async function remove() {
    const name = describeParts([section.part]).toLowerCase();
    if (!window.confirm(`Remove ${name} from memorised pages? Its revision history stays.`)) return;
    await forgetMemorised([section.part]);
  }

  const sameDate = memorised !== null && (noDate ? memorised.date === null : memorised.date === date);
  const unchanged = sameDate && isSamePart(part, section.part);

  return (
    <div className="edit-block memorise">
      <h3>{memorised ? 'Memorised' : 'Record as memorised'}</h3>
      <PartPicker choices={choicesWithin(available, partHeading(available[0]))} value={part} onChange={setChosen} />
      <div className="form-row">
        {!noDate && <DateInput label="Date memorised" value={date} onChange={setDate} />}
        <label className="inline-check">
          <input type="checkbox" checked={noDate} onChange={(event) => setNoDate(event.target.checked)} />
          No date (known from before)
        </label>
      </div>
      <div className="buttons">
        <button className="primary" disabled={unchanged} onClick={save}>
          {memorised ? 'Save change' : 'Record'}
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
