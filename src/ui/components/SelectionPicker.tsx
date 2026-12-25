import { useState } from 'react';
import { describeParts } from '../../logic/format';
import { pagesOf, wholePages } from '../../logic/parts';
import type { PortionSelection } from '../../logic/types';
import { getSurah, isValidPage, TOTAL_JUZ, TOTAL_PAGES, TOTAL_SURAHS } from '../../quran/quran';
import { SurahName } from './SurahNames';

/** What the picker holds while you choose: page ranges are kept as ranges so they read naturally. */
export interface PickerValue {
  juzs: number[];
  surahs: number[];
  pageRanges: [number, number][];
}

export const emptyPicker = (): PickerValue => ({ juzs: [], surahs: [], pageRanges: [] });

const numbersFrom = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

export function pickerToSelection(value: PickerValue): PortionSelection {
  const pages = value.pageRanges.flatMap(([from, to]) => numbersFrom(to - from + 1).map((offset) => from + offset - 1));
  return { juzs: value.juzs, surahs: value.surahs, parts: wholePages([...new Set(pages)].sort((a, b) => a - b)) };
}

/** Turns a saved list of pages back into ranges, e.g. [1,2,3,7] → [[1,3],[7,7]]. */
export function selectionToPicker(selection: PortionSelection): PickerValue {
  const ranges: [number, number][] = [];
  for (const page of pagesOf(selection.parts)) {
    const last = ranges[ranges.length - 1];
    if (last && page === last[1] + 1) last[1] = page;
    else ranges.push([page, page]);
  }
  return { juzs: selection.juzs, surahs: selection.surahs, pageRanges: ranges };
}

function toggle(list: number[], value: number): number[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value].sort((a, b) => a - b);
}

/** Choose any mix of whole juz, surahs and page ranges. Used by setup and by custom portions. */
export function SelectionPicker({ value, onChange }: { value: PickerValue; onChange: (value: PickerValue) => void }) {
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [surahFilter, setSurahFilter] = useState('');

  const from = Number(rangeFrom);
  const to = Number(rangeTo);
  const rangeValid = isValidPage(from) && isValidPage(to) && from <= to;

  function addRange() {
    onChange({ ...value, pageRanges: [...value.pageRanges, [from, to]] });
    setRangeFrom('');
    setRangeTo('');
  }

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
                  checked={value.surahs.includes(number)}
                  onChange={() => onChange({ ...value, surahs: toggle(value.surahs, number) })}
                />
                <span className="tick-text">
                  <span>
                    {number}. <SurahName number={number} />
                  </span>
                  <span className="muted small">{describeParts(wholePages(getSurah(number).pages))}</span>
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
        {value.pageRanges.length > 0 && (
          <ul className="plain-list">
            {value.pageRanges.map(([rangeStart, rangeEnd], index) => (
              <li key={index} className="list-row">
                <span>{rangeStart === rangeEnd ? `Page ${rangeStart}` : `Pages ${rangeStart}–${rangeEnd}`}</span>
                <button
                  className="link"
                  onClick={() => onChange({ ...value, pageRanges: value.pageRanges.filter((_, i) => i !== index) })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
