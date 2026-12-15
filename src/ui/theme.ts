import type { Theme } from '../logic/types';

// The theme is saved in the database with the other settings. A copy is also
// kept in localStorage, only so the right colours can be applied the instant
// the app opens, before the database has been read (avoiding a flash).
const STORAGE_KEY = 'quran-tracker-theme';

export function applyTheme(theme: Theme): void {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  localStorage.setItem(STORAGE_KEY, theme);
}

export function applySavedThemeEarly(): void {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
}
