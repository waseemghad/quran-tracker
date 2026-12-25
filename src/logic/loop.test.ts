import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { addDays } from './dates';
import { loopStateOn, type LoopState } from './loop';
import { buildAllPortions, buildLoopPortions, defaultPortionOrder } from './portions';
import { joinParts, wholePage } from './parts';
import { customPortion, emptyFacts, firstHalf, longTermCompleted, loopStart, memorisedInSetup, secondHalf } from './testHelpers';
import type { Facts } from './types';

const KNOWN_JUZ = [1, 2, 3, 4, 5, 8, 9, 27, 28, 29, 30];
const FIRST_DAY = '2026-01-01';

function factsKnowing(juzs: number[]): Facts {
  const facts = emptyFacts();
  facts.memorisations.push(...memorisedInSetup(juzs.flatMap((juz) => pagesOfJuz(juz))));
  return facts;
}

function stateOn(date: string, facts: Facts, order = defaultPortionOrder()): LoopState {
  const longTerm = joinParts(facts.memorisations.map((record) => record.part));
  const all = buildAllPortions(longTerm, facts.customPortions, order);
  const loop = buildLoopPortions(longTerm, facts.customPortions, order);
  return loopStateOn(date, facts, loop, all)!;
}

function complete(date: string, facts: Facts, order = defaultPortionOrder()): string {
  const state = stateOn(date, facts, order);
  facts.revisions.push(longTermCompleted(date, state.portion.id, state.portion.parts));
  return state.portion.name;
}

/** Completes the due portion every day for `days` days and lists what was revised. */
function reviseDaily(facts: Facts, startDate: string, days: number): string[] {
  const revised: string[] = [];
  for (let day = 0; day < days; day++) revised.push(complete(addDays(startDate, day), facts));
  return revised;
}

const juzNames = (juzs: number[]) => juzs.map((juz) => `Juz ${juz}`);

describe('the long-term loop', () => {
  it('goes through the portions in order and starts again after the last', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    expect(reviseDaily(facts, FIRST_DAY, 13)).toEqual(juzNames([...KNOWN_JUZ, 1, 2]));
  });

  it('shows the place in the loop and what comes next', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    reviseDaily(facts, FIRST_DAY, 4);
    const state = stateOn(addDays(FIRST_DAY, 4), facts);
    expect(state.portion.name).toBe('Juz 5');
    expect(state.position).toBe(5);
    expect(state.total).toBe(11);
    expect(state.next.name).toBe('Juz 8');
  });

  it('shows a completed portion as done for the rest of the day; the next one appears tomorrow', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    complete(FIRST_DAY, facts);
    const today = stateOn(FIRST_DAY, facts);
    expect(today.portion.name).toBe('Juz 1');
    expect(today.doneToday).toBe(true);
    expect(today.next.name).toBe('Juz 2');
    expect(stateOn(addDays(FIRST_DAY, 1), facts).portion.name).toBe('Juz 2');
  });

  it('keeps the same portion waiting after missed days', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    complete(FIRST_DAY, facts);
    expect(stateOn(addDays(FIRST_DAY, 1), facts).portion.name).toBe('Juz 2');
    expect(stateOn(addDays(FIRST_DAY, 5), facts).portion.name).toBe('Juz 2');
    complete(addDays(FIRST_DAY, 5), facts);
    expect(stateOn(addDays(FIRST_DAY, 6), facts).portion.name).toBe('Juz 3');
  });

  it('starts at the portion chosen in setup', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    facts.loopStarts.push(loopStart(FIRST_DAY, 'juz-27'));
    expect(reviseDaily(facts, FIRST_DAY, 6)).toEqual(juzNames([27, 28, 29, 30, 1, 2]));
  });
});

