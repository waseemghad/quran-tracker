import { describe, expect, it } from 'vitest';
import { addDays, datesInRange } from './dates';
import { pageStatusOn, shortTermEndDate } from './pageStatus';
import { describeShortTerm, shortTermDueOn } from './shortTerm';
import { emptyFacts, memorised, shortTermEvent } from './testHelpers';
import type { Facts } from './types';

const DAYS = 14;
const pagesDueOn = (date: string, facts: Facts) => shortTermDueOn(date, facts, DAYS).map((item) => item.page);

describe('short-term revision: the March example', () => {
  const facts = emptyFacts();
  facts.memorisations.push(memorised(241, '2026-03-12'), memorised(242, '2026-03-15'));

  it('shows nothing on the day page 241 is memorised', () => {
    expect(pagesDueOn('2026-03-12', facts)).toEqual([]);
  });

  it('shows page 241 alone from 13 to 15 March', () => {
    for (const date of datesInRange('2026-03-13', '2026-03-15')) {
      expect(pagesDueOn(date, facts)).toEqual([241]);
    }
    expect(describeShortTerm(shortTermDueOn('2026-03-13', facts, DAYS))).toBe('Page 241');
  });

  it('shows 241 then 242 from 16 to 26 March', () => {
    for (const date of datesInRange('2026-03-16', '2026-03-26')) {
      expect(pagesDueOn(date, facts)).toEqual([241, 242]);
    }
    expect(describeShortTerm(shortTermDueOn('2026-03-16', facts, DAYS))).toBe('Start from page 241, up to page 242');
  });

  it('shows only 242 from 27 to 29 March, with 241 now long-term', () => {
    for (const date of datesInRange('2026-03-27', '2026-03-29')) {
      expect(pagesDueOn(date, facts)).toEqual([242]);
    }
    expect(pageStatusOn(241, '2026-03-27', facts, DAYS).kind).toBe('long-term');
  });

  it('shows the empty message on 30 March, with 242 now long-term', () => {
    const items = shortTermDueOn('2026-03-30', facts, DAYS);
    expect(items).toEqual([]);
    expect(describeShortTerm(items)).toBe("There's nothing to revise (short-term) today.");
    expect(pageStatusOn(242, '2026-03-30', facts, DAYS).kind).toBe('long-term');
  });

  it('counts calendar days: day 5 of 14 on 17 March for page 241', () => {
    const item = shortTermDueOn('2026-03-17', facts, DAYS).find((i) => i.page === 241)!;
    expect(item.dayNumber).toBe(5);
    expect(item.totalDays).toBe(14);
  });

  it('gives 26 March as the short-term end date for page 241', () => {
    expect(shortTermEndDate(241, facts, DAYS)).toBe('2026-03-26');
  });
});

describe('short-term revision: other cases', () => {
  it('carries on normally when nothing is memorised for several days', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(10, '2026-05-01'));
    // Nothing memorised from 2 to 20 May: page 10 still runs 2 to 15 May, then goes long-term.
    expect(pagesDueOn('2026-05-02', facts)).toEqual([10]);
    expect(pagesDueOn('2026-05-09', facts)).toEqual([10]);
    expect(pagesDueOn('2026-05-15', facts)).toEqual([10]);
    expect(pagesDueOn('2026-05-16', facts)).toEqual([]);
    expect(pageStatusOn(10, '2026-05-20', facts, DAYS).kind).toBe('long-term');
  });

  it('treats a page memorised today as short-term, starting tomorrow', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(5, '2026-05-01'));
    expect(pageStatusOn(5, '2026-05-01', facts, DAYS)).toEqual({ kind: 'short-term', period: null });
    expect(pageStatusOn(5, '2026-04-30', facts, DAYS).kind).toBe('not-memorised');
  });

  it('recalculates when a past memorisation date is edited', () => {
    const facts = emptyFacts();
    const record = memorised(300, '2026-06-01');
    facts.memorisations.push(record);
    expect(pageStatusOn(300, '2026-06-10', facts, DAYS).kind).toBe('short-term');

    record.date = '2026-05-01'; // corrected to a month earlier
    expect(pageStatusOn(300, '2026-06-10', facts, DAYS).kind).toBe('long-term');
    expect(shortTermEndDate(300, facts, DAYS)).toBe('2026-05-15');
    expect(pagesDueOn('2026-06-10', facts)).toEqual([]);
  });

  it('puts an old page back into short-term from a chosen date, then returns it to long-term', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(50, null));
    facts.shortTermEvents.push(shortTermEvent(50, '2026-07-01', 'add'));
    expect(pageStatusOn(50, '2026-06-30', facts, DAYS).kind).toBe('long-term');
    expect(pagesDueOn('2026-07-01', facts)).toEqual([50]);
    expect(pagesDueOn('2026-07-14', facts)).toEqual([50]);
    expect(pagesDueOn('2026-07-15', facts)).toEqual([]);
    expect(pageStatusOn(50, '2026-07-15', facts, DAYS).kind).toBe('long-term');
  });

  it('takes a page out of short-term from the removal date', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(60, '2026-08-01'));
    facts.shortTermEvents.push(shortTermEvent(60, '2026-08-05', 'remove'));
    expect(pagesDueOn('2026-08-04', facts)).toEqual([60]);
    expect(pagesDueOn('2026-08-05', facts)).toEqual([]);
    expect(pageStatusOn(60, '2026-08-05', facts, DAYS).kind).toBe('long-term');
    expect(shortTermEndDate(60, facts, DAYS)).toBe('2026-08-04');
  });

  it('uses the short-term length it is given', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(70, '2026-09-01'));
    expect(shortTermDueOn('2026-09-08', facts, 7).map((i) => i.page)).toEqual([70]);
    expect(shortTermDueOn(addDays('2026-09-08', 1), facts, 7)).toEqual([]);
  });
});
