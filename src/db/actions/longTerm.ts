// The long-term loop: completing, swapping and choosing where it starts.

import type { LocalDate } from '../../logic/dates';
import { joinParts } from '../../logic/parts';
import type { Portion } from '../../logic/portions';
import { longTermRevisionId, loopStartId } from '../../logic/recordIds';
import type { LoopStart } from '../../logic/types';
import { db } from '../database';
import { change, now, removeRecord, saveRecord } from '../records';

/** Marks a long-term portion complete, which moves the loop on from the next day. */
export async function completeLongTermPortion(date: LocalDate, portion: Portion): Promise<void> {
  await saveRecord('revisions', {
    id: longTermRevisionId(date, portion.id),
    date,
    kind: 'long-term',
    parts: portion.parts,
    portionId: portion.id,
    advancesLoop: true,
    recordedAt: now(),
  });
}

/** Swaps today's portion: the loop now carries on from `portion`. */
export async function swapTodaysPortion(date: LocalDate, portion: Portion): Promise<void> {
  await saveLoopStart(date, portion, 'swap');
}

/** Swap back: removes the swap, so the loop is where it was before. */
export async function undoSwap(swapId: string): Promise<void> {
  await removeRecord('loopStarts', swapId);
}

/** Chooses which portion the loop starts on (first-time setup, or later). */
export async function setLoopStart(date: LocalDate, portion: Portion): Promise<void> {
  await saveLoopStart(date, portion, 'setup');
}

async function saveLoopStart(date: LocalDate, portion: Portion, reason: LoopStart['reason']): Promise<void> {
  await saveRecord('loopStarts', {
    id: loopStartId(date, portion.id, reason),
    date,
    portionId: portion.id,
    parts: portion.parts,
    reason,
    recordedAt: now(),
  });
}

/** Moves a completed portion to another date, joining one of the same portion already there. */
export async function changeRevisionDate(id: string, date: LocalDate): Promise<void> {
  await change(async () => {
    const record = await db.revisions.get(id);
    if (!record || record.date === date) return;
    const newId = longTermRevisionId(date, record.portionId);
    const alreadyThere = await db.revisions.get(newId);
    await removeRecord('revisions', id);
    await saveRecord('revisions', {
      ...record,
      id: newId,
      date,
      parts: joinParts([...record.parts, ...(alreadyThere?.parts ?? [])]),
    });
  });
}

export async function deleteRevision(id: string): Promise<void> {
  await removeRecord('revisions', id);
}
