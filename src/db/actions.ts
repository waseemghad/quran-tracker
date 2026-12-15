// Everything the app can change, as one function each. The screens call
// these and never write to the database directly. Each one only records a
// fact; the scheduling logic works out the consequences.

import type { LocalDate } from '../logic/dates';
import type { Portion } from '../logic/portions';
import { db } from './database';

function newId(): string {
  return crypto.randomUUID();
}

// Only used to order records made on the same date, never for day logic.
function now(): string {
  return new Date().toISOString();
}

/**
 * Records pages memorised on `date` and answers the daily question with "yes".
 * Pages already memorised are left alone and returned, so the screen can say so.
 */
export async function recordMemorisedPages(date: LocalDate, pages: number[]): Promise<{ alreadyMemorised: number[] }> {
  return db.transaction('rw', db.memorisations, db.dailyAnswers, async () => {
    const alreadyMemorised: number[] = [];
    for (const page of new Set(pages)) {
      const existing = await db.memorisations.where('page').equals(page).first();
      if (existing) {
        alreadyMemorised.push(page);
        continue;
      }
      await db.memorisations.add({ id: newId(), page, date, recordedAt: now() });
    }
    await db.dailyAnswers.put({ date, answer: 'yes' });
    return { alreadyMemorised };
  });
}

/** "Not yet": dismisses the daily question for the rest of the day. */
export async function answerNotYet(date: LocalDate): Promise<void> {
  await db.dailyAnswers.put({ date, answer: 'not-yet' });
}

/** Ticks or unticks one page's short-term revision for the day. */
export async function setShortTermRevised(date: LocalDate, page: number, revised: boolean): Promise<void> {
  await db.transaction('rw', db.revisions, async () => {
    const existing = await db.revisions
      .where('date')
      .equals(date)
      .filter((record) => record.kind === 'short-term' && record.pages.includes(page))
      .toArray();

    if (revised && existing.length === 0) {
      await db.revisions.add({ id: newId(), date, kind: 'short-term', pages: [page], recordedAt: now() });
    }
    if (!revised) {
      for (const record of existing) {
        const remaining = record.pages.filter((p) => p !== page);
        if (remaining.length === 0) await db.revisions.delete(record.id);
        else await db.revisions.update(record.id, { pages: remaining });
      }
    }
  });
}

/** Ticks every page in the list that is not ticked yet. */
export async function tickAllShortTerm(date: LocalDate, pages: number[]): Promise<void> {
  for (const page of pages) await setShortTermRevised(date, page, true);
}

/** Marks today's long-term portion complete, which moves the loop on from tomorrow. */
export async function completeLongTermPortion(date: LocalDate, portion: Portion): Promise<void> {
  await db.revisions.add({
    id: newId(),
    date,
    kind: 'long-term',
    pages: portion.pages,
    portionId: portion.id,
    advancesLoop: true,
    recordedAt: now(),
  });
}

/** Swaps today's portion: the loop now carries on from `portion`. */
export async function swapTodaysPortion(date: LocalDate, portion: Portion): Promise<void> {
  await db.loopStarts.add({
    id: newId(),
    date,
    portionId: portion.id,
    pages: portion.pages,
    reason: 'swap',
    recordedAt: now(),
  });
}

/** Swap back: removes the swap, so the loop is where it was before. */
export async function undoSwap(swapId: string): Promise<void> {
  await db.loopStarts.delete(swapId);
}

/** Chooses which portion the loop starts on (first-time setup, or later). */
export async function setLoopStart(date: LocalDate, portion: Portion): Promise<void> {
  await db.loopStarts.add({
    id: newId(),
    date,
    portionId: portion.id,
    pages: portion.pages,
    reason: 'setup',
    recordedAt: now(),
  });
}

/**
 * Adds pages I already know straight to long-term revision, with no date.
 * Pages already recorded are skipped. Returns how many were added.
 */
export async function addKnownPages(pages: number[]): Promise<number> {
  return db.transaction('rw', db.memorisations, async () => {
    const known = new Set((await db.memorisations.toArray()).map((record) => record.page));
    const toAdd = [...new Set(pages)].filter((page) => !known.has(page));
    await db.memorisations.bulkAdd(toAdd.map((page) => ({ id: newId(), page, date: null, recordedAt: now() })));
    return toAdd.length;
  });
}
