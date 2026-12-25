import { settingsFrom } from '../logic/settings';
import type { Settings } from '../logic/types';
import { db } from './database';
import { change, saveRecord } from './records';

export async function loadSettings(): Promise<Settings> {
  return settingsFrom(await db.settings.toArray());
}

/** Saves each changed setting as its own record. */
export async function updateSettings(changes: Partial<Settings>): Promise<void> {
  await change(async () => {
    for (const name of Object.keys(changes) as (keyof Settings)[]) {
      await saveRecord('settings', { id: name, value: changes[name]! });
    }
  });
}
