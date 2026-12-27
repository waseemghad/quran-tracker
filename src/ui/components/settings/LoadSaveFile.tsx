import { useState, type ChangeEvent } from 'react';
import { mergeIn, readAllRecords, replaceEverything } from '../../../db/allRecords';
import { BackupError, parseBackup, restoreBackup, type BackupFile } from '../../../db/backup';
import { localDateOf, type LocalDate } from '../../../logic/dates';
import { countPages } from '../../../logic/format';
import { followsReplacement, isEmpty } from '../../../logic/merge';
import { progressSummary } from '../../../logic/progress';
import { settingsFrom } from '../../../logic/settings';
import type { AllRecords } from '../../../logic/types';
import { briefDate, displayDate } from '../../displayDate';
import type { SaveProgress } from '../../useSaveProgress';
import { Sheet } from '../Sheet';

interface Props {
  today: LocalDate;
  progress: SaveProgress;
}

/** Loads a save file or a backup. An empty app takes it straight away; otherwise it asks what to do. */
export function LoadSaveFile({ today, progress }: Props) {
  const { tell } = progress;
  const [asking, setAsking] = useState<{ file: BackupFile; here: AllRecords } | null>(null);

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    event.target.value = ''; // so choosing the same file again still works
    if (!chosen) return;
    try {
      const file = parseBackup(await chosen.text());
      const here = await readAllRecords();
      if (isEmpty(here)) {
        await restoreBackup(file);
        tell(`Loaded the file from ${dayOf(file)}.`);
      } else {
        setAsking({ file, here });
      }
    } catch (error) {
      tell(error instanceof BackupError ? error.message : 'That file could not be read.');
    }
  }

  return (
    <>
      <label className="file-button">
        Load a save file
        <input type="file" accept="application/json,.json" onChange={open} />
      </label>
      {asking && <MergeOrReplace {...asking} today={today} progress={progress} onDone={() => setAsking(null)} />}
    </>
  );
}

interface MergeOrReplaceProps extends Props {
  file: BackupFile;
  here: AllRecords;
  onDone: () => void;
}

function MergeOrReplace({ file, here, today, progress, onDone }: MergeOrReplaceProps) {
  const { tell, saveDatedBackup } = progress;
  // Everything was replaced on the other device, so merging replaces what is older than that here too.
  const mergingReplaces = followsReplacement(here, file.data);

  /** Anything that removes what is here saves a backup first, and stops if that is cancelled. */
  async function finish(work: () => Promise<string>, backupFirst: boolean) {
    try {
      if (backupFirst && !(await saveDatedBackup())) tell('Nothing was changed, because the backup was not saved.');
      else tell(await work());
    } catch (error) {
      console.error('Loading the file did not work', error);
      tell('The file could not be loaded. Nothing was changed.');
    }
    onDone();
  }

  const merge = async () =>
    (await mergeIn(file.data))
      ? `Merged the file from ${dayOf(file)}.`
      : `Everything in the file from ${dayOf(file)} was already here.`;

  const replace = async () => {
    await replaceEverything(file.data);
    return `Replaced everything with the file from ${dayOf(file)}.`;
  };

  return (
    <Sheet title="Merge or replace?" onClose={onDone}>
      <dl className="compare">
        <div>
          <dt>In the file</dt>
          <dd>{countPages(pagesMemorised(file.data, today))}</dd>
          <dd className="muted small">saved {briefDate(localDateOf(new Date(file.exportedAt)), today)}</dd>
        </div>
        <div>
          <dt>On this device</dt>
          <dd>{countPages(pagesMemorised(here, today))}</dd>
          <dd className="muted small">now</dd>
        </div>
      </dl>

      <div className="edit-block">
        <h3>Merge</h3>
        <p>Keeps what is in both. Where they differ, the newest change is kept.</p>
        {mergingReplaces && (
          <p className="warning">
            Everything was replaced on your other device before this file was saved. Merging follows that, so what was
            recorded here before then is replaced too. A backup is saved first.
          </p>
        )}
        <button className="primary" onClick={() => finish(merge, mergingReplaces)}>
          Merge
        </button>
      </div>

      <div className="edit-block">
        <h3>Replace</h3>
        <p>
          Removes what is here and uses only the file. A backup of what is here is saved first. Your other device follows the
          next time the two are brought together.
        </p>
        <button className="secondary danger" onClick={() => finish(replace, true)}>
          Replace everything
        </button>
      </div>
    </Sheet>
  );
}

function dayOf(file: BackupFile): string {
  return displayDate(localDateOf(new Date(file.exportedAt)), false);
}

function pagesMemorised(records: AllRecords, today: LocalDate): number {
  return progressSummary(today, records, settingsFrom(records.settings).shortTermDays).memorisedPages;
}
