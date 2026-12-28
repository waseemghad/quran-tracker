import { useState } from 'react';
import { LONGEST_PORTION_NAME } from '../../config';
import { createCustomPortion, deleteCustomPortion, updateCustomPortion } from '../../db/actions';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { countPages, describeParts } from '../../logic/format';
import { longTermPartsOn } from '../../logic/pageStatus';
import { overlapOf, subtractParts, totalPages, type PagePart } from '../../logic/parts';
import { partsOfSelection, partsTakenByOtherPortions, suggestPortionName } from '../../logic/portions';
import { juzOfPage } from '../../quran/quran';
import {
  emptyPicker,
  pickerToSelection,
  SelectionPicker,
  selectionToPicker,
  type PickerValue,
} from '../components/SelectionPicker';

interface Props {
  /** null when creating a new portion. */
  portionId: string | null;
  today: LocalDate;
  data: StoredData;
  onClose: () => void;
}

/** Create or edit a custom portion from any mix of juz, surahs and pages. */
export function PortionEditor({ portionId, today, data, onClose }: Props) {
  const { facts, settings } = data;
  const existing = facts.customPortions.find((portion) => portion.id === portionId);
  const [name, setName] = useState(existing?.name ?? '');
  const [picked, setPicked] = useState<PickerValue>(() =>
    existing ? selectionToPicker(existing.selection) : emptyPicker(),
  );

  const selection = pickerToSelection(picked);
  const parts = partsOfSelection(selection);
  const longTerm = longTermPartsOn(today, facts, settings.shortTermDays);
  const waiting = subtractParts(parts, longTerm);
  const taken = partsTakenByOtherPortions(selection, facts.customPortions, portionId);
  const leavingJuz = juzPortionsLosing(overlapOf(parts, longTerm));

  async function save() {
    const finalName = name.trim() || suggestPortionName(selection);
    if (existing) await updateCustomPortion(existing.id, finalName, selection);
    else await createCustomPortion(finalName, selection);
    onClose();
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm(`Delete the portion "${existing.name}"? Its pages go back to their juz portions.`)) return;
    await deleteCustomPortion(existing.id);
    onClose();
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onClose}>
          ← Portions
        </button>
        <h1>{existing ? 'Edit portion' : 'New custom portion'}</h1>
        <p className="muted">One daily portion made of any mix of juz, surahs and pages.</p>
      </header>

      <section className="card">
        <label>
          <span className="label">Name</span>
          <input
            type="text"
            className="wide"
            value={name}
            maxLength={LONGEST_PORTION_NAME}
            placeholder={parts.length > 0 ? suggestPortionName(selection) : 'For example: Yasin and As-Saffat'}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
      </section>

      <SelectionPicker value={picked} onChange={setPicked} />

      <div className="sticky-footer portion-footer">
        <div className="small">
          <p>
            {parts.length === 0 ? 'Nothing chosen yet.' : `${describeParts(parts)} (${countPages(totalPages(parts))})`}
          </p>
          {leavingJuz.length > 0 && <p className="muted">Taken from: {leavingJuz.join('; ')}.</p>}
          {waiting.length > 0 && (
            <p className="muted">
              Not in long-term revision yet: {describeParts(waiting).toLowerCase()}. They join this portion
              automatically once they qualify.
            </p>
          )}
          {taken.length > 0 && (
            <p className="warning">
              Already in another portion:{' '}
              {taken.map((entry) => `${describeParts(entry.parts).toLowerCase()} in ${entry.portionName}`).join('; ')}
              . A page can only be in one portion, so remove them from here or from there first.
            </p>
          )}
        </div>
        <div className="buttons">
          <button className="primary" disabled={parts.length === 0 || taken.length > 0} onClick={save}>
            Save
          </button>
          {existing && (
            <button className="link danger" onClick={remove}>
              Delete
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

/** "juz 22, pages 440–441" for each juz portion that will lose something to this one. */
function juzPortionsLosing(parts: PagePart[]): string[] {
  const byJuz = new Map<number, PagePart[]>();
  for (const part of parts) {
    const juz = juzOfPage(part.page);
    byJuz.set(juz, [...(byJuz.get(juz) ?? []), part]);
  }
  return [...byJuz].map(([juz, juzParts]) => `juz ${juz}, ${describeParts(juzParts).toLowerCase()}`);
}
