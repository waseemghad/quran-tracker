// The save file in a folder I chose, such as BACKUP in iCloud Drive. My other
// device may have saved there too, so the file is always merged in before it
// is written over.

import type { LocalDate } from '../logic/dates';
import { followsReplacement, hasSameRecords } from '../logic/merge';
import { mergeIn, readAllRecords } from './allRecords';
import {
  BackupError,
  backupText,
  createBackup,
  NewerVersionError,
  parseBackup,
  PREVIOUS_SAVE_FILE_NAME,
  safetyBackupFileName,
  SAVE_FILE_NAME,
  type BackupFile,
} from './backup';

/** Merges in what is in the folder, then writes everything back to it. */
export async function saveToFolder(folder: FileSystemDirectoryHandle, today: LocalDate): Promise<{ broughtInChanges: boolean }> {
  const text = await readFile(folder, SAVE_FILE_NAME);
  const inFolder = text === null ? null : readUnlessDamaged(text);
  const broughtInChanges = inFolder !== null && (await mergeBackupIn(inFolder, folder, today));

  const latest = await createBackup();
  // Saving twice must not push the earlier save out of the second file.
  if (inFolder && hasSameRecords(inFolder.data, latest.data)) return { broughtInChanges };
  if (inFolder) await writeFile(folder, PREVIOUS_SAVE_FILE_NAME, text!);
  await writeFile(folder, SAVE_FILE_NAME, backupText(latest));
  return { broughtInChanges };
}

/** Brings in what my other device saved to the folder. Returns whether anything here changed. */
export async function mergeFromFolder(folder: FileSystemDirectoryHandle, today: LocalDate): Promise<boolean> {
  const text = await readFile(folder, SAVE_FILE_NAME);
  return text !== null && mergeBackupIn(parseBackup(text), folder, today);
}

async function mergeBackupIn(backup: BackupFile, folder: FileSystemDirectoryHandle, today: LocalDate): Promise<boolean> {
  if (followsReplacement(await readAllRecords(), backup.data)) {
    await writeFile(folder, safetyBackupFileName(today), backupText(await createBackup()));
  }
  return mergeIn(backup.data);
}

/** Null if the file is damaged: everything is on this device, so it can safely be written again. */
function readUnlessDamaged(text: string): BackupFile | null {
  try {
    return parseBackup(text);
  } catch (error) {
    if (error instanceof BackupError && !(error instanceof NewerVersionError)) return null;
    throw error;
  }
}

/** The file's text, or null if there is no such file. */
async function readFile(folder: FileSystemDirectoryHandle, name: string): Promise<string | null> {
  try {
    const handle = await folder.getFileHandle(name);
    return await (await handle.getFile()).text();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null;
    throw error;
  }
}

/** The browser writes to a temporary copy first, so a failed save never leaves half a file. */
async function writeFile(folder: FileSystemDirectoryHandle, name: string, text: string): Promise<void> {
  const handle = await folder.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
}
