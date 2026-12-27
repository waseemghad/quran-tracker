import { useEffect, useState } from 'react';
import { BackupError, backupFileName, backupText, createBackup, SAVE_FILE_NAME } from '../db/backup';
import { recallFromDevice, rememberOnDevice } from '../db/device';
import { mergeFromFolder, saveToFolder } from '../db/saveFolder';
import type { LocalDate } from '../logic/dates';
import { giveFile, isCancelled } from './giveFile';

const READ_AND_WRITE = { mode: 'readwrite' } as const;

export interface SaveProgress {
  canOpenFolders: boolean;
  /** The folder the save file goes to, once one is chosen. */
  folderName: string | null;
  /** What happened last, in words. Empty until something has. */
  message: string;
  saving: boolean;
  save: () => Promise<void>;
  /** Chooses another folder and saves there. */
  changeFolder: () => Promise<void>;
  /** A separate file with today's date. Returns false if I changed my mind. */
  saveDatedBackup: () => Promise<boolean>;
  tell: (message: string) => void;
}

/**
 * "Save progress". Where the browser can open folders (Chrome on the Mac) it
 * writes to the folder I chose once, and merges in the file from there when
 * the app opens. Everywhere else it hands me the file. Either way it also syncs,
 * if this device is connected.
 */
export function useSaveProgress(today: LocalDate, syncNow: () => Promise<void>): SaveProgress {
  const [folder, setFolder] = useState<FileSystemDirectoryHandle | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const canOpenFolders = window.showDirectoryPicker !== undefined;

  /** Runs one thing at a time and puts anything that goes wrong into words. */
  async function attempt(work: () => Promise<void>): Promise<void> {
    setSaving(true);
    try {
      await work();
    } catch (error) {
      setMessage(explain(error));
    } finally {
      setSaving(false);
    }
  }

  // Once, when the app opens.
  useEffect(() => {
    attempt(async () => {
      const chosenBefore = await recallFromDevice('saveFolder');
      setFolder(chosenBefore);
      // Asking for permission needs a tap, so if the browser wants to ask again it waits for the button.
      if ((await chosenBefore?.queryPermission?.(READ_AND_WRITE)) !== 'granted') return;
      if (await mergeFromFolder(chosenBefore!, today)) {
        setMessage(`Brought in changes from the save file in ${chosenBefore!.name}.`);
      }
    });
  }, []);

  async function chooseFolder(): Promise<FileSystemDirectoryHandle> {
    const chosen = await window.showDirectoryPicker!({ id: 'quran-tracker', ...READ_AND_WRITE });
    await rememberOnDevice('saveFolder', chosen);
    setFolder(chosen);
    return chosen;
  }

  async function saveTo(target: FileSystemDirectoryHandle): Promise<void> {
    if ((await target.requestPermission?.(READ_AND_WRITE)) === 'denied') {
      setMessage(`Not saved: the browser is not allowed to change files in ${target.name}.`);
      return;
    }
    const { broughtInChanges } = await saveToFolder(target, today);
    const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    setMessage(`Saved to ${target.name} at ${time}${broughtInChanges ? ', with the changes already in the file there' : ''}.`);
  }

  async function give(name: string): Promise<boolean> {
    const outcome = await giveFile(name, backupText(await createBackup()));
    setMessage({ shared: `Shared ${name}.`, downloaded: `Downloaded ${name}.`, cancelled: 'Not saved.' }[outcome]);
    return outcome !== 'cancelled';
  }

  return {
    canOpenFolders,
    folderName: folder?.name ?? null,
    message,
    saving,
    save: () =>
      attempt(async () => {
        void syncNow(); // not waited for: an iPhone only opens the share sheet straight after a tap
        if (canOpenFolders) await saveTo(folder ?? (await chooseFolder()));
        else await give(SAVE_FILE_NAME);
      }),
    changeFolder: () => attempt(async () => saveTo(await chooseFolder())),
    saveDatedBackup: () => give(backupFileName(today)),
    tell: setMessage,
  };
}

function explain(error: unknown): string {
  if (isCancelled(error)) return 'Not saved: no folder was chosen.';
  if (error instanceof BackupError) return `The save file could not be used. ${error.message}`;
  if (error instanceof DOMException && error.name === 'NotFoundError') {
    return 'Not saved: the folder could not be found. Choose it again in Settings.';
  }
  console.error('Saving did not work', error);
  return 'The save file could not be opened. Everything is still on this device.';
}
