import { useState } from 'react';
import { completeLongTermPortion, swapTodaysPortion, undoSwap } from '../../db/actions';
import { describePages } from '../../logic/format';
import type { Portion } from '../../logic/portions';
import type { TodayView } from '../../logic/today';
import { SurahName, SurahNames } from './SurahNames';

export function LongTermSection({ view }: { view: TodayView }) {
  const [choosingSwap, setChoosingSwap] = useState(false);
  const loop = view.loop;

  if (!loop) {
    return (
      <section className="card">
        <h2>Long-term revision</h2>
        <p className="muted">Nothing is in long-term revision yet.</p>
      </section>
    );
  }

  async function swapTo(portion: Portion) {
    await swapTodaysPortion(view.date, portion);
    setChoosingSwap(false);
  }

  return (
    <section className="card">
      <h2>Long-term revision</h2>
      <PortionSummary portion={loop.portion} />
      <p className="muted small">
        Portion {loop.position} of {loop.total}
      </p>

      {loop.doneToday ? (
        <p className="done-note">Done for today. Tomorrow: {loop.next.name}.</p>
      ) : choosingSwap ? (
        <div className="form">
          <p className="label">Revise this portion today instead. The loop carries on from it.</p>
          <ul className="choice-list">
            {view.loopPortions
              .filter((portion) => portion.id !== loop.portion.id)
              .map((portion) => (
                <li key={portion.id}>
                  <button className="choice-button" onClick={() => swapTo(portion)}>
                    <strong>{portion.name}</strong>
                    <span className="muted small"> · {describePages(portion.pages)}</span>
                  </button>
                </li>
              ))}
          </ul>
          <button className="secondary" onClick={() => setChoosingSwap(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <>
          <p className="muted small">Next: {loop.next.name}</p>
          <div className="buttons">
            <button className="primary" onClick={() => completeLongTermPortion(view.date, loop.portion)}>
              Mark complete
            </button>
            {loop.activeSwap && (
              <button className="secondary" onClick={() => undoSwap(loop.activeSwap!.id)}>
                Swap back
              </button>
            )}
            {view.loopPortions.length > 1 && (
              <button className="secondary" onClick={() => setChoosingSwap(true)}>
                Swap today's portion
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function PortionSummary({ portion }: { portion: Portion }) {
  return (
    <div className="portion-summary">
      <div className="page-title">{portion.name}</div>
      <div>{describePages(portion.pages)}</div>
      <div className="muted small">
        {portion.surahs.length > MAX_SURAHS_LISTED ? (
          // A juz like 30 holds 37 surahs; the first and last say enough.
          <>
            <SurahName number={portion.surahs[0]} /> to{' '}
            <SurahName number={portion.surahs[portion.surahs.length - 1]} /> · {portion.surahs.length} surahs
          </>
        ) : (
          <SurahNames numbers={portion.surahs} />
        )}
      </div>
    </div>
  );
}

const MAX_SURAHS_LISTED = 4;
