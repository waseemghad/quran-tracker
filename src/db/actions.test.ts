// Runs the real database code against an in-memory IndexedDB.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { buildTodayView } from '../logic/today';
import {
  createCustomPortion,
  deleteCustomPortion,
  savePortionOrder,
  addKnownPages,
  addShortTermChange,
  changeMemorisation,
  deleteRevisedPage,
  answerNotYet,
  completeLongTermPortion,
  recordMemorisedPages,
  setLoopStart,
  setShortTermRevised,
  swapTodaysPortion,
  tickAllShortTerm,
  undoSwap,
} from './actions';
import { db } from './database';
import { answeredOn, loadAll } from './loadAll';

async function todayView(date: string) {
  const data = await loadAll();
  return buildTodayView(date, data.facts, data.settings, answeredOn(date, data));
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('database actions', () => {
  it('records memorised pages, answers the question and skips pages already known', async () => {
    await addKnownPages([5]);
    const result = await recordMemorisedPages('2026-03-12', [241, 5]);
    expect(result.alreadyMemorised).toEqual([5]);

    const view = await todayView('2026-03-12');
    expect(view.askDailyQuestion).toBe(false);
    expect(view.memorisedToday).toEqual([241]);
    expect((await todayView('2026-03-13')).askDailyQuestion).toBe(true);
  });

  it('"Not yet" dismisses the question for that day only', async () => {
    await answerNotYet('2026-03-12');
    expect((await todayView('2026-03-12')).askDailyQuestion).toBe(false);
    expect((await todayView('2026-03-13')).askDailyQuestion).toBe(true);
  });

  it('ticks and unticks short-term pages', async () => {
    await recordMemorisedPages('2026-03-12', [241]);
    await recordMemorisedPages('2026-03-15', [242]);
    await setShortTermRevised('2026-03-16', 241, true);
    let view = await todayView('2026-03-16');
    expect(view.shortTerm.map((item) => [item.page, item.revisedToday])).toEqual([[241, true], [242, false]]);

    await setShortTermRevised('2026-03-16', 241, false);
    await tickAllShortTerm('2026-03-16', [241, 242]);
    view = await todayView('2026-03-16');
    expect(view.shortTerm.every((item) => item.revisedToday)).toBe(true);
  });

  it('runs first-time setup, starts the loop where chosen, completes and swaps', async () => {
    await addKnownPages([...pagesOfJuz(1), ...pagesOfJuz(2), ...pagesOfJuz(3), ...pagesOfJuz(30)]);
    let view = await todayView('2026-01-01');
    expect(view.loop!.portion.name).toBe('Juz 1');

    await setLoopStart('2026-01-01', view.loopPortions.find((portion) => portion.id === 'juz-2')!);
    view = await todayView('2026-01-01');
    expect(view.loop!.portion.name).toBe('Juz 2');

    await completeLongTermPortion('2026-01-01', view.loop!.portion);
    view = await todayView('2026-01-01');
    expect(view.loop!.doneToday).toBe(true);
    expect((await todayView('2026-01-02')).loop!.portion.name).toBe('Juz 3');

    await swapTodaysPortion('2026-01-02', view.loopPortions.find((portion) => portion.id === 'juz-30')!);
    view = await todayView('2026-01-02');
    expect(view.loop!.portion.name).toBe('Juz 30');

    await undoSwap(view.loop!.activeSwap!.id);
    expect((await todayView('2026-01-02')).loop!.portion.name).toBe('Juz 3');
  });
});

describe('manual editing', () => {
  it('changing a past memorisation date recalculates the page straight away', async () => {
    await recordMemorisedPages('2026-03-12', [241]);
    expect((await todayView('2026-03-20')).shortTerm.map((item) => item.page)).toEqual([241]);

    const record = (await db.memorisations.toArray())[0];
    await changeMemorisation(record.id, { date: '2026-02-01' });
    const view = await todayView('2026-03-20');
    expect(view.shortTerm).toEqual([]);
    expect(view.loop?.portion.pages).toEqual([241]);
  });

  it('refuses to change a memorisation to a page already recorded', async () => {
    await addKnownPages([5]);
    await recordMemorisedPages('2026-03-12', [6]);
    const record = (await db.memorisations.where('page').equals(6).first())!;
    expect(await changeMemorisation(record.id, { page: 5 })).toBe(false);
  });

  it('puts an old page back into short-term and takes it out again', async () => {
    await addKnownPages([50]);
    await addShortTermChange(50, '2026-07-01', 'add');
    expect((await todayView('2026-07-02')).shortTerm.map((item) => item.page)).toEqual([50]);
    await addShortTermChange(50, '2026-07-03', 'remove');
    expect((await todayView('2026-07-03')).shortTerm).toEqual([]);
  });

  it('removes one page from a revision, then the whole record', async () => {
    await recordMemorisedPages('2026-03-12', [241, 242]);
    await db.revisions.add({ id: 'r1', date: '2026-03-13', kind: 'short-term', pages: [241, 242], recordedAt: '' });
    await deleteRevisedPage('r1', 241);
    expect((await db.revisions.get('r1'))!.pages).toEqual([242]);
    await deleteRevisedPage('r1', 242);
    expect(await db.revisions.get('r1')).toBeUndefined();
  });
});

describe('custom portions', () => {
  const allPages = Array.from({ length: 604 }, (_, index) => index + 1);

  it('a Yasin + As-Saffat portion is one daily portion, and deleting it gives the pages back', async () => {
    await addKnownPages(allPages);
    const id = await createCustomPortion('Yasin and As-Saffat', { juzs: [], surahs: [36, 37], pages: [] });

    let view = await todayView('2026-01-01');
    const custom = view.loopPortions.find((portion) => portion.id === id)!;
    expect(custom.pages).toEqual(Array.from({ length: 13 }, (_, index) => 440 + index));
    expect(view.loopPortions.find((portion) => portion.id === 'juz-22')!.pages).not.toContain(440);
    expect(view.loopPortions.find((portion) => portion.id === 'juz-23')!.pages).not.toContain(452);

    await deleteCustomPortion(id);
    view = await todayView('2026-01-01');
    expect(view.loopPortions.find((portion) => portion.id === 'juz-22')!.pages).toContain(440);
    expect(view.loopPortions).toHaveLength(30);
  });

  it('reordering keeps the place in the loop', async () => {
    await addKnownPages([...pagesOfJuz(1), ...pagesOfJuz(2), ...pagesOfJuz(3)]);
    let view = await todayView('2026-01-01');
    await completeLongTermPortion('2026-01-01', view.loop!.portion); // juz 1 done
    await savePortionOrder(['juz-3', 'juz-1', 'juz-2']);
    view = await todayView('2026-01-02');
    expect(view.loop!.portion.name).toBe('Juz 2');
    expect(view.loop!.position).toBe(3);
    expect(view.loop!.next.name).toBe('Juz 3');
  });
});
