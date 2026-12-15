// The on-device database (IndexedDB, through Dexie). It stores only facts;
// see src/logic/types.ts for what each one means.
//
// MIGRATIONS: never edit an existing `this.version(n)` block once it has been
// released, or saved data could be lost. To change the schema, add a new
// block with the next number below the others, and give it an `.upgrade()`
// function if existing records need converting. Dexie runs every block a
// device has not seen yet, in order, when the app opens.

import Dexie, { type EntityTable } from 'dexie';
import type { LocalDate } from '../logic/dates';
import type { CustomPortion, LoopStart, Memorisation, RevisionRecord, Settings, ShortTermEvent } from '../logic/types';

/** The answer to "Have you memorised a new page today?", so it is asked once a day. */
export interface DailyAnswer {
  date: LocalDate;
  answer: 'yes' | 'not-yet';
}

/** Settings are kept as a single record with this fixed id. */
export interface SettingsRecord extends Settings {
  id: 'settings';
}

export const DATABASE_NAME = 'quran-tracker';

export class TrackerDatabase extends Dexie {
  memorisations!: EntityTable<Memorisation, 'id'>;
  shortTermEvents!: EntityTable<ShortTermEvent, 'id'>;
  revisions!: EntityTable<RevisionRecord, 'id'>;
  customPortions!: EntityTable<CustomPortion, 'id'>;
  loopStarts!: EntityTable<LoopStart, 'id'>;
  dailyAnswers!: EntityTable<DailyAnswer, 'date'>;
  settings!: EntityTable<SettingsRecord, 'id'>;

  constructor() {
    super(DATABASE_NAME);

    // Version 1. Each string lists the primary key first, then the fields
    // we look records up by. Other fields are stored but not indexed.
    this.version(1).stores({
      memorisations: 'id, &page, date',
      shortTermEvents: 'id, page, date',
      revisions: 'id, date, kind',
      customPortions: 'id',
      loopStarts: 'id, date',
      dailyAnswers: 'date',
      settings: 'id',
    });
  }
}

export const db = new TrackerDatabase();
