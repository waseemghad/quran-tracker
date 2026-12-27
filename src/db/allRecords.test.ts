// Merging and replacing in the real database code, against an in-memory IndexedDB.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { followsReplacement } from '../logic/merge';
import { wholePage } from '../logic/parts';
import type { AllRecords } from '../logic/types';
import { recordMemorised, setShortTermRevised, forgetMemorised } from './actions';
import { clearEverything, mergeIn, readAllRecords, replaceEverything, writeAllRecords } from './allRecords';
import { updateSettings } from './settings';

beforeEach(clearEverything);

/** Does something as if on another device, and hands back everything that device holds. */
async function onAnotherDevice(work: () => Promise<unknown>, startingWith?: AllRecords): Promise<AllRecords> {
  const mine = await readAllRecords();
  await (startingWith ? writeAllRecords(startingWith) : clearEverything());
  await work();
  const theirs = await readAllRecords();
  await writeAllRecords(mine);
  return theirs;
}

const pagesHere = async () => (await readAllRecords()).memorisations.map((record) => record.part.page).sort((a, b) => a - b);

describe('merging into the database', () => {
  it('keeps what both devices recorded', async () => {
    await recordMemorised('2026-03-12', [wholePage(241)]);
    const theirs = await onAnotherDevice(async () => {
      await recordMemorised('2026-03-12', [wholePage(242)]);
      await updateSettings({ direction: 'backwards' });
    });
    expect(await mergeIn(theirs)).toBe(true);
    expect(await pagesHere()).toEqual([241, 242]);
    expect((await readAllRecords()).settings).toEqual(theirs.settings);
  });

  it('says when there was nothing new, and changes nothing', async () => {
    await recordMemorised('2026-03-12', [wholePage(241)]);
    const before = await readAllRecords();
    expect(await mergeIn(before)).toBe(false);
    expect(await readAllRecords()).toEqual(before);
  });

  it('carries an unticked page and a forgotten page across', async () => {
    await recordMemorised('2026-03-12', [wholePage(241), wholePage(242)]);
    await setShortTermRevised('2026-03-13', [wholePage(241)], true);
    const theirs = await onAnotherDevice(async () => {
      await setShortTermRevised('2026-03-13', [wholePage(241)], false);
      await forgetMemorised([wholePage(242)]);
    }, await readAllRecords());
    await mergeIn(theirs);
    const after = await readAllRecords();
    expect(after.revisions).toEqual([]);
    expect(await pagesHere()).toEqual([241]);
  });
});

describe('replacing the database', () => {
  it('leaves only what was chosen, and the other device follows', async () => {
    await recordMemorised('2026-03-12', [wholePage(241)]);
    const chosen = await readAllRecords();
    await recordMemorised('2026-03-13', [wholePage(242)]);
    const other = await onAnotherDevice(() => recordMemorised('2026-03-14', [wholePage(300)]), await readAllRecords());

    await replaceEverything(chosen);
    expect(await pagesHere()).toEqual([241]);

    const replaced = await readAllRecords();
    await writeAllRecords(other);
    expect(followsReplacement(other, replaced)).toBe(true);
    await mergeIn(replaced);
    expect(await pagesHere()).toEqual([241]);
  });

  it('keeps new records even if the replacement was dated ahead by a fast clock', async () => {
    const ahead = { id: 'everything', table: 'everything', recordId: 'everything', deletedAt: '2099-01-01T00:00:00.000Z' } as const;
    await writeAllRecords({ ...(await readAllRecords()), deletions: [ahead] });
    await recordMemorised('2026-03-12', [wholePage(241)]);
    await mergeIn(await readAllRecords());
    expect(await pagesHere()).toEqual([241]);
  });
});
