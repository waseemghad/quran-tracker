// Long-term revision is split into portions: by default one per juz, plus any
// custom portions. Each part of a page belongs to only one portion: a custom
// portion takes its parts away from the juz portions, and they go back when it
// is deleted.

import { getSurah, juzOfPage, pagesOfJuz, pagesOfSurah, surahsOnPages, TOTAL_JUZ } from '../quran/quran';
import { describeParts } from './format';
import { juzPartName } from './juzParts';
import { rangesOf } from './pageRanges';
import { byPosition, holdTheSame, joinParts, overlapOf, partsOverlap, pagesOf, subtractParts, wholePage, wholePages, type PagePart } from './parts';
import type { CustomPortion, PortionSelection } from './types';

export interface Portion {
  id: string;
  kind: 'juz' | 'custom';
  /** What to call it on screen. Says which portion of its juz it is when the juz is split. */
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
): { parts: PagePart[]; portionId: string }[] {
  const wanted = partsOfSelection(selection);
  return customPortions
    .filter((portion) => portion.id !== editingPortionId)
    .map((portion) => ({
      parts: overlapOf(wanted, partsOfSelection(portion.selection)),
      portionId: portion.id,
    }))
    .filter((taken) => taken.parts.length > 0)
    .sort((a, b) => byPosition(a.parts[0], b.parts[0]));
}

/** The pages among these of which nothing is memorised. They can't be put in a portion. */
export function pagesNotMemorised(parts: PagePart[], memorisedParts: PagePart[]): number[] {
  const memorised = new Set(pagesOf(memorisedParts));
  return pagesOf(parts).filter((page) => !memorised.has(page));
}

/** The juz these parts are exactly all of, or null. Each juz is a portion already, so it needs no custom one. */
export function wholeJuzIn(parts: PagePart[]): number | null {
  if (parts.length === 0) return null;
  const juz = juzOfPage(parts[0].page);
  return holdTheSame(parts, wholePages(pagesOfJuz(juz))) ? juz : null;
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

  return orderPortions(nameSplitJuzs([...juzPortionList, ...customPortionList], customPortions), savedOrder);
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];

/**
 * When a juz is split between portions, numbers them by where they begin:
 * "Juz 27 (first portion)" and "Juz 27 (second portion)". A portion with a
 * name of its own keeps it: "For Fridays (Juz 27, second portion)". A portion
 * with pages from more than one juz is not part of any split.
 */
function nameSplitJuzs(portions: Portion[], customPortions: CustomPortion[]): Portion[] {
  const portionsOfJuz = new Map<number, Portion[]>();
  for (const portion of portions) {
    const juz = onlyJuzOf(portion);
    // What is left of a juz only counts once there is something in it to revise.
    if (juz === null || (portion.kind === 'juz' && portion.parts.length === 0)) continue;
    portionsOfJuz.set(juz, [...(portionsOfJuz.get(juz) ?? []), portion]);
  }

  const typedNames = new Map(
    customPortions
      .filter((custom) => custom.name !== suggestPortionName(custom.selection))
      .map((custom) => [custom.id, custom.name]),
  );
  const newNames = new Map<string, string>();
  for (const [juz, split] of portionsOfJuz) {
    if (split.length < 2) continue;
    split.sort(byFirstPart).forEach((portion, index) => {
      const place = ORDINALS[index] ? `${ORDINALS[index]} portion` : `portion ${index + 1}`;
      const typed = typedNames.get(portion.id);
      newNames.set(portion.id, typed ? `${typed} (Juz ${juz}, ${place})` : `Juz ${juz} (${place})`);
    });
  }
  return portions.map((portion) => ({ ...portion, name: newNames.get(portion.id) ?? portion.name }));
}

/** The juz that holds everything in this portion, or null if there are several or it is empty. */
function onlyJuzOf(portion: Portion): number | null {
  const juzs = new Set(portion.claimedParts.map((part) => juzOfPage(part.page)));
  return juzs.size === 1 ? [...juzs][0] : null;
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

/**
 * Where a portion begins: the first part being revised, or the first it is
 * waiting for. A juz that other portions have taken completely keeps its
 * place, so it can't pull new portions towards it.
 */
function firstPartOf(portion: Portion): PagePart | null {
  const [first] = portion.parts.length > 0 ? portion.parts : portion.claimedParts;
  if (first) return first;
  return isJuzPortionId(portion.id) ? wholePage(pagesOfJuz(Number(portion.id.slice('juz-'.length)))[0]) : null;
}

/** Compares where two portions begin in the Quran. One with nothing in it goes after others in the same place. */
function byFirstPart(a: Portion, b: Portion): number {
  const firstA = firstPartOf(a);
  const firstB = firstPartOf(b);
  if (!firstA || !firstB) return Number(!firstA) - Number(!firstB);
  const isEmpty = (portion: Portion) => Number(portion.claimedParts.length === 0);
  return firstA.page - firstB.page || firstA.start - firstB.start || isEmpty(a) - isEmpty(b);
}

/** True if every portion begins after the one before it. */
export function isInPageOrder(portions: Portion[]): boolean {
  return portions.every((portion, index) => index === 0 || byFirstPart(portions[index - 1], portion) <= 0);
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

/**
 * The default order: juz 1 to 30. Custom portions are left out, so they always
 * go where their pages are. Saving it again undoes any order chosen by hand.
 */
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
