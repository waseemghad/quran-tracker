// Which page to memorise next.

import { TOTAL_PAGES } from '../quran/quran';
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

/**
 * The suggested next page, or null when every page is memorised.
 *
 * A page I chose myself wins until I memorise it. Otherwise it is the next
 * unmemorised page after the last one I memorised, in my chosen direction.
 * With nothing memorised yet it starts from page 1 (forwards) or the last
 * page (backwards). Reaching the end of the Quran wraps round to the other
 * end, so a gap left behind is still found.
 */
export function nextPageToMemorise(facts: Facts, settings: Pick<Settings, 'direction' | 'nextPageOverride'>): number | null {
  const memorised = new Set(facts.memorisations.map((record) => record.page));

  if (settings.nextPageOverride !== null && !memorised.has(settings.nextPageOverride)) {
    return settings.nextPageOverride;
  }

  const step = settings.direction === 'forwards' ? 1 : -1;
  const last = lastMemorisation(facts);
  const startPage = last ? last.page + step : settings.direction === 'forwards' ? 1 : TOTAL_PAGES;

  for (let checked = 0; checked < TOTAL_PAGES; checked++) {
    const page = wrapPage(startPage + checked * step);
    if (!memorised.has(page)) return page;
  }
  return null;
}

function wrapPage(page: number): number {
  return ((((page - 1) % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES) + 1;
}
