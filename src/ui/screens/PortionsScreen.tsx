import { useState } from 'react';
import { deleteCustomPortion, savePortionOrder } from '../../db/actions';
import { answeredOn, type StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { describePages } from '../../logic/format';
import { longTermPagesOn } from '../../logic/pageStatus';
import { nextPageToMemorise } from '../../logic/nextPage';
import { buildAllPortions, portionBeingMemorised, type Portion } from '../../logic/portions';
import { buildTodayView } from '../../logic/today';
import { PortionSurahs } from '../components/PortionSurahs';
import { PortionEditor } from './PortionEditor';

interface Props {
  today: LocalDate;
  data: StoredData;
}

/** The long-term loop in order, with the tools for custom portions. */
export function PortionsScreen({ today, data }: Props) {
  // null: the list. 'new': creating a portion. Otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const { facts, settings } = data;

  const longTermPages = longTermPagesOn(today, facts, settings.shortTermDays);
  const allPortions = buildAllPortions(longTermPages, facts.customPortions, settings.portionOrder);
  const loop = buildTodayView(today, facts, settings, answeredOn(today, data)).loop;
  const memorising = portionBeingMemorised(allPortions, nextPageToMemorise(facts, settings));
  // Juz portions with nothing in long-term revision are left out, unless you
  // are memorising into them; custom portions always show.
  const shown = allPortions.filter(
    (portion) => portion.kind === 'custom' || portion.pages.length > 0 || portion === memorising,
  );
  const loopIds = allPortions.filter((portion) => portion.pages.length > 0).map((portion) => portion.id);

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

  async function remove(portion: Portion) {
    if (!window.confirm(`Delete the portion "${portion.name}"? Its pages go back to their juz portions.`)) return;
    await deleteCustomPortion(portion.id);
  }

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>Portions</h1>
        <p className="muted">
          Long-term revision goes through these one a day, in this order, then starts again from the top.
        </p>
      </header>

      <div className="buttons">
        <button className="primary" onClick={() => setEditing('new')}>
          New custom portion
        </button>
      </div>

      {shown.length === 0 && <p className="muted">Nothing is in long-term revision yet.</p>}

      <ol className="portion-list">
        {shown.map((portion, index) => {
          const position = loopIds.indexOf(portion.id) + 1;
          const isToday = loop?.portion.id === portion.id;
          const isMemorising = portion === memorising;
          const classes = ['card', 'portion-item', isToday && 'today', isMemorising && 'memorising'];
          return (
            <li key={portion.id} className={classes.filter(Boolean).join(' ')}>
              <div className="portion-main">
                <div className="portion-heading">
                  <span className="portion-position">{position > 0 ? position : '–'}</span>
                  <span className="page-title">{portion.name}</span>
                  {isToday && <span className="badge">{loop?.doneToday ? 'Done today' : 'Today'}</span>}
                  {isMemorising && <span className="badge memorising-badge">Memorising</span>}
                </div>
                <div>{portion.pages.length > 0 ? describePages(portion.pages) : 'Nothing to revise yet'}</div>
                {portion.surahs.length > 0 && (
                  <div className="muted small">
                    <PortionSurahs surahs={portion.surahs} />
                  </div>
                )}
                {portion.kind === 'custom' && portion.waitingPages.length > 0 && (
                  <p className="muted small">
                    Not in long-term revision yet: {describePages(portion.waitingPages).toLowerCase()}. They join
                    automatically once they qualify.
                  </p>
                )}
                {portion.kind === 'custom' && (
                  <div className="buttons">
                    <button className="secondary" onClick={() => setEditing(portion.id)}>
                      Edit
                    </button>
                    <button className="link danger" onClick={() => remove(portion)}>
                      Delete
                    </button>
                  </div>
                )}
              </div>
              <div className="move-buttons">
                <button className="secondary" aria-label={`Move ${portion.name} up`} disabled={index === 0} onClick={() => move(portion, -1)}>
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
            </li>
          );
        })}
      </ol>
    </main>
  );
}
