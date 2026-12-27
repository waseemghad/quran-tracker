// Puts two sets of records together: this device's, and those from a save
// file or (later) the cloud. Both use this one function, so they can never
// give different results.
//
// It works record by record. Where both sides have the same record, the
// newest change wins, and a deletion counts as a change too. It does not
// matter which side is which, or how often they are merged, so every device
// ends up with the same data.

import { deletionId, EVERYTHING } from './recordIds';
import { stampAfter } from './timestamps';
import type { AllRecords, Deletion, StoredRecord, TableName } from './types';

/** Whether to believe their version of something when both are equally new. */
type Preference = (our: unknown, their: unknown) => boolean;

export function mergeRecords(ours: AllRecords, theirs: AllRecords): AllRecords {
  // Two versions of a record can be equally new, because version 1 did not note
  // when a date was corrected. The side used most recently is then believed. If
  // even that is the same it does not matter which wins, only that every device
  // picks the same one.
  const ourLastUse = latest(changeTimes(ours));
  const theirLastUse = latest(changeTimes(theirs));
  const believeTheirs: Preference = (our, their) =>
    theirLastUse !== ourLastUse ? theirLastUse > ourLastUse : asText(their) > asText(our);

  const deletions = newestOfEach(ours.deletions, theirs.deletions, (deletion) => deletion.deletedAt, believeTheirs);
  const deletedAt = new Map(deletions.map((deletion) => [deletion.id, deletion.deletedAt]));
  const replacedAt = deletedAt.get(EVERYTHING) ?? '';
  const kept = new Set<string>();

  function mergeTable<Item extends StoredRecord>(table: TableName, ourRecords: Item[], theirRecords: Item[]): Item[] {
    const newest = newestOfEach(ourRecords, theirRecords, (record) => record.updatedAt, believeTheirs);
    return newest.filter((record) => {
      const id = deletionId(table, record.id);
      const survives = record.updatedAt > replacedAt && record.updatedAt > (deletedAt.get(id) ?? '');
      if (survives) kept.add(id);
      return survives;
    });
  }

  return {
    memorisations: mergeTable('memorisations', ours.memorisations, theirs.memorisations),
    shortTermEvents: mergeTable('shortTermEvents', ours.shortTermEvents, theirs.shortTermEvents),
    revisions: mergeTable('revisions', ours.revisions, theirs.revisions),
    customPortions: mergeTable('customPortions', ours.customPortions, theirs.customPortions),
    loopStarts: mergeTable('loopStarts', ours.loopStarts, theirs.loopStarts),
    dailyAnswers: mergeTable('dailyAnswers', ours.dailyAnswers, theirs.dailyAnswers),
    breakDays: mergeTable('breakDays', ours.breakDays ?? [], theirs.breakDays ?? []),
    settings: mergeTable('settings', ours.settings, theirs.settings),
    // A deletion has done its job once the record was made again, or once a
    // later replacement covers it.
    deletions: deletions.filter(
      (deletion) => deletion.id === EVERYTHING || (!kept.has(deletion.id) && deletion.deletedAt > replacedAt),
    ),
  };
}

/**
 * What to store when I choose to replace everything with a save file. The
 * chosen records become the newest change of all, and one deletion marks
 * everything before them as replaced. That way the other device follows,
 * including for records this device has never seen.
 */
export function replaceRecords(current: AllRecords, chosen: AllRecords, now: string): AllRecords {
  const replacedAt = stampAfter(latest([...changeTimes(current), ...changeTimes(chosen)]), now);
  const updatedAt = stampAfter(replacedAt, now);
  const restamp = <Item extends StoredRecord>(records: Item[]) => records.map((record) => ({ ...record, updatedAt }));
  return {
    memorisations: restamp(chosen.memorisations),
    shortTermEvents: restamp(chosen.shortTermEvents),
    revisions: restamp(chosen.revisions),
    customPortions: restamp(chosen.customPortions),
    loopStarts: restamp(chosen.loopStarts),
    dailyAnswers: restamp(chosen.dailyAnswers),
    breakDays: restamp(chosen.breakDays ?? []),
    settings: restamp(chosen.settings),
    deletions: [{ id: EVERYTHING, table: EVERYTHING, recordId: EVERYTHING, deletedAt: replacedAt }],
  };
}

/**
 * True if merging `theirs` would replace things recorded in `ours`, because
 * everything was replaced on the other device after they were recorded.
 */
export function followsReplacement(ours: AllRecords, theirs: AllRecords): boolean {
  const theirTime = replacedAtOf(theirs);
  return theirTime > replacedAtOf(ours) && factsIn(ours).some((record) => record.updatedAt <= theirTime);
}

/** True if nothing about memorising or revising is recorded. Settings, break days and daily answers do not count. */
export function isEmpty(records: AllRecords): boolean {
  return factsIn(records).length === 0;
}

export function hasSameRecords(a: AllRecords, b: AllRecords): boolean {
  return asText(a) === asText(b);
}

function factsIn(records: AllRecords): StoredRecord[] {
  const { memorisations, shortTermEvents, revisions, customPortions, loopStarts } = records;
  return [...memorisations, ...shortTermEvents, ...revisions, ...customPortions, ...loopStarts];
}

function replacedAtOf(records: AllRecords): string {
  return records.deletions.find((deletion: Deletion) => deletion.id === EVERYTHING)?.deletedAt ?? '';
}

function changeTimes(records: AllRecords): string[] {
  return [
    ...[...factsIn(records), ...records.dailyAnswers, ...(records.breakDays ?? []), ...records.settings].map((record) => record.updatedAt),
    ...records.deletions.map((deletion) => deletion.deletedAt),
  ];
}

function latest(times: string[]): string {
  return times.reduce((latestSoFar, time) => (time > latestSoFar ? time : latestSoFar), '');
}

/** One of each id, the one changed last, in order of id. */
function newestOfEach<Item extends { id: string }>(
  ours: Item[],
  theirs: Item[],
  changedAt: (item: Item) => string,
  believeTheirs: Preference,
): Item[] {
  const newest = new Map(ours.map((item) => [item.id, item]));
  for (const their of theirs) {
    const our = newest.get(their.id);
    const theirsWins =
      !our || changedAt(their) > changedAt(our) || (changedAt(their) === changedAt(our) && believeTheirs(our, their));
    if (theirsWins) newest.set(their.id, their);
  }
  return [...newest.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** The same text for the same contents, whatever order the fields were saved in. */
export function asText(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    typeof inner === 'object' && inner !== null && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
      : inner,
  );
}
