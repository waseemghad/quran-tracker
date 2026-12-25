import { DEFAULT_MEMORISING_DIRECTION, DEFAULT_SHORT_TERM_DAYS, DEFAULT_THEME } from '../config';
import { defaultPortionOrder } from './portions';
import type { SettingRecord, Settings } from './types';

export function defaultSettings(): Settings {
  return {
    direction: DEFAULT_MEMORISING_DIRECTION,
    nextPageOverride: null,
    shortTermDays: DEFAULT_SHORT_TERM_DAYS,
    portionOrder: defaultPortionOrder(),
    theme: DEFAULT_THEME,
  };
}

/** The saved settings, with defaults for anything never changed. */
export function settingsFrom(records: SettingRecord[]): Settings {
  const changed = Object.fromEntries(records.map((record) => [record.id, record.value]));
  return { ...defaultSettings(), ...changed };
}
