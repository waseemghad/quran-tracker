import { useState, type FormEvent } from 'react';
import { readAllRecords } from '../../../db/allRecords';
import { looksLikeSyncCode, lookInCloud, SyncError } from '../../../db/cloud';
import type { LocalDate } from '../../../logic/dates';
import { followsReplacement, isEmpty } from '../../../logic/merge';
import type { AllRecords } from '../../../logic/types';
import { SYNC_WORDS, type CloudSync } from '../../useCloudSync';
import type { SaveProgress } from '../../useSaveProgress';
import { Sheet } from '../Sheet';
import { Comparison } from './Comparison';

interface Props {
  today: LocalDate;
  sync: CloudSync;
  progress: SaveProgress;
}

export function SyncSettings({ today, sync, progress }: Props) {
  return (
    <section className="card">
      <h2>Sync</h2>
      {sync.connected ? (
        <Connected sync={sync} />
      ) : (
        <Connect today={today} sync={sync} progress={progress} />
      )}
    </section>
  );
}

function Connected({ sync }: { sync: CloudSync }) {
  function stop() {
    const question = 'Stop syncing on this device? Everything stays here, and in the cloud for your other device.';
    if (window.confirm(question)) sync.disconnect();
  }

  return (
    <>
      <p className="done-note" role="status">
        {sync.message}
      </p>
      {sync.replaced && (
        <p className="small">
          Everything was replaced on your other device, and this one followed.{' '}
          <button className="link" onClick={sync.saveReplaced}>
            Save what was here before
          </button>
        </p>
      )}
      <button className="link small" onClick={stop}>
        Stop syncing on this device
      </button>
    </>
  );
}

/** Both sides, once the code turned out to be right and this device has something to lose. */
interface BothSides {
  code: string;
  inCloud: AllRecords;
  here: AllRecords;
}

function Connect({ today, sync, progress }: Props) {
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const [asking, setAsking] = useState<BothSides | null>(null);

  async function check(event: FormEvent) {
    event.preventDefault();
    const code = typed.trim();
    if (!looksLikeSyncCode(code)) {
      setMessage('That is not a sync code. Copy the whole code, without spaces.');
      return;
    }
    setChecking(true);
    setMessage('');
    try {
      const inCloud = await lookInCloud(code);
      const here = await readAllRecords();
      if (isEmpty(here)) await sync.connect(code);
      else setAsking({ code, inCloud, here });
    } catch (error) {
      setMessage(explain(error));
    }
    setChecking(false);
  }

  return (
    <>
      <p className="muted small">
        Keeps your devices the same by themselves. Enter the same sync code once on each device. It stays on the device and is
        never in a save file.
      </p>
      <form className="form-row" onSubmit={check}>
        <label className="sync-code">
          <span className="label">Sync code</span>
          <input type="password" autoComplete="current-password" value={typed} onChange={(event) => setTyped(event.target.value)} />
        </label>
        <button className="secondary" disabled={checking || typed === ''}>
          {checking ? 'Checking…' : 'Connect'}
        </button>
      </form>
      {message && (
        <p className="warning" role="status">
          {message}
        </p>
      )}
      {asking && <FirstMerge {...asking} today={today} sync={sync} progress={progress} onDone={() => setAsking(null)} />}
    </>
  );
}

function explain(error: unknown): string {
  const reason = error instanceof SyncError ? error.reason : 'server';
  if (reason === 'wrong-code') return 'That code was not accepted.';
  if (reason === 'offline') return 'The cloud could not be reached. Check the connection and try again.';
  if (reason === 'server') return 'The cloud had a problem. Try again in a moment.';
  return SYNC_WORDS[reason];
}

/** The first time this device connects: a backup, then how much is on each side, then the merge. */
function FirstMerge({ code, inCloud, here, today, sync, progress, onDone }: BothSides & Props & { onDone: () => void }) {
  const [backedUp, setBackedUp] = useState(false);

  async function merge() {
    onDone();
    await sync.connect(code);
  }

  if (!backedUp) {
    return (
      <Sheet title="Save a backup first" onClose={onDone}>
        <p>The code is right. This device already has records, so keep a copy of them before they are merged with the cloud.</p>
        <button className="primary" onClick={async () => setBackedUp(await progress.saveDatedBackup())}>
          Save a backup
        </button>
      </Sheet>
    );
  }

  return (
    <Sheet title="Merge and sync?" onClose={onDone}>
      <Comparison
        label="In the cloud"
        note={isEmpty(inCloud) ? 'nothing saved yet' : 'from your other device'}
        theirs={inCloud}
        here={here}
        today={today}
      />
      <p>Keeps what is in both. Where they differ, the newest change is kept. From then on the two stay the same.</p>
      {followsReplacement(here, inCloud) && (
        <p className="warning">
          Everything was replaced on your other device. Merging follows that, so what was recorded here before then is replaced
          too.
        </p>
      )}
      <button className="primary" onClick={merge}>
        Merge and sync
      </button>
    </Sheet>
  );
}
