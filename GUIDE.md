# Guide to the code

This explains, in plain English, how the app is put together.

**Status: version 2, finished.** `PROMPT.md` describes version 1, which is
tagged `v1.0`, and `PROMPT-V2.md` what version 2 changed:

- everything is measured in **parts of a page**, not only whole pages;
- each of the three jobs has a **colour**, and surah names are in tiles;
- a **save file**, and one way of **merging** two devices' records;
- **syncing** through a small server, so your devices stay the same by themselves;
- **break days**: weekdays without long-term revision.

`HOSTING.md` explains how to put it online, set up syncing, install it on your
phone, and move to a new version or back again.

## The three layers

The code is split into three layers that only talk in one direction:

1. **Quran data** (`src/quran/`): the fixed structure of the Quran: which
   juz and surahs are on each page. It never changes while the app runs.
2. **Scheduling logic** (`src/logic/`): pure functions. You give them the
   stored facts and a date; they tell you what is due. They never read the
   clock, the database or the screen, which is what makes them easy to test.
3. **UI** (`src/ui/`): React screens that load the facts, call the logic
   with today's date, and show the result.

Between the logic and the UI sits the **database** (`src/db/`): it saves
facts on the device and hands them to the screens.

Beside the app is a very small **server** (`server/`, started by `functions/`).
It runs on Cloudflare, not on your device, and is only used for syncing.

## Folders and main files

