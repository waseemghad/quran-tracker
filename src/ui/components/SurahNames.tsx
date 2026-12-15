import { getSurah } from '../../quran/quran';

/** A surah's English name with its Arabic name beside it, right to left. */
export function SurahName({ number }: { number: number }) {
  const surah = getSurah(number);
  return (
    <span className="surah-name">
      <span>{surah.englishName}</span>{' '}
      <span className="arabic" lang="ar" dir="rtl">
        {surah.arabicName}
      </span>
    </span>
  );
}

export function SurahNames({ numbers }: { numbers: number[] }) {
  return (
    <span className="surah-names">
      {numbers.map((number, index) => (
        <span key={number}>
          {index > 0 && <span className="separator"> · </span>}
          <SurahName number={number} />
        </span>
      ))}
    </span>
  );
}
