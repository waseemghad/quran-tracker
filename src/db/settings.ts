import { DEFAULT_MEMORISING_DIRECTION, DEFAULT_SHORT_TERM_DAYS, DEFAULT_THEME } from '../config';
import { defaultPortionOrder } from '../logic/portions';
import type { Settings } from '../logic/types';
import { db } from './database';

export function defaultSettings(): Settings {
  return {
    direction: DEFAULT_MEMORISING_DIRECTION,
    nextPageOverride: null,
    shortTermDays: DEFAULT_SHORT_TERM_DAYS,
    portionOrder: defaultPortionOrder(),
    theme: DEFAULT_THEME,
  };
}

/** The saved settings, with defaults for anything never saved. */
export async function loadSettings(): Promise<Settings> {
  const saved = await db.settings.get('settings');
  const { id: _id, ...rest } = saved ?? { id: 'settings' };
  return { ...defaultSettings(), ...rest };
}

export async function updateSettings(changes: Partial<Settings>): Promise<void> {
  const current = await loadSettings();
  await db.settings.put({ ...current, ...changes, id: 'settings' });
}
