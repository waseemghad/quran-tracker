import { describe, expect, it } from 'vitest';
import { loopStateOn } from './loop';
import { followsReplacement, hasSameRecords, isEmpty, mergeRecords, replaceRecords } from './merge';
import { longTermPartsOn } from './pageStatus';
import { wholePage, wholePages, type PagePart } from './parts';
import { buildAllPortions, buildLoopPortions } from './portions';
import { progressSummary } from './progress';
import { deletionId, longTermRevisionId, memorisationId, shortTermRevisionId } from './recordIds';
import { shortTermRevisedOn } from './shortTerm';
import { firstHalf, noRecords } from './testHelpers';
import { upgradeVersion1, type Version1Data } from './upgradeVersion1';
import type { AllRecords, Deletion, Memorisation, RevisionRecord, SettingRecord, TableName } from './types';

/** A time on 1 March 2026, so a test can say which change came first. */
const at = (minute: number) => new Date(Date.UTC(2026, 2, 1, 8, minute)).toISOString();

function records(some: Partial<AllRecords> = {}): AllRecords {
  return { ...noRecords(), ...some };
}

function learned(part: PagePart, date: string | null, minute: number): Memorisation {
  return { id: memorisationId(part), part, date, recordedAt: at(minute), updatedAt: at(minute) };
}

function ticked(date: string, part: PagePart, minute: number): RevisionRecord {
  return { id: shortTermRevisionId(date, part), date, kind: 'short-term', parts: [part], recordedAt: at(minute), updatedAt: at(minute) };
}

function completed(date: string, juz: number, parts: PagePart[], minute: number): RevisionRecord {
  const portionId = `juz-${juz}`;
  return {
    id: longTermRevisionId(date, portionId), date, kind: 'long-term', parts, portionId,
    advancesLoop: true, recordedAt: at(minute), updatedAt: at(minute),
  };
}

function deleted(table: TableName, recordId: string, minute: number): Deletion {
  return { id: deletionId(table, recordId), table, recordId, deletedAt: at(minute) };
}

