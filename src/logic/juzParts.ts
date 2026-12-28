// Quarters, halves and three quarters of a juz, for making smaller portions.
// They are always whole pages. A juz whose pages do not divide by four has
// quarters that differ by one page: juz 30 has 23 pages, split 6, 6, 5 and 6.

import { juzOfPage, pagesOfJuz } from '../quran/quran';
import { isSameRange, type PageRange } from './pageRanges';
import { TWELFTHS_IN_PAGE } from './parts';

export interface JuzPart {
  name: string;
  range: PageRange;
}

/** One button, such as "¼", and the parts of the juz it can mean. */
export interface JuzPartChoice {
  label: string;
  options: JuzPart[];
}

export function partsOfJuz(juz: number): JuzPartChoice[] {
  const pages = pagesOfJuz(juz);
  // The part between two quarter marks: 0 is the start of the juz, 4 its end.
  const between = (name: string, fromQuarter: number, toQuarter: number): JuzPart => {
    const firstPage = pages[Math.round((pages.length * fromQuarter) / 4)];
    const lastPage = pages[Math.round((pages.length * toQuarter) / 4) - 1];
    return { name, range: { fromPage: firstPage, start: 0, toPage: lastPage, end: TWELFTHS_IN_PAGE } };
  };
  return [
    {
      label: '¼',
      options: [
        between('First quarter', 0, 1),
        between('Second quarter', 1, 2),
        between('Third quarter', 2, 3),
        between('Last quarter', 3, 4),
      ],
    },
    { label: '½', options: [between('First half', 0, 2), between('Second half', 2, 4)] },
    { label: '¾', options: [between('First ¾', 0, 3), between('Last ¾', 1, 4)] },
  ];
}

/** "Juz 2 (second quarter)" if the range is exactly that, otherwise null. */
export function juzPartName(range: PageRange): string | null {
  if (range.start !== 0 || range.end !== TWELFTHS_IN_PAGE) return null;
  const juz = juzOfPage(range.fromPage);
  const match = partsOfJuz(juz)
    .flatMap((choice) => choice.options)
    .find((option) => option.range.fromPage === range.fromPage && option.range.toPage === range.toPage);
  return match ? `Juz ${juz} (${match.name.toLowerCase()})` : null;
}

/** The ranges that are a quarter, half or three quarters of this juz. */
export function chosenPartsOfJuz(juz: number, ranges: PageRange[]): PageRange[] {
  return ranges.filter((range) => juzPartName(range) !== null && juzOfPage(range.fromPage) === juz);
}

/**
 * Adds a part of a juz to the chosen ranges, or takes it away if it is there.
 * It takes the place of other parts of the juz that it shares pages with, so
 * choosing the first half after the first quarter does what you would expect.
 */
export function toggleJuzPart(ranges: PageRange[], juzPart: PageRange): PageRange[] {
  if (ranges.some((range) => isSameRange(range, juzPart))) return ranges.filter((range) => !isSameRange(range, juzPart));
  const replaced = chosenPartsOfJuz(juzOfPage(juzPart.fromPage), ranges).filter(
    (range) => range.fromPage <= juzPart.toPage && juzPart.fromPage <= range.toPage,
  );
  return [...ranges.filter((range) => !replaced.includes(range)), juzPart];
}