| Path | What it does |
|---|---|
| `PROMPT.md`, `PROMPT-V2.md` | The full specification of the app, and what version 2 changes. |
| `scripts/build-quran-data.ts` | Run once with `npm run build-quran-data`. Fetches `/meta` from the Al Quran Cloud API and writes `src/quran/quran-data.json`. The app itself never calls the API. |
| `src/quran/quran-data.json` | Generated, committed. For each page: its juz, its surahs and its first and last ayah. For each surah and juz: its pages. |
| `src/quran/quran.ts` | The only way the rest of the code reads that JSON: `getPage`, `juzOfPage`, `pagesOfSurah`, `pagesOfJuz` and so on. |
| `src/config.ts` | Rules that may change, such as the 14 days. Change them here only. |
| `src/logic/dates.ts` | Dates as plain `YYYY-MM-DD` strings, plus `addDays` and `daysBetween`. |
| `src/logic/types.ts` | The **facts** the app stores. Read this first to understand the data. |
| `src/logic/parts.ts` | **Parts of a page**: joining them, finding what two lists share, taking one list from another. |
| `src/logic/recordIds.ts` | Builds each record's id from the fact it records. |
| `src/logic/pageStatus.ts` | Cuts each page into pieces with the same facts, and says whether each is not memorised, short-term or long-term on a date. |
| `src/logic/shortTerm.ts` | What is due for short-term revision on a date, one row per page, and the "Start from page 241, up to page 242" line. |
| `src/logic/portions.ts` | Splits what is in long-term revision into portions: one per juz, minus anything taken by custom portions. |
| `src/logic/loop.ts` | Which portion is due today, its place ("5 of 17") and what comes next. |
| `src/logic/breakDays.ts` | Whether a date is a break day, and the next day that isn't. |
| `src/logic/nextPage.ts` | What to memorise next: the rest of a page already started, or the next page. |
| `src/logic/today.ts` | `buildTodayView`: everything the Today screen shows, in one object. |
| `src/logic/partChoices.ts` | Which buttons to offer when you say how much of a page: whole, half, third, or the rest. |
| `src/logic/juzParts.ts` | Quarters, halves and three quarters of a juz, always in whole pages. |
| `src/logic/pageRanges.ts` | Ranges that can start and end partway through a page, such as page 440 to the first half of 446. |
| `src/logic/format.ts` | Small text helpers such as "Pages 1–3, 7", "Page 241 (first half)" and "241½". |
| `src/logic/merge.ts` | Puts two sets of records together, and works out what to store when everything is replaced. Used for both the save file and the cloud. |
| `src/logic/cloudRows.ts` | Turns records into rows for the cloud and back, and works out which rows differ. |
| `src/logic/cloudMessages.ts` | What the app and the server say to each other. |
| `src/logic/timestamps.ts` | The moments records were changed, which decide what is newest. |
| `src/logic/settings.ts` | The settings' defaults, and putting saved changes on top of them. |
| `src/logic/upgradeVersion1.ts` | Converts version 1 data to version 2, for both the database and old backup files. |
| `src/logic/progress.ts` | Pages memorised overall and per juz. |
| `src/logic/pageDetails.ts` | A page's status and dates (memorised, short-term end, last revised), shown the same way everywhere. A page learned in parts has a section for each. |
| `src/logic/statusRuns.ts` | Gathers neighbouring pages with the same status, so a juz's page list names each status once. |
| `src/logic/history.ts` | What happened on each day, including what was **missed**, worked out rather than stored. |
| `src/db/database.ts` | The IndexedDB tables (through Dexie) and the **versioned schema**. Read the comment at the top before changing it. |
| `src/db/actions/` | Every change the app can make, one function each, grouped by area: `memorisation.ts`, `shortTerm.ts`, `longTerm.ts`, `portions.ts`, `breakDays.ts`. |
| `src/db/records.ts` | The only two ways a record changes: saved or removed. Stamps every change with its time and remembers every deletion. |
| `src/db/allRecords.ts` | Everything at once: read it, merge other data into it, or replace it. |
| `src/db/saveFolder.ts` | The save file in a chosen folder: merges in what is there, keeps the save before, writes the new one. |
| `src/db/cloud.ts` | Syncing: fetch what is new, merge it, send what is new here. |
| `src/db/device.ts` | What belongs to this device only, such as the chosen folder and the sync code. A separate database, so it can never end up in a save file. |
| `src/db/loadAll.ts` | Reads every table at once for the screens. |
| `src/db/settings.ts` | Loading and saving settings. |
| `src/main.tsx` | Starts React. |
| `src/ui/App.tsx` | Chooses which screen to show. |
| `src/ui/useToday.ts` | Today's date, which moves on by itself after midnight. |
| `src/ui/useStoredData.ts` | Watches the database and re-renders whenever it changes. |
| `src/ui/screens/TodayScreen.tsx` | The home screen: three separate sections. |
| `src/ui/screens/SetupScreen.tsx` | Adding pages you already know, then choosing where the loop starts. |
| `src/ui/screens/ProgressScreen.tsx` | The total, the 30 juz, and each juz's pages with their dates. |
| `src/ui/screens/HistoryScreen.tsx` | Days, newest first, filterable by juz, 30 days at a time. |
| `src/ui/components/PartPicker.tsx` | The buttons for choosing part of a page. The same component is used everywhere a part is chosen. |
| `src/ui/components/PageRangeForm.tsx` | Adding a page or a range of pages, in setup and custom portions. `JuzPicker.tsx` beside it chooses juz, whole or in part. |
| `src/ui/components/PageSheet.tsx` | A page's details, opened by tapping a page in Progress or History. It puts together `PageDates.tsx` (the dates), `MemorisationEditor.tsx` (change the memorised date) and `ShortTermEditor.tsx` (put it back into short-term). |
| `src/ui/components/DayEditor.tsx` | Editing everything recorded on one date. |
| `src/ui/openPage.ts` | Lets any page number open its details without passing callbacks through every component. |
| `src/ui/components/BottomNav.tsx` | The tabs at the bottom. |
| `src/ui/screens/PortionsScreen.tsx` | The loop in order. "Change order" shows the arrows; custom portions are edited and deleted in the editor. |
| `src/ui/screens/PortionEditor.tsx` | Creating or editing a custom portion, with what it takes from the juz portions and which pages are still waiting. |
| `src/ui/screens/BreakDaysScreen.tsx` | Choosing break days, opened from Portions. |
| `src/ui/components/SelectionPicker.tsx` | Choosing juz, surahs and page ranges; shared by setup and the portion editor. |
| `src/ui/components/PortionRow.tsx` | One portion in that list. |
| `src/ui/components/SurahNames.tsx` | A surah's name in its tile, English and Arabic. Used everywhere a surah is named. `PortionSurahs.tsx` beside it shortens the list when there are many. |
| `src/ui/components/JobCard.tsx` | The coloured card around each section of Today. A finished one shrinks to a line. |
| `src/ui/components/StatusRunList.tsx` | Pages joined by a coloured line on a juz's page. `PageRow.tsx` draws each page. |
| `src/ui/components/Icons.tsx` | The drawings above the tab names. |
| `src/ui/displayDate.ts` | Dates as words: "Tuesday 15 December 2026", or "15 Dec" where space is short. |
| `src/ui/screens/SettingsScreen.tsx` | The list of settings. Each card is its own file in `src/ui/components/settings/`. |
| `src/ui/useSaveProgress.ts` | "Save locally": picks between the folder and handing over a file, and merges in the folder's file when the app opens. |
| `src/ui/useCloudSync.ts` | When to sync, and the status in words. `oneAtATime.ts` beside it makes sure two syncs never overlap. |
| `src/ui/components/settings/SyncSettings.tsx` | Connecting a device, with a backup and a comparison before the first merge. |
| `src/ui/giveFile.ts` | Hands over a file with the share sheet, or as a download. |
| `src/ui/components/settings/LoadSaveFile.tsx` | "Load a save file", and the question whether to merge or replace. |
| `src/ui/theme.ts` | Applies light, dark or the device's setting (Settings → Appearance). |
| `src/db/backup.ts` | Save files and backups, which are the same kind of file: create, read, restore. Has its own version number. |
| `src/db/backupChecks.ts` | Checks every record in a backup file before it is used. |
| `src/db/fixtures/` | Made-up version 1 data, and what version 1 showed for it. The upgrade tests compare against these. |
| `server/sync.ts` | The server: checks whose sync code it is, stores that person's rows, hands out what changed. |
| `server/fakeD1.ts` | A stand-in for Cloudflare's database, using real SQLite, so the server can be tested here. `cloudflare.ts` beside it describes the few parts of Cloudflare the server uses. |
| `functions/api/` | Tells Cloudflare which addresses run the server: `/api/pull` and `/api/push`. |
| `public/_routes.json` | Keeps the server to `/api/`, so opening the app never uses up the free requests. |
| `src/assets/fonts/` | Amiri, the bundled Arabic font, with its licence. |
| `public/` | App icons (drawn by `scripts/make-icons.py`). |
| `vite.config.ts` | Build settings, including the offline/install setup (service worker and manifest). |
| `CLAUDE.md` | Short notes for future AI-assisted sessions: commands, structure, rules. |
| `HOSTING.md` | Free hosting, setting up syncing, and installing on your phone. |
| `src/ui/components/` | The pieces of the screens: the three Today sections, the form for recording pages, and page and surah labels. |
| `src/ui/styles/` | All styling. `colours.css` holds every colour, `jobs.css` gives the three jobs theirs, `shared.css` and `controls.css` hold what every screen uses, `motion.css` every movement, then one file per area. `index.css` lists them in order. |
| `src/**/*.test.ts` | Tests, run with `npm test`. `testHelpers.ts` has small builders the tests share. |

