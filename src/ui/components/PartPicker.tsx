import { partHeading } from '../../logic/format';
import type { PartChoice } from '../../logic/partChoices';
import { isSamePart, type PagePart } from '../../logic/parts';

interface Props {
  choices: PartChoice[];
  value: PagePart | null;
  onChange: (part: PagePart) => void;
}

/**
 * Chooses how much of a page: first the size, then which one if there are
 * several, such as the first or second half. Used wherever a part is chosen.
 * Shows nothing when there is only one possible answer.
 */
export function PartPicker({ choices, value, onChange }: Props) {
  const isChosen = (part: PagePart) => value !== null && isSamePart(part, value);
  const current = choices.find((choice) => choice.options.some(isChosen));
  if (choices.length === 1 && choices[0].options.length === 1 && current) return null;

  return (
    <div className="part-picker" role="group" aria-label="How much of the page">
      <div className="part-buttons">
        {choices.map((choice) => (
          <PartButton
            key={choice.label}
            label={choice.label}
            chosen={choice === current}
            onClick={() => choice !== current && onChange(choice.options[0])}
          />
        ))}
      </div>
      {current && current.options.length > 1 && (
        <div className="part-buttons">
          {current.options.map((part) => (
            <PartButton key={part.start} label={partHeading(part)} chosen={isChosen(part)} onClick={() => onChange(part)} />
          ))}
        </div>
      )}
    </div>
  );
}

export function PartButton({ label, chosen, onClick }: { label: string; chosen: boolean; onClick: () => void }) {
  return (
    <button type="button" className={chosen ? 'part-button selected' : 'part-button'} aria-pressed={chosen} onClick={onClick}>
      {label}
    </button>
  );
}
