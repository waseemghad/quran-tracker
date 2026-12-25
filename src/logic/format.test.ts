import { describe, expect, it } from 'vitest';
import { countPages, describeParts, formatPageCount, formatParts, partHeading } from './format';
import { wholePage, wholePages } from './parts';
import { part } from './testHelpers';

describe('formatting pages', () => {
  it('joins consecutive pages into ranges', () => {
    expect(formatParts(wholePages([1, 2, 3, 7, 9, 10]))).toBe('1–3, 7, 9–10');
    expect(formatParts(wholePages([442, 440, 441]))).toBe('440–442');
  });

  it('says Page or Pages', () => {
    expect(describeParts(wholePages([12]))).toBe('Page 12');
    expect(describeParts(wholePages([1, 2]))).toBe('Pages 1–2');
    expect(describeParts([])).toBe('No pages');
  });
});

describe('formatting parts of a page', () => {
  it('uses plain labels', () => {
    expect(describeParts([part(241, 0, 6)])).toBe('Page 241 (first half)');
    expect(describeParts([part(241, 6, 12)])).toBe('Page 241 (second half)');
    expect(describeParts([part(242, 0, 4)])).toBe('Page 242 (first third)');
    expect(describeParts([part(242, 4, 8)])).toBe('Page 242 (middle third)');
    expect(describeParts([part(242, 4, 12)])).toBe('Page 242 (last two thirds)');
    expect(describeParts([part(245, 0, 9)])).toBe('Page 245 (first ¾)');
    expect(describeParts([part(245, 9, 12)])).toBe('Page 245 (last ¼)');
  });

  it('still reads clearly for an unusual part in the middle', () => {
    expect(describeParts([part(241, 3, 4)])).toBe('Page 241 (from ¼ to ⅓)');
    expect(describeParts([part(241, 4, 9)])).toBe('Page 241 (from ⅓ to ¾)');
  });

  it('joins parts of the same page, and mixes whole pages with parts', () => {
    expect(describeParts([part(241, 0, 6), part(241, 6, 12)])).toBe('Page 241');
    expect(describeParts([part(241, 0, 4), part(241, 8, 12)])).toBe('Page 241 (first third and last third)');
    expect(describeParts([...wholePages([440, 441, 442]), part(443, 0, 6)])).toBe('Pages 440–442, 443 (first half)');
    expect(describeParts([part(441, 6, 12), wholePage(442), wholePage(443)])).toBe('Pages 441 (second half), 442–443');
  });

  it('writes counts of pages with fractions', () => {
    expect(formatPageCount(241)).toBe('241');
    expect(formatPageCount(241.5)).toBe('241½');
    expect(formatPageCount(1 + 1 / 3)).toBe('1⅓');
    expect(formatPageCount(0.75)).toBe('¾');
    expect(formatPageCount(0)).toBe('0');
    expect(formatPageCount(2 + 7 / 12)).toBe('2 7/12');
  });

  it('says page or pages after a count, and can start a heading', () => {
    expect([0.5, 1, 1 + 1 / 3, 0, 20].map(countPages)).toEqual(['½ page', '1 page', '1⅓ pages', '0 pages', '20 pages']);
    expect(partHeading({ start: 4, end: 12 })).toBe('Last two thirds');
    expect(partHeading({ start: 0, end: 12 })).toBe('Whole page');
  });
});