## Key ideas

**Facts, not conclusions.** The app stores only what happened: "page 241
memorised on 12 March", "juz 4 revised on 3 April", "loop swapped to juz 28
on 4 April". It never stores "page 241 is long-term". That is worked out each
time from the facts and today's date, so fixing a wrong date in the past
automatically fixes everything that depends on it.

**Parts of a page.** Everything is measured in parts: a page number, a start
and an end, counted in twelfths from the top of the page. Twelfths let halves
(6), thirds (4) and quarters (3) all be whole numbers. The first half of page
241 is `{ page: 241, start: 0, end: 6 }`, and a whole page is simply 0 to 12, so
the code never needs a special case for it. Almost everything is done with
three small functions in `parts.ts`: `joinParts`, `overlapOf` and
`subtractParts`. For example, "what is left in juz 12 after a custom portion
took the first ¾ of page 241" is one call to `subtractParts`.

**Choosing a part.** `choicesWithin` in `partChoices.ts` is given the parts of
a page you have not learned yet and returns the buttons to show. For a new page
that is Whole page, Half and Third. After the first third it is Rest of the
page and Third: there is no Half, because the next half would skip a bit.
`PartPicker` only draws the buttons it is given, so the rules stay in one place
that can be tested.

**A colour for each job.** Memorising is purple, short-term yellow and
long-term brown, on every screen. `colours.css` sets the colours. Giving any
element the class `memorise`, `short-term` or `long-term` (in `jobs.css`) sets
`--job` and its companions for everything inside it. A main button is written
once, as "the job's colour, or green if there is none", so the same button is
purple inside a memorising section and green everywhere else.

