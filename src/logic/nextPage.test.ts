import { describe, expect, it } from 'vitest';
import { nextPartToMemorise } from './nextPage';
import { wholePage } from './parts';
import { emptyFacts, firstHalf, firstThird, memorised, memorisedInSetup, part, range, secondHalf } from './testHelpers';

describe('next page to memorise', () => {
  it('starts at page 1 going forwards, or page 604 going backwards', () => {
    expect(nextPartToMemorise(emptyFacts(), { direction: 'forwards', nextPageOverride: null })).toEqual(wholePage(1));
    expect(nextPartToMemorise(emptyFacts(), { direction: 'backwards', nextPageOverride: null })).toEqual(wholePage(604));
  });

  it('suggests the next unmemorised page after the last one memorised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(range(242, 250)), memorised(240, '2026-03-11'));
    expect(nextPartToMemorise(facts, { direction: 'forwards', nextPageOverride: null })).toEqual(wholePage(241));
    facts.memorisations.push(memorised(241, '2026-03-12'));
    expect(nextPartToMemorise(facts, { direction: 'forwards', nextPageOverride: null })).toEqual(wholePage(251));
    expect(nextPartToMemorise(facts, { direction: 'backwards', nextPageOverride: null })).toEqual(wholePage(239));
  });

  it('uses a chosen page until it has been memorised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(10, '2026-01-01'));
    expect(nextPartToMemorise(facts, { direction: 'forwards', nextPageOverride: 500 })).toEqual(wholePage(500));
    facts.memorisations.push(memorised(500, '2026-01-02'));
    expect(nextPartToMemorise(facts, { direction: 'forwards', nextPageOverride: 500 })).toEqual(wholePage(501));
  });

  it('returns null once every page is memorised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(range(1, 604)));
    expect(nextPartToMemorise(facts, { direction: 'forwards', nextPageOverride: null })).toBeNull();
  });
});

describe('next part to memorise', () => {
  const forwards = { direction: 'forwards', nextPageOverride: null } as const;
  const backwards = { direction: 'backwards', nextPageOverride: null } as const;

  it('moving backwards, finishes page 241 from top to bottom before page 240', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(firstHalf(241), '2026-03-12'));
    expect(nextPartToMemorise(facts, backwards)).toEqual(secondHalf(241));
    facts.memorisations.push(memorised(secondHalf(241), '2026-03-13'));
    expect(nextPartToMemorise(facts, backwards)).toEqual(wholePage(240));
  });

  it('starts from the highest gap when the middle of a page was learned first', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(part(241, 4, 8), '2026-03-12'));
    expect(nextPartToMemorise(facts, forwards)).toEqual(firstThird(241));
    facts.memorisations.push(memorised(firstThird(241), '2026-03-13'));
    expect(nextPartToMemorise(facts, forwards)).toEqual(part(241, 8, 12));
  });

  it('keeps to a page I chose until all of it is memorised', () => {
    const facts = emptyFacts();
    const chosen = { direction: 'forwards', nextPageOverride: 500 } as const;
    facts.memorisations.push(memorised(firstHalf(500), '2026-03-12'), memorised(10, '2026-03-13'));
    expect(nextPartToMemorise(facts, chosen)).toEqual(secondHalf(500));
    facts.memorisations.push(memorised(secondHalf(500), '2026-03-14'));
    expect(nextPartToMemorise(facts, chosen)).toEqual(wholePage(501));
  });
});
