import { useState } from 'react';
import { isValidRange, type PageRange } from '../../logic/pageRanges';
import { TWELFTHS_IN_PAGE } from '../../logic/parts';
import { TOTAL_PAGES } from '../../quran/quran';

/** Adds one page or a range of whole pages. */
export function PageRangeForm({ onAdd }: { onAdd: (range: PageRange) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const fromPage = Number(from);
  // Leaving "To page" empty means just the one page.
  const toPage = to === '' ? fromPage : Number(to);
  const range = { fromPage, start: 0, toPage, end: TWELFTHS_IN_PAGE };

  function add() {
    onAdd(range);
    setFrom('');
    setTo('');
  }

  return (
    <div className="form-row">
      <label>
        <span className="label">From page</span>
        <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={from} onChange={(e) => setFrom(e.target.value)} />
      </label>
      <label>
        <span className="label">To page</span>
        <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={to} onChange={(e) => setTo(e.target.value)} />
      </label>
      <button className="secondary" disabled={!isValidRange(range)} onClick={add}>
        Add pages
      </button>
    </div>
  );
}