**The line on a juz's page.** `statusRuns` turns a list of pages into runs, such
as "long-term 242 to 244, short-term 245 to 249". `StatusRunList` draws one
line for each run and names its status once. The name follows as you
scroll, using CSS's `position: sticky`. A page whose halves have different
statuses appears in both runs.

**Pieces.** Two halves of a page can have different dates, so a status belongs
to a piece of a page, not to the page. `piecesOf` in `pageStatus.ts` cuts each
page wherever a record starts or ends. Each piece then has one memorised date
and one status, and pieces that turn out the same are joined again for display.

**Short-term periods.** Something memorised on day D is revised on days D+1 to
D+14 (`shortTermPeriods` in `pageStatus.ts`). A manual "add" starts a new
period on its own date; a manual "remove" cuts short any period running on
that date. When no period is running, what is memorised is long-term.

**Ids made from facts.** A tick for page 241 on 13 March has the id
`short-term|2026-03-13|241:0-12`. Two devices that both tick it make the same
id, so after syncing they are one record, not two. Each record also
has `updatedAt`, and the `deletions` table remembers what was removed. Custom
portions are the one exception: each is something new, so it gets a random id.

**Portions.** Each juz is a default portion holding only its long-term pages.
A custom portion is saved as a *selection* (some juz, surahs and pages), not
a fixed list, so pages that later become long-term join it automatically.
Anything a custom portion holds is removed from the juz portions.

**Custom portions in practice.** Saving a portion stores its name and
selection, nothing else. The next time anything is shown, `buildAllPortions`
gives its pages to it first and builds the juz portions from what is left,
so its pages leave Juz 22 and 23 at once; deleting it gives them back the
same way. A page of which nothing is memorised can't be put in a portion
(`pagesNotMemorised`), and neither can one that another custom portion holds.
Pages still in short-term revision can, and join in once they are long-term.
A new portion that is exactly one juz is already there, so saving it does nothing.

**A split juz.** When a juz is shared between portions, `nameSplitJuzs` numbers
them by where they begin: "Juz 27 (first portion)" and "Juz 27 (second
portion)". A name you typed is kept: "For Fridays (Juz 27, second portion)".
This is worked out each time and never stored, so the names go back when a
portion is deleted. A portion with pages from several juz is not numbered.

**Page order.** Portions go by the first page being revised. A new portion, or
one whose pages were changed, is not in the saved order, so it is shown just
before the first portion that starts after it in the Quran.

**Reordering.** The saved order lists every portion id, including empty juz
that are hidden. Moving a portion takes it out of that list and puts it
just before (or after) the neighbour you can see, so nothing else moves.
"Put in page order" saves the default order again, without custom portions in
it, so they all go back to where their pages are.

**Save files and backups.** Both are the same file: every table plus
`backupVersion`. The save file always has the same name, so each save takes the
place of the last; a backup has the date in its name. When one is loaded,
`parseBackup` checks the file is ours, is not from a newer version, and that
every record looks right (valid pages, dates and kinds) before anything is
changed, so a wrong file can't damage your data. A newer app can still read
older files: `readData` checks the file as the version that wrote it, then
converts it.

