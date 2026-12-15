import { describe, expect, it } from 'vitest';
import { describePages, formatPageRanges } from './format';

describe('formatting pages', () => {
  it('joins consecutive pages into ranges', () => {
    expect(formatPageRanges([1, 2, 3, 7, 9, 10])).toBe('1–3, 7, 9–10');
    expect(formatPageRanges([442, 440, 441])).toBe('440–442');
  });

  it('says Page or Pages', () => {
    expect(describePages([12])).toBe('Page 12');
    expect(describePages([1, 2])).toBe('Pages 1–2');
  });
});
