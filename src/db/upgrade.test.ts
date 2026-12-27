// Upgrading from version 1 must not lose or change anything.
//
// fixtures/version1-example.json is made-up data saved by version 1 itself,
// and version1-expected.json is what version 1 showed for it. Both files were
// written by version 1's own code, so these tests compare the two versions.
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describeParts } from '../logic/format';
import { buildHistory, trackingStartDate } from '../logic/history';
import { pageDetailsOn } from '../logic/pageDetails';
import { isWholePage } from '../logic/parts';
import { progressSummary } from '../logic/progress';
import { buildTodayView } from '../logic/today';
import { upgradeVersion1, type Version1Data } from '../logic/upgradeVersion1';
import { clearEverything } from './allRecords';
import { createBackup, parseBackup, restoreBackup } from './backup';
import { DATABASE_NAME, db } from './database';
import exampleBackup from './fixtures/version1-example.json';
import expected from './fixtures/version1-expected.json';
import { answeredOn, loadAll } from './loadAll';

const example = exampleBackup.data as unknown as Version1Data;
const LAST_DAY = '2026-03-13';

/** Everything the screens show, written the same way version1-expected.json was. */
async function whatTheAppShows() {
  const { facts, settings, dailyAnswers } = await loadAll();
  const { shortTermDays } = settings;
  const days: Record<string, unknown> = {};
  for (const date of Object.keys(expected.days)) {
    const view = buildTodayView(date, facts, settings, answeredOn(date, { facts, settings, dailyAnswers }));
    const progress = progressSummary(date, facts, shortTermDays);
    const loop = view.loop!;
    days[date] = {
      asks: view.askDailyQuestion,
      memorisedPages: progress.memorisedPages,
      percent: progress.percent,
      juzTotals: progress.juzs.map((juz) => [juz.memorised, juz.shortTerm, juz.longTerm]),
      shortTerm: view.shortTerm.map((item) => {
        expect(item.parts).toHaveLength(1);
        const [due] = item.parts;
        return `${item.page} day ${due.dayNumber} of ${due.totalDays}${item.revisedToday ? ' ticked' : ''}`;
      }),
      shortTermSummary: view.shortTermSummary,
      loop: `${loop.portion.name}, ${loop.position} of ${loop.total}${loop.doneToday ? ', done' : ''}${loop.activeSwap ? ', swapped' : ''}, next ${loop.next.name}`,
      portions: view.loopPortions.map((portion) => `${portion.name}: ${describeParts(portion.parts)}`),
      next: view.nextPart!.page,
      details: [5, 225, 230, 241, 300, 446].map((page) => {
        const { sections } = pageDetailsOn(page, date, facts, shortTermDays);
        expect(sections).toHaveLength(1);
        const [whole] = sections;
        return `${page} ${whole.status.kind}, memorised ${whole.memorised ? whole.memorised.date : 'never'}, short-term end ${whole.shortTermEnd}, last revised ${whole.lastRevised}`;
      }),
    };
  }

  const trackingStart = trackingStartDate(facts, dailyAnswers.map((answer) => answer.date), LAST_DAY);
  const history = Object.fromEntries(
    buildHistory(facts, { firstDate: trackingStart, lastDate: LAST_DAY, today: LAST_DAY, trackingStart, shortTermDays, juzFilter: null }).map(
      (day) => [
        day.date,
        [
          `memorised ${describeParts(day.memorised)}`,
          `short-term ${describeParts(day.shortTermRevised)}`,
          `missed ${describeParts(day.shortTermMissed)}`,
          `finished ${describeParts(day.finishedShortTerm)}`,
          `long-term ${day.longTermRevised.map((entry) => `${entry.portionName}: ${describeParts(entry.parts)}`).join('; ')}`,
          `long-term missed ${day.longTermMissed}`,
        ],
      ],
    ),
  );
  return { settings, days, history };
}

/** Puts the example into a database exactly as version 1 would have left it. */
async function createVersion1Database() {
  const version1 = new Dexie(DATABASE_NAME);
  version1.version(1).stores({
    memorisations: 'id, &page, date',
    shortTermEvents: 'id, page, date',
    revisions: 'id, date, kind',
    customPortions: 'id',
    loopStarts: 'id, date',
    dailyAnswers: 'date',
    settings: 'id',
  });
  await version1.open();
  for (const [table, records] of Object.entries(example)) await version1.table(table).bulkAdd(records as object[]);
  version1.close();
}

