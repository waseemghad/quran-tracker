import type { ReactNode } from 'react';
import { describeParts } from '../../logic/format';
import type { Portion } from '../../logic/portions';
import { PortionSurahs } from './PortionSurahs';

interface Props {
  portion: Portion;
  /** Its place in the loop, or null while it has nothing to revise. */
  position: number | null;
  today: 'due' | 'done' | null;
  isMemorising: boolean;
  /** Only the name and pages, to see more of the list while changing its order. */
  brief: boolean;
  /** The buttons at the end of the row. */
  children: ReactNode;
}

/** One portion in the list: its name first, then its pages and surahs. */
export function PortionRow({ portion, position, today, isMemorising, brief, children }: Props) {
  const classes = ['card', 'portion-row', today && 'is-today', isMemorising && 'is-memorising', brief && 'is-brief'];
  return (
    <li className={classes.filter(Boolean).join(' ')}>
      <span className="portion-position muted">{position ?? '–'}</span>
      <div className="portion-main">
        <div className="line">
          <span className="page-title">{portion.name}</span>
          {today && <span className="long-term job-label">{today === 'done' ? 'Done today' : 'Today'}</span>}
          {isMemorising && <span className="memorise job-label">Memorising</span>}
          <span className="muted small">
            {portion.parts.length > 0 ? describeParts(portion.parts) : 'Nothing to revise yet'}
          </span>
        </div>
        {!brief && portion.surahs.length > 0 && <PortionSurahs surahs={portion.surahs} />}
        {!brief && portion.kind === 'custom' && portion.waitingParts.length > 0 && (
          <p className="muted small">
            Not in long-term revision yet: {describeParts(portion.waitingParts).toLowerCase()}. They join automatically
            once they qualify.
          </p>
        )}
      </div>
      {children}
    </li>
  );
}
