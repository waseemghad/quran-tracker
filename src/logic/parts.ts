// A part of a page: the unit everything in the app is measured in.
//
// A part runs from `start` to `end`, counted in twelfths from the top of the
// page. Twelfths are used because halves (6), thirds (4) and quarters (3) all
// come out as whole numbers, so nothing is ever rounded. A whole page is
// simply the part from 0 to 12, not a special case.

import { isValidPage } from '../quran/quran';

export const TWELFTHS_IN_PAGE = 12;

export interface PagePart {
  page: number;
  /** Twelfths from the top of the page: 0 is the very top. */
  start: number;
  /** Twelfths from the top of the page: 12 is the very bottom. Always after `start`. */
  end: number;
}

export function wholePage(page: number): PagePart {
  return { page, start: 0, end: TWELFTHS_IN_PAGE };
}

export function wholePages(pages: number[]): PagePart[] {
  return pages.map(wholePage);
}

export function isWholePage(part: PagePart): boolean {
  return part.start === 0 && part.end === TWELFTHS_IN_PAGE;
}

/** Checks something read from a file really is a part of a page. */
export function isPagePart(value: unknown): value is PagePart {
  if (typeof value !== 'object' || value === null) return false;
  const { page, start, end } = value as Record<string, unknown>;
  return (
    isValidPage(page as number) &&
    Number.isInteger(start) &&
    Number.isInteger(end) &&
    (start as number) >= 0 &&
    (end as number) <= TWELFTHS_IN_PAGE &&
    (start as number) < (end as number)
  );
}

/** Orders parts as they come in the Quran. */
export function byPosition(a: PagePart, b: PagePart): number {
  return a.page - b.page || a.start - b.start || a.end - b.end;
}

export function isSamePart(a: PagePart, b: PagePart): boolean {
  return a.page === b.page && a.start === b.start && a.end === b.end;
}

/** True if both lists hold exactly the same, however each is divided up. */
export function holdTheSame(parts: PagePart[], others: PagePart[]): boolean {
  const joined = joinParts(parts);
  const joinedOthers = joinParts(others);
  return joined.length === joinedOthers.length && joined.every((part, index) => isSamePart(part, joinedOthers[index]));
}

export function partsOverlap(a: PagePart, b: PagePart): boolean {
  return a.page === b.page && a.start < b.end && b.start < a.end;
}

/** True if `outer` holds every bit of `inner`. */
export function partCovers(outer: PagePart, inner: PagePart): boolean {
  return outer.page === inner.page && outer.start <= inner.start && outer.end >= inner.end;
}

/** Each page that appears in the list, once, in order. */
export function pagesOf(parts: PagePart[]): number[] {
  return [...new Set(parts.map((part) => part.page))].sort((a, b) => a - b);
}

/** How many pages the parts add up to, such as 1.5. Parts are assumed not to overlap. */
export function totalPages(parts: PagePart[]): number {
  return parts.reduce((twelfths, part) => twelfths + part.end - part.start, 0) / TWELFTHS_IN_PAGE;
}

/** Sorts a list, turning parts of a page that touch or overlap into one part. */
export function joinParts(parts: PagePart[]): PagePart[] {
  const joined: PagePart[] = [];
  for (const part of [...parts].sort(byPosition)) {
    const last = joined[joined.length - 1];
    if (last && last.page === part.page && part.start <= last.end) last.end = Math.max(last.end, part.end);
    else joined.push({ ...part });
  }
  return joined;
}

/**
 * Cuts a page wherever any of these parts starts or ends. Within each piece
 * that comes back, every part either covers all of it or none of it.
 */
export function cutPageAtEdges(page: number, parts: PagePart[]): PagePart[] {
  const edges = new Set([0, TWELFTHS_IN_PAGE]);
  for (const part of parts) {
    if (part.page === page) edges.add(part.start).add(part.end);
  }
  const inOrder = [...edges].sort((a, b) => a - b);
  return inOrder.slice(1).map((end, index) => ({ page, start: inOrder[index], end }));
}

function groupByPage(parts: PagePart[]): Map<number, PagePart[]> {
  const groups = new Map<number, PagePart[]>();
  for (const part of parts) {
    const group = groups.get(part.page);
    if (group) group.push(part);
    else groups.set(part.page, [part]);
  }
  return groups;
}

/** Everything that is in both lists. */
export function overlapOf(parts: PagePart[], others: PagePart[]): PagePart[] {
  const othersByPage = groupByPage(others);
  const shared = parts.flatMap((part) =>
    (othersByPage.get(part.page) ?? [])
      .filter((other) => partsOverlap(part, other))
      .map((other) => ({ page: part.page, start: Math.max(part.start, other.start), end: Math.min(part.end, other.end) })),
  );
  return joinParts(shared);
}

/** What is left of `parts` once everything in `toRemove` is taken away. */
export function subtractParts(parts: PagePart[], toRemove: PagePart[]): PagePart[] {
  const removeByPage = groupByPage(joinParts(toRemove));
  const left: PagePart[] = [];
  for (const part of joinParts(parts)) {
    // Walk down the page, keeping each stretch between the removed ones.
    let from = part.start;
    for (const removed of removeByPage.get(part.page) ?? []) {
      if (removed.start > from) left.push({ page: part.page, start: from, end: Math.min(removed.start, part.end) });
      from = Math.max(from, removed.end);
      if (from >= part.end) break;
    }
    if (from < part.end) left.push({ page: part.page, start: from, end: part.end });
  }
  return left.filter((part) => part.start < part.end);
}
