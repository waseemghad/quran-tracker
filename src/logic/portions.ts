// Long-term revision is split into portions: by default one per juz, plus any
// custom portions. Each part of a page belongs to only one portion: a custom
// portion takes its parts away from the juz portions, and they go back when it
// is deleted.

import { getSurah, pagesOfJuz, pagesOfSurah, surahsOnPages, TOTAL_JUZ } from '../quran/quran';
import { describeParts } from './format';
import { juzPartName } from './juzParts';
import { rangesOf } from './pageRanges';
import { byPosition, joinParts, overlapOf, partsOverlap, pagesOf, subtractParts, wholePages, type PagePart } from './parts';
import type { CustomPortion, PortionSelection } from './types';

export interface Portion {
  id: string;
  kind: 'juz' | 'custom';
  name: string;
  /** Everything this portion would hold once all of it is in long-term revision. */
  claimedParts: PagePart[];
  /** What is claimed and in long-term revision now: what gets revised. */
  parts: PagePart[];
  /** Claimed but not in long-term revision yet; it joins automatically once it qualifies. */
  waitingParts: PagePart[];
  surahs: number[];
}

export function juzPortionId(juz: number): string {
  return `juz-${juz}`;
}

export function isJuzPortionId(id: string): boolean {
  return /^juz-\d+$/.test(id);
}

/** Turns a mix of juz, surahs and parts of pages into one sorted list of parts. */
export function partsOfSelection(selection: PortionSelection): PagePart[] {
  return joinParts([
    ...wholePages(selection.juzs.flatMap(pagesOfJuz)),
    ...wholePages(selection.surahs.flatMap(pagesOfSurah)),
    ...selection.parts,
  ]);
}

/**
 * What `selection` shares with each other custom portion, so the editor can
 * show it as taken instead of silently moving it.
 */
export function partsTakenByOtherPortions(
  selection: PortionSelection,
  customPortions: CustomPortion[],
  editingPortionId: string | null,
): { parts: PagePart[]; portionId: string; portionName: string }[] {
  const wanted = partsOfSelection(selection);
  return customPortions
    .filter((portion) => portion.id !== editingPortionId)
    .map((portion) => ({
      parts: overlapOf(wanted, partsOfSelection(portion.selection)),
      portionId: portion.id,
      portionName: portion.name,
    }))
    .filter((taken) => taken.parts.length > 0)
    .sort((a, b) => byPosition(a.parts[0], b.parts[0]));
}

function makePortion(
  id: string,
  kind: Portion['kind'],
  name: string,
  claimedParts: PagePart[],
  longTermParts: PagePart[],
): Portion {
  const parts = overlapOf(claimedParts, longTermParts);
  return {
    id,
    kind,
    name,
    claimedParts,
    parts,
    waitingParts: subtractParts(claimedParts, longTermParts),
    surahs: surahsOnPages(pagesOf(parts)),
  };
}

/**
 * Builds every portion (including empty ones) in loop order.
 *
 * If two custom portions ever claim the same part, the one earlier in the
 * saved order keeps it, so each part still belongs to exactly one portion.
 */
export function buildAllPortions(
  longTermParts: PagePart[],
  customPortions: CustomPortion[],
  savedOrder: string[],
): Portion[] {
  const orderedCustom = [...customPortions].sort(
    (a, b) => orderIndex(savedOrder, a.id) - orderIndex(savedOrder, b.id),
  );

  let claimedByCustom: PagePart[] = [];
  const customPortionList: Portion[] = [];
  for (const custom of orderedCustom) {
    const claimed = subtractParts(partsOfSelection(custom.selection), claimedByCustom);
    claimedByCustom = joinParts([...claimedByCustom, ...claimed]);
    customPortionList.push(makePortion(custom.id, 'custom', custom.name, claimed, longTermParts));
  }

  const juzPortionList: Portion[] = [];
  for (let juz = 1; juz <= TOTAL_JUZ; juz++) {
    const claimed = subtractParts(wholePages(pagesOfJuz(juz)), claimedByCustom);
    juzPortionList.push(makePortion(juzPortionId(juz), 'juz', `Juz ${juz}`, claimed, longTermParts));
  }

  return orderPortions([...juzPortionList, ...customPortionList], savedOrder);
}

/** Only the portions that have something to revise: the loop itself. */
export function buildLoopPortions(
  longTermParts: PagePart[],
  customPortions: CustomPortion[],
  savedOrder: string[],
): Portion[] {
  return buildAllPortions(longTermParts, customPortions, savedOrder).filter((portion) => portion.parts.length > 0);
}

function orderIndex(savedOrder: string[], id: string): number {
  const index = savedOrder.indexOf(id);
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

/** Compares where two portions start in the Quran. One with nothing in it goes last. */
function byFirstPart(a: Portion, b: Portion): number {
  if (a.claimedParts.length === 0) return b.claimedParts.length === 0 ? 0 : 1;
  if (b.claimedParts.length === 0) return -1;
  const [firstA] = a.claimedParts;
  const [firstB] = b.claimedParts;
  return firstA.page - firstB.page || firstA.start - firstB.start;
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
    .sort(byFirstPart);

  const result = [...known];
  for (const portion of unknown) {
    const insertAt = result.findIndex((existing) => byFirstPart(existing, portion) > 0);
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
  if (selection.parts.length > 0) {
    const ranges = rangesOf(selection.parts);
    parts.push((ranges.length === 1 && juzPartName(ranges[0])) || describeParts(selection.parts));
  }
  return parts.join(' + ') || 'Custom portion';
}

/**
 * The portion you are memorising into: the one that holds the start of the
 * next part to memorise. Worked out each time, never stored, so it follows
 * along by itself as you memorise, change direction or edit portions.
 */
export function portionBeingMemorised(portions: Portion[], nextPart: PagePart | null): Portion | null {
  if (!nextPart) return null;
  const startOfNext = { ...nextPart, end: nextPart.start + 1 };
  return portions.find((portion) => portion.claimedParts.some((part) => partsOverlap(part, startOfNext))) ?? null;
}
