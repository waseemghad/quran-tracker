import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { wholePage, wholePages } from '../logic/parts';
import { firstHalf } from '../logic/testHelpers';
import { pagesOfJuz } from '../quran/quran';
import {
  addKnownParts,
  addShortTermChange,
  answerNotYet,
  completeLongTermPortion,
  createCustomPortion,
  recordMemorised,
  setBreakDay,
  setShortTermRevised,
  swapTodaysPortion,
} from './actions';
import { clearEverything } from './allRecords';
import { BackupError, createBackup, parseBackup, restoreBackup } from './backup';
import { db } from './database';
import { answeredOn, loadAll } from './loadAll';
import { updateSettings } from './settings';
import { buildTodayView } from '../logic/today';

beforeEach(async () => {
  await clearEverything();
});

/** Puts a bit of everything into the database. */
async function fillWithData() {
  await addKnownParts(wholePages([...pagesOfJuz(1), ...pagesOfJuz(30)]));
  await recordMemorised('2026-03-12', [wholePage(241), firstHalf(242)]);
  await answerNotYet('2026-03-13');
  await setShortTermRevised('2026-03-13', [wholePage(241)], true);
  await setShortTermRevised('2026-03-13', [firstHalf(242)], true);
  await setShortTermRevised('2026-03-13', [firstHalf(242)], false); // leaves a remembered deletion
  await addShortTermChange(wholePage(5), '2026-03-14', 'add');
  await createCustomPortion('Yasin and As-Saffat', { juzs: [], surahs: [36, 37], parts: [firstHalf(453)] });
  await setBreakDay('2026-03-14', 5, true);
  await updateSettings({ direction: 'backwards', shortTermDays: 10 });
  let view = buildTodayView('2026-03-14', (await loadAll()).facts, (await loadAll()).settings, false);
  await completeLongTermPortion('2026-03-14', view.loop!.portion);
  view = buildTodayView('2026-03-15', (await loadAll()).facts, (await loadAll()).settings, false);
  await swapTodaysPortion('2026-03-15', view.loopPortions[view.loopPortions.length - 1]);
}

describe('backup', () => {
  it('export, clear, then import restores everything exactly', async () => {
    await fillWithData();
    const before = await loadAll();
    const backupBefore = await createBackup();
    const file = JSON.stringify(backupBefore);

    await clearEverything();
    expect((await loadAll()).facts.memorisations).toHaveLength(0);

    await restoreBackup(parseBackup(file));
    const after = await loadAll();
    // Records come back in key order, so compare them sorted by a stable key.
    const sortById = (list: object[]) =>
      [...list].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

    expect(after.settings).toEqual(before.settings);
    for (const table of ['memorisations', 'shortTermEvents', 'revisions', 'customPortions', 'loopStarts', 'breakDays'] as const) {
      expect(sortById(after.facts[table] as object[])).toEqual(sortById(before.facts[table] as object[]));
    }
    expect(sortById(after.dailyAnswers)).toEqual(sortById(before.dailyAnswers));

    // Including what was deleted and when each record last changed.
    expect((await createBackup()).data).toEqual(backupBefore.data);
    expect(backupBefore.data.deletions).toHaveLength(1);

    // And the schedules come out the same.
    const viewBefore = buildTodayView('2026-03-15', before.facts, before.settings, answeredOn('2026-03-15', before));
    const viewAfter = buildTodayView('2026-03-15', after.facts, after.settings, answeredOn('2026-03-15', after));
    expect(viewAfter).toEqual(viewBefore);
  });

  it('includes a version number', async () => {
    const backup = await createBackup();
    expect(backup.backupVersion).toBe(3);
    expect(backup.app).toBe('quran-tracker');
  });

  it('rejects files that are not valid backups, without touching the data', async () => {
    await addKnownParts(wholePages([1, 2, 3]));
    const good = await createBackup();

    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"hello": 1}')).toThrow('not a Quran Tracker backup');
    expect(() => parseBackup(JSON.stringify({ ...good, backupVersion: 99 }))).toThrow('newer version');

    const badPage = structuredClone(good);
    badPage.data.memorisations[0].part.page = 9999;
    expect(() => parseBackup(JSON.stringify(badPage))).toThrow('memorisations is damaged');

    const badPart = structuredClone(good);
    badPart.data.memorisations[1].part.end = 13;
    expect(() => parseBackup(JSON.stringify(badPart))).toThrow('Record 2 in memorisations is damaged');

    const badTime = structuredClone(good);
    badTime.data.memorisations[0].updatedAt = 'yesterday';
    expect(() => parseBackup(JSON.stringify(badTime))).toThrow('Record 1 in memorisations is damaged');

    const missingTable = structuredClone(good) as unknown as { data: Record<string, unknown> };
    delete missingTable.data.revisions;
    expect(() => parseBackup(JSON.stringify(missingTable))).toThrow('missing its revisions');

    expect(await db.memorisations.count()).toBe(3);
  });

  it('loads a version 2 file, from before break days, with none set', async () => {
    await fillWithData();
    const { data, ...file } = await createBackup();
    const { breakDays, ...version2Data } = data;
    expect(breakDays).toHaveLength(1);
    await clearEverything();
    await restoreBackup(parseBackup(JSON.stringify({ ...file, backupVersion: 2, data: version2Data })));
    expect((await createBackup()).data).toEqual({ ...version2Data, breakDays: [] });
  });

  it('refuses break days on all seven days, which would leave no day to revise', async () => {
    await setBreakDay('2026-03-14', 5, true);
    const file = await createBackup();
    file.data.breakDays![0].weekdays = [0, 1, 2, 3, 4, 5, 6];
    expect(() => parseBackup(JSON.stringify(file))).toThrow('Record 1 in breakDays is damaged');
  });

  it('checks a version 1 file before converting it', () => {
    const page = { id: 'a', page: 1, date: null, recordedAt: '2026-01-01T00:00:00.000Z' };
    const file = (memorisations: object[]) =>
      JSON.stringify({
        app: 'quran-tracker',
        backupVersion: 1,
        exportedAt: '2026-01-01T00:00:00.000Z',
        data: { memorisations, shortTermEvents: [], revisions: [], customPortions: [], loopStarts: [], dailyAnswers: [], settings: [] },
      });
    expect(parseBackup(file([page])).data.memorisations[0].part).toEqual(wholePage(1));
    expect(() => parseBackup(file([page, { ...page, page: 9999 }]))).toThrow('Record 2 in memorisations is damaged');
  });
});
