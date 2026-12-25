import { describeParts } from '../../logic/format';
import type { PagePart } from '../../logic/parts';
import { getPage } from '../../quran/quran';
import { SurahNames } from './SurahNames';

/** "Page 241 · Juz 12", or "Page 241 (first half) · Juz 12", with the surah beside it. */
export function PageDetails({ part }: { part: PagePart }) {
  const info = getPage(part.page);
  return (
    <div className="title-and-tiles">
      <div className="page-title">
        {describeParts([part])} <span className="muted">· Juz {info.juz}</span>
      </div>
      <SurahNames numbers={info.surahs} />
    </div>
  );
}
