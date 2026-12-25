// The choices offered when you say how much of a page: whole, half, third and
// so on. Working them out here keeps the picker on screen very simple.

import { partHeading } from './format';
import { isSamePart, isWholePage, partCovers, TWELFTHS_IN_PAGE, wholePage, type PagePart } from './parts';

/** One button, such as "Half", and the parts it can mean: the first or second half. */
export interface PartChoice {
  label: string;
  /** The first is the one filled in for you. */
  options: PagePart[];
}

/** Every part of one size, from the top of the page: a third is 0–4, 4–8 and 8–12. */
function partsOfSize(page: number, size: number): PagePart[] {
  const starts = Array.from({ length: TWELFTHS_IN_PAGE / size }, (_, index) => index * size);
  return starts.map((start) => ({ page, start, end: start + size }));
}

/**
 * What can be chosen from the parts of a page that are available, such as
 * what is not learned yet. The first choice is all of it.
 *
 * A half or a third is only offered when one starts where the available part
 * starts. So after the first third there is no "half": it would skip a bit.
 */
export function choicesWithin(available: PagePart[], restLabel = 'Rest of the page'): PartChoice[] {
  const [first] = available;
  if (!first) return [];

  const sizes = [
    { label: 'Half', options: partsOfSize(first.page, 6) },
    { label: 'Third', options: partsOfSize(first.page, 4) },
  ]
    .map(({ label, options }) => ({
      label,
      options: options.filter((option) => available.some((part) => partCovers(part, option))),
    }))
    .filter(({ options }) => options[0]?.start === first.start);

  if (available.length === 1) {
    const all = { label: isWholePage(first) ? 'Whole page' : restLabel, options: [first] };
    // "Half" would only repeat "Rest of the page" when half is all there is.
    return [all, ...sizes.filter(({ options }) => !isSamePart(options[0], first))];
  }

  // Two separate parts are available, so nothing covers all of the rest.
  const alreadyOffered = sizes.some(({ options }) => isSamePart(options[0], first));
  return alreadyOffered ? sizes : [{ label: partHeading(first), options: [first] }, ...sizes];
}

/** Quarters of a page for a portion, counted from the top or from the bottom. */
export function quarterChoices(page: number): PartChoice[] {
  const fromEitherEnd = (size: number): PagePart[] => [
    { page, start: 0, end: size },
    { page, start: TWELFTHS_IN_PAGE - size, end: TWELFTHS_IN_PAGE },
  ];
  return [
    { label: 'Whole page', options: [wholePage(page)] },
    { label: '¼', options: fromEitherEnd(3) },
    { label: '½', options: fromEitherEnd(6) },
    { label: '¾', options: fromEitherEnd(9) },
  ];
}

/** My choice while it still fits in what is available, otherwise the suggested one. */
export function keepOrSuggest(chosen: PagePart | null, available: PagePart[]): PagePart | null {
  if (chosen && available.some((part) => partCovers(part, chosen))) return chosen;
  return choicesWithin(available)[0]?.options[0] ?? null;
}
