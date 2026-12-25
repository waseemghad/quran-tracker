import { SurahName, SurahNames } from './SurahNames';

const MAX_SURAHS_LISTED = 4;

/** A portion's surahs; a long list (juz 30 holds 37) shows just the first and last. */
export function PortionSurahs({ surahs }: { surahs: number[] }) {
  if (surahs.length > MAX_SURAHS_LISTED) {
    return (
      <span className="surah-tiles muted small">
        <SurahName number={surahs[0]} />
        <span>to</span>
        <SurahName number={surahs[surahs.length - 1]} />
        <span>{surahs.length} surahs</span>
      </span>
    );
  }
  return <SurahNames numbers={surahs} />;
}
