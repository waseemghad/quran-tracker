# Quran Tracker: notes for future sessions

An offline-first PWA for Quran memorisation and revision. The app itself holds one person's records. No accounts; the
only backend is a tiny optional sync server on Cloudflare, which a few people can share. `PROMPT.md` is the full specification and `PROMPT-V2.md` what version 2
changes (it wins where they differ); `GUIDE.md` explains the code in plain English
(keep it updated when the structure changes).

## Commands

- `npm test`: Vitest, all logic, database and backup tests (must pass before committing)
- `npm run typecheck`: TypeScript
- `npm run dev`: local app at http://localhost:5173
- `npm run build`: production build into `dist/` (includes the service worker)
- Syncing locally: `npm run build`, then `npx wrangler pages dev dist --ip 127.0.0.1 --port 5180 --d1 DB=local-test
  --binding SYNC_CODE=<a made-up code>`. `localhost` and `127.0.0.1` keep separate data, so they act as two devices.
- `npm run build-quran-data`: regenerate `src/quran/quran-data.json` from the Al Quran Cloud API (rarely needed)

## Structure

- `src/quran/`: Quran data (generated JSON plus `quran.ts` accessors). Only `quran.ts` reads the JSON.
- `src/logic/`: pure scheduling functions. No React, no database, no clock: today's date is always passed in.
- `src/db/`: Dexie (IndexedDB) schema, `actions/` (one function per change), `records.ts` (the only place
  a single record is written or removed), `allRecords.ts` (merging or replacing everything), save files and backups.
- `src/ui/`: React screens and components. Tabs: Today, Progress, History, Portions, Settings.
  Styles are in `src/ui/styles/`; every colour is in `colours.css` and every animation in `motion.css`.
- `server/sync.ts`: the sync server (Pages Functions in `functions/api/`, D1 for storage). Tested against real SQLite
  through `server/fakeD1.ts`. Setup is in `HOSTING.md`.
- `src/config.ts`: changeable defaults (short-term days, direction). Never hardcode them elsewhere.

## Rules

- Keep the three layers separate: Quran data → logic → UI. The database only stores and loads.
- **Store facts, not conclusions.** Store memorisations (date or null), short-term add/remove events,
  revision records, custom portion selections, loop starts (setup or swap), daily answers,
  break day changes, and settings.
  Short-term/long-term status, due pages, "missed" and the loop's place are always calculated.
- **Everything is measured in parts of a page** (`src/logic/parts.ts`): page, start and end in twelfths. A whole
  page is 0 to 12, never a special case. A status belongs to a piece of a page, not to a page.
- Which parts can be chosen is decided in `src/logic/partChoices.ts`; every screen shows them with the one shared
  `PartPicker`.
- Portions are chosen by juz, part of a juz, surah or whole pages. The user does not want fractions of a page
  offered there (this replaces that part of `PROMPT-V2.md`), though the logic still handles them.
- A custom portion can't be given a page of which nothing is memorised, or one another custom portion holds (this replaces
  that part of `PROMPT.md`). Short-term pages are allowed and wait. What is already in a portion may stay.
- Portions go in page order unless the user changes it by hand. The names of a split juz ("Juz 27 (first portion)") and
  the order are worked out in `src/logic/portions.ts`, never stored.
- One colour per job: the classes `memorise` (purple), `short-term` (yellow) and `long-term` (brown) in `jobs.css` set
  `--job…` for everything inside; buttons, ticks and notes use it and fall back to green. The user chose this
  brighter yellow and darker brown, so the values in `colours.css` replace the table in `PROMPT-V2.md`. Text
  contrast stays at 4.5:1 or better, and a word always goes with a colour.
  One exception, by the user's choice: long-term in the Progress screen's juz bars is green, with no key for it.
- Titles are always clearly larger than the text under them: `--text-title` for a screen or panel, `--text-heading`
  for a section in it (`shared.css`). Only quiet labels such as "Next to memorise" are smaller than body text.
