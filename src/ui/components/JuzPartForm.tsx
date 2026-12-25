import { useState } from 'react';
import { describeParts } from '../../logic/format';
import { partsOfJuz } from '../../logic/juzParts';
import { partsOfRange, type PageRange } from '../../logic/pageRanges';
import { TOTAL_JUZ } from '../../quran/quran';
import { PartButton } from './PartPicker';

/** Adds a quarter, half or three quarters of a juz. */
export function JuzPartForm({ onAdd }: { onAdd: (range: PageRange) => void }) {
  const [juz, setJuz] = useState(1);
  const [size, setSize] = useState(0);
  const [which, setWhich] = useState(0);

  const choices = partsOfJuz(juz);
  const chosen = choices[size].options[which];

  function chooseSize(index: number) {
    setSize(index);
    setWhich(0);
  }

  return (
    <>
      <div className="form-row">
        <label>
          <span className="label">Juz</span>
          <select value={juz} onChange={(event) => setJuz(Number(event.target.value))}>
            {Array.from({ length: TOTAL_JUZ }, (_, index) => (
              <option key={index} value={index + 1}>
                Juz {index + 1}
              </option>
            ))}
          </select>
        </label>
        <div className="part-buttons">
          {choices.map((choice, index) => (
            <PartButton key={choice.label} label={choice.label} chosen={index === size} onClick={() => chooseSize(index)} />
          ))}
        </div>
      </div>
      <div className="part-buttons">
        {choices[size].options.map((option, index) => (
          <PartButton key={option.name} label={option.name} chosen={index === which} onClick={() => setWhich(index)} />
        ))}
      </div>
      <p>{describeParts(partsOfRange(chosen.range))}</p>
      <button className="secondary" onClick={() => onAdd(chosen.range)}>
        Add part of juz
      </button>
    </>
  );
}
