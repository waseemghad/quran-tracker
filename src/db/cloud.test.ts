// Two devices, each with its own data, sharing the real server code. Only the
// network between them is made up, so it can be cut.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../../server/cloudflare';
import { fakeD1 } from '../../server/fakeD1';
import { MOST_BYTES, pull, push } from '../../server/sync';
import { MOST_ROWS } from '../logic/cloudMessages';
import { firstHalf, noRecords } from '../logic/testHelpers';
import { pagesOf, wholePage, wholePages } from '../logic/parts';
import { shortTermRevisedOn } from '../logic/shortTerm';
import type { AllRecords } from '../logic/types';
import { pagesOfJuz } from '../quran/quran';
import { addKnownParts, createCustomPortion, deleteCustomPortion, recordMemorised, setBreakDay, setShortTermRevised } from './actions';
import { clearEverything, readAllRecords, replaceEverything, writeAllRecords } from './allRecords';
import { backupText, createBackup, parseBackup } from './backup';
import { looksLikeSyncCode, lookInCloud, SyncError, syncWithCloud } from './cloud';
import { deviceStore, recallFromDevice, rememberOnDevice } from './device';
import { loadAll } from './loadAll';
import { SYNC_WORDS } from '../ui/useCloudSync';

// Made up for these tests; it opens nothing.
const CODE = 'a-made-up-code-only-for-these-tests';
const DAY = '2026-03-12';

let env: Env;
let connected: boolean;
let requests: { url: string; body: string; headers: Headers; cache?: RequestCache }[];
/** Runs just before the server handles a push, to imitate the other device getting in first. */
let beforePush: (() => Promise<void>) | null;

beforeEach(async () => {
  await clearEverything();
  await deviceStore.table('values').clear();
  env = { DB: fakeD1(), SYNC_CODE: CODE };
  connected = true;
  requests = [];
  beforePush = null;
  vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
    if (!connected) throw new TypeError('Failed to fetch');
    requests.push({ url, body: String(options.body), headers: new Headers(options.headers), cache: options.cache });
    const request = new Request(`https://example.test${url}`, { method: options.method, headers: options.headers, body: options.body });
    if (!url.endsWith('push')) return pull(request, env);
    const interruption = beforePush;
    beforePush = null;
    await interruption?.();
    return push(request, env);
  });
});

/** A device that is put away while the other one is used. */
class Device {
  private records: AllRecords = noRecords();
  private values: unknown[] = [];

  async use<Result>(work: () => Promise<Result>): Promise<Result> {
    const others = { records: await readAllRecords(), values: await deviceStore.table('values').toArray() };
    await this.unpack(this.records, this.values);
    try {
      return await work();
    } finally {
      this.records = await readAllRecords();
      this.values = await deviceStore.table('values').toArray();
      await this.unpack(others.records, others.values);
    }
  }
  sync = (code = CODE) => this.use(() => syncWithCloud(code));
  pages = () => this.use(async () => pagesOf((await readAllRecords()).memorisations.map((record) => record.part)));

  private async unpack(records: AllRecords, values: unknown[]) {
    await writeAllRecords(records);
    await deviceStore.table('values').clear();
    await deviceStore.table('values').bulkPut(values);
  }
}

const pushes = () => requests.filter((request) => request.url.endsWith('push'));

