import { describe, expect, it } from 'vitest';
import { nextPageToMemorise } from './nextPage';
import { emptyFacts, memorised, memorisedInSetup, range } from './testHelpers';

describe('next page to memorise', () => {
  it('starts at page 1 going forwards, or page 604 going backwards', () => {
    expect(nextPageToMemorise(emptyFacts(), { direction: 'forwards', nextPageOverride: null })).toBe(1);
    expect(nextPageToMemorise(emptyFacts(), { direction: 'backwards', nextPageOverride: null })).toBe(604);
  });

  it('suggests the next unmemorised page after the last one memorised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(range(242, 250)), memorised(240, '2026-03-11'));
    expect(nextPageToMemorise(facts, { direction: 'forwards', nextPageOverride: null })).toBe(241);
    facts.memorisations.push(memorised(241, '2026-03-12'));
    expect(nextPageToMemorise(facts, { direction: 'forwards', nextPageOverride: null })).toBe(251);
    expect(nextPageToMemorise(facts, { direction: 'backwards', nextPageOverride: null })).toBe(239);
  });

  it('uses a chosen page until it has been memorised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(10, '2026-01-01'));
    expect(nextPageToMemorise(facts, { direction: 'forwards', nextPageOverride: 500 })).toBe(500);
    facts.memorisations.push(memorised(500, '2026-01-02'));
    expect(nextPageToMemorise(facts, { direction: 'forwards', nextPageOverride: 500 })).toBe(501);
  });

  it('returns null once every page is memorised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(range(1, 604)));
    expect(nextPageToMemorise(facts, { direction: 'forwards', nextPageOverride: null })).toBeNull();
  });
});
