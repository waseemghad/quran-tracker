import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { juzPartName, partsOfJuz } from './juzParts';
import { suggestPortionName } from './portions';
import { partsOfRange } from './pageRanges';
import { pagesOf } from './parts';
import { range } from './testHelpers';

const pages = (juz: number, size: string) =>
  partsOfJuz(juz)
    .find((choice) => choice.label === size)!
    .options.map(({ range: { fromPage, toPage } }) => [fromPage, toPage]);

describe('quarters, halves and three quarters of a juz', () => {
  it('splits juz 2 into whole pages', () => {
    expect(pages(2, '¼')).toEqual([[22, 26], [27, 31], [32, 36], [37, 41]]);
    expect(pages(2, '½')).toEqual([[22, 31], [32, 41]]);
    expect(pages(2, '¾')).toEqual([[22, 36], [27, 41]]);
  });

  it('covers every page of every juz once, even when it does not divide evenly', () => {
    for (const juz of range(1, 30)) {
      const quarters = partsOfJuz(juz)[0].options.map((option) => pagesOf(partsOfRange(option.range)));
      expect(quarters.flat()).toEqual(pagesOfJuz(juz));
      const sizes = quarters.map((quarter) => quarter.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    }
  });

  it('recognises one again, and names a portion after it', () => {
    const secondQuarter = { fromPage: 27, start: 0, toPage: 31, end: 12 };
    expect(juzPartName(secondQuarter)).toBe('Juz 2 (second quarter)');
    expect(juzPartName({ ...secondQuarter, toPage: 30 })).toBeNull();
    expect(suggestPortionName({ juzs: [], surahs: [], parts: partsOfRange(secondQuarter) })).toBe('Juz 2 (second quarter)');
  });
});
