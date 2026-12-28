// Runs the real database code against an in-memory IndexedDB.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { pagesOf, wholePage, wholePages } from '../logic/parts';
import { firstHalf, firstThird, part, secondHalf } from '../logic/testHelpers';
import { buildTodayView } from '../logic/today';
import {
  createCustomPortion,
  deleteCustomPortion,
  savePortionOrder,
  updateCustomPortion,
  addKnownParts,
  addShortTermChange,
  changeMemorised,
  changeRevisionDate,
  deleteShortTermChange,
  forgetMemorised,
  answerNotYet,
  completeLongTermPortion,
  recordMemorised,
  setBreakDay,
  setLoopStart,
  setShortTermRevised,
  swapTodaysPortion,
  undoSwap,
} from './actions';
import { db } from './database';
import { answeredOn, loadAll } from './loadAll';
import { updateSettings } from './settings';

async function todayView(date: string) {
  const data = await loadAll();
  return buildTodayView(date, data.facts, data.settings, answeredOn(date, data));
}

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

describe('database actions', () => {
  it('records memorised pages, answers the question and skips pages already known', async () => {
    await addKnownParts([wholePage(5)]);
    const result = await recordMemorised('2026-03-12', wholePages([241, 5]));
    expect(result.alreadyMemorised).toEqual([wholePage(5)]);

    const view = await todayView('2026-03-12');
    expect(view.askDailyQuestion).toBe(false);
    expect(view.memorisedToday).toEqual([wholePage(241)]);
    expect((await todayView('2026-03-13')).askDailyQuestion).toBe(true);
  });

  it('"Not yet" dismisses the question for that day only', async () => {
    await answerNotYet('2026-03-12');
    expect((await todayView('2026-03-12')).askDailyQuestion).toBe(false);
    expect((await todayView('2026-03-13')).askDailyQuestion).toBe(true);
  });

  it('ticks and unticks short-term pages', async () => {
    await recordMemorised('2026-03-12', wholePages([241]));
    await recordMemorised('2026-03-15', wholePages([242]));
    await setShortTermRevised('2026-03-16', [wholePage(241)], true);
    let view = await todayView('2026-03-16');
    expect(view.shortTerm.map((item) => [item.page, item.revisedToday])).toEqual([[241, true], [242, false]]);

    await setShortTermRevised('2026-03-16', [wholePage(241)], false);
    expect((await todayView('2026-03-16')).shortTerm.some((item) => item.revisedToday)).toBe(false);
    await setShortTermRevised('2026-03-16', wholePages([241, 242]), true);
    view = await todayView('2026-03-16');
    expect(view.shortTerm.every((item) => item.revisedToday)).toBe(true);
  });

  it('runs first-time setup, starts the loop where chosen, completes and swaps', async () => {
    await addKnownParts(wholePages([...pagesOfJuz(1), ...pagesOfJuz(2), ...pagesOfJuz(3), ...pagesOfJuz(30)]));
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
    await recordMemorised('2026-03-12', wholePages([241]));
    expect((await todayView('2026-03-20')).shortTerm.map((item) => item.page)).toEqual([241]);

    await changeMemorised(wholePage(241), { part: wholePage(241), date: '2026-02-01' });
    const view = await todayView('2026-03-20');
    expect(view.shortTerm).toEqual([]);
    expect(view.loop?.portion.parts).toEqual([wholePage(241)]);
  });

  it('refuses to change a memorisation to a page already recorded', async () => {
    await addKnownParts([wholePage(5)]);
    await recordMemorised('2026-03-12', [wholePage(6)]);
    expect(await changeMemorised(wholePage(6), { part: wholePage(5), date: '2026-03-12' })).toBe(false);
    expect((await todayView('2026-03-12')).memorisedToday).toEqual([wholePage(6)]);
  });

  it('puts an old page back into short-term and takes it out again', async () => {
    await addKnownParts([wholePage(50)]);
    await addShortTermChange(wholePage(50), '2026-07-01', 'add');
    expect((await todayView('2026-07-02')).shortTerm.map((item) => item.page)).toEqual([50]);
    await addShortTermChange(wholePage(50), '2026-07-03', 'remove');
    expect((await todayView('2026-07-03')).shortTerm).toEqual([]);
  });

  it('removes one page from a day of revision, then the other', async () => {
    await recordMemorised('2026-03-12', wholePages([241, 242]));
    await setShortTermRevised('2026-03-13', wholePages([241, 242]), true);
    await setShortTermRevised('2026-03-13', [wholePage(241)], false);
    expect((await db.revisions.toArray()).map((record) => record.parts)).toEqual([[wholePage(242)]]);
    await setShortTermRevised('2026-03-13', [wholePage(242)], false);
    expect(await db.revisions.count()).toBe(0);
  });
});

