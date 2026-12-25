import { useState } from 'react';
import { answerNotYet } from '../../db/actions';
import { updateSettings } from '../../db/settings';
import { describeParts } from '../../logic/format';
import type { PagePart } from '../../logic/parts';
import type { TodayView } from '../../logic/today';
import type { MemorisingDirection, Settings } from '../../logic/types';
import { isValidPage, TOTAL_PAGES } from '../../quran/quran';
import { JobCard } from './JobCard';
import { PageDetails } from './PageDetails';
import { RecordPagesForm } from './RecordPagesForm';

interface Props {
  view: TodayView;
  settings: Settings;
  /** Everything memorised so far. */
  learned: PagePart[];
}

export function MemorisationSection({ view, settings, learned }: Props) {
  const [recording, setRecording] = useState(false);
  const [changingNextPage, setChangingNextPage] = useState(false);
  // Greys the button, so it shows at a glance that today's memorising is done.
  const doneToday = view.memorisedToday.length > 0;
  const step = settings.direction === 'forwards' ? 1 : -1;

  return (
    <JobCard job="memorise" title="Memorisation">
      {view.askDailyQuestion && !recording && (
        <div className="question">
          <p className="question-text">Have you memorised anything new today?</p>
          <div className="buttons">
            <button className="primary" onClick={() => setRecording(true)}>
              Yes
            </button>
            <button className="secondary" onClick={() => answerNotYet(view.date)}>
              Not yet
            </button>
          </div>
        </div>
      )}

      {recording ? (
        <RecordPagesForm
          date={view.date}
          suggestedPage={view.nextPart?.page ?? null}
          learned={learned}
          step={step}
          onDone={() => setRecording(false)}
          onCancel={() => setRecording(false)}
        />
      ) : (
        <>
          {doneToday && (
            <p className="done-note">
              Memorised today: {describeParts(view.memorisedToday).toLowerCase()}. Revision starts tomorrow.
            </p>
          )}

          <h3>Next to memorise</h3>
          {view.nextPart === null ? (
            <p>Every page is memorised.</p>
          ) : (
            <PageDetails part={view.nextPart} />
          )}

          {changingNextPage ? (
            <NextPageForm settings={settings} suggested={view.nextPart?.page ?? null} onDone={() => setChangingNextPage(false)} />
          ) : (
            <div className="buttons">
              {!view.askDailyQuestion && (
                <button className={doneToday ? 'done' : 'primary'} onClick={() => setRecording(true)}>
                  {doneToday ? 'Record more' : 'Record a page'}
                </button>
              )}
              <button className="link" onClick={() => setChangingNextPage(true)}>
                Change next page
              </button>
            </div>
          )}
        </>
      )}
    </JobCard>
  );
}

function NextPageForm({
  settings,
  suggested,
  onDone,
}: {
  settings: Settings;
  suggested: number | null;
  onDone: () => void;
}) {
  const [page, setPage] = useState(String(suggested ?? 1));
  const [direction, setDirection] = useState<MemorisingDirection>(settings.direction);
  const valid = isValidPage(Number(page));

  async function save() {
    await updateSettings({ nextPageOverride: Number(page), direction });
    onDone();
  }

  async function useSuggestion() {
    await updateSettings({ nextPageOverride: null, direction });
    onDone();
  }

  return (
    <div className="form">
      <label>
        <span className="label">Next page</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={TOTAL_PAGES}
          value={page}
          onChange={(event) => setPage(event.target.value)}
        />
      </label>
      <fieldset className="choice">
        <legend className="label">Direction</legend>
        <label>
          <input type="radio" checked={direction === 'forwards'} onChange={() => setDirection('forwards')} />
          Forwards (towards page {TOTAL_PAGES})
        </label>
        <label>
          <input type="radio" checked={direction === 'backwards'} onChange={() => setDirection('backwards')} />
          Backwards (towards page 1)
        </label>
      </fieldset>
      <div className="buttons">
        <button className="primary" disabled={!valid} onClick={save}>
          Save
        </button>
        {settings.nextPageOverride !== null && (
          <button className="secondary" onClick={useSuggestion}>
            Use the suggested page
          </button>
        )}
        <button className="secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
    </div>
  );
}
