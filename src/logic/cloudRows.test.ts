import { describe, expect, it } from 'vitest';
import type { CloudRow } from './cloudMessages';
import { changesToSend, deletionsFirst, inSmallMessages, recordsOf, rowsOf, UnreadableRows } from './cloudRows';
import { hasSameRecords, mergeRecords, replaceRecords } from './merge';
import { wholePage } from './parts';
import { EVERYTHING } from './recordIds';
import { noRecords } from './testHelpers';
import type { AllRecords } from './types';

const time = '2026-03-01T08:00:00.000Z';
const some: AllRecords = {
  ...noRecords(),
  memorisations: [{ id: '241:0-12', part: wholePage(241), date: null, recordedAt: time, updatedAt: time }],
  settings: [{ id: 'theme', value: 'dark', updatedAt: time }],
  deletions: [{ id: 'memorisations/242:0-12', table: 'memorisations', recordId: '242:0-12', deletedAt: time }],
};

describe('rows for the cloud', () => {
  it('come back as exactly the same records, replacements included', () => {
    for (const records of [some, noRecords(), replaceRecords(noRecords(), some, time)]) {
      expect(hasSameRecords(recordsOf(rowsOf(records)), records)).toBe(true);
    }
  });

  it('use one row for a record and for its deletion, so one always takes the place of the other', () => {
    const { id } = some.memorisations[0];
    const deleted = { ...noRecords(), deletions: [{ id: `memorisations/${id}`, table: 'memorisations', recordId: id, deletedAt: time }] } as AllRecords;
    expect(rowsOf(deleted).map((row) => row.id)).toEqual(rowsOf({ ...some, settings: [], deletions: [] }).map((row) => row.id));
  });

  it('are refused, not dropped, when this version of the app does not know them', () => {
    for (const row of [{ id: 'bookmarks/1', content: '{}' }, { id: 'settings/theme', content: 'not json' }]) {
      expect(() => recordsOf([row])).toThrow(UnreadableRows);
    }
  });
});

describe('what to send', () => {
  it('is only what differs from the copy in the cloud', () => {
    const inCloud = rowsOf(some);
    expect(changesToSend(rowsOf(some), inCloud)).toEqual({ put: [], remove: [] });
    const changed: AllRecords = { ...some, settings: [{ id: 'theme', value: 'light', updatedAt: time }] };
    expect(changesToSend(rowsOf(changed), inCloud).put.map((row) => row.id)).toEqual(['settings/theme']);
  });

  it('removes what a replacement swept away, and sends the replacement mark last', () => {
    const replaced = replaceRecords(some, { ...noRecords(), settings: some.settings }, time);
    const { put, remove } = changesToSend(rowsOf(mergeRecords(some, replaced)), rowsOf(some));
    expect(put.map((row) => row.id)).toEqual(['settings/theme', EVERYTHING]);
    expect(remove).toEqual(['memorisations/241:0-12', 'memorisations/242:0-12']);
  });

  it('is split into messages of a limited number and size, in order', () => {
    const rows: CloudRow[] = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, content: 'x'.repeat(10) }));
    const byNumber = inSmallMessages({ put: rows, remove: ['f', 'g'] }, { mostRows: 3, mostCharacters: 1000 });
    expect(byNumber.map(({ put, remove }) => [put.map((row) => row.id).join(''), remove.join('')])).toEqual([['abc', ''], ['de', 'f'], ['', 'g']]);
    expect(inSmallMessages({ put: rows, remove: [] }, { mostRows: 100, mostCharacters: 25 }).map(({ put }) => put.length)).toEqual([2, 2, 1]);
    expect(inSmallMessages({ put: [], remove: [] })).toEqual([]);
  });

  it('can start with what makes room, still with the replacement mark last', () => {
    const [memorisation, setting, deletion] = rowsOf(some);
    const [mark] = rowsOf(replaceRecords(noRecords(), noRecords(), time));
    expect(deletionsFirst({ put: [memorisation, deletion, setting, mark], remove: ['old'] })).toEqual([
      { put: [deletion], remove: ['old'] },
      { put: [memorisation, setting, mark], remove: [] },
    ]);
  });
});