describe('swapping today\'s portion', () => {
  it('moves the loop to the swapped portion: 1, 2, 3, 28, 29, 30, 1, 2, 3, 4, 5', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    const revised = reviseDaily(facts, FIRST_DAY, 3);
    const swapDay = addDays(FIRST_DAY, 3);
    expect(stateOn(swapDay, facts).portion.name).toBe('Juz 4');

    facts.loopStarts.push(loopStart(swapDay, 'juz-28', pagesOfJuz(28), 'swap'));
    revised.push(...reviseDaily(facts, swapDay, 8));
    expect(revised).toEqual(juzNames([1, 2, 3, 28, 29, 30, 1, 2, 3, 4, 5]));
  });

  it('keeps an uncompleted swapped portion waiting the next day', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    reviseDaily(facts, FIRST_DAY, 3);
    const swapDay = addDays(FIRST_DAY, 3);
    facts.loopStarts.push(loopStart(swapDay, 'juz-28', pagesOfJuz(28), 'swap'));
    const nextDay = stateOn(addDays(swapDay, 1), facts);
    expect(nextDay.portion.name).toBe('Juz 28');
    expect(nextDay.activeSwap?.portionId).toBe('juz-28');
  });

  it('swaps back to juz 4 when the swap is undone before completing', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    reviseDaily(facts, FIRST_DAY, 3);
    const swapDay = addDays(FIRST_DAY, 3);
    const swap = loopStart(swapDay, 'juz-28', pagesOfJuz(28), 'swap');
    facts.loopStarts.push(swap);
    expect(stateOn(swapDay, facts).activeSwap).toBe(swap);

    facts.loopStarts = facts.loopStarts.filter((record) => record.id !== swap.id);
    expect(stateOn(swapDay, facts).portion.name).toBe('Juz 4');
  });

  it('does not change the saved order', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    facts.loopStarts.push(loopStart(FIRST_DAY, 'juz-28', pagesOfJuz(28), 'swap'));
    const state = stateOn(FIRST_DAY, facts);
    expect(state.position).toBe(9); // juz 28 is still 9th of 11
    expect(state.activeSwap).not.toBeNull();
    complete(FIRST_DAY, facts);
    expect(stateOn(FIRST_DAY, facts).activeSwap).toBeNull();
  });
});

describe('changing portions mid-loop', () => {
  it('keeps the place when a custom portion is added before it', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    reviseDaily(facts, FIRST_DAY, 3); // juz 1, 2, 3 done; juz 4 is due
    facts.customPortions.push(customPortion('Al-Fatihah and Al-Baqarah', { surahs: [1, 2] }));
    const state = stateOn(addDays(FIRST_DAY, 3), facts);
    expect(state.portion.name).toBe('Juz 4');
  });

  it('keeps the place when the portions are reordered', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    reviseDaily(facts, FIRST_DAY, 3);
    const reordered = ['juz-30', 'juz-29', ...defaultPortionOrder().filter((id) => id !== 'juz-30' && id !== 'juz-29')];
    const state = stateOn(addDays(FIRST_DAY, 3), facts, reordered);
    expect(state.portion.name).toBe('Juz 4');
    expect(state.position).toBe(6); // 30, 29, 1, 2, 3, 4
  });

  it('moves on to the next portion when the due one is deleted', () => {
    const facts = factsKnowing(KNOWN_JUZ);
    const juz28Custom = customPortion('Juz 28 as custom', { juzs: [28] });
    facts.customPortions.push(juz28Custom);
    facts.loopStarts.push(loopStart(FIRST_DAY, juz28Custom.id, pagesOfJuz(28)));
    expect(stateOn(FIRST_DAY, facts).portion.name).toBe('Juz 28 as custom');

    facts.customPortions = [];
    // Its pages go back to juz 28, which is where the loop now carries on.
    expect(stateOn(FIRST_DAY, facts).portion.name).toBe('Juz 28');
  });

  it('finds its place from half pages too when the portion is deleted', () => {
    const facts = factsKnowing([12, 13]);
    // Completed a deleted portion that held only the top half of page 241, the last page of juz 12.
    facts.revisions.push(longTermCompleted(FIRST_DAY, 'deleted', [firstHalf(241)]));
    expect(stateOn(FIRST_DAY, facts).portion.name).toBe('Juz 12');
    expect(stateOn(addDays(FIRST_DAY, 1), facts).portion.name).toBe('Juz 13');

    // A portion that starts lower down the same page comes after it.
    const rest = customPortion('Bottom of 241', { parts: [secondHalf(241)] });
    facts.customPortions.push(rest);
    expect(stateOn(addDays(FIRST_DAY, 1), facts).portion.name).toBe('Bottom of 241');
    expect(stateOn(FIRST_DAY, facts).portion.parts).not.toContainEqual(wholePage(241));
  });
});
