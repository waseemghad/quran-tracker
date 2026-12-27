// Saving to a folder, using a stand-in for the folder the browser would give.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { wholePage } from '../logic/parts';
import { addKnownParts, answerNotYet, forgetMemorised, recordMemorised } from './actions';
import { clearEverything, readAllRecords, replaceEverything, writeAllRecords } from './allRecords';
import { backupText, createBackup, NewerVersionError, parseBackup, restoreBackup } from './backup';
import { deviceStore, rememberOnDevice } from './device';
import { mergeFromFolder, saveToFolder } from './saveFolder';

const SAVE = 'quran-tracker-save.json';
const PREVIOUS = 'quran-tracker-save-previous.json';
const TODAY = '2026-03-12';

/** A folder that keeps its files in memory, with only what saveFolder.ts uses. */
function fakeFolder(files: Record<string, string> = {}) {
  const folder = {
    name: 'BACKUP',
    async getFileHandle(name: string, options?: { create?: boolean }) {
      if (!(name in files) && !options?.create) throw new DOMException('Not there', 'NotFoundError');
      return {
        getFile: async () => ({ text: async () => files[name] }),
        createWritable: async () => {
          let written = '';
          return { write: async (text: string) => void (written += text), close: async () => void (files[name] = written) };
        },
      };
    },
  };
  return { folder: folder as unknown as FileSystemDirectoryHandle, files };
}

const pagesIn = (text: string) => parseBackup(text).data.memorisations.map((record) => record.part.page).sort((a, b) => a - b);
const pagesHere = async () => pagesIn(backupText(await createBackup()));

/** The text of a save file made on another device. */
async function saveFromAnotherDevice(work: () => Promise<unknown>): Promise<string> {
  const mine = await readAllRecords();
  await clearEverything();
  await work();
  const text = backupText(await createBackup());
  await writeAllRecords(mine);
  return text;
}

beforeEach(clearEverything);

describe('saving to a folder', () => {
  it('writes the save file, then keeps the one before as a second file', async () => {
    const { folder, files } = fakeFolder();
    await addKnownParts([wholePage(1)]);
    await saveToFolder(folder, TODAY);
    expect(Object.keys(files)).toEqual([SAVE]);

    await addKnownParts([wholePage(2)]);
    await saveToFolder(folder, TODAY);
    expect(pagesIn(files[SAVE])).toEqual([1, 2]);
    expect(pagesIn(files[PREVIOUS])).toEqual([1]);
  });

  it('leaves both files alone when nothing has changed, so the earlier save stays useful', async () => {
    const { folder, files } = fakeFolder();
    await addKnownParts([wholePage(1)]);
    await saveToFolder(folder, TODAY);
    await addKnownParts([wholePage(2)]);
    await saveToFolder(folder, TODAY);
    const before = { ...files };
    await saveToFolder(folder, TODAY);
    expect(files).toEqual(before);
  });

  it('takes in what the other device saved there, instead of writing over it', async () => {
    const { folder, files } = fakeFolder({ [SAVE]: await saveFromAnotherDevice(() => addKnownParts([wholePage(300)])) });
    await addKnownParts([wholePage(1)]);
    expect(await saveToFolder(folder, TODAY)).toEqual({ broughtInChanges: true });
    expect(await pagesHere()).toEqual([1, 300]);
    expect(pagesIn(files[SAVE])).toEqual([1, 300]);
  });

  it('writes over a damaged file, but never lets it push out the good previous save', async () => {
    const { folder, files } = fakeFolder();
    await addKnownParts([wholePage(1)]);
    await saveToFolder(folder, TODAY);
    await addKnownParts([wholePage(2)]);
    await saveToFolder(folder, TODAY);
    files[SAVE] = files[SAVE].slice(0, 100);
    await saveToFolder(folder, TODAY);
    expect(pagesIn(files[SAVE])).toEqual([1, 2]);
    expect(pagesIn(files[PREVIOUS])).toEqual([1]);
  });

  it('never writes over a file from a newer version of the app', async () => {
    const newer = JSON.stringify({ app: 'quran-tracker', backupVersion: 99 });
    const { folder, files } = fakeFolder({ [SAVE]: newer });
    await expect(saveToFolder(folder, TODAY)).rejects.toThrow(NewerVersionError);
    expect(files).toEqual({ [SAVE]: newer });
  });
});

describe('merging from the folder when the app opens', () => {
  it('brings in the other device, including what it deleted', async () => {
    await addKnownParts([wholePage(1), wholePage(2)]);
    const shared = await readAllRecords();
    const text = await saveFromAnotherDevice(async () => {
      await writeAllRecords(shared);
      await forgetMemorised([wholePage(1)]);
      await recordMemorised(TODAY, [wholePage(3)]);
    });
    const { folder } = fakeFolder({ [SAVE]: text });
    expect(await mergeFromFolder(folder, TODAY)).toBe(true);
    expect(await pagesHere()).toEqual([2, 3]);
    expect(await mergeFromFolder(folder, TODAY)).toBe(false);
  });

  it('does nothing when there is no save file yet', async () => {
    expect(await mergeFromFolder(fakeFolder().folder, TODAY)).toBe(false);
  });

  it('keeps a backup in the folder before following a replacement', async () => {
    const text = await saveFromAnotherDevice(async () => {
      await addKnownParts([wholePage(300)]);
      await new Promise((resolve) => setTimeout(resolve, 5));
      await replaceEverything(await readAllRecords());
    });
    // Recorded here before the other device replaced everything.
    await writeAllRecords({
      ...(await readAllRecords()),
      memorisations: [{ id: '1:0-12', part: wholePage(1), date: null, recordedAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }],
    });
    const { folder, files } = fakeFolder({ [SAVE]: text });
    await mergeFromFolder(folder, TODAY);
    expect(await pagesHere()).toEqual([300]);
    expect(pagesIn(files['quran-tracker-backup-before-replace-2026-03-12.json'])).toEqual([1]);
  });
});

describe('the save file', () => {
  it('loads into an empty app exactly', async () => {
    await recordMemorised(TODAY, [wholePage(241), wholePage(242)]);
    await forgetMemorised([wholePage(242)]);
    await answerNotYet('2026-03-13');
    const saved = await createBackup();
    await clearEverything();
    await restoreBackup(parseBackup(backupText(saved)));
    expect((await createBackup()).data).toEqual(saved.data);
  });

  it('never holds what belongs to this device only', async () => {
    await rememberOnDevice('saveFolder', { name: 'a-secret-only-this-device-knows' } as FileSystemDirectoryHandle);
    await addKnownParts([wholePage(1)]);
    const { folder, files } = fakeFolder();
    await saveToFolder(folder, TODAY);
    expect(files[SAVE]).not.toContain('a-secret-only-this-device-knows');
    // And loading or replacing data does not make the device forget it.
    await clearEverything();
    expect(await deviceStore.table('values').count()).toBe(1);
  });
});