describe('syncing two devices', () => {
  it('gives both the same records, whoever syncs first', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    await laptop.use(() => recordMemorised(DAY, [firstHalf(242)]));
    await phone.sync();
    await laptop.sync();
    await phone.sync();
    expect(await phone.pages()).toEqual([241, 242]);
    expect(await phone.use(readAllRecords)).toEqual(await laptop.use(readAllRecords));
  });

  it('turns the same tick on both into one, and keeps an unticked page unticked', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    for (const device of [phone, laptop]) {
      await device.use(() => setShortTermRevised(DAY, [wholePage(241)], true));
      await device.sync();
    }
    expect((await laptop.use(readAllRecords)).revisions).toHaveLength(1);
    await laptop.use(() => setShortTermRevised(DAY, [wholePage(241)], false));
    await laptop.sync();
    await phone.sync();
    expect(shortTermRevisedOn(DAY, await phone.use(readAllRecords))).toEqual([]);
  });

  it('shares break days, keeping a change made on each', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    await phone.use(() => setBreakDay('2027-01-01', 0, true));
    await laptop.use(() => setBreakDay('2027-01-04', 5, true));
    for (const device of [phone, laptop, phone]) await device.sync();
    for (const device of [phone, laptop]) {
      const { breakDays } = await device.use(readAllRecords);
      expect(breakDays!.map(({ date, weekdays }) => [date, weekdays])).toEqual([['2027-01-01', [0]], ['2027-01-04', [5]]]);
    }
  });

  it('syncs what was recorded offline once the connection returns', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    await phone.sync();
    connected = false;
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    await expect(phone.sync()).rejects.toMatchObject({ reason: 'offline' });
    expect(await phone.pages()).toEqual([241]); // still safely here

    connected = true;
    await phone.sync();
    await laptop.sync();
    expect(await laptop.pages()).toEqual([241]);
  });

  it('sends only what changed, and nothing when nothing did', async () => {
    const phone = new Device();
    await phone.use(() => addKnownParts(wholePages(pagesOfJuz(1))));
    await phone.sync();
    requests = [];
    await phone.sync();
    expect(pushes()).toEqual([]);
    await phone.use(() => setShortTermRevised(DAY, [wholePage(5)], true));
    await phone.sync();
    expect(JSON.parse(pushes()[0].body).put).toHaveLength(1);
  });

  it('tries again when the other device saves at the same moment, losing neither change', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    await phone.sync();
    await laptop.sync();
    await laptop.use(() => recordMemorised(DAY, [wholePage(300)]));
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    await phone.use(async () => {
      beforePush = () => laptop.sync();
      await syncWithCloud(CODE);
    });
    expect(pushes().length).toBeGreaterThan(2);
    await laptop.sync();
    expect(await phone.pages()).toEqual([241, 300]);
    expect(await laptop.pages()).toEqual([241, 300]);
  });

  it('is not confused when an answer gets lost on the way back', async () => {
    const phone = new Device();
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    const { fetch } = globalThis;
    vi.stubGlobal('fetch', async (url: string, options: RequestInit) => {
      const response = await fetch(url, options);
      if (url.endsWith('push')) throw new TypeError('Connection lost');
      return response;
    });
    await expect(phone.sync()).rejects.toMatchObject({ reason: 'offline' });
    vi.stubGlobal('fetch', fetch);
    await phone.sync();
    expect((await lookInCloud(CODE)).memorisations).toHaveLength(1);
  });

  it('sends a lot of records in several messages', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    const allPages = Array.from({ length: MOST_ROWS + 50 }, (_, index) => index + 1);
    await phone.use(() => addKnownParts(wholePages(allPages)));
    await phone.sync();
    expect(pushes()).toHaveLength(2);
    await laptop.sync();
    expect(await laptop.pages()).toEqual(allPages);
  });

  it('starts again if the database in the cloud was made anew', async () => {
    const phone = new Device();
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    await phone.sync();
    env.DB = fakeD1();
    await phone.sync();
    expect((await lookInCloud(CODE)).memorisations).toHaveLength(1);
  });
});

describe('two people with a code each', () => {
  it('never see or change what the other recorded', async () => {
    const ahmedsCode = 'another-made-up-code-only-for-tests';
    env.SYNC_CODE_AHMED = ahmedsCode;
    const [mine, myLaptop, ahmeds] = [new Device(), new Device(), new Device()];
    await mine.use(() => recordMemorised(DAY, [wholePage(241)]));
    await ahmeds.use(() => recordMemorised(DAY, [wholePage(241), wholePage(300)]));
    await mine.sync();
    await ahmeds.sync(ahmedsCode);

    // He replaces everything, which my devices would follow if they could see it.
    await ahmeds.use(() => replaceEverything(noRecords()));
    await ahmeds.sync(ahmedsCode);
    await mine.sync();
    await myLaptop.sync();

    expect(await mine.pages()).toEqual([241]);
    expect(await myLaptop.pages()).toEqual([241]);
    expect(await ahmeds.pages()).toEqual([]);
  });
});

