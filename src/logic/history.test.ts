import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { buildHistory, trackingStartDate } from './history';
import { pageDetailsOn } from './pageDetails';
import { progressSummary } from './progress';
import { emptyFacts, longTermCompleted, memorised, memorisedInSetup } from './testHelpers';
import type { Facts, RevisionRecord } from './types';

const DAYS = 14;

function shortTermRevised(date: string, page: number): RevisionRecord {
  return { id: `st-${date}-${page}`, date, kind: 'short-term', pages: [page], recordedAt: `${date}T10:00:00Z` };
}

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
    expect(byDate['2026-03-12'].memorised.map((entry) => entry.page)).toEqual([241]);
    expect(byDate['2026-03-13'].shortTermRevised.map((entry) => entry.page)).toEqual([241]);
    expect(byDate['2026-03-15'].shortTermMissed).toEqual([241]);
    // Today (the 16th) is not missed yet.
    expect(byDate['2026-03-16']).toBeUndefined();
  });

  it('a missed day does not extend the 14 days', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-12'));
    const days = historyOf(facts, '2026-03-30');
    const finished = days.find((day) => day.finishedShortTerm.includes(241));
    expect(finished?.date).toBe('2026-03-26');
    expect(days.filter((day) => day.shortTermMissed.includes(241))).toHaveLength(14);
  });

  it('marks a day missed for long-term only when the loop had something and nothing was completed', () => {
    const facts = emptyFacts();
    facts.memorisations.push(...memorisedInSetup(pagesOfJuz(30)));
    facts.revisions.push(longTermCompleted('2026-03-10', 'juz-30', pagesOfJuz(30)));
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
    expect(juz13[0].memorised.map((entry) => entry.page)).toEqual([242]);
  });
});

describe('page details and progress', () => {
  it('shows the same dates for a page: memorised, short-term end, last revised', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-12'), ...memorisedInSetup([1]));
    facts.revisions.push(shortTermRevised('2026-03-14', 241));

    const during = pageDetailsOn(241, '2026-03-20', facts, DAYS);
    expect(during.memorisation?.date).toBe('2026-03-12');
    expect(during.shortTermEnd).toBe('2026-03-26');
    expect(during.shortTermEndIsFuture).toBe(true);
    expect(during.lastRevised).toBe('2026-03-14');

    const setupPage = pageDetailsOn(1, '2026-03-20', facts, DAYS);
    expect(setupPage.memorisation?.date).toBeNull(); // shown as "not recorded"
    expect(setupPage.shortTermEnd).toBeNull();
    expect(setupPage.status.kind).toBe('long-term');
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
