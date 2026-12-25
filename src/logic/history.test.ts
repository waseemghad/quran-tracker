import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { buildHistory, trackingStartDate } from './history';
import { pageDetailsOn } from './pageDetails';
import { progressSummary } from './progress';
import { wholePages } from './parts';
import { emptyFacts, firstHalf, longTermCompleted, memorised, memorisedInSetup, secondHalf, shortTermRevised } from './testHelpers';
import type { Facts } from './types';

const DAYS = 14;

function historyOf(facts: Facts, today: string, juzFilter: number | null = null) {
  return buildHistory(facts, {
    firstDate: '2026-03-01',
    lastDate: today,
    today,
    trackingStart: trackingStartDate(facts, [], today),
    shortTermDays: DAYS,
    juzFilter,
  });
}

describe('history', () => {
  it('shows memorised, revised, missed and finished pages by date', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-12'));
    // Revised on the 13th and 14th, missed the 15th.
    facts.revisions.push(shortTermRevised('2026-03-13', 241), shortTermRevised('2026-03-14', 241));
    const days = historyOf(facts, '2026-03-16');

    const byDate = Object.fromEntries(days.map((day) => [day.date, day]));
    expect(byDate['2026-03-12'].memorised).toEqual(wholePages([241]));
    expect(byDate['2026-03-13'].shortTermRevised).toEqual(wholePages([241]));
    expect(byDate['2026-03-15'].shortTermMissed).toEqual(wholePages([241]));
    // Today (the 16th) is not missed yet.
    expect(byDate['2026-03-16']).toBeUndefined();
  });

  it('a missed day does not extend the 14 days', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-12'));
    const days = historyOf(facts, '2026-03-30');
    const finished = days.find((day) => day.finishedShortTerm.some((part) => part.page === 241));
    expect(finished?.date).toBe('2026-03-26');
    expect(days.filter((day) => day.shortTermMissed.some((part) => part.page === 241))).toHaveLength(14);
  });

  it('marks a day missed for long-term only when the loop had something and nothing was completed', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(pagesOfJuz(30)));
    facts.revisions.push(longTermCompleted('2026-03-10', 'juz-30', wholePages(pagesOfJuz(30))));
    const days = historyOf(facts, '2026-03-12');
    const byDate = Object.fromEntries(days.map((day) => [day.date, day]));
    expect(byDate['2026-03-10'].longTermRevised[0].portionName).toBe('Juz 30');
    expect(byDate['2026-03-10'].longTermMissed).toBe(false);
    expect(byDate['2026-03-11'].longTermMissed).toBe(true);
    // Before the app was first used, nothing counts as missed.
    expect(byDate['2026-03-09']).toBeUndefined();
  });

  it('filters by juz', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-12'), memorised(242, '2026-03-12'));
    const juz13 = historyOf(facts, '2026-03-12', 13);
    expect(juz13[0].memorised).toEqual(wholePages([242]));
  });

  it('lists a part once when two devices recorded it on different dates', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-01'), memorised(firstHalf(241), '2026-03-10'));
    const byDate = Object.fromEntries(historyOf(facts, '2026-03-10').map((day) => [day.date, day]));
    expect(byDate['2026-03-01'].memorised).toEqual([secondHalf(241)]);
    expect(byDate['2026-03-10'].memorised).toEqual([firstHalf(241)]);
  });

  it('records which parts of a page were revised, missed and finished', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(firstHalf(241), '2026-03-12'), memorised(secondHalf(241), '2026-03-14'));
    facts.revisions.push(shortTermRevised('2026-03-15', firstHalf(241)));
    const byDate = Object.fromEntries(historyOf(facts, '2026-03-30').map((day) => [day.date, day]));
    expect(byDate['2026-03-12'].memorised).toEqual([firstHalf(241)]);
    expect(byDate['2026-03-15'].shortTermRevised).toEqual([firstHalf(241)]);
    expect(byDate['2026-03-15'].shortTermMissed).toEqual([secondHalf(241)]);
    expect(byDate['2026-03-16'].shortTermMissed).toEqual(wholePages([241]));
    expect(byDate['2026-03-26'].finishedShortTerm).toEqual([firstHalf(241)]);
    expect(byDate['2026-03-28'].finishedShortTerm).toEqual([secondHalf(241)]);
  });
});

describe('page details and progress', () => {
  it('shows the same dates for a page: memorised, short-term end, last revised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-12'), ...memorisedInSetup([1]));
    facts.revisions.push(shortTermRevised('2026-03-14', 241));

    const [during] = pageDetailsOn(241, '2026-03-20', facts, DAYS).sections;
    expect(during.memorised?.date).toBe('2026-03-12');
    expect(during.shortTermEnd).toBe('2026-03-26');
    expect(during.shortTermEndIsFuture).toBe(true);
    expect(during.lastRevised).toBe('2026-03-14');

    const [setupPage] = pageDetailsOn(1, '2026-03-20', facts, DAYS).sections;
    expect(setupPage.memorised?.date).toBeNull(); // shown as "not recorded"
    expect(setupPage.shortTermEnd).toBeNull();
    expect(setupPage.status.kind).toBe('long-term');
  });

  it('shows each part of a page with its own dates, including the part not learned yet', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(firstHalf(241), '2026-03-12'));
    const { sections } = pageDetailsOn(241, '2026-03-20', facts, DAYS);
    expect(sections.map((section) => [section.part, section.status.kind, section.shortTermEnd])).toEqual([
      [firstHalf(241), 'short-term', '2026-03-26'],
      [secondHalf(241), 'not-memorised', null],
    ]);
  });

  it('shows parts that touch and have the same dates as one', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(firstHalf(241), '2026-03-12'), memorised(secondHalf(241), '2026-03-12'));
    expect(pageDetailsOn(241, '2026-03-20', facts, DAYS).sections).toHaveLength(1);
    facts.revisions.push(shortTermRevised('2026-03-15', firstHalf(241)));
    expect(pageDetailsOn(241, '2026-03-20', facts, DAYS).sections).toHaveLength(2);
  });

  it('counts memorised pages out of 604 and per juz', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(pagesOfJuz(30)), memorised(1, '2026-03-12'));
    const summary = progressSummary('2026-03-13', facts, DAYS);
    expect(summary.memorisedPages).toBe(24);
    expect(summary.percent).toBe(4);
    expect(summary.juzs[29]).toMatchObject({ memorised: 23, longTerm: 23, totalPages: 23 });
    expect(summary.juzs[0]).toMatchObject({ memorised: 1, shortTerm: 1 });
  });
});
