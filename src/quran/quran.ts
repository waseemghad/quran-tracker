// Read-only access to the Quran structure in quran-data.json.
// Nothing else in the app should read the JSON file directly.

import quranData from './quran-data.json';

export interface AyahReference {
  surah: number;
  ayah: number;
}

export interface PageInfo {
  page: number;
  juz: number;
  surahs: number[];
  firstAyah: AyahReference;
  lastAyah: AyahReference;
}

export interface SurahInfo {
  number: number;
  englishName: string;
  englishMeaning: string;
  arabicName: string;
  numberOfAyahs: number;
  pages: number[];
}

export const TOTAL_PAGES: number = quranData.totalPages;
export const TOTAL_JUZ = quranData.juzs.length;
export const TOTAL_SURAHS = quranData.surahs.length;

const pages: PageInfo[] = quranData.pages;
const surahs: SurahInfo[] = quranData.surahs;

export function isValidPage(page: number): boolean {
  return Number.isInteger(page) && page >= 1 && page <= TOTAL_PAGES;
}

export function getPage(page: number): PageInfo {
  if (!isValidPage(page)) throw new RangeError(`No page ${page}`);
  return pages[page - 1];
}

export function juzOfPage(page: number): number {
  return getPage(page).juz;
}

export function surahsOnPage(page: number): number[] {
  return getPage(page).surahs;
}

export function getSurah(surahNumber: number): SurahInfo {
  const surah = surahs[surahNumber - 1];
  if (!surah) throw new RangeError(`No surah ${surahNumber}`);
  return surah;
}

export function pagesOfJuz(juz: number): number[] {
  const entry = quranData.juzs[juz - 1];
  if (!entry) throw new RangeError(`No juz ${juz}`);
  return entry.pages;
}

export function pagesOfSurah(surahNumber: number): number[] {
  return getSurah(surahNumber).pages;
}

/** Every surah that appears on any of the given pages, in Quran order. */
export function surahsOnPages(pageNumbers: number[]): number[] {
  const found = new Set<number>();
  for (const page of pageNumbers) {
    for (const surah of surahsOnPage(page)) found.add(surah);
  }
  return [...found].sort((a, b) => a - b);
}
