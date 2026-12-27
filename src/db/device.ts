// What belongs to this device only, such as the folder chosen for the save
// file and the sync code. It has a database of its own, so it can never end up in a save file
// or on another device, and replacing all the records does not touch it.

import Dexie from 'dexie';
import type { CloudRow } from '../logic/cloudMessages';
import type { BackupFile } from './backup';

/** What the cloud held when this device last looked, so only differences need to travel. */
export interface CloudCopy {
  store: string;
  revision: number;
  rows: CloudRow[];
}

interface DeviceValues {
  /** The folder the save file is written to, in browsers that can open one. */
  saveFolder: FileSystemDirectoryHandle;
  /** Only there while this device is syncing. */
  syncCode: string;
  cloudCopy: CloudCopy;
  /** What was here before syncing followed a replacement made on the other device. */
  beforeReplacement: BackupFile;
}

export const deviceStore = new Dexie('quran-tracker-device');
deviceStore.version(1).stores({ values: 'name' });

export async function rememberOnDevice<Name extends keyof DeviceValues>(name: Name, value: DeviceValues[Name]): Promise<void> {
  await deviceStore.table('values').put({ name, value });
}

export async function recallFromDevice<Name extends keyof DeviceValues>(name: Name): Promise<DeviceValues[Name] | null> {
  const record = await deviceStore.table('values').get(name);
  return record?.value ?? null;
}

export async function forgetOnDevice(...names: (keyof DeviceValues)[]): Promise<void> {
  await deviceStore.table('values').bulkDelete(names);
}
