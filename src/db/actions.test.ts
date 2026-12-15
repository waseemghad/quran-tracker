// Runs the real database code against an in-memory IndexedDB.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { buildTodayView } from '../logic/today';
import {
  addKnownPages,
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
