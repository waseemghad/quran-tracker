import { useState } from 'react';
import { completeLongTermPortion, swapTodaysPortion, undoSwap } from '../../db/actions';
import { describeParts } from '../../logic/format';
import type { Portion } from '../../logic/portions';
import type { TodayView } from '../../logic/today';
import { dayAhead } from '../displayDate';
import { JobCard } from './JobCard';
import { PortionSurahs } from './PortionSurahs';

export function LongTermSection({ view }: { view: TodayView }) {
  const [choosingSwap, setChoosingSwap] = useState(false);
  const [revisingAnyway, setRevisingAnyway] = useState(false);
  const loop = view.loop;

  if (!loop) {
    return (
      <JobCard job="long-term" title="Long-term revision">
        <p className="muted">Nothing is in long-term revision yet.</p>
      </JobCard>
    );
  }

  const nextDay = dayAhead(view.nextRevisionDay, view.date);

  if (view.isBreakDay && !loop.doneToday && !revisingAnyway) {
    return (
      <JobCard job="long-term" title="Long-term revision">
        <div className="break-day">
          <p>
            Break day. {loop.portion.name} is next, {nextDay}.
          </p>
          <button className="secondary" onClick={() => setRevisingAnyway(true)}>
            Revise anyway
          </button>
        </div>
      </JobCard>
    );
  }

  const breakTomorrow = loop.doneToday && nextDay !== 'tomorrow';

  async function swapTo(portion: Portion) {
    await swapTodaysPortion(view.date, portion);
    setChoosingSwap(false);
  }

  return (
    <JobCard
      job="long-term"
      title="Long-term revision"
      finished={loop.doneToday ? loop.portion.name : null}
      note={breakTomorrow ? `Tomorrow is a break day. ${loop.next.name} is next, ${nextDay}.` : null}
    >
      <PortionSummary portion={loop.portion} />
      <p className="loop-place muted small">
        <span>
          Portion {loop.position} of {loop.total}
        </span>
        {!breakTomorrow && (
          <span>
            {loop.doneToday ? 'Tomorrow' : 'Next'}: {loop.next.name}
          </span>
        )}
      </p>

      {loop.doneToday ? null : choosingSwap ? (
        <div className="form">
          <p className="label">Revise this portion today instead. The loop carries on from it.</p>
          <ul className="choice-list">
            {view.loopPortions
              .filter((portion) => portion.id !== loop.portion.id)
              .map((portion) => (
                <li key={portion.id}>
                  <button className="choice-button" onClick={() => swapTo(portion)}>
                    <strong>{portion.name}</strong>
                    <span className="muted small"> · {describeParts(portion.parts)}</span>
                  </button>
                </li>
              ))}
          </ul>
          <button className="secondary" onClick={() => setChoosingSwap(false)}>
            Cancel
          </button>
        </div>
      ) : (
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
              Swap portion
            </button>
          )}
        </div>
      )}
    </JobCard>
  );
}

function PortionSummary({ portion }: { portion: Portion }) {
  return (
    <div className="portion-summary">
      <div className="line">
        <span className="page-title">{portion.name}</span>
        <span>{describeParts(portion.parts)}</span>
      </div>
      <PortionSurahs surahs={portion.surahs} />
    </div>
  );
}