- Surah names are always shown with `SurahName`/`SurahNames`/`PortionSurahs` (tiles that never break inside), except in
  the list of surahs to tick, which the user wants in columns: number, English name over its pages, Arabic at the edge.
- Record ids are built from the fact (`src/logic/recordIds.ts`) so two devices make the same id; only custom
  portions have random ids. Every save goes through `saveRecord` and every delete through `removeRecord`,
  which stamp `updatedAt` and remember deletions.
- Two sets of records are only ever put together by `mergeRecords` (`src/logic/merge.ts`): record by record, newest
  change wins, and the result must not depend on which side is which. Overlapping memorisations are left as they are;
  `pageStatus.ts` settles them. Replacing everything goes through `replaceRecords`, whose `everything` deletion makes
  the other device follow.
- The server only stores rows and never merges: a push based on an old revision is refused and the device tries again.
  `src/db/cloud.ts` holds the whole exchange. A row the app does not understand is an error, never skipped, or it would
  be deleted from the cloud.
- Each person has one secret, `SYNC_CODE` or `SYNC_CODE_<NAME>`, and its name is the person (`whoseCode` in `server/sync.ts`).
  Every query in the server must name the person, taken from the code and never from the message. Keep the tests that prove it.
- Each person can store 10 MB (`MOST_BYTES` in `server/sync.ts`). The running total in `stored_sizes` counts only for the
  revision it names; never add up all rows on every push. Deletions must always get through, also when the storage is full.
- The sync code is checked before anything else. Never put it in a URL, a message body, a log, a save file, the
  repository or the chat; the user sets the secrets (`SYNC_CODE`) in Cloudflare without showing them. Preview and
  Production each have their own database and code. The service worker must never handle `/api/`.
- What belongs to one device (the save folder, the sync code) goes in `src/db/device.ts`, a separate database,
  so it can never be in a save file, a merge or a commit. Preview builds name their files `quran-tracker-test-…`.
- `src/logic/upgradeVersion1.ts` and its types describe data on real devices: never change them.
- Dates are local `YYYY-MM-DD` strings (`src/logic/dates.ts`), never timestamps. `recordedAt` timestamps
  only order records made on the same date.
- The loop's place is found from the latest completion (go to the next portion) or loop start (be at that
  portion), by portion id, never by position number. A swap is a loop start with `reason: 'swap'`;
  swapping back deletes it.
- Break days (`src/logic/breakDays.ts`) affect long-term revision only, and only what is shown and what counts as missed:
  `loop.ts` must never use them. Each change is a record with the date it starts from, so past days never change. They are a
  small extra, so keep their wording short and off screens that don't need it. `Facts.breakDays` is optional because
  version 1 data, which must not change, has none.
- Database changes: add a new `this.version(n)` block in `src/db/database.ts` (with `.upgrade()` if
  needed); never edit a released version. If the backup shape changes, raise `BACKUP_VERSION` in
  `src/db/backup.ts` and convert older files in `readData`.
- Prefer clear, ordinary code with descriptive names and small functions; comment the why.
- Don't add features that weren't asked for. Not now: audio, Quran text, notifications, accounts.
- Every push to `main` updates the live app, so never merge or push there until the user says so. Work on a branch: Cloudflare
  gives it a preview address with its own data.
- Database upgrades only go one way: an older version of the app shows an empty screen on newer records. Before releasing one,
  have the user save a backup on every device with the old version. `HOSTING.md` has the steps for going forward and back.
- The built-in browser cannot run service workers. Test offline use and updating between versions in a separate Chrome with a
  throwaway profile, never on the user's own data.
- The repository is private. Never commit secrets or backup files (`*.backup.json`, `quran-tracker-backup*.json`, `quran-tracker-save*.json`,
  `quran-tracker-test*.json`).
- Test in the browser on a separate port (`quran-tracker-test` in `.claude/launch.json`, port 5179) so the
  user's own data on port 5173 is never touched.
