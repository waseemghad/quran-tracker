import { describeParts } from '../logic/format';
import { partsLost } from '../logic/partChoices';
import type { PagePart } from '../logic/parts';

/** Asks before a correction makes something count as not memorised. True if it is fine to go on. */
export function confirmLoss(from: PagePart, to: PagePart): boolean {
  const lost = partsLost(from, to);
  if (lost.length === 0) return true;
  return window.confirm(`${describeParts(lost)} will no longer count as memorised. Save anyway?`);
}
