import { useState } from 'react';
import { recordMemorised } from '../../db/actions';
import type { LocalDate } from '../../logic/dates';
import { describeParts } from '../../logic/format';
import { wholePage, wholePages } from '../../logic/parts';
import { isValidPage, TOTAL_PAGES } from '../../quran/quran';
import { PageDetails } from './PageDetails';

interface Props {
  date: LocalDate;
  suggestedPage: number | null;
  step: 1 | -1;
  onDone: () => void;
  onCancel: () => void;
}

/** Records one or more pages memorised today, starting with the suggested page. */
export function RecordPagesForm({ date, suggestedPage, step, onDone, onCancel }: Props) {
  const [pages, setPages] = useState<string[]>([String(suggestedPage ?? 1)]);
  const [message, setMessage] = useState('');

  const parsedPages = pages.map(Number);
  const allValid = parsedPages.every(isValidPage);

  function changePage(index: number, value: string) {
    setPages(pages.map((page, i) => (i === index ? value : page)));
  }

  function addAnotherPage() {
    // Suggest the page after the last one in the list, in the memorising direction.
    const last = Number(pages[pages.length - 1]);
    const next = isValidPage(last + step) ? last + step : last;
    setPages([...pages, String(next)]);
  }

  async function save() {
    const { alreadyMemorised } = await recordMemorised(date, wholePages(parsedPages));
    if (alreadyMemorised.length > 0) {
      setMessage(`Already recorded, so left as before: ${describeParts(alreadyMemorised).toLowerCase()}.`);
      return;
    }
    onDone();
  }

  return (
    <div className="form">
      {pages.map((page, index) => (
        <div key={index} className="form-row">
          <label>
            <span className="label">Page</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={TOTAL_PAGES}
              value={page}
              onChange={(event) => changePage(index, event.target.value)}
            />
          </label>
          {isValidPage(Number(page)) && <PageDetails part={wholePage(Number(page))} />}
          {pages.length > 1 && (
            <button className="link" onClick={() => setPages(pages.filter((_, i) => i !== index))}>
              Remove
            </button>
          )}
        </div>
      ))}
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
