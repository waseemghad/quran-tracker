import { describe, expect, it } from 'vitest';
import { choicesWithin, keepOrSuggest, quarterChoices } from './partChoices';
import { wholePage } from './parts';
import { firstHalf, firstThird, part, secondHalf } from './testHelpers';

const middleThird = part(241, 4, 8);
const lastThird = part(241, 8, 12);

describe('choosing how much of a page', () => {
  it('offers whole page first, then half and third, for a new page', () => {
    expect(choicesWithin([wholePage(241)])).toEqual([
      { label: 'Whole page', options: [wholePage(241)] },
      { label: 'Half', options: [firstHalf(241), secondHalf(241)] },
      { label: 'Third', options: [firstThird(241), middleThird, lastThird] },
    ]);
  });

  it('offers only the rest after the first half', () => {
    expect(choicesWithin([secondHalf(241)])).toEqual([{ label: 'Rest of the page', options: [secondHalf(241)] }]);
  });

  it('offers the rest or a third, but not a half, after the first third', () => {
    expect(choicesWithin([part(241, 4, 12)])).toEqual([
      { label: 'Rest of the page', options: [part(241, 4, 12)] },
      { label: 'Third', options: [middleThird, lastThird] },
    ]);
  });

  it('starts from the highest gap when there are two', () => {
    expect(choicesWithin([firstThird(241), lastThird])).toEqual([{ label: 'Third', options: [firstThird(241), lastThird] }]);
    expect(choicesWithin([part(241, 0, 3), part(241, 9, 12)])).toEqual([{ label: 'First ¼', options: [part(241, 0, 3)] }]);
  });

  it('offers nothing when nothing is left', () => {
    expect(choicesWithin([])).toEqual([]);
  });

  it('can name the rest differently', () => {
    expect(choicesWithin([firstHalf(241)], 'All learned so far')[0].label).toBe('All learned so far');
  });

  it('offers quarters from the top or the bottom for a portion', () => {
    expect(quarterChoices(241)).toEqual([
      { label: 'Whole page', options: [wholePage(241)] },
      { label: '¼', options: [part(241, 0, 3), part(241, 9, 12)] },
      { label: '½', options: [firstHalf(241), secondHalf(241)] },
      { label: '¾', options: [part(241, 0, 9), part(241, 3, 12)] },
    ]);
  });

  it('keeps my choice while it still fits, otherwise suggests the first one', () => {
    expect(keepOrSuggest(firstHalf(241), [wholePage(241)])).toEqual(firstHalf(241));
    expect(keepOrSuggest(firstHalf(241), [secondHalf(241)])).toEqual(secondHalf(241));
    expect(keepOrSuggest(null, [wholePage(241)])).toEqual(wholePage(241));
    expect(keepOrSuggest(null, [])).toBeNull();
  });
});
