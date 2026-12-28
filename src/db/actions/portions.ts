// Custom portions and the order of the loop.

import { holdTheSame } from '../../logic/parts';
import { partsOfSelection } from '../../logic/portions';
import type { PortionSelection } from '../../logic/types';
import { db } from '../database';
import { change, removeRecord, saveRecord } from '../records';
import { loadSettings, updateSettings } from '../settings';

/** Creates a custom portion. It lands in the loop where its first page falls. */
export async function createCustomPortion(name: string, selection: PortionSelection): Promise<string> {
  // Unlike other records, two portions with the same contents are still two portions.
  const id = crypto.randomUUID();
  await saveRecord('customPortions', { id, name, selection });
  return id;
}

/** Changes a custom portion. If its pages change, it moves to where they are in the Quran. */
export async function updateCustomPortion(id: string, name: string, selection: PortionSelection): Promise<void> {
  await change(async () => {
    const previous = await db.customPortions.get(id);
    await saveRecord('customPortions', { id, name, selection });
    if (previous && !holdTheSame(partsOfSelection(previous.selection), partsOfSelection(selection))) {
      await forgetPlaceInOrder(id);
    }
  });
}

/** Deletes a custom portion; what it held goes back to the juz portions automatically. */
export async function deleteCustomPortion(id: string): Promise<void> {
  await change(async () => {
    await removeRecord('customPortions', id);
    await forgetPlaceInOrder(id);
  });
}

/** A portion that is not in the saved order is shown where its pages are. */
async function forgetPlaceInOrder(id: string): Promise<void> {
  const { portionOrder } = await loadSettings();
  if (!portionOrder.includes(id)) return;
  await updateSettings({ portionOrder: portionOrder.filter((portionId) => portionId !== id) });
}

/** Saves a new loop order (every portion id, in order). The place in the loop is unaffected. */
export async function savePortionOrder(portionIds: string[]): Promise<void> {
  await updateSettings({ portionOrder: portionIds });
}
