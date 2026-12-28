import { useState } from 'react';
import { describeParts } from '../../logic/format';
import { chosenPartsOfJuz, partsOfJuz, toggleJuzPart } from '../../logic/juzParts';
import { isSameRange, partsOfRange, type PageRange } from '../../logic/pageRanges';
import { wholePages } from '../../logic/parts';
import { pagesOfJuz, TOTAL_JUZ } from '../../quran/quran';
import { PartButton } from './PartPicker';

interface Props {
  juzs: number[];
  pageRanges: PageRange[];
  onChange: (juzs: number[], pageRanges: PageRange[]) => void;
}

const ALL_JUZS = Array.from({ length: TOTAL_JUZ }, (_, index) => index + 1);

/**
 * Chooses juz, whole or in part. Tapping a juz chooses all of it and opens
 * the choice of how much of it; tapping it again takes it away.
 */
export function JuzPicker({ juzs, pageRanges, onChange }: Props) {
  const isWhole = (juz: number) => juzs.includes(juz);
  const partsChosen = (juz: number) => chosenPartsOfJuz(juz, pageRanges);
  // When editing, start with the juz that is already chosen in part.
  const [openJuz, setOpenJuz] = useState(() => ALL_JUZS.find((juz) => partsChosen(juz).length > 0) ?? null);

  const juzsWithout = (juz: number) => juzs.filter((other) => other !== juz);
  const rangesWithout = (juz: number) => pageRanges.filter((range) => !partsChosen(juz).includes(range));

  function chooseWhole(juz: number) {
    onChange([...juzsWithout(juz), juz].sort((a, b) => a - b), rangesWithout(juz));
  }

  function tapJuz(juz: number) {
    if (isWhole(juz) || partsChosen(juz).length > 0) {
      onChange(juzsWithout(juz), rangesWithout(juz));
      setOpenJuz(null);
    } else {
      chooseWhole(juz);
      setOpenJuz(juz);
    }
  }

  return (
    <>
      <div className="juz-grid">
        {ALL_JUZS.map((juz) => {
          const inPart = partsChosen(juz).length > 0;
          const chosen = isWhole(juz) || inPart;
          return (
            <button
              key={juz}
              className={['juz-button', isWhole(juz) ? 'selected' : inPart && 'in-part'].filter(Boolean).join(' ')}
              aria-label={`Juz ${juz}${inPart && !isWhole(juz) ? ', part of it' : ''}`}
              aria-pressed={chosen}
              onClick={() => tapJuz(juz)}
            >
              {juz}
            </button>
          );
        })}
      </div>
      {openJuz !== null && (
        <JuzAmount
          juz={openJuz}
          isWhole={isWhole(openJuz)}
          chosen={partsChosen(openJuz)}
          onChooseWhole={() => chooseWhole(openJuz)}
          onTogglePart={(range) => onChange(juzsWithout(openJuz), toggleJuzPart(pageRanges, range))}
        />
      )}
    </>
  );
}

interface AmountProps {
  juz: number;
  isWhole: boolean;
  chosen: PageRange[];
  onChooseWhole: () => void;
  onTogglePart: (range: PageRange) => void;
}

/** How much of one juz: all of it, or any of its quarters, halves and three quarters. */
function JuzAmount({ juz, isWhole, chosen, onChooseWhole, onTogglePart }: AmountProps) {
  const parts = isWhole ? wholePages(pagesOfJuz(juz)) : chosen.flatMap(partsOfRange);
  return (
    <div className="juz-amount" role="group" aria-label={`How much of juz ${juz}`}>
      <h3>How much of juz {juz}?</h3>
      <div className="part-buttons">
        <PartButton label="Whole juz" chosen={isWhole} onClick={onChooseWhole} />
      </div>
      {partsOfJuz(juz).map((choice) => (
        <div key={choice.label} className="part-buttons">
          {choice.options.map(({ name, range }) => (
            <PartButton
              key={name}
              label={name}
              chosen={!isWhole && chosen.some((other) => isSameRange(other, range))}
              onClick={() => onTogglePart(range)}
            />
          ))}
        </div>
      ))}
      <p className="muted">{parts.length > 0 ? describeParts(parts) : 'Nothing chosen from this juz.'}</p>
    </div>
  );
}
