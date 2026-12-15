import { useState } from 'react';
import { createCustomPortion, deleteCustomPortion, updateCustomPortion } from '../../db/actions';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { describePages } from '../../logic/format';
import { longTermPagesOn } from '../../logic/pageStatus';
import { pagesOfSelection, pagesTakenByOtherPortions, suggestPortionName } from '../../logic/portions';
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
  const pages = pagesOfSelection(selection);
  const longTerm = new Set(longTermPagesOn(today, facts, settings.shortTermDays));
  const inLongTerm = pages.filter((page) => longTerm.has(page));
  const waiting = pages.filter((page) => !longTerm.has(page));
  const taken = pagesTakenByOtherPortions(selection, facts.customPortions, portionId);
  const leavingJuz = juzPortionsLosingPages(inLongTerm);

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
            placeholder={pages.length > 0 ? suggestPortionName(selection) : 'For example: Yasin and As-Saffat'}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
      </section>

      <SelectionPicker value={picked} onChange={setPicked} />

      <div className="sticky-footer portion-footer">
        <div className="small">
          <p>
            {pages.length === 0 ? 'Nothing chosen yet.' : `${describePages(pages)} (${pages.length} pages)`}
          </p>
          {leavingJuz.length > 0 && <p className="muted">Taken from: {leavingJuz.join(', ')}.</p>}
          {waiting.length > 0 && (
            <p className="muted">
              Not in long-term revision yet: {describePages(waiting).toLowerCase()}. They join this portion
              automatically once they qualify.
            </p>
          )}
          {taken.length > 0 && (
            <p className="warning">
              Already in another portion:{' '}
              {groupByPortion(taken)
                .map((group) => `${describePages(group.pages).toLowerCase()} (${group.name})`)
                .join('; ')}
              . A page can only be in one portion, so remove them from here or from there first.
            </p>
          )}
        </div>
        <div className="buttons">
          <button className="primary" disabled={pages.length === 0 || taken.length > 0} onClick={save}>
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

  /** "Juz 22 (440–441)" for each juz portion that will lose pages to this one. */
  function juzPortionsLosingPages(portionPages: number[]): string[] {
    const byJuz = new Map<number, number[]>();
    for (const page of portionPages) {
      const juz = juzOfPage(page);
      byJuz.set(juz, [...(byJuz.get(juz) ?? []), page]);
    }
    return [...byJuz].map(([juz, juzPages]) => `Juz ${juz} (${describePages(juzPages).toLowerCase()})`);
  }
}

function groupByPortion(taken: { page: number; portionName: string }[]): { name: string; pages: number[] }[] {
  const groups = new Map<string, number[]>();
  for (const entry of taken) groups.set(entry.portionName, [...(groups.get(entry.portionName) ?? []), entry.page]);
  return [...groups].map(([name, pages]) => ({ name, pages }));
}
