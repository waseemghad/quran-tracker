import type { LocalDate } from '../logic/dates';
import type { DailyAnswer, Facts, Settings } from '../logic/types';
import { db } from './database';
import { loadSettings } from './settings';

export interface StoredData {
  facts: Facts;
  settings: Settings;
  dailyAnswers: DailyAnswer[];
}

/** Everything the screens need, read in one go so it is consistent. */
export async function loadAll(): Promise<StoredData> {
  return db.transaction('r', db.tables, async () => {
    const [memorisations, shortTermEvents, revisions, customPortions, loopStarts, breakDays, dailyAnswers, settings] =
      await Promise.all([
        db.memorisations.toArray(),
        db.shortTermEvents.toArray(),
        db.revisions.toArray(),
        db.customPortions.toArray(),
        db.loopStarts.toArray(),
        db.breakDays.toArray(),
        db.dailyAnswers.toArray(),
        loadSettings(),
      ]);
    return {
      facts: { memorisations, shortTermEvents, revisions, customPortions, loopStarts, breakDays },
      settings,
      dailyAnswers,
    };
  });
}

export function answeredOn(date: LocalDate, data: StoredData): boolean {
  return data.dailyAnswers.some((answer) => answer.date === date);
}