describe('when the storage in the cloud is full', () => {
  const YASIN = { juzs: [], surahs: [36], parts: [] };
  const full = { reason: 'storage-full' };
  const cloud = () => (env.DB as ReturnType<typeof fakeD1>).sqlite;
  /** Pretends this much is stored, which is quicker than storing it. */
  const pretendStored = (bytes: number) => cloud().prepare("UPDATE stored_sizes SET bytes = ? WHERE person = 'SYNC_CODE'").run(bytes);

  it('says so, and keeps everything on this device', async () => {
    const phone = new Device();
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    await phone.sync();
    pretendStored(MOST_BYTES);
    await phone.use(() => recordMemorised(DAY, [wholePage(242)]));
    await expect(phone.sync()).rejects.toMatchObject(full);
    expect(await phone.pages()).toEqual([241, 242]);
    expect(SYNC_WORDS['storage-full']).toBe('Your cloud storage is full. Everything is still saved on this device.');
  });

  it('still brings in what the other device recorded, and only once', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    await laptop.use(() => recordMemorised(DAY, [wholePage(300)]));
    await laptop.sync();
    pretendStored(MOST_BYTES);
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    await expect(phone.sync()).rejects.toMatchObject(full);
    expect(await phone.pages()).toEqual([241, 300]);
    expect((await phone.use(() => recallFromDevice('cloudCopy')))!.revision).toBe(1);
  });

  it('sends a deletion even when something new is waiting too, and the rest once there is room', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    const id = await phone.use(() => createCustomPortion('x'.repeat(5000), YASIN));
    await phone.sync();
    await laptop.sync();
    pretendStored(MOST_BYTES);

    await phone.use(() => createCustomPortion('y'.repeat(6000), YASIN));
    await expect(phone.sync()).rejects.toMatchObject(full);
    await phone.use(() => deleteCustomPortion(id));
    await expect(phone.sync()).rejects.toMatchObject(full); // still too much, but the deletion got through
    await laptop.sync();
    expect((await laptop.use(readAllRecords)).customPortions).toEqual([]);

    pretendStored(MOST_BYTES - 7000);
    await phone.sync();
    await laptop.sync();
    expect((await laptop.use(readAllRecords)).customPortions).toHaveLength(1);
  });

  it('can be solved by replacing everything with less, even when that takes several messages', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    const fewerPages = Array.from({ length: MOST_ROWS + 50 }, (_, index) => index + 1);
    await phone.use(() => createCustomPortion('x'.repeat(190_000), YASIN));
    await phone.sync();
    await laptop.sync();
    pretendStored(MOST_BYTES);
    const less = await new Device().use(async () => {
      await addKnownParts(wholePages(fewerPages));
      return readAllRecords();
    });
    await phone.use(() => replaceEverything(less));
    await phone.sync();
    await laptop.sync();
    expect(await laptop.pages()).toEqual(fewerPages);
    expect((await laptop.use(readAllRecords)).customPortions).toEqual([]);
  });

  it('does not stop anyone else from syncing', async () => {
    const ahmedsCode = 'another-made-up-code-only-for-tests';
    env.SYNC_CODE_AHMED = ahmedsCode;
    const [mine, ahmeds, ahmedsLaptop] = [new Device(), new Device(), new Device()];
    await mine.use(() => recordMemorised(DAY, [wholePage(241)]));
    await mine.sync();
    pretendStored(MOST_BYTES);
    await mine.use(() => recordMemorised(DAY, [wholePage(242)]));
    await expect(mine.sync()).rejects.toMatchObject(full);

    await ahmeds.use(() => recordMemorised(DAY, [wholePage(300)]));
    await ahmeds.sync(ahmedsCode);
    await ahmedsLaptop.sync(ahmedsCode);
    expect(await ahmedsLaptop.pages()).toEqual([300]);
  });
});

describe('a portion name longer than can be typed now', () => {
  it('still loads, syncs and is saved to a file as it is', async () => {
    const name = 'A long name '.repeat(30);
    const [phone, laptop] = [new Device(), new Device()];
    await phone.use(() => createCustomPortion(name, { juzs: [], surahs: [36], parts: [] }));
    await phone.sync();
    await laptop.sync();
    const nameOn = async () => (await loadAll()).facts.customPortions[0].name;
    expect(await laptop.use(nameOn)).toBe(name);
    const file = parseBackup(backupText(await phone.use(createBackup)));
    expect(file.data.customPortions[0].name).toBe(name);
  });
});

