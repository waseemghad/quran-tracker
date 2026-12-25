import { describe, expect, it } from 'vitest';
import { addDays, datesInRange } from './dates';
import { longTermPartsOn, partStatusesOn } from './pageStatus';
import { pageDetailsOn } from './pageDetails';
import { nextPartToMemorise } from './nextPage';
import { wholePage } from './parts';
import { progressSummary } from './progress';
import { describeParts, formatPageCount } from './format';
import { describeDays, describeShortTerm, shortTermDueOn } from './shortTerm';
import { emptyFacts, firstHalf, firstThird, memorised, pageStatusOn, part, secondHalf, shortTermEvent, shortTermRevised } from './testHelpers';
import type { Facts } from './types';

const DAYS = 14;
const pagesDueOn = (date: string, facts: Facts) => shortTermDueOn(date, facts, DAYS).map((item) => item.page);
const shortTermEndDate = (page: number, facts: Facts, days: number) =>
  pageDetailsOn(page, '2026-12-31', facts, days).sections[0].shortTermEnd;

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
    expect(item.parts).toHaveLength(1);
    expect(item.parts[0].dayNumber).toBe(5);
    expect(item.parts[0].totalDays).toBe(14);
  });

  it('gives 26 March as the short-term end date for page 241', () => {
    expect(shortTermEndDate(241, facts, DAYS)).toBe('2026-03-26');
  });
});

describe('part pages: the March example', () => {
  const facts = emptyFacts();
  facts.memorisations.push(
    memorised(firstHalf(241), '2026-03-12'),
    memorised(secondHalf(241), '2026-03-14'),
    memorised(firstThird(242), '2026-03-15'),
  );
  const settings = { direction: 'forwards', nextPageOverride: null } as const;
  /** The facts as they stood at the end of a day. */
  const factsBy = (date: string): Facts => ({
    ...facts,
    memorisations: facts.memorisations.filter((record) => record.date! <= date),
  });
  const dueOn = (date: string) => shortTermDueOn(date, facts, DAYS).map((item) => describeParts(item.parts.map((due) => due.part)));

  it('says what to memorise next after each part', () => {
    expect(nextPartToMemorise(factsBy('2026-03-12'), settings)).toEqual(secondHalf(241));
    expect(nextPartToMemorise(factsBy('2026-03-14'), settings)).toEqual(wholePage(242));
    expect(nextPartToMemorise(factsBy('2026-03-15'), settings)).toEqual(part(242, 4, 12));
  });

  it.each([
    ['2026-03-12', '2026-03-12', []],
    ['2026-03-13', '2026-03-14', ['Page 241 (first half)']],
    ['2026-03-15', '2026-03-15', ['Page 241']],
    ['2026-03-16', '2026-03-26', ['Page 241', 'Page 242 (first third)']],
    ['2026-03-27', '2026-03-28', ['Page 241 (second half)', 'Page 242 (first third)']],
    ['2026-03-29', '2026-03-29', ['Page 242 (first third)']],
    ['2026-03-30', '2026-04-05', []],
  ])('from %s to %s shows %j', (first, last, expected) => {
    for (const date of datesInRange(first, last)) expect(dueOn(date)).toEqual(expected);
  });

  it('says there is nothing to revise on 30 March', () => {
    expect(describeShortTerm(shortTermDueOn('2026-03-30', facts, DAYS))).toBe("There's nothing to revise (short-term) today.");
    expect(describeShortTerm(shortTermDueOn('2026-03-27', facts, DAYS))).toBe(
      'Start from page 241 (second half), up to page 242 (first third)',
    );
  });

  it('gives each part its own 14 days', () => {
    const page241 = shortTermDueOn('2026-03-21', facts, DAYS)[0];
    expect(page241.parts.map((due) => [due.part, due.dayNumber])).toEqual([
      [firstHalf(241), 9],
      [secondHalf(241), 7],
    ]);
  });

  it('says which day each part is on, only when they differ', () => {
    expect(describeDays(shortTermDueOn('2026-03-13', facts, DAYS)[0])).toBe('day 1 of 14');
    expect(describeDays(shortTermDueOn('2026-03-21', facts, DAYS)[0])).toBe('first half: day 9, second half: day 7');
  });

  it('moves the first half into long-term revision on 27 March, on its own', () => {
    expect(longTermPartsOn('2026-03-26', facts, DAYS)).toEqual([]);
    expect(longTermPartsOn('2026-03-27', facts, DAYS)).toEqual([firstHalf(241)]);
    expect(longTermPartsOn('2026-03-29', facts, DAYS)).toEqual([wholePage(241)]);
    expect(partStatusesOn(241, '2026-03-27', facts, DAYS).map(({ part, status }) => [part, status.kind])).toEqual([
      [firstHalf(241), 'long-term'],
      [secondHalf(241), 'short-term'],
    ]);
  });

  it('counts as 1⅓ pages on 15 March', () => {
    expect(formatPageCount(progressSummary('2026-03-15', facts, DAYS).memorisedPages)).toBe('1⅓');
  });
});

describe('part pages: ticking', () => {
  it('counts a page as revised only when every part due that day is ticked', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(firstHalf(241), '2026-03-12'), memorised(secondHalf(241), '2026-03-14'));
    facts.revisions.push(shortTermRevised('2026-03-16', firstHalf(241)));
    expect(shortTermDueOn('2026-03-16', facts, DAYS)[0].revisedToday).toBe(false);
    facts.revisions.push(shortTermRevised('2026-03-16', secondHalf(241)));
    expect(shortTermDueOn('2026-03-16', facts, DAYS)[0].revisedToday).toBe(true);
  });

  it('shows two halves memorised on the same day as one whole page', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(firstHalf(241), '2026-03-12'), memorised(secondHalf(241), '2026-03-12'));
    const due = shortTermDueOn('2026-03-13', facts, DAYS);
    expect(due).toHaveLength(1);
    expect(due[0].parts.map((each) => each.part)).toEqual([wholePage(241)]);
  });

  it('puts only the chosen part back into short-term', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(50, null));
    facts.shortTermEvents.push(shortTermEvent(firstHalf(50), '2026-07-01', 'add'));
    expect(shortTermDueOn('2026-07-02', facts, DAYS)[0].parts.map((due) => due.part)).toEqual([firstHalf(50)]);
    expect(longTermPartsOn('2026-07-02', facts, DAYS)).toEqual([secondHalf(50)]);
    expect(longTermPartsOn('2026-07-15', facts, DAYS)).toEqual([wholePage(50)]);
  });
});

describe('two records of the same part', () => {
  // Can only come from two devices: the app itself never lets parts overlap.
  it('lets the newest change decide where they overlap, and keeps the rest of the older one', () => {
    const facts = emptyFacts();
    facts.memorisations.push(memorised(241, '2026-03-01'), memorised(firstHalf(241), '2026-03-10'));
    const [top, bottom] = pageDetailsOn(241, '2026-03-12', facts, DAYS).sections;
    expect([top.part, top.memorised?.date]).toEqual([firstHalf(241), '2026-03-10']);
    expect([bottom.part, bottom.memorised?.date]).toEqual([secondHalf(241), '2026-03-01']);
    expect(progressSummary('2026-03-12', facts, DAYS).memorisedPages).toBe(1);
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