describe('custom portions', () => {
  const allPages = Array.from({ length: 604 }, (_, index) => index + 1);

  it('moves to where its pages are when they change, but not when only its name does', async () => {
    await addKnownParts(wholePages([...pagesOfJuz(28), ...pagesOfJuz(29), ...pagesOfJuz(30)]));
    const pages = (first: number) => ({ juzs: [], surahs: [], parts: wholePages([first, first + 1]) });
    const id = await createCustomPortion('Two pages', pages(562));
    await savePortionOrder([id, 'juz-28', 'juz-29', 'juz-30']);
    const place = async () => (await todayView('2026-01-01')).loopPortions.findIndex((portion) => portion.id === id);

    await updateCustomPortion(id, 'New name', pages(562));
    expect(await place()).toBe(0);

    await updateCustomPortion(id, 'New name', pages(570));
    expect(await place()).toBe(2);
  });

  it('a Yasin + As-Saffat portion is one daily portion, and deleting it gives the pages back', async () => {
    await addKnownParts(wholePages(allPages));
    const id = await createCustomPortion('Yasin and As-Saffat', { juzs: [], surahs: [36, 37], parts: [] });

    let view = await todayView('2026-01-01');
    const custom = view.loopPortions.find((portion) => portion.id === id)!;
    expect(custom.parts).toEqual(wholePages(Array.from({ length: 13 }, (_, index) => 440 + index)));
    expect(pagesOf(view.loopPortions.find((portion) => portion.id === 'juz-22')!.parts)).not.toContain(440);
    expect(pagesOf(view.loopPortions.find((portion) => portion.id === 'juz-23')!.parts)).not.toContain(452);

    await deleteCustomPortion(id);
    view = await todayView('2026-01-01');
    expect(pagesOf(view.loopPortions.find((portion) => portion.id === 'juz-22')!.parts)).toContain(440);
    expect(view.loopPortions).toHaveLength(30);
  });

  it('reordering keeps the place in the loop', async () => {
    await addKnownParts(wholePages([...pagesOfJuz(1), ...pagesOfJuz(2), ...pagesOfJuz(3)]));
    let view = await todayView('2026-01-01');
    await completeLongTermPortion('2026-01-01', view.loop!.portion); // juz 1 done
    await savePortionOrder(['juz-3', 'juz-1', 'juz-2']);
    view = await todayView('2026-01-02');
    expect(view.loop!.portion.name).toBe('Juz 2');
    expect(view.loop!.position).toBe(3);
    expect(view.loop!.next.name).toBe('Juz 3');
  });
});

describe('part pages', () => {
  it('records halves on different days, and never the same part twice', async () => {
    await recordMemorised('2026-03-12', [firstHalf(241)]);
    const result = await recordMemorised('2026-03-14', [wholePage(241)]);
    expect(result.alreadyMemorised).toEqual([firstHalf(241)]);

    const view = await todayView('2026-03-14');
    expect(view.memorisedToday).toEqual([secondHalf(241)]);
    expect(view.nextPart).toEqual(wholePage(242));
  });

  it('adds only what is not known yet', async () => {
    await recordMemorised('2026-03-12', [firstHalf(241)]);
    await addKnownParts(wholePages([240, 241]));
    const { facts } = await loadAll();
    expect(facts.memorisations.map((record) => [record.part, record.date])).toEqual([
      [wholePage(240), null],
      [firstHalf(241), '2026-03-12'],
      [secondHalf(241), null],
    ]);
  });

  it('one tick covers every part due that day', async () => {
    await recordMemorised('2026-03-12', [firstHalf(241)]);
    await recordMemorised('2026-03-14', [secondHalf(241)]);
    await setShortTermRevised('2026-03-15', [firstHalf(241), secondHalf(241)], true);
    expect((await todayView('2026-03-15')).shortTerm[0].revisedToday).toBe(true);
    await setShortTermRevised('2026-03-15', [secondHalf(241)], false);
    expect((await loadAll()).facts.revisions.map((record) => record.parts)).toEqual([[firstHalf(241)]]);
  });

  it('unticking part of what was ticked keeps the rest', async () => {
    await setShortTermRevised('2026-03-15', [wholePage(241)], true);
    await setShortTermRevised('2026-03-15', [firstHalf(241)], false);
    expect((await loadAll()).facts.revisions.map((record) => record.parts)).toEqual([[secondHalf(241)]]);
  });

  it('changes the date of one half and leaves the other as it was', async () => {
    await recordMemorised('2026-03-12', [wholePage(241)]);
    expect(await changeMemorised(firstHalf(241), { part: firstHalf(241), date: '2026-03-01' })).toBe(true);
    const { facts } = await loadAll();
    expect(facts.memorisations.map((record) => [record.part, record.date])).toEqual([
      [firstHalf(241), '2026-03-01'],
      [secondHalf(241), '2026-03-12'],
    ]);
  });

  it('corrects a whole page to the half I really learned', async () => {
    await recordMemorised('2026-03-12', [wholePage(241)]);
    expect(await changeMemorised(wholePage(241), { part: firstHalf(241), date: '2026-03-12' })).toBe(true);
    expect((await loadAll()).facts.memorisations.map((record) => record.part)).toEqual([firstHalf(241)]);
    expect((await todayView('2026-03-13')).nextPart).toEqual(secondHalf(241));
  });

  it('forgets one third and leaves the rest', async () => {
    await addKnownParts([wholePage(241)]);
    await forgetMemorised([firstThird(241)]);
    expect((await loadAll()).facts.memorisations.map((record) => record.part)).toEqual([part(241, 4, 12)]);
  });
});

