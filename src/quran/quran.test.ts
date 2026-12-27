import { describe, expect, it } from 'vitest';
import { getPage, getSurah, juzOfPage, pagesOfJuz, pagesOfSurah, TOTAL_PAGES, TOTAL_SURAHS } from './quran';

describe('Quran data', () => {
  it('has 604 pages, each in exactly one juz', () => {
    expect(TOTAL_PAGES).toBe(604);
    const allJuzPages = Array.from({ length: 30 }, (_, index) => pagesOfJuz(index + 1)).flat();
    expect(allJuzPages).toHaveLength(604);
    expect(new Set(allJuzPages).size).toBe(604);
  });

  it('names each surah in Arabic without the word "surah" in front', () => {
    const names = Array.from({ length: TOTAL_SURAHS }, (_, index) => getSurah(index + 1).arabicName);
    expect(names).toHaveLength(114);
    expect(names.filter((name) => name === '' || name.startsWith('سُورَةُ'))).toEqual([]);
    // "آ" can be stored as one character or two; normalize() makes both the same.
    expect(names[2].normalize()).toBe('آلِ عِمۡرَانَ'.normalize());
  });

  it('puts page 62 (3:92 to 3:100) in juz 4', () => {
    expect(getPage(62).firstAyah).toEqual({ surah: 3, ayah: 92 });
    expect(getPage(62).lastAyah).toEqual({ surah: 3, ayah: 100 });
    expect(juzOfPage(62)).toBe(4);
  });

  it('puts pages 241 and 242 of Surah Yusuf in juz 12 and 13', () => {
    expect(getSurah(12).englishName).toBe('Yusuf');
    expect(getPage(241).surahs).toEqual([12]);
    expect(juzOfPage(241)).toBe(12);
    expect(getPage(242).surahs).toEqual([12]);
    expect(juzOfPage(242)).toBe(13);
  });

  it('gives Yasin pages 440 to 445 and As-Saffat pages 446 to 452', () => {
    expect(pagesOfSurah(36)).toEqual([440, 441, 442, 443, 444, 445]);
    expect(pagesOfSurah(37)).toEqual([446, 447, 448, 449, 450, 451, 452]);
  });

  it('puts page 441 in juz 22 and page 442 in juz 23', () => {
    expect(juzOfPage(441)).toBe(22);
    expect(juzOfPage(442)).toBe(23);
  });

  it('lets two surahs share a page', () => {
    // Page 440 holds the end of Fatir (35) and the start of Yasin (36).
    expect(getPage(440).surahs).toEqual([35, 36]);
    expect(pagesOfSurah(35)).toContain(440);
  });
});
