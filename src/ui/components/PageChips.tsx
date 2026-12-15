import { useOpenPage } from '../openPage';

/** Page numbers as small buttons; tapping one opens that page's details. */
export function PageChips({ pages, missed = false }: { pages: number[]; missed?: boolean }) {
  const openPage = useOpenPage();
  return (
    <span className="chips">
      {pages.map((page) => (
        <button key={page} className={missed ? 'chip missed' : 'chip'} onClick={() => openPage(page)}>
          {page}
        </button>
      ))}
    </span>
  );
}
