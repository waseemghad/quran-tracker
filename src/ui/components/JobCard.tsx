import { useState, type ReactNode } from 'react';

interface Props {
  /** Also the class name that gives the card its colour (see jobs.css). */
  job: 'memorise' | 'short-term' | 'long-term';
  title: string;
  /** What was finished, such as "5 pages". Null while there is work left. */
  finished?: string | null;
  /** A line to keep in sight under a finished card. */
  note?: string | null;
  /** Something small beside the heading. */
  aside?: ReactNode;
  children: ReactNode;
}

/** One of the three jobs on Today, in its own colour. A finished one shrinks to a line that opens again. */
export function JobCard({ job, title, finished = null, note = null, aside, children }: Props) {
  const [reopened, setReopened] = useState(false);

  if (finished === null) {
    return (
      <section className={`card job ${job}`}>
        <div className="job-heading">
          <h2>{title}</h2>
          {aside}
        </div>
        {children}
      </section>
    );
  }

  return (
    <section className={`card job finished ${job}`}>
      <h2>
        <button className="finished-line" aria-expanded={reopened} onClick={() => setReopened(!reopened)}>
          <span className="done-mark" aria-label="Done:">
            ✓
          </span>
          <span className="finished-text">
            {title} <span className="muted small">{finished}</span>
          </span>
          <span className="chevron" aria-hidden="true" />
        </button>
      </h2>
      {note && <p className="finished-note muted small">{note}</p>}
      {reopened && <div className="reopened">{children}</div>}
    </section>
  );
}
