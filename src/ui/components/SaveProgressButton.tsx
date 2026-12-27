import type { SaveProgress } from '../useSaveProgress';

/** The same button on Today and in Settings. */
export function SaveProgressButton({ progress, look }: { progress: SaveProgress; look: 'primary' | 'secondary' }) {
  return (
    <button className={look} disabled={progress.saving} onClick={progress.save}>
      Save progress
    </button>
  );
}
