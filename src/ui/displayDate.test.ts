import { describe, expect, it } from 'vitest';
import { briefDate, dayAhead } from './displayDate';

describe('briefDate', () => {
  it('leaves the year out when the date is close, even across New Year', () => {
    expect(briefDate('2026-12-16', '2026-12-25')).toBe('16 Dec');
    expect(briefDate('2027-01-05', '2026-12-25')).toBe('5 Jan');
  });

  it('adds the year when the date could be mistaken for another year', () => {
    expect(briefDate('2025-12-16', '2026-12-25')).toBe('16 Dec 2025');
    expect(briefDate('2026-03-01', '2026-12-25')).toBe('1 Mar 2026');
  });
});

describe('dayAhead', () => {
  it('says "tomorrow", or names a later day', () => {
    expect(dayAhead('2027-01-04', '2027-01-03')).toBe('tomorrow');
    expect(dayAhead('2027-01-04', '2027-01-02')).toBe('on Monday');
    expect(dayAhead('2027-01-09', '2027-01-03')).toBe('on Saturday');
  });
});
