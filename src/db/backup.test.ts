import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import {
  addKnownPages,
  addShortTermChange,
  answerNotYet,
  completeLongTermPortion,
  createCustomPortion,
  recordMemorisedPages,
  setShortTermRevised,
  swapTodaysPortion,
} from './actions';
import { BackupError, clearEverything, createBackup, parseBackup, restoreBackup } from './backup';
import { db } from './database';
import { answeredOn, loadAll } from './loadAll';
import { updateSettings } from './settings';
import { buildTodayView } from '../logic/today';

beforeEach(async () => {
  await clearEverything();
});

/** Puts a bit of everything into the database. */
async function fillWithData() {
  await addKnownPages([...pagesOfJuz(1), ...pagesOfJuz(30)]);
  await recordMemorisedPages('2026-03-12', [241]);
  await answerNotYet('2026-03-13');
  await setShortTermRevised('2026-03-13', 241, true);
  await addShortTermChange(5, '2026-03-14', 'add');
  await createCustomPortion('Yasin and As-Saffat', { juzs: [], surahs: [36, 37], pages: [] });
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
    const file = JSON.stringify(await createBackup());

    await clearEverything();
    expect((await loadAll()).facts.memorisations).toHaveLength(0);

    await restoreBackup(parseBackup(file));
    const after = await loadAll();
    // Records come back in key order, so compare them sorted by a stable key.
    const sortById = (list: object[]) =>
      [...list].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

    expect(after.settings).toEqual(before.settings);
    for (const table of ['memorisations', 'shortTermEvents', 'revisions', 'customPortions', 'loopStarts'] as const) {
      expect(sortById(after.facts[table] as object[])).toEqual(sortById(before.facts[table] as object[]));
    }
    expect(sortById(after.dailyAnswers)).toEqual(sortById(before.dailyAnswers));

    // And the schedules come out the same.
    const viewBefore = buildTodayView('2026-03-15', before.facts, before.settings, answeredOn('2026-03-15', before));
    const viewAfter = buildTodayView('2026-03-15', after.facts, after.settings, answeredOn('2026-03-15', after));
    expect(viewAfter).toEqual(viewBefore);
  });

  it('includes a version number', async () => {
    const backup = await createBackup();
    expect(backup.backupVersion).toBe(1);
    expect(backup.app).toBe('quran-tracker');
  });

  it('rejects files that are not valid backups, without touching the data', async () => {
    await addKnownPages([1, 2, 3]);
    const good = await createBackup();

    expect(() => parseBackup('not json')).toThrow(BackupError);
    expect(() => parseBackup('{"hello": 1}')).toThrow('not a Quran Tracker backup');
    expect(() => parseBackup(JSON.stringify({ ...good, backupVersion: 99 }))).toThrow('newer version');

    const badPage = structuredClone(good);
    badPage.data.memorisations[0].page = 9999;
    expect(() => parseBackup(JSON.stringify(badPage))).toThrow('memorisations is damaged');

    const missingTable = structuredClone(good) as unknown as { data: Record<string, unknown> };
    delete missingTable.data.revisions;
    expect(() => parseBackup(JSON.stringify(missingTable))).toThrow('missing its revisions');

    expect(await db.memorisations.count()).toBe(3);
  });
});
