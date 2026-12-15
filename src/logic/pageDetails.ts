// The same set of dates for a page, wherever it is shown (Progress or History).

import type { LocalDate } from './dates';
import { lastRevisedDate, memorisationOf, pageStatusOn, shortTermEndDate, type PageStatus } from './pageStatus';
import type { Facts, Memorisation, ShortTermEvent } from './types';

export interface PageDetails {
  page: number;
  status: PageStatus;
  /** Undefined when the page is not memorised; its date is null if added in setup ("not recorded"). */
  memorisation: Memorisation | undefined;
  /** The last day of its most recent short-term period, if it has ever had one. */
  shortTermEnd: LocalDate | null;
  /** True if that day is still to come. */
  shortTermEndIsFuture: boolean;
  lastRevised: LocalDate | null;
  /** Manual short-term changes, oldest first, so they can be undone. */
  manualShortTermChanges: ShortTermEvent[];
}

export function pageDetailsOn(page: number, date: LocalDate, facts: Facts, shortTermDays: number): PageDetails {
  const shortTermEnd = shortTermEndDate(page, facts, shortTermDays);
  return {
    page,
    status: pageStatusOn(page, date, facts, shortTermDays),
    memorisation: memorisationOf(page, facts),
    shortTermEnd,
    shortTermEndIsFuture: shortTermEnd !== null && shortTermEnd >= date,
    lastRevised: lastRevisedDate(page, facts),
    manualShortTermChanges: facts.shortTermEvents
      .filter((event) => event.page === page)
      .sort((a, b) => a.date.localeCompare(b.date) || a.recordedAt.localeCompare(b.recordedAt)),
  };
}
