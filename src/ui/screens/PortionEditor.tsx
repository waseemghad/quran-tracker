import { useState } from 'react';
import { LONGEST_PORTION_NAME } from '../../config';
import { createCustomPortion, deleteCustomPortion, updateCustomPortion } from '../../db/actions';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { countPages, describeParts } from '../../logic/format';
import { longTermPartsOn } from '../../logic/pageStatus';
import { overlapOf, subtractParts, totalPages, wholePages, type PagePart } from '../../logic/parts';
import {
  buildAllPortions,
  pagesNotMemorised,
  partsOfSelection,
  partsTakenByOtherPortions,
  suggestPortionName,
  wholeJuzIn,
} from '../../logic/portions';
import type { PortionSelection } from '../../logic/types';
import { juzOfPage } from '../../quran/quran';
import {
  emptyPicker,
  pickerToSelection,
  SelectionPicker,
  selectionToPicker,
  type PickerValue,
} from '../components/SelectionPicker';
import { ChoosePages } from './SetupScreen';

interface Props {
  /** null when creating a new portion. */
  portionId: string | null;
  today: LocalDate;
  data: StoredData;
  onClose: () => void;
}

/** Create or edit a custom portion from any mix of juz, surahs and pages that are memorised. */
export function PortionEditor({ portionId, today, data, onClose }: Props) {
  const { facts, settings } = data;
  const existing = facts.customPortions.find((portion) => portion.id === portionId);
  // A name the app suggested is left out, so it keeps following what is chosen.
  const [name, setName] = useState(() =>
    !existing || existing.name === suggestPortionName(existing.selection) ? '' : existing.name,
  );
  const [picked, setPicked] = useState<PickerValue>(() =>
    existing ? selectionToPicker(existing.selection) : emptyPicker(),
  );
  const [addingKnownPages, setAddingKnownPages] = useState(false);

  const selection = pickerToSelection(picked);
  const parts = partsOfSelection(selection);
  const longTerm = longTermPartsOn(today, facts, settings.shortTermDays);
  // Something already in this portion may stay, so it can still be renamed.
  const added = existing ? subtractParts(parts, partsOfSelection(existing.selection)) : parts;
  const notMemorised = wholePages(pagesNotMemorised(added, facts.memorisations.map((record) => record.part)));
  const waiting = subtractParts(subtractParts(parts, longTerm), notMemorised);
  const taken = partsTakenByOtherPortions(selection, facts.customPortions, portionId);
  const leavingJuz = juzPortionsLosing(overlapOf(parts, longTerm));
  // A new portion that is exactly one juz is what the app has already, so saving it changes nothing.
  const alreadyAPortion = !existing && taken.length === 0 && notMemorised.length === 0 ? wholeJuzIn(parts) : null;
  const canSave = parts.length > 0 && taken.length === 0 && notMemorised.length === 0;

  /** What a saved portion is called in the list, which may differ from its own name. */
  const savedPortions = buildAllPortions(longTerm, facts.customPortions, settings.portionOrder);
  const listedName = (id: string) => savedPortions.find((portion) => portion.id === id)!.name;

  /** The title it will have in the list, such as "Juz 27 (second portion)". */
  function titleOf(id: string, chosen: PortionSelection): string {
    const others = facts.customPortions.filter((portion) => portion.id !== id);
    const draft = { id, name: suggestPortionName(chosen), selection: chosen, updatedAt: '' };
    const portions = buildAllPortions(longTerm, [...others, draft], settings.portionOrder);
    return portions.find((portion) => portion.id === id)!.name;
  }

  async function save() {
    if (alreadyAPortion !== null) return onClose();
    const finalName = name.trim() || suggestPortionName(selection);
    if (existing) await updateCustomPortion(existing.id, finalName, selection);
    else await createCustomPortion(finalName, selection);
    onClose();
  }

  async function remove() {
    if (!existing) return;
    if (!window.confirm(`Delete the portion "${listedName(existing.id)}"? Its pages go back to their juz portions.`)) return;
    await deleteCustomPortion(existing.id);
    onClose();
  }

  if (addingKnownPages) {
    return (
      <ChoosePages
        data={data}
        startWith={picked}
        aboveTabs
        onSaved={() => setAddingKnownPages(false)}
        onCancel={() => setAddingKnownPages(false)}
      />
    );
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onClose}>
          ← Portions
        </button>
        <h1>{existing ? 'Edit portion' : 'New custom portion'}</h1>
        <p className="muted">One daily portion made of any mix of juz, surahs and pages you have memorised.</p>
      </header>

      <section className="card">
        <label>
          <span className="label">Name</span>
          <input
            type="text"
            className="wide"
            value={name}
            maxLength={LONGEST_PORTION_NAME}
            placeholder={parts.length > 0 ? titleOf(portionId ?? 'new', selection) : 'For example: Yasin and As-Saffat'}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
      </section>

      <SelectionPicker value={picked} onChange={setPicked} />

      <div className="sticky-footer above-tabs portion-footer">
        <div className="small">
          <p>
            {parts.length === 0 ? 'Nothing chosen yet.' : `${describeParts(parts)} (${countPages(totalPages(parts))})`}
          </p>
          {alreadyAPortion !== null && (
            <p className="muted">Juz {alreadyAPortion} is already a portion, so saving changes nothing.</p>
          )}
          {alreadyAPortion === null && leavingJuz.length > 0 && <p className="muted">Taken from: {leavingJuz.join('; ')}.</p>}
          {waiting.length > 0 && (
            <p className="muted">
              Not in long-term revision yet: {describeParts(waiting).toLowerCase()}. They join this portion
              automatically once they qualify.
            </p>
          )}
          {notMemorised.length > 0 && (
            <>
              <p className="warning">
                Not memorised yet: {describeParts(notMemorised).toLowerCase()}. A portion can only hold pages you have
                memorised.
              </p>
              <button className="secondary" onClick={() => setAddingKnownPages(true)}>
                Add pages I already know
              </button>
            </>
          )}
          {taken.length > 0 && (
            <p className="warning">
              Already in another portion:{' '}
              {taken.map((entry) => `${describeParts(entry.parts).toLowerCase()} in ${listedName(entry.portionId)}`).join('; ')}
              . A page can only be in one portion, so remove them from here or from there first.
            </p>
          )}
        </div>
        <div className="buttons">
          <button className="primary" disabled={!canSave} onClick={save}>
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
