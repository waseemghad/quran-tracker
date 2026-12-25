import { formatParts } from '../../logic/format';
import type { PagePart } from '../../logic/parts';
import { useOpenPage } from '../openPage';

/** Pages, or parts of them, as small buttons; tapping one opens that page's details. */
export function PageChips({ parts, missed = false }: { parts: PagePart[]; missed?: boolean }) {
  const openPage = useOpenPage();
  return (
    <span className="chips">
      {parts.map((part) => (
        <button
          key={`${part.page}:${part.start}`}
          className={missed ? 'chip missed' : 'chip'}
          onClick={() => openPage(part.page)}
        >
          {formatParts([part])}
        </button>
      ))}
    </span>
  );
}
