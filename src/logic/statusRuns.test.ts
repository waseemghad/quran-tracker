import { describe, expect, it } from 'vitest';
import { pageDetailsOn } from './pageDetails';
import { statusRuns, type StatusRun } from './statusRuns';
import { emptyFacts, firstHalf, memorised, secondHalf } from './testHelpers';
import type { Memorisation } from './types';

const TODAY = '2026-03-31';
const LONG_AGO = '2026-01-01';
const THIS_WEEK = '2026-03-28';

function runsOf(pages: number[], memorisations: Memorisation[]): StatusRun[] {
  const facts = { ...emptyFacts(), memorisations };
  return statusRuns(pages.map((page) => pageDetailsOn(page, TODAY, facts, 14)));
}

/** "long-term 242 243", so a test can be read at a glance. */
const describeRun = (run: StatusRun) => [run.kind, ...run.pages.map(({ details }) => details.page)].join(' ');

describe('statusRuns', () => {
  it('gathers neighbouring pages with the same status', () => {
    const runs = runsOf(
      [242, 243, 244, 245, 246],
      [memorised(242, LONG_AGO), memorised(243, LONG_AGO), memorised(244, THIS_WEEK)],
    );
    expect(runs.map(describeRun)).toEqual(['long-term 242 243', 'short-term 244', 'not-memorised 245 246']);
  });

  it('starts a new run when a status comes back after another', () => {
    const runs = runsOf([242, 243, 244], [memorised(242, LONG_AGO), memorised(244, LONG_AGO)]);
    expect(runs.map(describeRun)).toEqual(['long-term 242', 'not-memorised 243', 'long-term 244']);
  });

  it('puts a page in two runs when its halves have different statuses', () => {
    const runs = runsOf([242, 243], [memorised(242, LONG_AGO), memorised(firstHalf(243), THIS_WEEK)]);
    expect(runs.map(describeRun)).toEqual(['long-term 242', 'short-term 243', 'not-memorised 243']);
    expect(runs[1].pages[0].sections.map((section) => section.part)).toEqual([firstHalf(243)]);
    expect(runs[2].pages[0].sections.map((section) => section.part)).toEqual([secondHalf(243)]);
  });

  it('keeps a page once in a run when its halves differ only in their dates', () => {
    const runs = runsOf([249], [memorised(firstHalf(249), '2026-03-22'), memorised(secondHalf(249), '2026-03-24')]);
    expect(runs.map(describeRun)).toEqual(['short-term 249']);
    expect(runs[0].pages[0].sections).toHaveLength(2);
  });
});