**Merging.** `mergeRecords` takes two sets of records and goes through them id by
id. If only one side has a record, it is kept. If both do, the one changed last
wins. A deletion counts as a change, so something you delete on the phone stays
deleted when the laptop still has it. Because ids are built from the facts, the
same tick on both devices is simply the same record. Merging again, or the other
way round, gives the same result; the tests check this with thousands of made-up
devices.

Two records can be equally new, because version 1 did not note when you corrected
a date. Then the side that was used most recently is believed.

**Replacing.** "Replace everything" stores the records from the file as the newest
change of all, plus one special deletion called `everything`: "all that was
recorded before this moment is gone". When the other device merges, it follows,
even for records this device never knew about. Without that marker, they would
all come back. A backup is always saved first.

**Save locally.** In Chrome on a Mac, the browser can remember a folder. The
button reads the file already there, merges it in (the other device may have saved
it), keeps it as `quran-tracker-save-previous.json`, and writes the new
`quran-tracker-save.json`. When the app opens, it merges in the file from the
folder too, if Chrome still allows it without asking. An iPhone can't open
folders, so there the button opens the share sheet with the file. The test app
calls its files `quran-tracker-test-…`, so its data can never be merged into yours.

**Syncing.** The device's own records always come first: a tick is saved here at
once, and the cloud catches up a second later. A sync is four steps:

1. *Pull:* ask the server for the rows that changed since last time.
2. *Merge* them in with `mergeRecords`, the same function the save file uses.
3. *Compare:* `changesToSend` finds the rows that differ from the cloud's.
4. *Push* those rows.

To know what changed, each device remembers what the cloud held when it last looked
(the `cloudCopy` in `device.ts`). The server gives every accepted push the next
**revision** number and marks the rows with it, so "what is new since revision 12?"
is easy to answer.

The server never merges. If the iPhone and the Mac push at the same moment, the
second one's push is based on an old revision, so the server saves nothing and says
so. That device pulls again, merges, and pushes again. So there is only one set of
merging rules, in one place.

It syncs when the app opens, comes into view or gets its connection back, and
shortly after each change. While there is no connection nothing is lost: the
differences are simply still there the next time.

**One database, several people.** Each person has a code of their own, kept in
Cloudflare as a secret named `SYNC_CODE` or, for example, `SYNC_CODE_AHMED`. `whoseCode`
in `server/sync.ts` finds which secret the code matches, and that name is the person.
Every row is stored with its person, and every query asks for one person's rows only.
Each person also has their own store name and revision number, so to the app it looks
like a database of its own. The app never says who it is: only the code decides.

**The storage limit.** Each person can store 10 MB (`MOST_BYTES` in `server/sync.ts`). Adding
up all their rows for every push would use up Cloudflare's free plan, so the server keeps
a running total in the table `stored_sizes` and only looks at the rows a push touches. The
total notes which revision it belongs to. If that is not the current one, everything is
added up again once. A push that makes the total smaller is always accepted. So is one that
only deletes, up to twice the limit, because the note that a record was deleted can be a
little bigger than the record. When the app hears that the storage is full, it tries once
more with the deletions first (`deletionsFirst` in `cloudRows.ts`), as they may make room.

**The sync code.** The server compares the code with Cloudflare's secrets before it
does anything else. The app sends it in a header, never in an address, and keeps it
in the device-only database, so it can't end up in a save file. The test app and the
real app give the server different names, and a database only ever answers the first
name it heard, so test data can't reach the real database by mistake.

**Following a replacement.** When the other device replaced everything, this one
follows by itself. It first keeps a copy of what it had, which Settings → Sync offers
to save as a file.

