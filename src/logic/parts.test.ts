import { describe, expect, it } from 'vitest';
import { isPagePart, joinParts, overlapOf, pagesOf, partsOverlap, subtractParts, totalPages, wholePage, wholePages } from './parts';
import { part } from './testHelpers';

describe('parts of a page', () => {
  it('a whole page is 0 to 12', () => {
    expect(wholePage(241)).toEqual({ page: 241, start: 0, end: 12 });
  });

  it('joins parts that touch or overlap, and keeps separate ones apart', () => {
    expect(joinParts([part(241, 6, 12), part(241, 0, 6)])).toEqual([wholePage(241)]);
    expect(joinParts([part(241, 0, 6), part(241, 4, 9)])).toEqual([part(241, 0, 9)]);
    expect(joinParts([part(241, 8, 12), part(241, 0, 4)])).toEqual([part(241, 0, 4), part(241, 8, 12)]);
    expect(joinParts([part(242, 0, 4), part(241, 6, 12)])).toEqual([part(241, 6, 12), part(242, 0, 4)]);
  });

  it('finds what two lists have in common', () => {
    expect(overlapOf([wholePage(241), wholePage(242)], [part(241, 0, 9)])).toEqual([part(241, 0, 9)]);
    expect(overlapOf([part(241, 0, 6)], [part(241, 6, 12)])).toEqual([]);
    expect(partsOverlap(part(241, 0, 6), part(241, 4, 8))).toBe(true);
    expect(partsOverlap(part(241, 0, 6), part(241, 6, 12))).toBe(false);
    expect(partsOverlap(part(241, 0, 6), part(242, 0, 6))).toBe(false);
  });

  it('takes one list away from another', () => {
    expect(subtractParts([wholePage(241)], [part(241, 0, 9)])).toEqual([part(241, 9, 12)]);
    expect(subtractParts([wholePage(241)], [part(241, 4, 8)])).toEqual([part(241, 0, 4), part(241, 8, 12)]);
    expect(subtractParts([wholePage(241), wholePage(242)], [wholePage(241)])).toEqual([wholePage(242)]);
    expect(subtractParts([part(241, 0, 6)], [])).toEqual([part(241, 0, 6)]);
  });

  it('adds up to a number of pages, counting parts', () => {
    expect(totalPages([wholePage(241), part(242, 0, 4)])).toBe(1 + 1 / 3);
    expect(totalPages(wholePages([1, 2, 3]))).toBe(3);
    expect(pagesOf([part(242, 8, 12), part(242, 0, 4), wholePage(241)])).toEqual([241, 242]);
  });

  it('recognises a valid part', () => {
    expect(isPagePart(part(241, 0, 6))).toBe(true);
    expect(isPagePart(wholePage(604))).toBe(true);
    for (const wrong of [part(605, 0, 12), part(241, 6, 6), part(241, 8, 4), part(241, 0, 13), part(241, -1, 6), part(241, 0, 1.5), 241, null]) {
      expect(isPagePart(wrong)).toBe(false);
    }
  });
});
