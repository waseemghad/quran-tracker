import { getSurah } from '../../quran/quran';

/** A surah's Arabic name in the Amiri font. */
export function SurahArabicName({ number }: { number: number }) {
  return (
    <span className="arabic" lang="ar" dir="rtl">
      {getSurah(number).arabicName}
    </span>
  );
}

/** A surah in its own faint tile: English on the left, Arabic on the right. It never breaks inside. */
export function SurahName({ number }: { number: number }) {
  return (
    <span className="surah-tile">
      <span>{getSurah(number).englishName}</span>
      <SurahArabicName number={number} />
    </span>
  );
}

export function SurahNames({ numbers }: { numbers: number[] }) {
  return (
    <span className="surah-tiles">
      {numbers.map((number) => (
        <SurahName key={number} number={number} />
      ))}
    </span>
  );
}
