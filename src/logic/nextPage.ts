// What to memorise next.

import { TOTAL_PAGES } from '../quran/quran';
import { subtractParts, wholePage, type PagePart } from './parts';
import type { Facts, Memorisation, Settings } from './types';

/** The dated memorisation made most recently (setup pages have no date, so they never count). */
export function lastMemorisation(facts: Facts): Memorisation | null {
  let latest: Memorisation | null = null;
  for (const record of facts.memorisations) {
    if (record.date === null) continue;
    if (
      !latest ||
      record.date > latest.date! ||
      (record.date === latest.date && record.recordedAt > latest.recordedAt)
    ) {
      latest = record;
    }
  }
  return latest;
}

/** For each page not fully memorised, the first part of it still to learn, from the top. */
function firstGapByPage(facts: Facts): Map<number, PagePart> {
  const allPages = Array.from({ length: TOTAL_PAGES }, (_, index) => wholePage(index + 1));
  const gaps = subtractParts(allPages, facts.memorisations.map((record) => record.part));
  const firstGaps = new Map<number, PagePart>();
  for (const gap of gaps) {
    if (!firstGaps.has(gap.page)) firstGaps.set(gap.page, gap);
  }
  return firstGaps;
}

/**
 * The suggested next part to memorise, or null when every page is memorised.
 *
 * A page I chose myself wins until all of it is memorised. Otherwise it is
 * the rest of the page I last memorised from, and after that the next page
 * with anything left to learn, in my chosen direction. The direction only
 * decides the order of the pages: each page is learned from top to bottom
 * either way. With nothing memorised yet it starts from page 1 (forwards) or
 * the last page (backwards). Reaching the end of the Quran wraps round to
 * the other end, so a gap left behind is still found.
 */
export function nextPartToMemorise(facts: Facts, settings: Pick<Settings, 'direction' | 'nextPageOverride'>): PagePart | null {
  const gaps = firstGapByPage(facts);

  const chosen = settings.nextPageOverride === null ? undefined : gaps.get(settings.nextPageOverride);
  if (chosen) return chosen;

  const step = settings.direction === 'forwards' ? 1 : -1;
  const startPage = lastMemorisation(facts)?.part.page ?? (settings.direction === 'forwards' ? 1 : TOTAL_PAGES);

  for (let checked = 0; checked < TOTAL_PAGES; checked++) {
    const gap = gaps.get(wrapPage(startPage + checked * step));
    if (gap) return gap;
  }
  return null;
}

function wrapPage(page: number): number {
  return ((((page - 1) % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES) + 1;
}
