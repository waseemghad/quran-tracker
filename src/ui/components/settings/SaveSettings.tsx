import type { LocalDate } from '../../../logic/dates';
import type { SaveProgress } from '../../useSaveProgress';
import { SaveProgressButton } from '../SaveProgressButton';
import { LoadSaveFile } from './LoadSaveFile';

export function SaveSettings({ today, progress }: { today: LocalDate; progress: SaveProgress }) {
  return (
    <section className="card">
      <h2>Save file</h2>
      <p className="muted small">
        Everything is stored on this device. Save it to a file now and then as a backup, to bring your devices together, or to
        share your progress with someone.
      </p>
      <div className="buttons">
        <SaveProgressButton progress={progress} look="primary" />
        <LoadSaveFile today={today} progress={progress} />
      </div>
      {progress.message && (
        <p className="done-note" role="status">
          {progress.message}
        </p>
      )}
      {progress.canOpenFolders && (
        <p className="save-folder muted small">
          {progress.folderName === null ? (
            'The first time you save, choose the folder to keep the file in.'
          ) : (
            <>
              Saves to the folder “{progress.folderName}”.
              <button className="link" disabled={progress.saving} onClick={progress.changeFolder}>
                Change folder
              </button>
            </>
          )}
        </p>
      )}
      <button className="link small" onClick={progress.saveDatedBackup}>
        Save a separate backup with today's date
      </button>
    </section>
  );
}
