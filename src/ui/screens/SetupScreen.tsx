import { useState } from 'react';
import { addKnownPages, setLoopStart } from '../../db/actions';
import { answeredOn, type StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { describePages } from '../../logic/format';
import { pagesOfSelection } from '../../logic/portions';
import { buildTodayView } from '../../logic/today';
import { emptyPicker, pickerToSelection, SelectionPicker, type PickerValue } from '../components/SelectionPicker';

interface Props {
  today: LocalDate;
  data: StoredData;
  onClose: () => void;
}

/**
 * First-time setup (and later additions): choose juz, surahs or page ranges
 * already memorised. They go straight into long-term revision with no date.
 * Then choose which portion the loop starts on.
 */
export function SetupScreen({ today, data, onClose }: Props) {
  const [step, setStep] = useState<'choose-pages' | 'choose-start'>('choose-pages');
  return step === 'choose-pages' ? (
    <ChoosePages data={data} onSaved={() => setStep('choose-start')} onCancel={onClose} />
  ) : (
    <ChooseLoopStart today={today} data={data} onDone={onClose} />
  );
}

function ChoosePages({ data, onSaved, onCancel }: { data: StoredData; onSaved: () => void; onCancel: () => void }) {
  const [picked, setPicked] = useState<PickerValue>(emptyPicker);

  const alreadyKnown = new Set(data.facts.memorisations.map((record) => record.page));
  const selectedPages = pagesOfSelection(pickerToSelection(picked));
  const newPages = selectedPages.filter((page) => !alreadyKnown.has(page));

  async function save() {
    await addKnownPages(newPages);
    onSaved();
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onCancel}>
          ← Back
        </button>
        <h1>Add pages I already know</h1>
        <p className="muted">They go straight into long-term revision, with no date. Choose any mix below.</p>
      </header>

      <SelectionPicker value={picked} onChange={setPicked} />

      <div className="sticky-footer">
        <p>
          {newPages.length} new {newPages.length === 1 ? 'page' : 'pages'} selected
          {selectedPages.length > newPages.length && (
            <span className="muted"> ({selectedPages.length - newPages.length} already recorded)</span>
          )}
        </p>
        <button className="primary" disabled={newPages.length === 0} onClick={save}>
          Add to long-term revision
        </button>
      </div>
    </main>
  );
}

function ChooseLoopStart({ today, data, onDone }: { today: LocalDate; data: StoredData; onDone: () => void }) {
  const view = buildTodayView(today, data.facts, data.settings, answeredOn(today, data));
  const [chosenId, setChosenId] = useState(view.loop?.portion.id ?? '');

  async function startHere() {
    const portion = view.loopPortions.find((candidate) => candidate.id === chosenId);
    if (portion && portion.id !== view.loop?.portion.id) await setLoopStart(today, portion);
    onDone();
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Where should the loop start?</h1>
        <p className="muted">Long-term revision goes through these portions one a day, in order. Choose today's.</p>
      </header>
      <section className="card">
        <ul className="choice-list">
          {view.loopPortions.map((portion) => (
            <li key={portion.id}>
              <label className="tick-row">
                <input type="radio" name="loop-start" checked={chosenId === portion.id} onChange={() => setChosenId(portion.id)} />
                <span className="tick-text">
                  <strong>{portion.name}</strong>
                  <span className="muted small">{describePages(portion.pages)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>
      <div className="sticky-footer">
        <button className="primary" onClick={startHere}>
          Start here
        </button>
      </div>
    </main>
  );
}
