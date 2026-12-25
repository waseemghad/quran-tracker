import { useState } from 'react';
import { recordMemorised } from '../../db/actions';
import type { LocalDate } from '../../logic/dates';
import { describeParts } from '../../logic/format';
import { choicesWithin, keepOrSuggest } from '../../logic/partChoices';
import { subtractParts, wholePage, type PagePart } from '../../logic/parts';
import { isValidPage, TOTAL_PAGES } from '../../quran/quran';
import { PageDetails } from './PageDetails';
import { PartPicker } from './PartPicker';

interface Props {
  date: LocalDate;
  suggestedPage: number | null;
  /** Everything memorised so far, so only what is left of a page is offered. */
  learned: PagePart[];
  step: 1 | -1;
  onDone: () => void;
  onCancel: () => void;
}

/** What has been typed and tapped for one page. */
interface Row {
  page: string;
  /** Null until I choose a part myself. */
  chosen: PagePart | null;
}

/** Records one or more pages, or parts of pages, memorised today, starting with the suggested one. */
export function RecordPagesForm({ date, suggestedPage, learned, step, onDone, onCancel }: Props) {
  const [rows, setRows] = useState<Row[]>([{ page: String(suggestedPage ?? 1), chosen: null }]);
  const [message, setMessage] = useState('');

  const allValid = rows.every((row) => isValidPage(Number(row.page)));

  // Each row offers what is left after everything learned and the rows above it.
  const taken = [...learned];
  const entries = rows.map((row) => {
    const page = Number(row.page);
    if (!isValidPage(page)) return { page, available: [], part: null };
    const available = subtractParts([wholePage(page)], taken);
    // With nothing left the whole page is sent, and saving says it is already recorded.
    const part = keepOrSuggest(row.chosen, available) ?? wholePage(page);
    taken.push(part);
    return { page, available, part };
  });
  const parts = entries.flatMap((entry) => entry.part ?? []);

  function changeRow(index: number, change: Partial<Row>) {
    setRows(rows.map((row, i) => (i === index ? { ...row, ...change } : row)));
  }

  function addAnotherPage() {
    // The rest of the last page if some is left, otherwise the page after it
    // in the memorising direction.
    const last = entries[entries.length - 1].page;
    const someLeft = isValidPage(last) && subtractParts([wholePage(last)], taken).length > 0;
    const next = !someLeft && isValidPage(last + step) ? last + step : last;
    setRows([...rows, { page: String(next), chosen: null }]);
  }

  async function save() {
    const { alreadyMemorised } = await recordMemorised(date, parts);
    if (alreadyMemorised.length > 0) {
      setMessage(`Already recorded, so left as before: ${describeParts(alreadyMemorised).toLowerCase()}.`);
      return;
    }
    onDone();
  }

  return (
    <div className="form">
      {rows.map((row, index) => {
        const { available, part } = entries[index];
        return (
          <div key={index} className="form-row">
            <label>
              <span className="label">Page</span>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={TOTAL_PAGES}
                value={row.page}
                onChange={(event) => changeRow(index, { page: event.target.value, chosen: null })}
              />
            </label>
            {part && <PageDetails part={part} />}
            {rows.length > 1 && (
              <button className="link" onClick={() => setRows(rows.filter((_, i) => i !== index))}>
                Remove
              </button>
            )}
            {available.length > 0 && (
              <PartPicker choices={choicesWithin(available)} value={part} onChange={(chosen) => changeRow(index, { chosen })} />
            )}
          </div>
        );
      })}
      {!allValid && <p className="warning">Pages go from 1 to {TOTAL_PAGES}.</p>}
      {message && <p className="warning">{message}</p>}
      <div className="buttons">
        <button className="secondary" onClick={addAnotherPage}>
          Add another page
        </button>
      </div>
      <div className="buttons">
        <button className="primary" disabled={!allValid} onClick={save}>
          Save
        </button>
        <button className="secondary" onClick={message ? onDone : onCancel}>
          {message ? 'Close' : 'Cancel'}
        </button>
      </div>
    </div>
  );
}
