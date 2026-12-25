// Ticking short-term revision, and putting pages into or out of it by hand.

import type { LocalDate } from '../../logic/dates';
import { overlapOf, subtractParts, type PagePart } from '../../logic/parts';
import { shortTermEventId, shortTermRevisionId } from '../../logic/recordIds';
import type { RevisionRecord, ShortTermEvent } from '../../logic/types';
import { db } from '../database';
import { change, now, removeRecord, saveRecord } from '../records';

/** Ticks or unticks parts for the day. Each part ticked is its own record. */
export async function setShortTermRevised(date: LocalDate, parts: PagePart[], revised: boolean): Promise<void> {
  await change(async () => {
    const ticks = (await db.revisions.where('date').equals(date).toArray()).filter((record) => record.kind === 'short-term');

    if (revised) {
      const alreadyTicked = ticks.flatMap((record) => record.parts);
      // One at a time, so two halves due on different days stay two records.
      for (const part of parts) {
        for (const missing of subtractParts([part], alreadyTicked)) await saveTick(date, missing, now());
      }
      return;
    }

    for (const record of ticks) {
      if (overlapOf(record.parts, parts).length === 0) continue;
      await untick(record, parts);
    }
  });
}

/** Removes the record, keeping a tick for any of it that was not meant. */
async function untick(record: RevisionRecord, parts: PagePart[]): Promise<void> {
  await removeRecord('revisions', record.id);
  for (const rest of subtractParts(record.parts, parts)) await saveTick(record.date, rest, record.recordedAt);
}

async function saveTick(date: LocalDate, part: PagePart, recordedAt: string): Promise<void> {
  await saveRecord('revisions', { id: shortTermRevisionId(date, part), date, kind: 'short-term', parts: [part], recordedAt });
}

/** Puts a part into short-term revision from `date` ("add") or takes it out from `date` ("remove"). */
export async function addShortTermChange(part: PagePart, date: LocalDate, type: ShortTermEvent['type']): Promise<void> {
  await saveRecord('shortTermEvents', { id: shortTermEventId(date, part, type), part, date, type, recordedAt: now() });
}

/** Undoes a manual short-term change. */
export async function deleteShortTermChange(id: string): Promise<void> {
  await removeRecord('shortTermEvents', id);
}
