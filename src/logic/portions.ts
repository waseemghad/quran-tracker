// Long-term revision is split into portions: by default one per juz, plus any
// custom portions. A page belongs to only one portion: a custom portion takes
// its pages away from the juz portions, and they go back when it is deleted.

import { getSurah, pagesOfJuz, pagesOfSurah, surahsOnPages, TOTAL_JUZ } from '../quran/quran';
import { describePages } from './format';
import type { CustomPortion, PortionSelection } from './types';

export interface Portion {
  id: string;
  kind: 'juz' | 'custom';
  name: string;
  /** Every page this portion would hold once all of them are in long-term revision. */
  claimedPages: number[];
  /** The claimed pages that are in long-term revision now: what gets revised. */
  pages: number[];
  /** Claimed pages not in long-term revision yet; they join automatically once they qualify. */
  waitingPages: number[];
  surahs: number[];
}

export function juzPortionId(juz: number): string {
  return `juz-${juz}`;
}

export function isJuzPortionId(id: string): boolean {
  return /^juz-\d+$/.test(id);
}

const byNumber = (a: number, b: number) => a - b;

/** Turns a mix of juz, surahs and pages into one sorted list of pages. */
export function pagesOfSelection(selection: PortionSelection): number[] {
  const pages = new Set<number>(selection.pages);
  for (const juz of selection.juzs) pagesOfJuz(juz).forEach((page) => pages.add(page));
  for (const surah of selection.surahs) pagesOfSurah(surah).forEach((page) => pages.add(page));
  return [...pages].sort(byNumber);
}

/**
 * Pages in `selection` that another custom portion already holds, so the
 * editor can show them as taken instead of silently moving them.
 */
export function pagesTakenByOtherPortions(
  selection: PortionSelection,
  customPortions: CustomPortion[],
  editingPortionId: string | null,
): { page: number; portionId: string; portionName: string }[] {
  const wanted = new Set(pagesOfSelection(selection));
  const taken: { page: number; portionId: string; portionName: string }[] = [];
  for (const portion of customPortions) {
    if (portion.id === editingPortionId) continue;
    for (const page of pagesOfSelection(portion.selection)) {
      if (wanted.has(page)) taken.push({ page, portionId: portion.id, portionName: portion.name });
    }
  }
  return taken.sort((a, b) => a.page - b.page);
}

function makePortion(
  id: string,
  kind: Portion['kind'],
  name: string,
  claimedPages: number[],
  longTermPages: Set<number>,
): Portion {
  return {
    id,
    kind,
    name,
    claimedPages,
    pages: claimedPages.filter((page) => longTermPages.has(page)),
    waitingPages: claimedPages.filter((page) => !longTermPages.has(page)),
    surahs: surahsOnPages(claimedPages.filter((page) => longTermPages.has(page))),
  };
}

/**
 * Builds every portion (including empty ones) in loop order.
 *
 * If two custom portions ever claim the same page, the one earlier in the
 * saved order keeps it, so each page still belongs to exactly one portion.
 */
export function buildAllPortions(
  longTermPages: number[],
  customPortions: CustomPortion[],
  savedOrder: string[],
): Portion[] {
  const longTerm = new Set(longTermPages);
  const orderedCustom = [...customPortions].sort(
    (a, b) => orderIndex(savedOrder, a.id) - orderIndex(savedOrder, b.id),
  );

  const claimedByCustom = new Set<number>();
  const customPortionList: Portion[] = [];
  for (const custom of orderedCustom) {
    const claimed = pagesOfSelection(custom.selection).filter((page) => !claimedByCustom.has(page));
    claimed.forEach((page) => claimedByCustom.add(page));
    customPortionList.push(makePortion(custom.id, 'custom', custom.name, claimed, longTerm));
  }

  const juzPortionList: Portion[] = [];
  for (let juz = 1; juz <= TOTAL_JUZ; juz++) {
    const claimed = pagesOfJuz(juz).filter((page) => !claimedByCustom.has(page));
    juzPortionList.push(makePortion(juzPortionId(juz), 'juz', `Juz ${juz}`, claimed, longTerm));
  }

  return orderPortions([...juzPortionList, ...customPortionList], savedOrder);
}

/** Only the portions that have something to revise: the loop itself. */
export function buildLoopPortions(
  longTermPages: number[],
  customPortions: CustomPortion[],
  savedOrder: string[],
): Portion[] {
  return buildAllPortions(longTermPages, customPortions, savedOrder).filter((portion) => portion.pages.length > 0);
}

function orderIndex(savedOrder: string[], id: string): number {
  const index = savedOrder.indexOf(id);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function firstPageOf(portion: Portion): number {
  return portion.claimedPages[0] ?? Number.MAX_SAFE_INTEGER;
}

/**
 * Puts portions in the saved order. A portion missing from the saved order
 * (such as a newly created one) goes just before the first portion that
 * starts later in the Quran, so it lands where you would expect it.
 */
export function orderPortions(portions: Portion[], savedOrder: string[]): Portion[] {
  const known = portions
    .filter((portion) => savedOrder.includes(portion.id))
    .sort((a, b) => orderIndex(savedOrder, a.id) - orderIndex(savedOrder, b.id));
  const unknown = portions
    .filter((portion) => !savedOrder.includes(portion.id))
    .sort((a, b) => firstPageOf(a) - firstPageOf(b));

  const result = [...known];
  for (const portion of unknown) {
    const insertAt = result.findIndex((existing) => firstPageOf(existing) > firstPageOf(portion));
    if (insertAt === -1) result.push(portion);
    else result.splice(insertAt, 0, portion);
  }
  return result;
}

/** The default order: juz 1 to 30. */
export function defaultPortionOrder(): string[] {
  return Array.from({ length: TOTAL_JUZ }, (_, index) => juzPortionId(index + 1));
}

/** A sensible default name from what was chosen, e.g. "Yaseen and As-Saaffaat". */
export function suggestPortionName(selection: PortionSelection): string {
  const parts: string[] = [];
  if (selection.juzs.length > 0) parts.push(`Juz ${selection.juzs.join(', ')}`);
  if (selection.surahs.length > 0) {
    const names = selection.surahs.map((surah) => getSurah(surah).englishName);
    parts.push(names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0]);
  }
  if (selection.pages.length > 0) parts.push(describePages(selection.pages));
  return parts.join(' + ') || 'Custom portion';
}

/**
 * The portion you are memorising into: the one that holds the next page to
 * memorise. Worked out each time from the next page, never stored, so it
 * follows along by itself as you memorise, change direction or edit portions.
 */
export function portionBeingMemorised(portions: Portion[], nextPage: number | null): Portion | null {
  if (nextPage === null) return null;
  return portions.find((portion) => portion.claimedPages.includes(nextPage)) ?? null;
}
