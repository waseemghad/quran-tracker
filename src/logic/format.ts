// Turning pages and parts of pages into the short phrases shown on screen.

import { isWholePage, joinParts, TWELFTHS_IN_PAGE, type PagePart } from './parts';

/** Twelfths written as the fractions people use. */
const FRACTION_WORDS: Record<number, string> = {
  2: '⅙',
  3: '¼',
  4: 'third',
  6: 'half',
  8: 'two thirds',
  9: '¾',
  10: '⅚',
};

const FRACTION_SYMBOLS: Record<number, string> = { ...FRACTION_WORDS, 4: '⅓', 6: '½', 8: '⅔' };

/** "first half", "last two thirds", "middle third". Empty for a whole page. */
export function partName({ start, end }: Pick<PagePart, 'start' | 'end'>): string {
  const word = FRACTION_WORDS[end - start] ?? `${end - start}/${TWELFTHS_IN_PAGE}`;
  if (start === 0 && end === TWELFTHS_IN_PAGE) return '';
  if (start === 0) return `first ${word}`;
  if (end === TWELFTHS_IN_PAGE) return end - start === 6 ? 'second half' : `last ${word}`;
  if (start === 4 && end === 8) return 'middle third';
  return `from ${fractionSymbol(start)} to ${fractionSymbol(end)}`;
}

/** The same name on its own, as a heading or a button: "First half", "Whole page". */
export function partHeading(part: Pick<PagePart, 'start' | 'end'>): string {
  const name = partName(part) || 'whole page';
  return name[0].toUpperCase() + name.slice(1);
}

function fractionSymbol(twelfths: number): string {
  return FRACTION_SYMBOLS[twelfths] ?? `${twelfths}/${TWELFTHS_IN_PAGE}`;
}

/** "1–3, 7, 9–10", or "440–445, 446 (first half)" when there are part pages. */
export function formatParts(parts: PagePart[]): string {
  const phrases: string[] = [];
  const joined = joinParts(parts);

  for (let index = 0; index < joined.length; index++) {
    const part = joined[index];
    if (isWholePage(part)) {
      let last = index;
      while (joined[last + 1]?.page === joined[last].page + 1 && isWholePage(joined[last + 1])) last++;
      phrases.push(last === index ? `${part.page}` : `${part.page}–${joined[last].page}`);
      index = last;
    } else {
      // A page can have two separate parts: "241 (first third and last third)".
      const names = [partName(part)];
      while (joined[index + 1]?.page === part.page) names.push(partName(joined[++index]));
      phrases.push(`${part.page} (${names.join(' and ')})`);
    }
  }
  return phrases.join(', ');
}

/** "Page 12", "Page 241 (first half)" or "Pages 1–3, 7" */
export function describeParts(parts: PagePart[]): string {
  if (parts.length === 0) return 'No pages';
  const onlyOnePage = parts.every((part) => part.page === parts[0].page);
  return `${onlyOnePage ? 'Page' : 'Pages'} ${formatParts(parts)}`;
}

/** A number of pages with its fraction: 241.5 is "241½". */
export function formatPageCount(pages: number): string {
  const twelfths = Math.round(pages * TWELFTHS_IN_PAGE);
  const whole = Math.floor(twelfths / TWELFTHS_IN_PAGE);
  const rest = twelfths % TWELFTHS_IN_PAGE;
  if (rest === 0) return `${whole}`;
  const symbol = fractionSymbol(rest);
  if (whole === 0) return symbol;
  // "2 7/12" needs the space; "2½" reads better without one.
  return symbol.includes('/') ? `${whole} ${symbol}` : `${whole}${symbol}`;
}

/** "½ page", "1 page", "1⅓ pages" */
export function countPages(pages: number): string {
  return `${formatPageCount(pages)} ${pages > 0 && pages <= 1 ? 'page' : 'pages'}`;
}