**Upgrading from version 1.** The first time version 2 opens on a device,
Dexie sees a version 1 database and runs `convertVersion1Tables` in
`database.ts`. It reads every table, passes them to `upgradeVersion1`, and
writes the result back. This all happens in one step: if anything failed, the
browser would undo it and leave the version 1 data untouched. It only goes one
way: version 1 cannot read the new records and shows an empty screen, which is why
going back needs a version 1 backup (see `HOSTING.md`).

**Offline.** `vite-plugin-pwa` writes a service worker when you build. It
keeps a copy of every file on the device, so the app opens without a
connection. After a new version is deployed, the next opening still shows the old
one while the new files are fetched, and the opening after that shows the new one.
Your data is in IndexedDB, which the service worker never touches, and it leaves
everything under `/api/` alone, so syncing always reaches the real server.

**The loop's place.** The app never stores "you are on portion 5". It looks
for the most recent of these facts:
- a completed portion: the loop is at the **next** portion;
- a starting portion chosen in setup, or a **swap**: the loop is **at** that portion.

Because these facts name the portion by its id, adding, deleting or
reordering portions can't lose the place. Swapping back before completing
just deletes the swap fact.

**Missed days.** Nothing is stored as "missed". History looks at each past
day: if a page was in its short-term days but has no revision that day, it
was missed; if something was in long-term revision but no portion was
completed, long-term was missed. Days before the first record in the app,
and today itself, never count as missed. A swap never causes a "missed".

**Break days.** Weekdays without long-term revision, chosen from Portions. Each change
is saved with the date it starts from: "from 4 January, Friday". `isBreakDay` finds the
latest change on or before a date, so changing your break days never changes the
past. The loop knows nothing about them. It simply waits for the next portion
to be completed, as it does after a missed day. Only the words differ: Today says
when the next portion is due, and History says "Break day" instead of "Missed".

**Editing the past.** Every edit (changing a memorised date, removing a
revision, putting a page back into short-term) changes one stored fact.
Because everything else is calculated, Today, Progress and History all
update immediately. Deleting always asks first.

## What happens when you open the app

1. `main.tsx` starts React and shows `App`.
2. `useToday` reads today's date from the device clock, as `YYYY-MM-DD`.
   It checks again every 30 seconds and whenever the app comes back into
   view, so the day changes at midnight without a reload.
3. `useStoredData` reads every table (`loadAll`) and keeps watching them.
   The first time, Dexie creates the database (or upgrades it if the app has
   a newer schema version).
4. `TodayScreen` calls `buildTodayView(today, facts, settings, …)`, which
   uses the logic layer to work out:
   - whether to ask "Have you memorised anything new today?" (only if there is
     no answer saved for today);
   - the next page to memorise;
   - the short-term pages due today, oldest first;
   - today's long-term portion, its place in the loop and the next one.
5. The three sections show those results.

## What happens when you tick off a revision

**A short-term page:** ticking the box calls `setShortTermRevised(today, parts, true)`
with every part of the page due today. It saves one fact for each: "page 241
revised short-term on this date". Dexie tells `useStoredData` the table
changed, everything is re-read, `buildTodayView` runs again and the page now
shows as ticked. Unticking deletes that fact, and remembers it was deleted.

When every page is ticked the section shrinks to one line, which `JobCard`
opens again when you tap it, so a mistake can still be unticked.

**The long-term portion:** "Mark complete" calls `completeLongTermPortion`,
which saves "juz 4 (these parts) completed on this date, moving the loop".
The loop logic now finds this completion as its most recent fact, so today
shows the portion as done and tomorrow shows the next one.

**A swap:** "Swap portion" saves "from today the loop is at juz 28".
That becomes the most recent fact, so juz 28 is due and the loop carries on
after it. "Swap back" deletes that fact, so the loop is where it was.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies (once). |
| `npm test` | Run all tests once. |
| `npm run test:watch` | Re-run tests as you edit. |
| `npm run typecheck` | Check the TypeScript types. |
| `npm run dev` | Start the app locally at http://localhost:5173. |
| `npm run build-quran-data` | Rebuild the Quran data file from the API. |
