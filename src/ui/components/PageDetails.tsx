import { getPage } from '../../quran/quran';
import { SurahNames } from './SurahNames';

/** "Page 241 · Juz 12" with the surah names underneath. */
export function PageDetails({ page }: { page: number }) {
  const info = getPage(page);
  return (
    <div className="page-details">
      <div className="page-title">
        Page {page} <span className="muted">· Juz {info.juz}</span>
      </div>
      <div className="muted small">
        <SurahNames numbers={info.surahs} />
      </div>
    </div>
  );
}
