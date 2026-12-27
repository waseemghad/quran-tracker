// The on-device database (IndexedDB, through Dexie). It stores only facts;
// see src/logic/types.ts for what each one means.
//
// MIGRATIONS: never edit an existing `this.version(n)` block once it has been
// released, or saved data could be lost. To change the schema, add a new
// block with the next number below the others, and give it an `.upgrade()`
// function if existing records need converting. Dexie runs every block a
// device has not seen yet, in order, when the app opens. If an upgrade fails
// part way, the browser undoes all of it and the old data is untouched.

import Dexie, { type EntityTable, type Transaction } from 'dexie';
import type {
  BreakDayChange,
  CustomPortion,
  DailyAnswer,
  Deletion,
  LoopStart,
  Memorisation,
  RevisionRecord,
  SettingRecord,
  ShortTermEvent,
} from '../logic/types';
import { upgradeVersion1, type Version1Data } from '../logic/upgradeVersion1';

export const DATABASE_NAME = 'quran-tracker';

export class TrackerDatabase extends Dexie {
  memorisations!: EntityTable<Memorisation, 'id'>;
  shortTermEvents!: EntityTable<ShortTermEvent, 'id'>;
  revisions!: EntityTable<RevisionRecord, 'id'>;
  customPortions!: EntityTable<CustomPortion, 'id'>;
  loopStarts!: EntityTable<LoopStart, 'id'>;
  dailyAnswers!: EntityTable<DailyAnswer, 'date'>;
  breakDays!: EntityTable<BreakDayChange, 'id'>;
  settings!: EntityTable<SettingRecord, 'id'>;
  deletions!: EntityTable<Deletion, 'id'>;

  constructor() {
    super(DATABASE_NAME);

    // Version 1: whole pages only. Each string lists the primary key first,
    // then the fields we look records up by. Other fields are stored but not
    // indexed.
    this.version(1).stores({
      memorisations: 'id, &page, date',
      shortTermEvents: 'id, page, date',
      revisions: 'id, date, kind',
      customPortions: 'id',
      loopStarts: 'id, date',
      dailyAnswers: 'date',
      settings: 'id',
    });

    // Version 2: parts of pages, ids built from the facts, one record per
    // setting, and remembered deletions.
    this.version(2)
      .stores({
        memorisations: 'id, part.page, date',
        shortTermEvents: 'id, part.page, date',
        deletions: 'id',
      })
      .upgrade(convertVersion1Tables);

    // Version 3: break days. A new, empty table, so nothing needs converting.
    this.version(3).stores({ breakDays: 'id' });
  }
}

async function convertVersion1Tables(transaction: Transaction): Promise<void> {
  const tables: (keyof Version1Data)[] = [
    'memorisations',
    'shortTermEvents',
    'revisions',
    'customPortions',
    'loopStarts',
    'dailyAnswers',
    'settings',
  ];
  const old = {} as Record<keyof Version1Data, unknown[]>;
  for (const name of tables) old[name] = await transaction.table(name).toArray();

  const upgraded = upgradeVersion1(old as unknown as Version1Data);

  // The ids change, so each table is emptied and filled again.
  for (const name of tables) {
    await transaction.table(name).clear();
    await transaction.table(name).bulkAdd(upgraded[name]);
  }
}

export const db = new TrackerDatabase();
