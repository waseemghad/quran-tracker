import { useState } from 'react';
import type { StoredData } from '../../db/loadAll';
import type { LocalDate } from '../../logic/dates';
import { describePages } from '../../logic/format';
import { buildHistory, historyWindowStart, trackingStartDate, type HistoryDay } from '../../logic/history';
import { TOTAL_JUZ } from '../../quran/quran';
import { DayEditor } from '../components/DayEditor';
import { PageChips } from '../components/PageChips';
import { displayDate } from '../displayDate';

interface Props {
  today: LocalDate;
  data: StoredData;
}

export function HistoryScreen({ today, data }: Props) {
  const [juzFilter, setJuzFilter] = useState<number | null>(null);
  const [windows, setWindows] = useState(1);
  // A date chosen in "Find a date": show just that day. Empty shows every day.
  const [foundDate, setFoundDate] = useState<LocalDate | ''>('');
  const [editing, setEditing] = useState<LocalDate | null>(null);

  const trackingStart = trackingStartDate(
    data.facts,
    data.dailyAnswers.map((answer) => answer.date),
    today,
  );
  const firstDate = foundDate || historyWindowStart(today, windows);
  const days = buildHistory(data.facts, {
    firstDate,
    lastDate: foundDate || today,
    today,
    trackingStart,
    shortTermDays: data.settings.shortTermDays,
    juzFilter,
  });
  const hasEarlier = !foundDate && firstDate > trackingStart;

  return (
    <main className="screen">
      <header className="screen-header">
        <h1>History</h1>
      </header>

      <section className="card">
        <div className="form-row">
          <label>
            <span className="label">Show</span>
            <select
              value={juzFilter ?? ''}
              onChange={(event) => setJuzFilter(event.target.value ? Number(event.target.value) : null)}
            >
              <option value="">All juz</option>
              {Array.from({ length: TOTAL_JUZ }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  Juz {index + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Find a date</span>
            <input
              type="date"
              value={foundDate}
              max={today}
              onChange={(event) => setFoundDate(event.target.value)}
            />
          </label>
          {foundDate && (
            <button className="secondary" onClick={() => setFoundDate('')}>
              Show all days
            </button>
          )}
        </div>
      </section>

      {days.length === 0 &&
        (foundDate ? (
          <section className="card">
            <p className="muted">Nothing recorded on {displayDate(foundDate)}.</p>
            <button className="secondary" onClick={() => setEditing(foundDate)}>
              Add something to this date
            </button>
          </section>
        ) : (
          <p className="muted">Nothing recorded in this period.</p>
        ))}
      {days.map((day) => (
        <HistoryDayCard key={day.date} day={day} onEdit={() => setEditing(day.date)} />
      ))}

      {hasEarlier && (
        <div className="buttons">
          <button className="secondary" onClick={() => setWindows(windows + 1)}>
            Show earlier days
          </button>
        </div>
      )}

      {editing && <DayEditor date={editing} data={data} onClose={() => setEditing(null)} />}
    </main>
  );
}

function HistoryDayCard({ day, onEdit }: { day: HistoryDay; onEdit: () => void }) {
  return (
    <section className="card history-day">
      <div className="history-day-header">
        <h2>{displayDate(day.date)}</h2>
        <button className="link" onClick={onEdit}>
          Edit
        </button>
      </div>
      <dl className="history-lines">
        {day.memorised.length > 0 && (
          <HistoryLine label="Memorised">
            <PageChips pages={day.memorised.map((entry) => entry.page)} />
          </HistoryLine>
        )}
        {day.shortTermRevised.length > 0 && (
          <HistoryLine label="Short-term revised">
            <PageChips pages={day.shortTermRevised.map((entry) => entry.page)} />
          </HistoryLine>
        )}
        {day.shortTermMissed.length > 0 && (
          <HistoryLine label="Short-term missed">
            <PageChips pages={day.shortTermMissed} missed />
          </HistoryLine>
        )}
        {day.longTermRevised.map((entry) => (
          <HistoryLine key={entry.recordId} label="Long-term revised">
            {entry.portionName} · {describePages(entry.pages)}
          </HistoryLine>
        ))}
        {day.longTermMissed && <HistoryLine label="Long-term">Missed</HistoryLine>}
        {day.finishedShortTerm.length > 0 && (
          <HistoryLine label="Finished short-term">
            <PageChips pages={day.finishedShortTerm} />
          </HistoryLine>
        )}
      </dl>
    </section>
  );
}

function HistoryLine({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}
