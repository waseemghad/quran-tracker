// Custom portions and the order of the loop.

import type { PortionSelection } from '../../logic/types';
import { change, removeRecord, saveRecord } from '../records';
import { loadSettings, updateSettings } from '../settings';

/** Creates a custom portion. It lands in the loop where its first page falls. */
export async function createCustomPortion(name: string, selection: PortionSelection): Promise<string> {
  // Unlike other records, two portions with the same contents are still two portions.
  const id = crypto.randomUUID();
  await saveRecord('customPortions', { id, name, selection });
  return id;
}

export async function updateCustomPortion(id: string, name: string, selection: PortionSelection): Promise<void> {
  await saveRecord('customPortions', { id, name, selection });
}

/** Deletes a custom portion; what it held goes back to the juz portions automatically. */
export async function deleteCustomPortion(id: string): Promise<void> {
  await change(async () => {
    await removeRecord('customPortions', id);
    const { portionOrder } = await loadSettings();
    if (portionOrder.includes(id)) {
      await updateSettings({ portionOrder: portionOrder.filter((portionId) => portionId !== id) });
    }
  });
}

/** Saves a new loop order (every portion id, in order). The place in the loop is unaffected. */
export async function savePortionOrder(portionIds: string[]): Promise<void> {
  await updateSettings({ portionOrder: portionIds });
}
