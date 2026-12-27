import { describe, expect, it } from 'vitest';
import { pagesOfJuz } from '../quran/quran';
import { isBreakDay, nextRevisionDay } from './breakDays';
import { buildHistory, trackingStartDate } from './history';
import { wholePages } from './parts';
import { defaultSettings } from './settings';
import { breakDaysFrom, emptyFacts, longTermCompleted, memorised, memorisedInSetup, shortTermRevised } from './testHelpers';
import { buildTodayView } from './today';
import type { Facts } from './types';

const SUNDAY = 0;
const MONDAY = 1;
const FRIDAY = 5;

/** Knows juz 4, 5 and 6, and completed juz 4 on Saturday 2 January 2027. Sunday is a break day. */
function juz4DoneOnSaturday(): Facts {
  return {
    ...emptyFacts(),
    memorisations: memorisedInSetup([4, 5, 6].flatMap(pagesOfJuz)),
    revisions: [longTermCompleted('2027-01-02', 'juz-4', wholePages(pagesOfJuz(4)))],
    breakDays: [breakDaysFrom('2027-01-01', [SUNDAY])],
  };
}

const viewOn = (date: string, facts: Facts) => buildTodayView(date, facts, defaultSettings(), true);

function historyOf(facts: Facts, today: string, juzFilter: number | null = null) {
  const trackingStart = trackingStartDate(facts, [], today);
  const days = buildHistory(facts, { firstDate: trackingStart, lastDate: today, today, trackingStart, shortTermDays: 14, juzFilter });
  return Object.fromEntries(days.map((day) => [day.date, day]));
}

describe('which days are break days', () => {
  it('has none until some are chosen', () => {
    expect(isBreakDay('2027-01-03', undefined)).toBe(false);
    expect(isBreakDay('2027-01-03', [])).toBe(false);
  });

  it('a change counts from its own date, so earlier days stay as they were', () => {
    const changes = [breakDaysFrom('2027-01-04', [FRIDAY]), breakDaysFrom('2027-01-01', [SUNDAY])];
    expect(isBreakDay('2026-12-27', changes)).toBe(false); // a Sunday before any were chosen
    expect(isBreakDay('2027-01-03', changes)).toBe(true); // Sunday
    expect(isBreakDay('2027-01-08', changes)).toBe(true); // Friday
    expect(isBreakDay('2027-01-10', changes)).toBe(false); // Sunday, now a normal day
  });

  it('can all be taken away again', () => {
    const changes = [breakDaysFrom('2027-01-01', [SUNDAY]), breakDaysFrom('2027-01-04', [])];
    expect(isBreakDay('2027-01-03', changes)).toBe(true);
    expect(isBreakDay('2027-01-10', changes)).toBe(false);
  });

  it('the next day for revising skips every break day in a row', () => {
    const changes = [breakDaysFrom('2027-01-01', [SUNDAY, MONDAY])];
    expect(nextRevisionDay('2027-01-01', changes)).toBe('2027-01-02');
    expect(nextRevisionDay('2027-01-02', changes)).toBe('2027-01-05');
    expect(nextRevisionDay('2027-01-03', changes)).toBe('2027-01-05');
  });
});

describe('long-term revision around a break day', () => {
  it('juz 4 on Saturday, a break on Sunday, juz 5 on Monday', () => {
    const facts = juz4DoneOnSaturday();

    const saturday = viewOn('2027-01-02', facts);
    expect(saturday.isBreakDay).toBe(false);
    expect(saturday.loop).toMatchObject({ doneToday: true, next: { name: 'Juz 5' } });
    expect(saturday.nextRevisionDay).toBe('2027-01-04');

    const sunday = viewOn('2027-01-03', facts);
    expect(sunday.isBreakDay).toBe(true);
    expect(sunday.loop).toMatchObject({ doneToday: false, portion: { name: 'Juz 5' } });
    expect(sunday.nextRevisionDay).toBe('2027-01-04');

    const monday = viewOn('2027-01-04', facts);
    expect(monday.isBreakDay).toBe(false);
    expect(monday.loop).toMatchObject({ doneToday: false, portion: { name: 'Juz 5' } });
  });

  it('revising anyway moves the loop on once', () => {
    const facts = juz4DoneOnSaturday();
    const { portion } = viewOn('2027-01-03', facts).loop!;
    facts.revisions.push(longTermCompleted('2027-01-03', portion.id, portion.parts));
    expect(viewOn('2027-01-03', facts).loop).toMatchObject({ doneToday: true, portion: { name: 'Juz 5' } });
    expect(viewOn('2027-01-04', facts).loop).toMatchObject({ doneToday: false, portion: { name: 'Juz 6' } });
  });

  it('leaves memorising and short-term revision exactly as on any other day', () => {
    const withBreak = juz4DoneOnSaturday();
    withBreak.memorisations.push(memorised(241, '2027-01-01'), memorised(242, '2027-01-02'));
    withBreak.revisions.push(shortTermRevised('2027-01-03', 241));
    const without = { ...withBreak, breakDays: [] };

    const { isBreakDay: _, nextRevisionDay: __, ...sunday } = viewOn('2027-01-03', withBreak);
    expect(sunday.shortTerm.map((item) => item.page)).toEqual([241, 242]);
    expect(viewOn('2027-01-03', without)).toMatchObject(sunday);

    const missed = historyOf(withBreak, '2027-01-05')['2027-01-03'].shortTermMissed;
    expect(missed).toEqual(wholePages([242]));
    expect(historyOf(without, '2027-01-05')['2027-01-03'].shortTermMissed).toEqual(missed);
  });
});

describe('break days in history', () => {
  it('are not missed, and stay as they were when the break days change', () => {
    const facts = juz4DoneOnSaturday();
    facts.breakDays!.push(breakDaysFrom('2027-01-04', [FRIDAY]));
    const history = historyOf(facts, '2027-01-11');
    expect(history['2027-01-03']).toMatchObject({ longTermBreak: true, longTermMissed: false });
    expect(history['2027-01-07']).toMatchObject({ longTermBreak: false, longTermMissed: true });
    expect(history['2027-01-08']).toMatchObject({ longTermBreak: true, longTermMissed: false });
    expect(history['2027-01-10']).toMatchObject({ longTermBreak: false, longTermMissed: true });
  });

  it('show what was revised instead, if anything was', () => {
    const facts = juz4DoneOnSaturday();
    facts.revisions.push(longTermCompleted('2027-01-03', 'juz-5', wholePages(pagesOfJuz(5))));
    const sunday = historyOf(facts, '2027-01-04')['2027-01-03'];
    expect(sunday.longTermRevised.map((entry) => entry.portionName)).toEqual(['Juz 5']);
    expect(sunday).toMatchObject({ longTermBreak: false, longTermMissed: false });
  });

  it('say nothing when there was no long-term revision to take a break from, or for one juz', () => {
    const nothingLongTerm = { ...juz4DoneOnSaturday(), memorisations: [memorised(241, '2027-01-01')], revisions: [] };
    expect(historyOf(nothingLongTerm, '2027-01-04')['2027-01-03'].longTermBreak).toBe(false);
    expect(historyOf(juz4DoneOnSaturday(), '2027-01-04', 4)['2027-01-03']).toBeUndefined();
  });
});
