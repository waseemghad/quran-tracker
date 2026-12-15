import { SurahName, SurahNames } from './SurahNames';

const MAX_SURAHS_LISTED = 4;

/** A portion's surahs; a long list (juz 30 holds 37) shows just the first and last. */
export function PortionSurahs({ surahs }: { surahs: number[] }) {
  if (surahs.length > MAX_SURAHS_LISTED) {
    return (
      <>
        <SurahName number={surahs[0]} /> to <SurahName number={surahs[surahs.length - 1]} /> · {surahs.length} surahs
      </>
    );
  }
  return <SurahNames numbers={surahs} />;
}
