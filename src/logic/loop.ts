// The long-term loop: one portion a day, in order, starting again from the
// first after the last.
//
// The place in the loop is never stored as a position number. It is worked
// out from facts: the portion last completed (the loop moves to the one after
// it), or a portion chosen in setup or by a swap (the loop is at that portion).
// Because those facts name a portion by its id, adding, removing or
// reordering portions never loses the place.

import type { LocalDate } from './dates';
import { TWELFTHS_IN_PAGE, type PagePart } from './parts';
import type { Portion } from './portions';
import type { Facts, LoopStart, RevisionRecord } from './types';

export interface LoopState {
  /** The portion for today: the one due, or the one already completed today. */
  portion: Portion;
  /** 1-based place in the loop, for "portion 5 of 17". */
  position: number;
  total: number;
  /** True once today's portion has been completed. */
  doneToday: boolean;
  /** What comes after today's portion. */
  next: Portion;
  /**
   * The swap that put today's portion in place, if it has not been completed
   * yet. Deleting this record is how "swap back" works.
   */
  activeSwap: LoopStart | null;
}

type Anchor =
  | { type: 'completed'; record: RevisionRecord }
  | { type: 'start'; record: LoopStart };

/** Orders facts by date, and by when they were recorded within the same date. */
function isLater(a: { date: LocalDate; recordedAt: string }, b: { date: LocalDate; recordedAt: string }): boolean {
  if (a.date !== b.date) return a.date > b.date;
  return a.recordedAt > b.recordedAt;
}

function loopCompletions(facts: Facts): RevisionRecord[] {
  return facts.revisions.filter((revision) => revision.kind === 'long-term' && revision.advancesLoop);
}

/** The most recent fact, on or before `date`, that fixes the place in the loop. */
function latestAnchor(facts: Facts, date: LocalDate): Anchor | null {
  let anchor: Anchor | null = null;
  const consider = (candidate: Anchor) => {
    if (candidate.record.date > date) return;
    if (!anchor || isLater(candidate.record, anchor.record)) anchor = candidate;
  };
  loopCompletions(facts).forEach((record) => consider({ type: 'completed', record }));
  facts.loopStarts.forEach((record) => consider({ type: 'start', record }));
  return anchor;
}

/**
 * The loop portion with this id, or, if it no longer has anything to revise
 * or was deleted, the next loop portion after where it used to be.
 * `strictlyAfter` skips the portion itself.
 */
function loopPortionFrom(
  portionId: string,
  partsItHeld: PagePart[],
  loopPortions: Portion[],
  allPortions: Portion[],
  strictlyAfter: boolean,
): Portion {
  const allIndex = allPortions.findIndex((portion) => portion.id === portionId);
  if (allIndex !== -1) {
    const firstToCheck = strictlyAfter ? allIndex + 1 : allIndex;
    for (let step = 0; step < allPortions.length; step++) {
      const candidateId = allPortions[(firstToCheck + step) % allPortions.length].id;
      const inLoop = loopPortions.find((portion) => portion.id === candidateId);
      if (inLoop) return inLoop;
    }
  }

  // The portion was deleted, so use what it held rather than jumping back to
  // the start of the loop: carry on from (or after) where that was.
  if (partsItHeld.length === 0) return loopPortions[0];
  const held = stretchOf(partsItHeld);
  const found = strictlyAfter
    ? loopPortions.find((portion) => stretchOf(portion.parts).start >= held.end)
    : loopPortions.find((portion) => stretchOf(portion.parts).end > held.start);
  return found ?? loopPortions[0];
}

/** Where a list of parts starts and ends in the Quran, counted in twelfths of a page. */
function stretchOf(parts: PagePart[]): { start: number; end: number } {
  return {
    start: Math.min(...parts.map((part) => part.page * TWELFTHS_IN_PAGE + part.start)),
    end: Math.max(...parts.map((part) => part.page * TWELFTHS_IN_PAGE + part.end)),
  };
}

/**
 * Today's place in the loop. Returns null when nothing is in long-term revision.
 *
 * - Completing the portion moves the loop to the one after it, from tomorrow.
 * - A missed day leaves the same portion waiting.
 * - A swap moves the loop to the chosen portion; if it is not completed that
 *   day it is still waiting the next day.
 */
export function loopStateOn(
  date: LocalDate,
  facts: Facts,
  loopPortions: Portion[],
  allPortions: Portion[],
): LoopState | null {
  if (loopPortions.length === 0) return null;

  const anchor: Anchor | null = latestAnchor(facts, date);
  let portion: Portion;
  let doneToday = false;
  let activeSwap: LoopStart | null = null;

  if (!anchor) {
    portion = loopPortions[0];
  } else if (anchor.type === 'start') {
    portion = loopPortionFrom(anchor.record.portionId, anchor.record.parts, loopPortions, allPortions, false);
    if (anchor.record.reason === 'swap') activeSwap = anchor.record;
  } else if (anchor.record.date === date) {
    // Completed today: keep showing it, marked done. The next one appears tomorrow.
    portion = loopPortionFrom(anchor.record.portionId ?? '', anchor.record.parts, loopPortions, allPortions, false);
    doneToday = true;
  } else {
    portion = loopPortionFrom(anchor.record.portionId ?? '', anchor.record.parts, loopPortions, allPortions, true);
  }

  return {
    portion,
    position: loopPortions.indexOf(portion) + 1,
    total: loopPortions.length,
    doneToday,
    next: loopPortionFrom(portion.id, portion.parts, loopPortions, allPortions, true),
    activeSwap,
  };
}