describe('upgrading from version 1', () => {
  beforeEach(async () => {
    db.close();
    await Dexie.delete(DATABASE_NAME);
  });
  afterEach(async () => {
    db.close();
    await Dexie.delete(DATABASE_NAME);
    await db.open();
  });

  it('a version 1 database shows the same totals, statuses, history and loop place', async () => {
    await createVersion1Database();
    await db.open();
    expect(await whatTheAppShows()).toEqual(expected);
  });

  it('a version 1 backup file shows the same too', async () => {
    await db.open();
    await restoreBackup(parseBackup(JSON.stringify(exampleBackup)));
    expect(await whatTheAppShows()).toEqual(expected);
  });

  it('gives exactly the same records either way', async () => {
    await createVersion1Database();
    await db.open();
    const fromDatabase = (await createBackup()).data;
    await clearEverything();
    await restoreBackup(parseBackup(JSON.stringify(exampleBackup)));
    expect((await createBackup()).data).toEqual(fromDatabase);
  });

  it('keeps every record, as whole pages', () => {
    const upgraded = upgradeVersion1(example);
    for (const table of ['memorisations', 'shortTermEvents', 'revisions', 'customPortions', 'loopStarts', 'dailyAnswers'] as const) {
      expect(upgraded[table]).toHaveLength(example[table].length);
    }
    expect(upgraded.memorisations.every((record) => isWholePage(record.part))).toBe(true);
    expect(upgraded.revisions.flatMap((record) => record.parts).every(isWholePage)).toBe(true);
  });
});

describe('upgrading from before break days', () => {
  it('keeps everything, with no break days set', async () => {
    db.close();
    await Dexie.delete(DATABASE_NAME);
    const version2 = new Dexie(DATABASE_NAME);
    version2.version(2).stores({
      memorisations: 'id, part.page, date',
      shortTermEvents: 'id, part.page, date',
      revisions: 'id, date, kind',
      customPortions: 'id',
      loopStarts: 'id, date',
      dailyAnswers: 'date',
      settings: 'id',
      deletions: 'id',
    });
    await version2.open();
    for (const [table, records] of Object.entries(upgradeVersion1(example))) await version2.table(table).bulkAdd(records as object[]);
    version2.close();

    await db.open();
    expect(await whatTheAppShows()).toEqual(expected);
    expect(await db.breakDays.count()).toBe(0);
    await clearEverything();
  });
});

describe('upgrading two devices separately', () => {
  const page5 = { page: 5, date: '2026-01-01', recordedAt: '2026-01-01T08:00:00.000Z' };
  const empty: Version1Data = {
    memorisations: [], shortTermEvents: [], revisions: [], customPortions: [], loopStarts: [], dailyAnswers: [], settings: [],
  };

  it('gives the same fact the same id, whatever random id each device had used', () => {
    const facts = (suffix: string): Version1Data => ({
      ...empty,
      memorisations: [{ id: `m-${suffix}`, ...page5 }],
      shortTermEvents: [{ id: `e-${suffix}`, page: 5, date: '2026-02-01', type: 'add', recordedAt: '2026-02-01T08:00:00.000Z' }],
      revisions: [
        { id: `r-${suffix}`, date: '2026-01-02', kind: 'short-term', pages: [5], recordedAt: '2026-01-02T08:00:00.000Z' },
        { id: `l-${suffix}`, date: '2026-01-20', kind: 'long-term', pages: [5], portionId: 'juz-1', advancesLoop: true, recordedAt: '2026-01-20T08:00:00.000Z' },
      ],
      loopStarts: [{ id: `s-${suffix}`, date: '2026-01-01', portionId: 'juz-1', pages: [5], reason: 'setup', recordedAt: '2026-01-01T08:00:00.000Z' }],
    });
    expect(upgradeVersion1(facts('phone'))).toEqual(upgradeVersion1(facts('laptop')));
  });

  it('turns repeats of the same fact into one record without losing pages', () => {
    const revision = (id: string, pages: number[], time: string) => ({
      id, date: '2026-01-20', kind: 'long-term' as const, pages, portionId: 'juz-1', advancesLoop: true, recordedAt: `2026-01-20T${time}:00.000Z`,
    });
    const { revisions } = upgradeVersion1({ ...empty, revisions: [revision('a', [5], '08:00'), revision('b', [6], '09:00')] });
    expect(revisions).toHaveLength(1);
    expect(describeParts(revisions[0].parts)).toBe('Pages 5–6');
    expect(revisions[0].recordedAt).toBe('2026-01-20T09:00:00.000Z');
  });

  it('splits a revision of several pages into one record per page', () => {
    const { revisions } = upgradeVersion1({
      ...empty,
      revisions: [{ id: 'r', date: '2026-01-02', kind: 'short-term', pages: [5, 6], recordedAt: '2026-01-02T08:00:00.000Z' }],
    });
    expect(revisions.map((record) => describeParts(record.parts))).toEqual(['Page 5', 'Page 6']);
  });

  it('keeps only settings that were changed, dated by the last thing recorded', () => {
    const { settings } = upgradeVersion1({
      ...empty,
      memorisations: [{ id: 'm', ...page5 }],
      settings: [{ id: 'settings', direction: 'backwards', nextPageOverride: null, shortTermDays: 14, portionOrder: ['juz-2', 'juz-1'] }],
    });
    expect(settings).toEqual([
      { id: 'direction', value: 'backwards', updatedAt: page5.recordedAt },
      { id: 'portionOrder', value: ['juz-2', 'juz-1'], updatedAt: page5.recordedAt },
    ]);
  });
});
