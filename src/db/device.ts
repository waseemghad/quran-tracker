// What belongs to this device only, such as the folder chosen for the save
// file. It has a database of its own, so it can never end up in a save file
// or on another device, and replacing all the records does not touch it.

import Dexie from 'dexie';

interface DeviceValues {
  /** The folder the save file is written to, in browsers that can open one. */
  saveFolder: FileSystemDirectoryHandle;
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
