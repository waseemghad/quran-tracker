// Builds src/quran/quran-data.json from the Al Quran Cloud /meta endpoint.
//
// Run once with `npm run build-quran-data`. The app itself never calls the
// API: it only reads the JSON file this script writes (which is committed).

import { writeFileSync } from 'node:fs';

const META_URL = 'https://api.alquran.cloud/v1/meta';
const OUTPUT_PATH = new URL('../src/quran/quran-data.json', import.meta.url);

interface AyahReference {
  surah: number;
  ayah: number;
}

interface ApiSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
}

interface ApiMeta {
  ayahs: { count: number };
  surahs: { references: ApiSurah[] };
  pages: { references: AyahReference[] };
  juzs: { references: AyahReference[] };
}

async function fetchMeta(): Promise<ApiMeta> {
  const response = await fetch(META_URL);
  if (!response.ok) {
    throw new Error(`Al Quran Cloud returned ${response.status}`);
  }
  const body = (await response.json()) as { data: ApiMeta };
  return body.data;
}

// The API describes pages and juz only by their first ayah. Turning every
// (surah, ayah) pair into one running number (1 to 6236) lets us treat pages,
// juz and surahs as simple number ranges and compare them easily.
function makeAyahNumberer(surahs: ApiSurah[]) {
  const ayahsBeforeSurah: number[] = [];
  let runningTotal = 0;
  for (const surah of surahs) {
    ayahsBeforeSurah[surah.number] = runningTotal;
    runningTotal += surah.numberOfAyahs;
  }
  return (reference: AyahReference) => ayahsBeforeSurah[reference.surah] + reference.ayah;
}

interface AyahRange {
  first: number;
  last: number;
}

// Each section runs from its own first ayah up to the ayah before the next
// section starts; the final section runs to the last ayah of the Quran.
function toRanges(startAyahs: number[], totalAyahs: number): AyahRange[] {
  return startAyahs.map((first, index) => {
    const nextStart = startAyahs[index + 1];
    const last = nextStart === undefined ? totalAyahs : nextStart - 1;
    return { first, last };
  });
}

function overlapSize(a: AyahRange, b: AyahRange): number {
  const start = Math.max(a.first, b.first);
  const end = Math.min(a.last, b.last);
  return Math.max(0, end - start + 1);
}

// A page that crosses a juz boundary goes to the juz holding most of its
// ayahs. On an exact tie it goes to the juz the page starts in (the earlier
// one), because that is checked first and only a strictly larger count wins.
function chooseJuzForPage(page: AyahRange, juzRanges: AyahRange[]): number {
  let bestJuz = 0;
  let bestCount = 0;
  juzRanges.forEach((juz, index) => {
    const count = overlapSize(page, juz);
    if (count > bestCount) {
      bestCount = count;
      bestJuz = index + 1;
    }
  });
  return bestJuz;
}

function toAyahReference(ayahNumber: number, surahRanges: AyahRange[]): AyahReference {
  const surahIndex = surahRanges.findIndex((range) => ayahNumber >= range.first && ayahNumber <= range.last);
  return { surah: surahIndex + 1, ayah: ayahNumber - surahRanges[surahIndex].first + 1 };
}

// The API writes every name as "surah ...". The app shows only the name itself.
function withoutSurahWord(arabicName: string): string {
  const surahWord = 'سُورَةُ ';
  return arabicName.startsWith(surahWord) ? arabicName.slice(surahWord.length) : arabicName;
}

async function main() {
  const meta = await fetchMeta();
  const numberOf = makeAyahNumberer(meta.surahs.references);
  const totalAyahs = meta.ayahs.count;

  const pageRanges = toRanges(meta.pages.references.map(numberOf), totalAyahs);
  const juzRanges = toRanges(meta.juzs.references.map(numberOf), totalAyahs);
  const surahRanges = toRanges(
    meta.surahs.references.map((surah) => numberOf({ surah: surah.number, ayah: 1 })),
    totalAyahs,
  );

  const pages = pageRanges.map((range, index) => ({
    page: index + 1,
    juz: chooseJuzForPage(range, juzRanges),
    // Every surah with at least one ayah on this page, so a page can list two surahs.
    surahs: surahRanges
      .map((surahRange, surahIndex) => (overlapSize(range, surahRange) > 0 ? surahIndex + 1 : 0))
      .filter((surahNumber) => surahNumber > 0),
    firstAyah: toAyahReference(range.first, surahRanges),
    lastAyah: toAyahReference(range.last, surahRanges),
  }));

  const pagesWhere = (test: (page: (typeof pages)[number]) => boolean) =>
    pages.filter(test).map((page) => page.page);

  const surahs = meta.surahs.references.map((surah) => ({
    number: surah.number,
    englishName: surah.englishName,
    englishMeaning: surah.englishNameTranslation,
    arabicName: withoutSurahWord(surah.name),
    numberOfAyahs: surah.numberOfAyahs,
    pages: pagesWhere((page) => page.surahs.includes(surah.number)),
  }));

  const juzs = juzRanges.map((_, index) => ({
    juz: index + 1,
    pages: pagesWhere((page) => page.juz === index + 1),
  }));

  const data = {
    source: `${META_URL} (generated ${new Date().toISOString().slice(0, 10)})`,
    totalPages: pages.length,
    surahs,
    juzs,
    pages,
  };

  writeFileSync(OUTPUT_PATH, JSON.stringify(data, null, 1) + '\n');
  console.log(`Wrote ${pages.length} pages, ${juzs.length} juz and ${surahs.length} surahs.`);
}

await main();
