import { useState } from 'react';
import { addShortTermChange, deleteShortTermChange } from '../../db/actions';
import type { LocalDate } from '../../logic/dates';
import { partHeading, partName } from '../../logic/format';
import type { PageSection } from '../../logic/pageDetails';
import { choicesWithin, keepOrSuggest } from '../../logic/partChoices';
import { isWholePage, type PagePart } from '../../logic/parts';
import type { ShortTermEvent } from '../../logic/types';
import { displayDate } from '../displayDate';
import { DateInput } from './DateInput';
import { PartPicker } from './PartPicker';

interface Props {
  section: PageSection;
  /** Earlier changes by hand to this part, which can be undone. */
  changes: ShortTermEvent[];
  today: LocalDate;
  shortTermDays: number;
}

/** Puts part of a page back into short-term revision, or takes it out. */
export function ShortTermEditor({ section, changes, today, shortTermDays }: Props) {
  const [date, setDate] = useState<LocalDate>(today);
  const [chosen, setChosen] = useState<PagePart | null>(null);
  const part = keepOrSuggest(chosen, [section.part]) ?? section.part;
  const inShortTerm = section.status.kind === 'short-term';

  async function undo(id: string) {
    if (!window.confirm('Undo this change to short-term revision?')) return;
    await deleteShortTermChange(id);
  }

  return (
    <div className="edit-block short-term">
      <h3>Short-term revision</h3>
      <p className="muted small">
        {inShortTerm
          ? 'Stop revising this daily. It moves to long-term revision from the date you choose.'
          : `If this has become weak, revise it daily again for ${shortTermDays} days. It leaves its long-term portion meanwhile and returns afterwards.`}
      </p>
      <PartPicker choices={choicesWithin([section.part], partHeading(section.part))} value={part} onChange={setChosen} />
      <div className="form-row">
        <DateInput label={inShortTerm ? 'Stop from' : 'Revise daily again from'} value={date} onChange={setDate} />
        <button className="secondary" onClick={() => addShortTermChange(part, date, inShortTerm ? 'remove' : 'add')}>
          {inShortTerm ? 'Take out of short-term' : 'Put into short-term'}
        </button>
      </div>
      {changes.length > 0 && (
        <ul className="plain-list">
          {changes.map((change) => (
            <li key={change.id} className="list-row">
              <span>
                {change.type === 'add' ? 'Revised daily again' : 'Taken out of short-term'} from{' '}
                {displayDate(change.date, false)}
                {!isWholePage(change.part) && ` (${partName(change.part)})`}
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
