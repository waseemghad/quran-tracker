import { useState } from 'react';
import { quarterChoices } from '../../logic/partChoices';
import { isValidRange, type PageRange } from '../../logic/pageRanges';
import { TWELFTHS_IN_PAGE, wholePage, type PagePart } from '../../logic/parts';
import { isValidPage, TOTAL_PAGES } from '../../quran/quran';
import { PartPicker } from './PartPicker';

/** Places partway down a page, in twelfths from the top. */
const PLACES = [
  { twelfths: 3, name: '¼ down' },
  { twelfths: 4, name: '⅓ down' },
  { twelfths: 6, name: 'Halfway' },
  { twelfths: 8, name: '⅔ down' },
  { twelfths: 9, name: '¾ down' },
];
const START_PLACES = [{ twelfths: 0, name: 'Top of page' }, ...PLACES];
const END_PLACES = [...PLACES, { twelfths: TWELFTHS_IN_PAGE, name: 'End of page' }];

/** Adds a range of pages, which can start and end partway through a page, or just part of one page. */
export function PageRangeForm({ onAdd }: { onAdd: (range: PageRange) => void }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(TWELFTHS_IN_PAGE);
  const [chosenPart, setChosenPart] = useState<PagePart | null>(null);

  const fromPage = Number(from);
  // Leaving "To page" empty means just the one page.
  const toPage = to === '' ? fromPage : Number(to);
  const onePage = isValidPage(fromPage) && toPage === fromPage;
  const part = chosenPart?.page === fromPage ? chosenPart : wholePage(fromPage);
  const range = onePage ? { fromPage, toPage, start: part.start, end: part.end } : { fromPage, toPage, start, end };
  const valid = isValidRange(range);

  function add() {
    onAdd(range);
    setFrom('');
    setTo('');
    setStart(0);
    setEnd(TWELFTHS_IN_PAGE);
    setChosenPart(null);
  }

  return (
    <>
      <div className="form-row">
        <label>
          <span className="label">From page</span>
          <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          <span className="label">To page</span>
          <input type="number" inputMode="numeric" min={1} max={TOTAL_PAGES} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {onePage && <PartPicker choices={quarterChoices(fromPage)} value={part} onChange={setChosenPart} />}
      {!onePage && valid && (
        <div className="form-row">
          <PlaceSelect label={`Start on page ${fromPage}`} places={START_PLACES} value={start} onChange={setStart} />
          <PlaceSelect label={`Finish on page ${toPage}`} places={END_PLACES} value={end} onChange={setEnd} />
        </div>
      )}
      <button className="secondary" disabled={!valid} onClick={add}>
        {onePage ? 'Add page' : 'Add range'}
      </button>
    </>
  );
}

interface PlaceSelectProps {
  label: string;
  places: typeof PLACES;
  value: number;
  onChange: (twelfths: number) => void;
}

function PlaceSelect({ label, places, value, onChange }: PlaceSelectProps) {
  return (
    <label>
      <span className="label">{label}</span>
      <select value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {places.map((place) => (
          <option key={place.twelfths} value={place.twelfths}>
            {place.name}
          </option>
        ))}
      </select>
    </label>
  );
}
