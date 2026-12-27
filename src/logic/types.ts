// The facts the app stores. Everything else (what is short-term or
// long-term, which portion is due, what was missed) is calculated from these,
// so correcting a past record always gives correct results everywhere.
//
// Pages are always stored as parts of a page (see parts.ts), even when the
// part is the whole page.

import type { LocalDate } from './dates';
import type { PagePart } from './parts';
import type { EVERYTHING } from './recordIds';

/** What every stored record has, whichever table it is in. */
export interface StoredRecord {
  /**
   * Built from the fact itself (see recordIds.ts), so the same fact recorded
   * on two devices is the same record. Custom portions are the exception:
   * each one is something new, so it gets a random id.
   */
  id: string;
  /** When the record was last changed. When two devices differ, the newest change wins. */
  updatedAt: string;
}

/**
 * "I memorised this part of a page on this date."
 * `date` is null for pages added in first-time setup, which go straight into
 * long-term revision with no recorded date.
 */
export interface Memorisation extends StoredRecord {
  part: PagePart;
  date: LocalDate | null;
  /** When the record was first made. Only used to order records made on the same date. */
  recordedAt: string;
}

/**
 * A manual change to short-term revision.
 * "add": revise this part daily for the short-term period, starting on `date`
 * (for example an old page that has become weak).
 * "remove": stop the part's short-term revision from `date` onwards.
 */
export interface ShortTermEvent extends StoredRecord {
  part: PagePart;
  date: LocalDate;
  type: 'add' | 'remove';
  recordedAt: string;
}

/** "On this date I revised these parts." */
export interface RevisionRecord extends StoredRecord {
  date: LocalDate;
  kind: 'short-term' | 'long-term';
  /** Short-term: the one part that was ticked. Long-term: everything the portion held. */
  parts: PagePart[];
  /** Long-term only: the portion that was revised. */
  portionId?: string;
  /**
   * Long-term only: true when this completed the portion the loop was
   * waiting on, so the loop moves on to the portion after it.
   */
  advancesLoop?: boolean;
  recordedAt: string;
}

/** What a custom portion is made of. Its pages are worked out from this each time. */
export interface PortionSelection {
  juzs: number[];
  surahs: number[];
  parts: PagePart[];
}

export interface CustomPortion extends StoredRecord {
  name: string;
  selection: PortionSelection;
}

/**
 * "From this date, the long-term loop is at this portion."
 * Made in first-time setup ("setup"), or when today's portion is swapped
 * for another one ("swap"). Either way the loop carries on from the chosen
 * portion; the saved order of portions does not change. Swapping back
 * before completing simply deletes the swap record.
 */
export interface LoopStart extends StoredRecord {
  date: LocalDate;
  portionId: string;
  /** What the portion held then, so the loop can find its place even if the portion is later deleted. */
  parts: PagePart[];
  reason: 'setup' | 'swap';
  recordedAt: string;
}

/** The answer to the daily question, so it is asked once a day. Its id is its date. */
export interface DailyAnswer extends StoredRecord {
  date: LocalDate;
  answer: 'yes' | 'not-yet';
}

/**
 * "From this date, these weekdays have no long-term revision." Each change is
 * its own record, so days before it keep the break days they had. Its id is
 * its date.
 */
export interface BreakDayChange extends StoredRecord {
  date: LocalDate;
  /** 0 is Sunday, 6 is Saturday. Empty when there are no break days any more. */
  weekdays: number[];
}

export type MemorisingDirection = 'forwards' | 'backwards';

/** "system" follows the device's light or dark mode. */
export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  direction: MemorisingDirection;
  /** A page I chose to memorise next instead of the suggested one. */
  nextPageOverride: number | null;
  shortTermDays: number;
  /** Ids of every portion (juz and custom) in loop order. */
  portionOrder: string[];
  theme: Theme;
}

/**
 * One changed setting. Each is its own record, so changing one setting on
 * one device never undoes a different setting changed on another.
 */
export interface SettingRecord extends StoredRecord {
  id: keyof Settings;
  value: Settings[keyof Settings];
}

/** All stored facts together, as the scheduling functions receive them. */
export interface Facts {
  memorisations: Memorisation[];
  shortTermEvents: ShortTermEvent[];
  revisions: RevisionRecord[];
  customPortions: CustomPortion[];
  loopStarts: LoopStart[];
  /** Missing in data from before break days existed. */
  breakDays?: BreakDayChange[];
}

/**
 * "This record was deleted then." Kept so that something deleted on one
 * device does not come back from another device or an older file.
 *
 * One special deletion, with `everything` as its id, table and record, says
 * "all data was replaced then": anything last changed before it is gone.
 */
export interface Deletion {
  /** The table and record together, see deletionId in recordIds.ts. */
  id: string;
  table: TableName | typeof EVERYTHING;
  recordId: string;
  deletedAt: string;
}

/** Everything the app stores: what the database holds and a backup file carries. */
export interface AllRecords extends Facts {
  dailyAnswers: DailyAnswer[];
  settings: SettingRecord[];
  deletions: Deletion[];
}

/** The tables whose records can be changed and deleted. */
export type TableName = Exclude<keyof AllRecords, 'deletions'>;
