import { describe, expect, it } from 'vitest';
import { isValidRange, partsOfRange, rangesOf } from './pageRanges';
import { wholePages } from './parts';
import { firstHalf, part, range, secondHalf } from './testHelpers';

describe('page ranges', () => {
  it('runs from page 440 to the first half of page 446', () => {
    const chosen = { fromPage: 440, start: 0, toPage: 446, end: 6 };
    expect(partsOfRange(chosen)).toEqual([...wholePages(range(440, 445)), firstHalf(446)]);
  });

  it('can start partway through a page, or stay within one page', () => {
    expect(partsOfRange({ fromPage: 440, start: 6, toPage: 441, end: 12 })).toEqual([secondHalf(440), ...wholePages([441])]);
    expect(partsOfRange({ fromPage: 241, start: 0, toPage: 241, end: 9 })).toEqual([part(241, 0, 9)]);
  });

  it('refuses a range that is backwards or off the end', () => {
    expect(isValidRange({ fromPage: 440, start: 0, toPage: 446, end: 6 })).toBe(true);
    expect(isValidRange({ fromPage: 446, start: 0, toPage: 440, end: 12 })).toBe(false);
    expect(isValidRange({ fromPage: 241, start: 6, toPage: 241, end: 6 })).toBe(false);
    expect(isValidRange({ fromPage: 600, start: 0, toPage: 605, end: 12 })).toBe(false);
  });

  it('turns saved parts back into the same ranges', () => {
    const ranges = [
      { fromPage: 1, start: 0, toPage: 3, end: 12 },
      { fromPage: 241, start: 0, toPage: 241, end: 9 },
      { fromPage: 440, start: 6, toPage: 446, end: 6 },
    ];
    expect(rangesOf(ranges.flatMap(partsOfRange))).toEqual(ranges);
    // A gap in the middle of a page keeps two ranges apart.
    expect(rangesOf([part(5, 0, 4), part(5, 8, 12), ...wholePages([6])])).toEqual([
      { fromPage: 5, start: 0, toPage: 5, end: 4 },
      { fromPage: 5, start: 8, toPage: 6, end: 12 },
    ]);
  });
});
