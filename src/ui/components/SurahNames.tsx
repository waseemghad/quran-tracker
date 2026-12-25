import { getSurah } from '../../quran/quran';

/** A surah in its own faint tile: English on the left, Arabic on the right. It never breaks inside. */
export function SurahName({ number }: { number: number }) {
  const surah = getSurah(number);
  return (
    <span className="surah-tile">
      <span>{surah.englishName}</span>
      <span className="arabic" lang="ar" dir="rtl">
        {surah.arabicName}
      </span>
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
