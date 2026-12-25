// What has been memorised, and the daily question about it.

import type { LocalDate } from '../../logic/dates';
import { overlapOf, subtractParts, type PagePart } from '../../logic/parts';
import { memorisationId } from '../../logic/recordIds';
import type { Memorisation } from '../../logic/types';
import { db } from '../database';
import { change, now, removeRecord, saveRecord } from '../records';

/**
 * Records what was memorised on `date` and answers the daily question with
 * "yes". Anything already memorised is left alone and returned, so the
 * screen can say so.
 */
export async function recordMemorised(date: LocalDate, parts: PagePart[]): Promise<{ alreadyMemorised: PagePart[] }> {
  return change(async () => {
    const alreadyMemorised = await addMissing(parts, date);
    await saveRecord('dailyAnswers', { id: date, date, answer: 'yes' });
    return { alreadyMemorised };
  });
}

/** "Not yet": dismisses the daily question for the rest of the day. */
export async function answerNotYet(date: LocalDate): Promise<void> {
  await saveRecord('dailyAnswers', { id: date, date, answer: 'not-yet' });
}

/** Adds what I already know straight to long-term revision, with no date. Anything already recorded is skipped. */
export async function addKnownParts(parts: PagePart[]): Promise<void> {
  await change(() => addMissing(parts, null));
}

/**
 * Records something as memorised on a chosen date, or with no date (null) if
 * known from before. Unlike recordMemorised this does not answer the daily
 * question. Returns false, changing nothing, if any of it is already recorded.
 */
export async function addMemorisation(part: PagePart, date: LocalDate | null): Promise<boolean> {
  return change(async () => {
    if ((await memorisationsTouching([part])).length > 0) return false;
    await saveMemorisation(part, date, now());
    return true;
  });
}

/**
 * Corrects the page, the part or the date of something memorised. Returns
 * false, changing nothing, if the new part is already recorded elsewhere.
 */
export async function changeMemorised(
  from: PagePart,
  to: { part: PagePart; date: LocalDate | null },
): Promise<boolean> {
  return change(async () => {
    const others = (await memorisationsTouching([to.part])).map((record) => record.part);
    if (overlapOf([to.part], subtractParts(others, [from])).length > 0) return false;

    const [original] = await memorisationsTouching([from]);
    await takeOut([from]);
    // Keeping the original time keeps the order of things recorded on the same day.
    await saveMemorisation(to.part, to.date, original?.recordedAt ?? now());
    return true;
  });
}

/** Removes parts from what is memorised. Their revision history stays. */
export async function forgetMemorised(parts: PagePart[]): Promise<void> {
  await change(() => takeOut(parts));
}

/** Records whatever is not memorised yet, and returns what already was. */
async function addMissing(parts: PagePart[], date: LocalDate | null): Promise<PagePart[]> {
  const known = (await memorisationsTouching(parts)).map((record) => record.part);
  for (const part of subtractParts(parts, known)) await saveMemorisation(part, date, now());
  return overlapOf(parts, known);
}

/** Takes parts out of the records that hold them. A record that reaches further keeps the rest. */
async function takeOut(parts: PagePart[]): Promise<void> {
  for (const record of await memorisationsTouching(parts)) {
    await removeRecord('memorisations', record.id);
    for (const rest of subtractParts([record.part], parts)) await saveMemorisation(rest, record.date, record.recordedAt);
  }
}

async function saveMemorisation(part: PagePart, date: LocalDate | null, recordedAt: string): Promise<void> {
  await saveRecord('memorisations', { id: memorisationId(part), part, date, recordedAt });
}

async function memorisationsTouching(parts: PagePart[]): Promise<Memorisation[]> {
  const onSamePages = await db.memorisations.where('part.page').anyOf(parts.map((part) => part.page)).toArray();
  return onSamePages.filter((record) => overlapOf([record.part], parts).length > 0);
}
