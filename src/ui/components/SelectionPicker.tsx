import { useState } from 'react';
import { describeParts } from '../../logic/format';
import { juzPartName } from '../../logic/juzParts';
import { partsOfRange, rangesOf, type PageRange } from '../../logic/pageRanges';
import { joinParts, wholePages } from '../../logic/parts';
import type { PortionSelection } from '../../logic/types';
import { getSurah, TOTAL_JUZ, TOTAL_SURAHS } from '../../quran/quran';
import { JuzPartForm } from './JuzPartForm';
import { PageRangeForm } from './PageRangeForm';
import { SurahArabicName } from './SurahNames';

/** What the picker holds while you choose: page ranges are kept as ranges so they read naturally. */
export interface PickerValue {
  juzs: number[];
  surahs: number[];
  pageRanges: PageRange[];
}

export const emptyPicker = (): PickerValue => ({ juzs: [], surahs: [], pageRanges: [] });

const numbersFrom = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

export function pickerToSelection(value: PickerValue): PortionSelection {
  return { juzs: value.juzs, surahs: value.surahs, parts: joinParts(value.pageRanges.flatMap(partsOfRange)) };
}

export function selectionToPicker(selection: PortionSelection): PickerValue {
  return { juzs: selection.juzs, surahs: selection.surahs, pageRanges: rangesOf(selection.parts) };
}

function toggle(list: number[], value: number): number[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value].sort((a, b) => a - b);
}

/** Choose any mix of whole juz, surahs and page ranges. Used by setup and by custom portions. */
export function SelectionPicker({ value, onChange }: { value: PickerValue; onChange: (value: PickerValue) => void }) {
  const [surahFilter, setSurahFilter] = useState('');

  const addRange = (range: PageRange) => onChange({ ...value, pageRanges: [...value.pageRanges, range] });

  const filter = surahFilter.trim().toLowerCase();
  const visibleSurahs = numbersFrom(TOTAL_SURAHS).filter(
    (number) => !filter || String(number) === filter || getSurah(number).englishName.toLowerCase().includes(filter),
  );

  return (
    <>
      <section className="card">
        <h2>Whole juz</h2>
        <div className="juz-grid">
          {numbersFrom(TOTAL_JUZ).map((juz) => (
            <button
              key={juz}
              className={value.juzs.includes(juz) ? 'juz-button selected' : 'juz-button'}
              aria-pressed={value.juzs.includes(juz)}
              onClick={() => onChange({ ...value, juzs: toggle(value.juzs, juz) })}
            >
              {juz}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>Part of a juz</h2>
        <JuzPartForm onAdd={addRange} />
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
              <label className="tick-row surah-row">
                <input
                  type="checkbox"
                  checked={value.surahs.includes(number)}
                  onChange={() => onChange({ ...value, surahs: toggle(value.surahs, number) })}
                />
                <span className="surah-number muted">{number}</span>
                <span className="tick-text">
                  <span className="page-title">{getSurah(number).englishName}</span>
                  <span className="muted">{describeParts(wholePages(getSurah(number).pages))}</span>
                </span>
                <SurahArabicName number={number} />
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Pages</h2>
        <p className="muted small">For just one page, leave “To page” empty.</p>
        <PageRangeForm onAdd={addRange} />
      </section>

      {value.pageRanges.length > 0 && (
        <section className="card">
          <h2>Added</h2>
          <ul className="plain-list">
            {value.pageRanges.map((range, index) => (
              <li key={index} className="list-row">
                <span>
                  {juzPartName(range) && <strong>{juzPartName(range)} · </strong>}
                  {describeParts(partsOfRange(range))}
                </span>
                <button
                  className="link"
                  onClick={() => onChange({ ...value, pageRanges: value.pageRanges.filter((_, i) => i !== index) })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