describe('merging two devices', () => {
  it('keeps different changes from both', () => {
    const phone = records({ memorisations: [learned(wholePage(241), '2026-03-12', 1)] });
    const laptop = records({ revisions: [ticked('2026-03-12', wholePage(240), 2)] });
    const merged = mergeRecords(phone, laptop);
    expect(merged.memorisations).toEqual(phone.memorisations);
    expect(merged.revisions).toEqual(laptop.revisions);
  });

  it('turns the same tick on both into one', () => {
    const phone = records({ revisions: [ticked('2026-03-13', wholePage(241), 1)] });
    const laptop = records({ revisions: [ticked('2026-03-13', wholePage(241), 5)] });
    const merged = mergeRecords(phone, laptop);
    expect(merged.revisions).toHaveLength(1);
    expect(shortTermRevisedOn('2026-03-13', merged)).toEqual([wholePage(241)]);
  });

  it('lets the newest change win when both changed the same thing', () => {
    const older = records({ memorisations: [learned(wholePage(241), '2026-03-12', 1)] });
    const newer = records({ memorisations: [learned(wholePage(241), '2026-03-10', 2)] });
    expect(mergeRecords(older, newer).memorisations[0].date).toBe('2026-03-10');
    expect(mergeRecords(newer, older).memorisations[0].date).toBe('2026-03-10');
  });

  it('keeps a deletion deleted', () => {
    const page241 = learned(wholePage(241), '2026-03-12', 1);
    const phone = records({ deletions: [deleted('memorisations', page241.id, 2)] });
    const laptop = records({ memorisations: [page241] });
    const merged = mergeRecords(phone, laptop);
    expect(merged.memorisations).toEqual([]);
    expect(merged.deletions).toEqual(phone.deletions);
    expect(mergeRecords(merged, laptop)).toEqual(merged);
  });

  it('keeps something recorded again after it was deleted elsewhere', () => {
    const again = learned(wholePage(241), '2026-03-14', 3);
    const phone = records({ deletions: [deleted('memorisations', again.id, 2)] });
    const merged = mergeRecords(phone, records({ memorisations: [again] }));
    expect(merged.memorisations).toEqual([again]);
    expect(merged.deletions).toEqual([]);
  });

  it('believes the side used most recently about a date version 1 corrected', () => {
    // Version 1 kept a record's time when its date was corrected, so the old
    // and the corrected record look equally new.
    const version1 = (date: string, lastUsed: number): AllRecords =>
      upgradeVersion1({
        memorisations: [{ id: 'a', page: 241, date, recordedAt: at(1) }, { id: 'b', page: 1, date: null, recordedAt: at(lastUsed) }],
        shortTermEvents: [], revisions: [], customPortions: [], loopStarts: [], dailyAnswers: [], settings: [],
      } satisfies Version1Data);
    const dateOf241 = (data: AllRecords) => data.memorisations.find((record) => record.part.page === 241)!.date;
    for (const [wrong, corrected] of [['2026-03-12', '2026-03-10'], ['2026-03-10', '2026-03-12']]) {
      const oldBackup = version1(wrong, 2);
      const now = version1(corrected, 3);
      expect(dateOf241(mergeRecords(now, oldBackup))).toBe(corrected);
      expect(dateOf241(mergeRecords(oldBackup, now))).toBe(corrected);
    }
  });

  it('keeps break days changed on each, and the newest when both changed them on the same date', () => {
    const change = (date: string, weekdays: number[], minute: number) => ({ id: date, date, weekdays, updatedAt: at(minute) });
    const phone = records({ breakDays: [change('2027-01-01', [0], 1), change('2027-01-04', [5], 2)] });
    const laptop = records({ breakDays: [change('2027-01-04', [6], 3)] });
    const expected = [change('2027-01-01', [0], 1), change('2027-01-04', [6], 3)];
    expect(mergeRecords(phone, laptop).breakDays).toEqual(expected);
    expect(mergeRecords(laptop, phone).breakDays).toEqual(expected);
    expect(replaceRecords(laptop, phone, at(9)).breakDays!.map(({ weekdays }) => weekdays)).toEqual([[0], [5]]);
  });

  it('keeps a different setting changed on each', () => {
    const setting = (id: SettingRecord['id'], value: SettingRecord['value'], minute: number) => ({ id, value, updatedAt: at(minute) });
    const phone = records({ settings: [setting('direction', 'backwards', 1), setting('theme', 'dark', 1)] });
    const laptop = records({ settings: [setting('shortTermDays', 10, 2), setting('theme', 'light', 2)] });
    expect(mergeRecords(phone, laptop).settings.map(({ id, value }) => [id, value])).toEqual([
      ['direction', 'backwards'],
      ['shortTermDays', 10],
      ['theme', 'light'],
    ]);
  });

  it('counts a page once when one device has a half of it and the other the whole', () => {
    const phone = records({ memorisations: [learned(firstHalf(241), '2026-03-12', 1)] });
    const laptop = records({ memorisations: [learned(wholePage(241), '2026-03-14', 2)] });
    expect(progressSummary('2026-03-15', mergeRecords(phone, laptop), 14).memorisedPages).toBe(1);
  });

  it('moves the loop on once when both completed the same portion on the same day', () => {
    const known = wholePages([1, 22, 42]).map((part) => learned(part, null, 0));
    const phone = records({ memorisations: known, revisions: [completed('2026-03-12', 1, [wholePage(1)], 1)] });
    const laptop = records({ memorisations: known, revisions: [completed('2026-03-12', 1, [wholePage(1)], 9)] });
    const merged = mergeRecords(phone, laptop);
    const longTerm = longTermPartsOn('2026-03-13', merged, 14);
    const loop = loopStateOn('2026-03-13', merged, buildLoopPortions(longTerm, [], []), buildAllPortions(longTerm, [], []));
    expect(merged.revisions).toHaveLength(1);
    expect(loop!.portion.id).toBe('juz-2');
  });
});

