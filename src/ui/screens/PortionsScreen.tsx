import { useState } from 'react';
import { savePortionOrder } from '../../db/actions';
import { answeredOn, type StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { nextPartToMemorise } from '../../logic/nextPage';
import { longTermPartsOn } from '../../logic/pageStatus';
import { buildAllPortions, defaultPortionOrder, isInPageOrder, portionBeingMemorised, type Portion } from '../../logic/portions';
import { buildTodayView } from '../../logic/today';
import { PortionRow } from '../components/PortionRow';
import { BreakDaysScreen } from './BreakDaysScreen';
import { PortionEditor } from './PortionEditor';

interface Props {
  today: LocalDate;
  data: StoredData;
}

/** The long-term loop in order, with the tools for custom portions. */
export function PortionsScreen({ today, data }: Props) {
  // null: the list. 'new': creating a portion. Otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);
  const [choosingBreakDays, setChoosingBreakDays] = useState(false);
  const { facts, settings } = data;

  const longTermParts = longTermPartsOn(today, facts, settings.shortTermDays);
  const allPortions = buildAllPortions(longTermParts, facts.customPortions, settings.portionOrder);
  const { loop, isBreakDay } = buildTodayView(today, facts, settings, answeredOn(today, data));
  const memorising = portionBeingMemorised(allPortions, nextPartToMemorise(facts, settings));
  // Juz portions with nothing in long-term revision are left out, unless you
  // are memorising into them; custom portions always show.
  const shown = allPortions.filter(
    (portion) => portion.kind === 'custom' || portion.parts.length > 0 || portion === memorising,
  );
  const loopIds = allPortions.filter((portion) => portion.parts.length > 0).map((portion) => portion.id);

  if (editing !== null) {
    return (
      <PortionEditor
        portionId={editing === 'new' ? null : editing}
        today={today}
        data={data}
        onClose={() => setEditing(null)}
      />
    );
  }

  if (choosingBreakDays) {
    return <BreakDaysScreen today={today} changes={facts.breakDays} onClose={() => setChoosingBreakDays(false)} />;
  }

  /**
   * Moves a portion one place up or down among those shown, by taking it out
   * of the full order (which also holds hidden, empty juz portions) and
   * putting it back just before or just after its visible neighbour.
   * Everything else keeps its place.
   */
  async function move(portion: Portion, direction: -1 | 1) {
    const neighbour = shown[shown.indexOf(portion) + direction];
    if (!neighbour) return;
    const order = allPortions.map((candidate) => candidate.id).filter((id) => id !== portion.id);
    const neighbourIndex = order.indexOf(neighbour.id);
    order.splice(direction === -1 ? neighbourIndex : neighbourIndex + 1, 0, portion.id);
    await savePortionOrder(order);
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Portions</h1>
        <p className="muted">
          Long-term revision goes through these one a day, in this order, then starts again from the top.
        </p>
      </header>

      <div className="buttons portion-tools">
        {!reordering && (
          <button className="primary" onClick={() => setEditing('new')}>
            New custom portion
          </button>
        )}
        {shown.length > 1 && (
          <button className={reordering ? 'primary' : 'secondary'} onClick={() => setReordering(!reordering)}>
            {reordering ? 'Done' : 'Change order'}
          </button>
        )}
        {reordering && !isInPageOrder(shown) && (
          <button className="secondary" onClick={() => savePortionOrder(defaultPortionOrder())}>
            Put in page order
          </button>
        )}
        {!reordering && (
          <button className="secondary" onClick={() => setChoosingBreakDays(true)}>
            Break days
          </button>
        )}
      </div>

      {shown.length === 0 && <p className="muted">Nothing is in long-term revision yet.</p>}

      <ol className="portion-list">
        {shown.map((portion, index) => {
          const isToday = loop?.portion.id === portion.id;
          return (
            <PortionRow
              key={portion.id}
              portion={portion}
              position={loopIds.includes(portion.id) ? loopIds.indexOf(portion.id) + 1 : null}
              today={!isToday ? null : loop.doneToday ? 'done' : isBreakDay ? 'next' : 'due'}
              isMemorising={portion === memorising}
              brief={reordering}
            >
              {reordering ? (
                <div className="move-buttons">
                  <button
                    className="secondary"
                    aria-label={`Move ${portion.name} up`}
                    disabled={index === 0}
                    onClick={() => move(portion, -1)}
                  >
                    ↑
                  </button>
                  <button
                    className="secondary"
                    aria-label={`Move ${portion.name} down`}
                    disabled={index === shown.length - 1}
                    onClick={() => move(portion, 1)}
                  >
                    ↓
                  </button>
                </div>
              ) : (
                portion.kind === 'custom' && (
                  <button className="link" aria-label={`Edit ${portion.name}`} onClick={() => setEditing(portion.id)}>
                    Edit
                  </button>
                )
              )}
            </PortionRow>
          );
        })}
      </ol>
    </main>
  );
}