describe('after replacing everything on one device', () => {
  it('the other follows, but first keeps a copy of what it had', async () => {
    const [phone, laptop] = [new Device(), new Device()];
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    const saved = await phone.use(readAllRecords);
    await phone.sync();
    await laptop.sync();
    await laptop.use(() => recordMemorised(DAY, [wholePage(300)])); // never synced
    await phone.use(() => recordMemorised(DAY, [wholePage(242)]));
    await phone.use(() => replaceEverything(saved));
    await phone.sync();

    await laptop.sync();
    await phone.sync();
    expect(await laptop.pages()).toEqual([241]);
    expect(await phone.pages()).toEqual([241]);
    const copy = await laptop.use(() => recallFromDevice('beforeReplacement'));
    expect(pagesOf(copy!.data.memorisations.map((record) => record.part))).toEqual([241, 300]);
    expect((await phone.use(() => recallFromDevice('beforeReplacement')))).toBeNull(); // it did the replacing itself
  });
});

describe('what can go wrong', () => {
  const reasonOf = (work: Promise<unknown>) => work.then(() => null, (error: SyncError) => error.reason);

  it('names a wrong code, a server that is not set up and the wrong database', async () => {
    expect(await reasonOf(lookInCloud('another-code-that-is-long-enough'))).toBe('wrong-code');
    env.SYNC_CODE = undefined;
    expect(await reasonOf(lookInCloud(CODE))).toBe('not-set-up');
    env = { DB: fakeD1(), SYNC_CODE: CODE };
    await pull(new Request('https://example.test', { method: 'POST', headers: { Authorization: `Bearer ${CODE}` }, body: JSON.stringify({ app: 'quran-tracker-test', after: { revision: 0, id: '' } }) }), env);
    expect(await reasonOf(lookInCloud(CODE))).toBe('wrong-app');
  });

  it('treats an address without a server as not set up, and an error page as a passing problem', async () => {
    vi.stubGlobal('fetch', async () => new Response('Not found', { status: 404 }));
    expect(await reasonOf(lookInCloud(CODE))).toBe('not-set-up');
    vi.stubGlobal('fetch', async () => new Response('<html>Busy</html>', { status: 503 }));
    expect(await reasonOf(lookInCloud(CODE))).toBe('server');
  });

  it('changes nothing here or there when the cloud holds something it cannot read', async () => {
    const phone = new Device();
    await phone.use(() => recordMemorised(DAY, [wholePage(241)]));
    for (const content of ['{"id":"999:0-12","part":{"page":999}}', 'nonsense']) {
      env.DB = fakeD1();
      await lookInCloud(CODE);
      (env.DB as ReturnType<typeof fakeD1>).sqlite.prepare("INSERT INTO person_records VALUES ('SYNC_CODE', 'memorisations/999:0-12', ?, 1)").run(content);
      (env.DB as ReturnType<typeof fakeD1>).sqlite.exec('UPDATE stores SET revision = 1');
      expect(await reasonOf(phone.sync())).toBe('unreadable');
    }
    expect(pushes()).toEqual([]);
    expect(await phone.pages()).toEqual([241]);
  });

  it('knows a sync code from something else that was pasted', () => {
    expect(looksLikeSyncCode(CODE)).toBe(true);
    for (const wrong of ['', 'short', 'two words that are long enough', 'ends-with-a-smart-quote-character”']) {
      expect(looksLikeSyncCode(wrong)).toBe(false);
    }
  });
});

describe('the sync code', () => {
  it('travels only in a header: never in an address, a message, the records or the cloud copy', async () => {
    await rememberOnDevice('syncCode', CODE);
    await recordMemorised(DAY, [wholePage(241)]);
    await syncWithCloud(CODE);
    expect(requests.length).toBeGreaterThan(1);
    for (const { url, body, headers, cache } of requests) {
      expect(headers.get('Authorization')).toBe(`Bearer ${CODE}`);
      expect(url + body).not.toContain(CODE);
      expect(cache).toBe('no-store');
    }
    expect(JSON.stringify([await readAllRecords(), await recallFromDevice('cloudCopy')])).not.toContain(CODE);
  });
});
