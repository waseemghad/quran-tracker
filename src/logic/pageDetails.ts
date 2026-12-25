// The same set of dates for a page, wherever it is shown (Progress or History).

import type { LocalDate } from './dates';
import { isSameStatus, joinNeighbours, piecesOfPage, statusOn, type Status } from './pageStatus';
import { partCovers, type PagePart } from './parts';
import type { Facts, RevisionRecord, ShortTermEvent } from './types';

/** A part of the page whose dates are all the same. Usually the whole page. */
export interface PageSection {
  part: PagePart;
  status: Status;
  /** Null when this part is not memorised; its date is null if added in setup ("not recorded"). */
  memorised: { date: LocalDate | null } | null;
  /** The last day of its most recent short-term period, if it has ever had one. */
  shortTermEnd: LocalDate | null;
  /** True if that day is still to come. */
  shortTermEndIsFuture: boolean;
  lastRevised: LocalDate | null;
}

export interface PageDetails {
  page: number;
  /** From top to bottom, together covering the whole page. */
  sections: PageSection[];
  /** Manual short-term changes, oldest first, so they can be undone. */
  manualShortTermChanges: ShortTermEvent[];
}

export function pageDetailsOn(page: number, date: LocalDate, facts: Facts, shortTermDays: number): PageDetails {
  const revisions = facts.revisions.filter((revision) => revision.parts.some((part) => part.page === page));
  const pieces = piecesOfPage(page, facts, shortTermDays, revisions.flatMap((revision) => revision.parts));

  const sections = pieces.map((piece): PageSection => {
    const shortTermEnd = piece.shortTermPeriods.at(-1)?.endDate ?? null;
    return {
      part: piece.part,
      status: statusOn(piece, date),
      memorised: piece.memorised && { date: piece.memorised.date },
      shortTermEnd,
      shortTermEndIsFuture: shortTermEnd !== null && shortTermEnd >= date,
      lastRevised: lastRevisedDate(piece.part, revisions),
    };
  });

  return {
    page,
    sections: joinNeighbours(sections, hasSameDates),
    manualShortTermChanges: facts.shortTermEvents
      .filter((event) => event.part.page === page)
      .sort((a, b) => a.date.localeCompare(b.date) || a.recordedAt.localeCompare(b.recordedAt)),
  };
}

function hasSameDates(a: PageSection, b: PageSection): boolean {
  return (
    isSameStatus(a.status, b.status) &&
    a.memorised?.date === b.memorised?.date &&
    a.shortTermEnd === b.shortTermEnd &&
    a.lastRevised === b.lastRevised
  );
}

/** The most recent date this part was revised (short-term or long-term), if ever. */
function lastRevisedDate(part: PagePart, revisions: RevisionRecord[]): LocalDate | null {
  let latest: LocalDate | null = null;
  for (const revision of revisions) {
    if ((latest === null || revision.date > latest) && revision.parts.some((revised) => partCovers(revised, part))) {
      latest = revision.date;
    }
  }
  return latest;
}