describe('merging in any order', () => {
  // Many small made-up devices sharing a few pages, so clashes happen
  // constantly. Seeded, so a failure repeats.
  let seed = 1;
  const pick = (below: number) => (seed = (seed * 48271) % 2147483647) % below;
  let changes = 0;

  /** One of only a few moments, so many changes are exactly as new as each other. */
  const oftenTheSame = () => pick(5);
  /** A moment nothing else in the same round shares. */
  const alwaysDifferent = () => pick(1000) * 1000 + (changes++ % 1000);

  function someDevice(time: () => number): AllRecords {
    const parts = [firstHalf(241), wholePage(241), wholePage(242)];
    const memorisations = parts.filter(() => pick(2)).map((part) => learned(part, `2026-03-1${pick(3)}`, time()));
    const revisions = parts.filter(() => pick(2)).map((part) => ticked('2026-03-13', part, time()));
    const missing = parts.filter((part) => pick(2) && !memorisations.some((record) => record.id === memorisationId(part)));
    const deletions = missing.map((part) => deleted('memorisations', memorisationId(part), time()));
    const device = records({ memorisations, revisions, deletions });
    return pick(6) === 0 ? replaceRecords(records(), device, at(time())) : device;
  }

  it('gives the same result whichever way round and however often, even for changes at the same moment', () => {
    for (let round = 0; round < 1000; round++) {
      const [a, b] = [someDevice(oftenTheSame), someDevice(oftenTheSame)];
      const merged = mergeRecords(a, b);
      expect(mergeRecords(b, a)).toEqual(merged);
      expect(mergeRecords(merged, a)).toEqual(merged);
      expect(mergeRecords(b, merged)).toEqual(merged);
      expect(mergeRecords(merged, merged)).toEqual(merged);
    }
  });

  it('gives the same result whichever two of three devices are merged first', () => {
    for (let round = 0; round < 1000; round++) {
      const [a, b, c] = [someDevice(alwaysDifferent), someDevice(alwaysDifferent), someDevice(alwaysDifferent)];
      expect(mergeRecords(mergeRecords(a, b), c)).toEqual(mergeRecords(a, mergeRecords(b, c)));
    }
  });
});

describe('replacing everything', () => {
  const page = (number: number, minute: number) => learned(wholePage(number), null, minute);
  const chosen = records({ memorisations: [page(1, 1), page(2, 1)] });
  const current = records({ memorisations: [page(2, 5), page(3, 5)], deletions: [deleted('memorisations', page(1, 0).id, 6)] });
  const pagesIn = (data: AllRecords) => data.memorisations.map((record) => record.part.page).sort();

  it('leaves exactly what was chosen, even what had been deleted here', () => {
    expect(pagesIn(replaceRecords(current, chosen, at(10)))).toEqual([1, 2]);
  });

  it('is followed by the other device, which does not bring old data back', () => {
    const replaced = replaceRecords(current, chosen, at(10));
    // Page 4 was only ever on the other device, so nothing here could have deleted it by name.
    const other = records({ memorisations: [page(3, 5), page(4, 9)] });
    const merged = mergeRecords(other, replaced);
    expect(pagesIn(merged)).toEqual([1, 2]);
    expect(pagesIn(mergeRecords(merged, other))).toEqual([1, 2]);
  });

  it('keeps what the other device records afterwards', () => {
    const replaced = replaceRecords(current, chosen, at(10));
    expect(pagesIn(mergeRecords(replaced, records({ memorisations: [page(5, 11)] })))).toEqual([1, 2, 5]);
  });

  it('works even if a clock had once run fast', () => {
    const fromTheFuture = records({ memorisations: [page(3, 50)] });
    const replaced = replaceRecords(fromTheFuture, chosen, at(10));
    expect(pagesIn(mergeRecords(replaced, fromTheFuture))).toEqual([1, 2]);
  });

  it('knows when merging would mean following a replacement', () => {
    const replaced = replaceRecords(current, chosen, at(10));
    const other = records({ memorisations: [page(4, 9)] });
    expect(followsReplacement(other, replaced)).toBe(true);
    expect(followsReplacement(other, chosen)).toBe(false);
    expect(followsReplacement(records(), replaced)).toBe(false); // nothing here to lose
    expect(followsReplacement(mergeRecords(other, replaced), replaced)).toBe(false); // already followed
    expect(followsReplacement(replaced, other)).toBe(false);
  });
});

describe('comparing', () => {
  it('ignores the order of fields and of missing ones', () => {
    const one = records({ settings: [{ id: 'theme', value: 'dark', updatedAt: at(1) }] });
    const same = records({ settings: [{ updatedAt: at(1), value: 'dark', id: 'theme', note: undefined } as SettingRecord] });
    expect(hasSameRecords(one, same)).toBe(true);
    expect(hasSameRecords(one, records())).toBe(false);
  });

  it('counts an app with only settings and answers as empty', () => {
    expect(isEmpty(records({ dailyAnswers: [{ id: '2026-03-12', date: '2026-03-12', answer: 'not-yet', updatedAt: at(1) }] }))).toBe(true);
    expect(isEmpty(records({ memorisations: [learned(wholePage(1), null, 1)] }))).toBe(false);
  });
});
