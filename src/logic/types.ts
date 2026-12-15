// The facts the app stores. Everything else (which pages are short-term or
// long-term, which portion is due, what was missed) is calculated from these,
// so correcting a past record always gives correct results everywhere.

import type { LocalDate } from './dates';

/**
 * "I memorised this page on this date."
 * `date` is null for pages added in first-time setup, which go straight into
 * long-term revision with no recorded date.
 */
export interface Memorisation {
  id: string;
  page: number;
  date: LocalDate | null;
  /** When the record was made. Only used to order records made on the same date. */
  recordedAt: string;
}

/**
 * A manual change to short-term revision.
 * "add": revise this page daily for the short-term period, starting on `date`
 * (for example an old page that has become weak).
 * "remove": stop the page's short-term revision from `date` onwards.
 */
export interface ShortTermEvent {
  id: string;
  page: number;
  date: LocalDate;
  type: 'add' | 'remove';
  recordedAt: string;
}

/** "On this date I revised these pages." */
export interface RevisionRecord {
  id: string;
  date: LocalDate;
  kind: 'short-term' | 'long-term';
  pages: number[];
  /** Long-term only: the portion that was revised. */
  portionId?: string;
  /**
   * Long-term only: true when this completed the portion the loop was
   * waiting on, so the loop moves on to the portion after it.
   */
  advancesLoop?: boolean;
  recordedAt: string;
}

/** What a custom portion is made of. Pages are worked out from this each time. */
export interface PortionSelection {
  juzs: number[];
  surahs: number[];
  pages: number[];
}

export interface CustomPortion {
  id: string;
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
export interface LoopStart {
  id: string;
  date: LocalDate;
  portionId: string;
  /** The pages the portion held then, so the loop can find its place even if the portion is later deleted. */
  pages: number[];
  reason: 'setup' | 'swap';
  recordedAt: string;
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

/** All stored facts together, as the scheduling functions receive them. */
export interface Facts {
  memorisations: Memorisation[];
  shortTermEvents: ShortTermEvent[];
  revisions: RevisionRecord[];
  customPortions: CustomPortion[];
  loopStarts: LoopStart[];
}
