// A range of pages that can start and end partway through a page, such as
// page 440 to the first half of page 446. Ranges are only for choosing and
// showing: what gets stored is the list of parts.

import { isValidPage } from '../quran/quran';
import { joinParts, TWELFTHS_IN_PAGE, type PagePart } from './parts';

export interface PageRange {
  fromPage: number;
  /** Where it starts on the first page, in twelfths from the top. */
  start: number;
  toPage: number;
  /** Where it ends on the last page, in twelfths from the top. */
  end: number;
}

export function isValidRange({ fromPage, start, toPage, end }: PageRange): boolean {
  if (!isValidPage(fromPage) || !isValidPage(toPage)) return false;
  return fromPage < toPage || (fromPage === toPage && start < end);
}

export function isSameRange(a: PageRange, b: PageRange): boolean {
  return a.fromPage === b.fromPage && a.start === b.start && a.toPage === b.toPage && a.end === b.end;
}

export function partsOfRange({ fromPage, start, toPage, end }: PageRange): PagePart[] {
  return Array.from({ length: toPage - fromPage + 1 }, (_, index) => {
    const page = fromPage + index;
    return {
      page,
      start: page === fromPage ? start : 0,
      end: page === toPage ? end : TWELFTHS_IN_PAGE,
    };
  });
}

/** Turns saved parts back into ranges, joining each page to the next where nothing is missing between them. */
export function rangesOf(parts: PagePart[]): PageRange[] {
  const ranges: PageRange[] = [];
  for (const part of joinParts(parts)) {
    const last = ranges[ranges.length - 1];
    const carriesOn = last && last.end === TWELFTHS_IN_PAGE && part.start === 0 && part.page === last.toPage + 1;
    if (carriesOn) {
      last.toPage = part.page;
      last.end = part.end;
    } else {
      ranges.push({ fromPage: part.page, start: part.start, toPage: part.page, end: part.end });
    }
  }
  return ranges;
}
