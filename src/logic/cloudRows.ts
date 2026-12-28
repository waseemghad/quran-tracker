// The records as the cloud stores them: one row for each record, or for the
// note that it was deleted. Both use the same id, so in the cloud, as on the
// device, one always takes the place of the other.

import { isDeletion, MOST_ROWS, type CloudRow } from './cloudMessages';
import { asText } from './merge';
import { deletionId, EVERYTHING } from './recordIds';
import type { AllRecords, Deletion, TableName } from './types';

/** The cloud holds something this version of the app does not understand. */
export class UnreadableRows extends Error {}

export interface Changes {
  put: CloudRow[];
  remove: string[];
}

export function rowsOf(records: AllRecords): CloudRow[] {
  const { deletions, ...tables } = records;
  return [
    ...(Object.keys(tables) as TableName[]).flatMap((table) =>
      (tables[table] ?? []).map((record) => ({ id: deletionId(table, record.id), content: asText(record) })),
    ),
    ...deletions.map((deletion) => ({ id: deletion.id, content: asText(deletion) })),
  ];
}

/**
 * The records in these rows. Their contents still need checking, like a save
 * file's. A row that can't be placed is an error, never skipped: skipping it
 * would look as if it had been removed here, and remove it from the cloud.
 */
export function recordsOf(rows: CloudRow[]): AllRecords {
  const records: AllRecords = {
    memorisations: [], shortTermEvents: [], revisions: [], customPortions: [], loopStarts: [], dailyAnswers: [], breakDays: [], settings: [], deletions: [],
  };
  for (const row of rows) {
    const content = parse(row);
    const table = row.id.split('/')[0];
    if ('deletedAt' in content) records.deletions.push(content as unknown as Deletion);
    else if (table !== 'deletions' && table in records) (records[table as TableName] as object[]).push(content);
    else throw new UnreadableRows(`Unknown kind of row: ${table}`);
  }
  return records;
}

function parse(row: CloudRow): Record<string, unknown> {
  try {
    const content: unknown = JSON.parse(row.content);
    if (typeof content === 'object' && content !== null) return content as Record<string, unknown>;
  } catch {
    // Reported below, together with anything else that is not a record.
  }
  throw new UnreadableRows(`Row ${row.id} is damaged`);
}

/** What to change in the cloud so that it holds `ours`, given what it holds now. */
export function changesToSend(ours: CloudRow[], inCloud: CloudRow[]): Changes {
  const cloudContent = new Map(inCloud.map((row) => [row.id, row.content]));
  const ourIds = new Set(ours.map((row) => row.id));
  const put = ours.filter((row) => cloudContent.get(row.id) !== row.content);
  return {
    // The mark that everything was replaced goes last. Another device that looks
    // halfway through then never clears its records before the new ones are there.
    put: [...put.filter((row) => row.id !== EVERYTHING), ...put.filter((row) => row.id === EVERYTHING)],
    remove: inCloud.filter((row) => !ourIds.has(row.id)).map((row) => row.id),
  };
}

/**
 * The same changes in two steps: first what was deleted, then the rest. For when
 * the cloud is full: it always accepts deletions, but not mixed with new records.
 * The mark that everything was replaced stays at the very end, as above.
 */
export function deletionsFirst({ put, remove }: Changes): Changes[] {
  const makesRoom = (row: CloudRow) => isDeletion(row) && row.id !== EVERYTHING;
  return [
    { put: put.filter(makesRoom), remove },
    { put: put.filter((row) => !makesRoom(row)), remove: [] },
  ];
}

const LIMITS = { mostRows: MOST_ROWS, mostCharacters: 500_000 };

/** Splits a lot of changes into messages the server can handle, keeping their order. */
export function inSmallMessages({ put, remove }: Changes, { mostRows, mostCharacters } = LIMITS): Changes[] {
  const messages: Changes[] = [];
  let rows = 0;
  let characters = 0;
  const roomFor = (length: number): Changes => {
    if (messages.length === 0 || rows + 1 > mostRows || characters + length > mostCharacters) {
      messages.push({ put: [], remove: [] });
      rows = 0;
      characters = 0;
    }
    rows += 1;
    characters += length;
    return messages[messages.length - 1];
  };
  for (const row of put) roomFor(row.content.length).put.push(row);
  for (const id of remove) roomFor(id.length).remove.push(id);
  return messages;
}
