import { useState } from 'react';
import { addKnownPages, setLoopStart } from '../../db/actions';
import { answeredOn, type StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { describePages } from '../../logic/format';
import { pagesOfSelection } from '../../logic/portions';
import { buildTodayView } from '../../logic/today';
import { getSurah, isValidPage, TOTAL_JUZ, TOTAL_PAGES, TOTAL_SURAHS } from '../../quran/quran';
import { SurahName } from '../components/SurahNames';

interface Props {
  today: LocalDate;
  data: StoredData;
  onClose: () => void;
}

const range = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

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
  const [juzs, setJuzs] = useState<number[]>([]);
  const [surahs, setSurahs] = useState<number[]>([]);
  const [pageRanges, setPageRanges] = useState<[number, number][]>([]);
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [surahFilter, setSurahFilter] = useState('');

  const alreadyKnown = new Set(data.facts.memorisations.map((record) => record.page));
  const selectedPages = pagesOfSelection({
    juzs,
    surahs,
    pages: pageRanges.flatMap(([from, to]) => range(to - from + 1).map((offset) => from + offset - 1)),
  });
  const newPages = selectedPages.filter((page) => !alreadyKnown.has(page));

  const toggle = (list: number[], value: number) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const from = Number(rangeFrom);
  const to = Number(rangeTo);
  const rangeValid = isValidPage(from) && isValidPage(to) && from <= to;

  function addRange() {
    setPageRanges([...pageRanges, [from, to]]);
    setRangeFrom('');
    setRangeTo('');
  }

  async function save() {
    await addKnownPages(newPages);
    onSaved();
  }

  const filter = surahFilter.trim().toLowerCase();
  const visibleSurahs = range(TOTAL_SURAHS).filter(
    (number) => !filter || String(number) === filter || getSurah(number).englishName.toLowerCase().includes(filter),
  );

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="link" onClick={onCancel}>
          ← Back
        </button>
        <h1>Add pages I already know</h1>
        <p className="muted">They go straight into long-term revision, with no date. Choose any mix below.</p>
      </header>

      <section className="card">
        <h2>Whole juz</h2>
        <div className="juz-grid">
          {range(TOTAL_JUZ).map((juz) => (
            <button
              key={juz}
              className={juzs.includes(juz) ? 'juz-button selected' : 'juz-button'}
              aria-pressed={juzs.includes(juz)}
              onClick={() => setJuzs(toggle(juzs, juz))}
            >
              {juz}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Surahs</h2>
        <input
          type="search"
          placeholder="Find a surah by name or number"
          value={surahFilter}
          onChange={(event) => setSurahFilter(event.target.value)}
        />
        <ul className="surah-list">
          {visibleSurahs.map((number) => (
            <li key={number}>
              <label className="tick-row">
                <input
                  type="checkbox"
                  checked={surahs.includes(number)}
                  onChange={() => setSurahs(toggle(surahs, number))}
                />
                <span className="tick-text">
                  <span>
                    {number}. <SurahName number={number} />
                  </span>
                  <span className="muted small">{describePages(getSurah(number).pages)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Page ranges</h2>
        <div className="form-row">
          <label>
            <span className="label">From page</span>
            <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={rangeFrom} onChange={(e) => setRangeFrom(e.target.value)} />
          </label>
          <label>
            <span className="label">To page</span>
            <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={rangeTo} onChange={(e) => setRangeTo(e.target.value)} />
          </label>
          <button className="secondary" disabled={!rangeValid} onClick={addRange}>
            Add range
          </button>
        </div>
        {pageRanges.length > 0 && (
          <ul className="plain-list">
            {pageRanges.map(([rangeStart, rangeEnd], index) => (
              <li key={index}>
                Pages {rangeStart}–{rangeEnd}{' '}
                <button className="link" onClick={() => setPageRanges(pageRanges.filter((_, i) => i !== index))}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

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