describe('records that can be matched between devices', () => {
  it('builds ids from the fact, so repeating it changes nothing', async () => {
    await recordMemorised('2026-03-12', [wholePage(241)]);
    await setShortTermRevised('2026-03-13', [wholePage(241)], true);
    const { loop } = await todayView('2026-04-01');
    await completeLongTermPortion('2026-04-01', loop!.portion);
    await completeLongTermPortion('2026-04-01', loop!.portion);

    expect((await db.memorisations.toArray()).map((record) => record.id)).toEqual(['241:0-12']);
    expect((await db.revisions.toArray()).map((record) => record.id)).toEqual([
      'long-term|2026-04-01|juz-12',
      'short-term|2026-03-13|241:0-12',
    ]);
  });

  it('remembers a deletion, and forgets it if the fact is recorded again', async () => {
    await setShortTermRevised('2026-03-13', [wholePage(241)], true);
    await setShortTermRevised('2026-03-13', [wholePage(241)], false);
    const [deletion] = await db.deletions.toArray();
    expect(deletion).toMatchObject({ table: 'revisions', recordId: 'short-term|2026-03-13|241:0-12' });

    await setShortTermRevised('2026-03-13', [wholePage(241)], true);
    expect(await db.deletions.count()).toBe(0);
    const [again] = await db.revisions.toArray();
    expect(again.updatedAt > deletion.deletedAt).toBe(true);
  });

  it('always stamps a change later than what it replaces, even if the clock was wrong before', async () => {
    await answerNotYet('2026-03-12');
    await db.dailyAnswers.update('2026-03-12', { updatedAt: '2099-01-01T00:00:00.000Z' });
    await recordMemorised('2026-03-12', [wholePage(241)]);
    const answer = (await db.dailyAnswers.get('2026-03-12'))!;
    expect(answer.answer).toBe('yes');
    expect(answer.updatedAt > '2099-01-01T00:00:00.000Z').toBe(true);
  });

  it('keeps each setting as its own record', async () => {
    await updateSettings({ direction: 'backwards' });
    await updateSettings({ shortTermDays: 10 });
    expect((await db.settings.toArray()).map((record) => [record.id, record.value])).toEqual([
      ['direction', 'backwards'],
      ['shortTermDays', 10],
    ]);
    expect((await loadAll()).settings).toMatchObject({ direction: 'backwards', shortTermDays: 10, theme: 'system' });
  });

  it('moves a revision to another date, joining one already there', async () => {
    await addKnownParts(wholePages(pagesOfJuz(1)));
    const { loop } = await todayView('2026-04-01');
    await completeLongTermPortion('2026-04-01', loop!.portion);
    await completeLongTermPortion('2026-04-02', loop!.portion);
    await changeRevisionDate('long-term|2026-04-01|juz-1', '2026-04-03');
    await changeRevisionDate('long-term|2026-04-02|juz-1', '2026-04-03');
    const revisions = await db.revisions.toArray();
    expect(revisions.map((record) => [record.id, record.date])).toEqual([['long-term|2026-04-03|juz-1', '2026-04-03']]);
  });

  it('undoes a manual short-term change', async () => {
    await addKnownParts([wholePage(50)]);
    await addShortTermChange(firstHalf(50), '2026-07-01', 'add');
    const [change] = await db.shortTermEvents.toArray();
    await deleteShortTermChange(change.id);
    expect((await todayView('2026-07-02')).shortTerm).toEqual([]);
  });
});

describe('break days', () => {
  const saved = async () => (await db.breakDays.toArray()).map(({ date, weekdays }) => [date, weekdays]);

  it('saves each change with the date it starts from, once a day', async () => {
    await setBreakDay('2027-01-01', 0, true);
    await setBreakDay('2027-01-04', 0, false);
    await setBreakDay('2027-01-04', 5, true);
    expect(await saved()).toEqual([['2027-01-01', [0]], ['2027-01-04', [5]]]);
  });

  it('never lets all seven days be break days', async () => {
    for (let weekday = 0; weekday < 7; weekday++) await setBreakDay('2027-01-01', weekday, true);
    expect(await saved()).toEqual([['2027-01-01', [0, 1, 2, 3, 4, 5]]]);
  });
});
