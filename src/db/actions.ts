// Everything the app can change, as one function each. The screens call
// these and never write to the database directly. Each one only records a
// fact; the scheduling logic works out the consequences.

import type { LocalDate } from '../logic/dates';
import type { Portion } from '../logic/portions';
import type { PortionSelection } from '../logic/types';
import { db } from './database';
import { loadSettings, updateSettings } from './settings';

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

// ---- Manual editing (History, Progress) ----
// Each edit changes or removes one stored fact. Because every schedule is
// worked out from the facts, they all update at once after an edit.

/**
 * Records a page as memorised on a chosen date, or with no date (null) for a
 * page known from before. Unlike recordMemorisedPages this does not answer
 * the daily question. Returns false if the page is already recorded.
 */
export async function addMemorisation(page: number, date: LocalDate | null): Promise<boolean> {
  return db.transaction('rw', db.memorisations, async () => {
    if (await db.memorisations.where('page').equals(page).first()) return false;
    await db.memorisations.add({ id: newId(), page, date, recordedAt: now() });
    return true;
  });
}

/** Changes a memorisation's page or date. Returns false if the new page is already recorded. */
export async function changeMemorisation(
  id: string,
  changes: { page?: number; date?: LocalDate | null },
): Promise<boolean> {
  return db.transaction('rw', db.memorisations, async () => {
    if (changes.page !== undefined) {
      const clash = await db.memorisations.where('page').equals(changes.page).first();
      if (clash && clash.id !== id) return false;
    }
    await db.memorisations.update(id, changes);
    return true;
  });
}

export async function deleteMemorisation(id: string): Promise<void> {
  await db.memorisations.delete(id);
}

/** Moves a revision record to another date. */
export async function changeRevisionDate(id: string, date: LocalDate): Promise<void> {
  await db.revisions.update(id, { date });
}

/** Removes one page from a revision record (the whole record if it was the only page). */
export async function deleteRevisedPage(recordId: string, page: number): Promise<void> {
  await db.transaction('rw', db.revisions, async () => {
    const record = await db.revisions.get(recordId);
    if (!record) return;
    const remaining = record.pages.filter((p) => p !== page);
    if (remaining.length === 0) await db.revisions.delete(recordId);
    else await db.revisions.update(recordId, { pages: remaining });
  });
}

export async function deleteRevision(id: string): Promise<void> {
  await db.revisions.delete(id);
}

/** Puts a page into short-term revision from `date` ("add") or takes it out from `date` ("remove"). */
export async function addShortTermChange(page: number, date: LocalDate, type: 'add' | 'remove'): Promise<void> {
  await db.shortTermEvents.add({ id: newId(), page, date, type, recordedAt: now() });
}

/** Undoes a manual short-term change. */
export async function deleteShortTermChange(id: string): Promise<void> {
  await db.shortTermEvents.delete(id);
}

// ---- Portions ----

/** Creates a custom portion. It lands in the loop where its first page falls. */
export async function createCustomPortion(name: string, selection: PortionSelection): Promise<string> {
  const id = newId();
  await db.customPortions.add({ id, name, selection });
  return id;
}

export async function updateCustomPortion(id: string, name: string, selection: PortionSelection): Promise<void> {
  await db.customPortions.update(id, { name, selection });
}

/** Deletes a custom portion; its pages go back to their juz portions automatically. */
export async function deleteCustomPortion(id: string): Promise<void> {
  await db.transaction('rw', db.customPortions, db.settings, async () => {
    await db.customPortions.delete(id);
    const settings = await loadSettings();
    await updateSettings({ portionOrder: settings.portionOrder.filter((portionId) => portionId !== id) });
  });
}

/** Saves a new loop order (every portion id, in order). The place in the loop is unaffected. */
export async function savePortionOrder(portionIds: string[]): Promise<void> {
  await updateSettings({ portionOrder: portionIds });
}
