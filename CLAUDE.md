# Quran Tracker: notes for future sessions

A one-user, offline PWA for Quran memorisation and revision. No backend, no
accounts. `PROMPT.md` is the full specification; `GUIDE.md` explains the code
in plain English (keep it updated when the structure changes).

## Commands

- `npm test`: Vitest, all logic, database and backup tests (must pass before committing)
- `npm run typecheck`: TypeScript
- `npm run dev`: local app at http://localhost:5173
- `npm run build`: production build into `dist/` (includes the service worker)
- `npm run build-quran-data`: regenerate `src/quran/quran-data.json` from the Al Quran Cloud API (rarely needed)

## Structure

- `src/quran/`: Quran data (generated JSON plus `quran.ts` accessors). Only `quran.ts` reads the JSON.
- `src/logic/`: pure scheduling functions. No React, no database, no clock: today's date is always passed in.
- `src/db/`: Dexie (IndexedDB) schema, actions (one function per change), backup export/import.
- `src/ui/`: React screens and components. Tabs: Today, Progress, History, Portions, Settings.
- `src/config.ts`: changeable defaults (short-term days, direction). Never hardcode them elsewhere.

## Rules

- Keep the three layers separate: Quran data → logic → UI. The database only stores and loads.
- **Store facts, not conclusions.** Store memorisations (date or null), short-term add/remove events,
  revision records, custom portion selections, loop starts (setup or swap), daily answers, and settings.
  Short-term/long-term status, due pages, "missed" and the loop's place are always calculated.
- Dates are local `YYYY-MM-DD` strings (`src/logic/dates.ts`), never timestamps. `recordedAt` timestamps
  only order records made on the same date.
- The loop's place is found from the latest completion (go to the next portion) or loop start (be at that
  portion), by portion id, never by position number. A swap is a loop start with `reason: 'swap'`;
  swapping back deletes it.
- Database changes: add a new `this.version(n)` block in `src/db/database.ts` (with `.upgrade()` if
  needed); never edit a released version. If the backup shape changes, raise `BACKUP_VERSION` in
  `src/db/backup.ts` and convert older files in `upgradeBackup`.
- Prefer clear, ordinary code with descriptive names and small functions; comment the why.
- Don't add features that weren't asked for. Not now: audio, Quran text, notifications, accounts, sync.
- The repository is private. Never commit secrets or backup files (`*.backup.json`, `quran-tracker-backup*.json`).
- Test in the browser on a separate port (`quran-tracker-test` in `.claude/launch.json`, port 5179) so the
  user's own data on port 5173 is never touched.
