# Build: Quran memorisation and revision tracker

Build me a simple, calm, good-looking app that tracks my Quran memorisation and revision. My goal is to memorise the whole Quran. I open it once a day, see what to do, tick it off and close it. It is for one user: no accounts and no backend.

The app has three separate parts:

1. **Memorisation**: the new page I learn.
2. **Short-term revision**: pages I learned recently, revised daily for 14 days.
3. **Long-term revision**: everything older, revised one portion a day in a loop.

## How to work

- Read this whole file first. Then give me a short plan (data model, file structure, anything here that conflicts) and wait for my OK before writing code.
- Build in the phases at the end. After each phase, run the tests, commit and push, tell me in a few lines what to try, and stop until I say continue.
- Keep the code in a **private** GitHub repository. At the start of phase 1, create it with the GitHub CLI (`gh repo create --private`) and confirm it is private before the first push. If `gh` is missing or not signed in, tell me how to set it up and wait. Do not make the repository public unless I ask; I may publish it later, so keep the code and commit history clean enough to share. Never commit passwords, keys or my exported backup files; cover these in `.gitignore`.
- If a small detail is missing, choose the simplest option and tell me. Ask only if the answer would change the data model or the daily behaviour.
- Do not add features I have not asked for.

## Help me understand the code

I want to be able to read, explain and change this code myself.

- Prefer clear, ordinary code over clever or compact code. Use descriptive names and small functions.
- Comment on why something is done, not what each line does.
- Keep a `GUIDE.md` in plain English: what each folder and main file does, and what happens step by step when I open the app and when I tick off a revision. Update it after each phase.
- At the end of each phase, name the 2 or 3 files most worth reading, in order, with a short explanation of each. Then suggest one small change I could make myself, without doing it for me.

## Tech

- React + TypeScript + Vite, as an installable web app (PWA) that works offline on phone and laptop.
- Store data on the device in IndexedDB (Dexie is fine). No server.
- Vitest for the scheduling logic.
- Keep other dependencies to a minimum.

## Quran data

Use the Al Quran Cloud API. Base URL: `https://api.alquran.cloud/v1`. OpenAPI spec: `https://api.alquran.cloud/v1/documentation/openapi/yaml`.

`GET /meta` has all the structure this app needs:

- `data.surahs.references`: 114 surahs with number, names and `numberOfAyahs`.
- `data.pages.references`: 604 entries, each only `{surah, ayah}`, the first ayah of that page. The page number is the array position + 1.
- `data.juzs.references`: 30 entries in the same format.

Fetch it once with a script, turn it into a small JSON file (page → juz, page → surahs, juz → pages, surah → pages), and commit that file. The app must not call the API for daily use.

Mapping rules:

- If a page contains ayahs from two juz, assign it to the juz that has most of its ayahs, so every page has exactly one juz.
- A surah's pages are all pages containing any of its ayahs, so two surahs can share a page.

Check the generated data against these known values:

| Item | Expected |
|---|---|
| Page 62 (3:92 to 3:100) | Juz 4 |
| Page 241 | Surah Yusuf, Juz 12 |
| Page 242 | Surah Yusuf, Juz 13 |
| Surah Yasin (36) | Pages 440 to 445 |
| Surah As-Saffat (37) | Pages 446 to 452 |
| Page 441 / Page 442 | Juz 22 / Juz 23 |

## Part 1: Memorisation

- When I open the app each day, it asks: **"Have you memorised a new page today?"**
  - **Yes**: record a page with today's date. Pre-fill the suggested page, but let me change it or add more than one.
  - **Not yet**: dismiss the question. I can still record a page later that day from the Today screen.
- Once I have answered, do not ask again that day.
- Always show the **page to memorise next**, with its surah and juz. By default this is the next unmemorised page after the last one I memorised. Let me set a different page, and choose whether I am moving forwards or backwards through the Quran.
- Not memorising on a given day is normal. Nothing breaks and nothing else changes.

## Part 2: Short-term revision

- A newly memorised page is revised daily for **14 days, starting the day after** I memorised it. After day 14 it moves to long-term revision automatically.
- Several pages can be in short-term revision at once. Each has its own 14 days. Show **all** of them each day, oldest first, with the starting point clear: "Start from page 241, up to page 242". Show each page's progress, such as "day 5 of 14".
- I can tick pages off one at a time or all at once.
- The 14 days are calendar days. A missed day is shown as missed in the history but does not extend the period.
- If no page is in short-term revision, show: **"There's nothing to revise (short-term) today."**

Worked example (use it as a test):

| Event or date | Short-term revision shown |
|---|---|
| 12 March: memorise page 241 | Nothing yet |
| 13 to 15 March (nothing memorised on the 13th or 14th; page 242 memorised on the 15th) | Page 241 |
| 16 to 26 March | Start from 241, up to 242 |
| 27 to 29 March (241 is now long-term) | Page 242 |
| 30 March (242 is now long-term) | "There's nothing to revise (short-term) today." |

## Part 3: Long-term revision

- Every page past its 14 days is in long-term revision.
- These pages are divided into **daily portions**. I revise one portion a day, in order from the start of the Quran to the end of what I have memorised. After the last portion, the next day starts again from the first.
- **Default portions**: one per juz, containing only the pages of that juz that are in long-term revision. For example, if I know juz 1 to 12, 11 pages of juz 23, and juz 27 to 30, that is 17 portions, and the juz 23 portion has 11 pages.
- Show today's portion (juz, surahs, page range), its place in the loop ("portion 5 of 17") and what comes next.
- The loop moves on **only when I mark a portion complete**. If I miss a day, the same portion is waiting the next day. After I complete today's portion, show it as done. The next one appears tomorrow.

**Custom portions**

- I can create, edit, reorder and delete portions, built from any mix of juz, surahs and pages. Example: one portion containing Surah Yasin and Surah As-Saffat.
- A page belongs to only one portion. When a custom portion takes pages, remove them from the default juz portions. When I delete it, they go back.
- If a custom portion includes pages that are not in long-term revision yet, tell me, and include each one automatically once it qualifies.
- I can swap **today's** portion for a different one. My place in the loop moves to the portion I swapped to, and the loop carries on from there. The saved order of portions does not change.
  - Example: portions are juz 1, 2, 3, 4, 5, 8, 9, 27, 28, 29, 30, then back to 1. If today is juz 4 and I swap to juz 28, the order I revise in is 1, 2, 3, 28, 29, 30, 1, 2, 3, 4, 5...
  - If I do not complete the swapped portion that day, it is still waiting the next day, like any other portion.
  - If I swap by mistake, I can swap back before completing it.
  - Portions skipped by a swap are not marked as missed. History records what I actually revised.
- Remember my place in the loop by the portion itself, not by its position number, so adding, removing or reordering portions never makes me lose my place.
- When a page moves into long-term revision, it joins the right portion automatically.

## Screens

1. **Today** (home): the date, the daily question, the page to memorise next, short-term revision and today's long-term portion. Memorisation, short-term and long-term are three clearly separate sections. Everything I need to do should be possible here in a few taps.
2. **Progress**: total pages out of 604 and a percentage, then the 30 juz. Opening a juz shows its pages, each marked not memorised, short-term or long-term, with the date memorised, the date short-term revision ended (or will end, if still in progress) and when it was last revised. Pages added in first-time setup may have no dates; show "not recorded" for those.
3. **History**: by date, what I memorised, what I revised short-term and long-term, what I missed, and which pages finished short-term revision that day. Filterable by juz. Tapping a page anywhere in History shows the same dates as in Progress. The short-term end date is the last of the 14 days: page 241, memorised on 12 March, shows 26 March.
4. **Portions**: the long-term loop in order, with the custom portion tools.
5. **Settings**: memorising direction, length of the short-term period, export and import of a backup file.

**First-time setup**: I have already memorised a lot. Let me select whole juz, surahs or page ranges and add them straight to long-term revision, without needing a date. Let me choose which portion the loop starts on. I must be able to add pages this way later as well.

**Manual editing**: for any date, I can add, change or remove a memorised page or a revision record. I can also put any page into short-term revision from a chosen date, for example an old page that has become weak, or take it out. Schedules must recalculate immediately. Ask for confirmation before deleting.

## Design

- Simple, calm and uncluttered. Design for a phone first, and make it work well on a laptop.
- Light and dark mode following the device, large tap targets, readable contrast.
- Show surah names in English and Arabic, with correct right-to-left text and a good Arabic font bundled with the app.
- No streak pressure, guilt messages or gamification.

## Built to be changed later

- Keep three layers separate: **Quran data**, **scheduling logic** (pure functions with no UI or database code; today's date is passed in) and **UI**.
- Save facts, not conclusions: store when pages were memorised or put into short-term revision, and what was revised when. Calculate whether a page is short-term or long-term from those facts, so editing the past always gives correct results.
- Put changeable rules, such as the 14 days, in one config file or in Settings. Never hardcode them in several places.
- Use versioned database migrations, so updates never lose my data. Include a version number in backup files and validate them on import.
- Store dates as local calendar dates (`YYYY-MM-DD`), not timestamps, so time zones and clock changes cannot shift a day. If the app is left open past midnight, it should move to the new day.
- Write a short `CLAUDE.md` with the commands, the structure and the rules above, so future sessions can make changes without rereading everything.

## Tests that must pass

- The Quran data table and the March example above.
- Nothing memorised for several days: everything else continues normally.
- The long-term loop returns to the start after the last portion, and a missed day does not skip a portion.
- The 17-portion example gives 17 portions, with 11 pages in juz 23.
- A Yasin + As-Saffat portion takes pages 440 to 452, and none of them remain in the juz 22 or juz 23 portions.
- Editing a past memorisation date recalculates that page's status.
- Adding or reordering portions mid-loop keeps my place.
- The swap example above: swapping juz 4 for juz 28 gives 1, 2, 3, 28, 29, 30, 1, 2, 3, 4, 5. An uncompleted swap is still waiting the next day, and swapping back restores juz 4.
- Export, clear, then import restores everything exactly.

## Phases

1. Project setup, Quran data file, scheduling logic and its tests. No real UI yet.
2. Database, first-time setup and the Today screen.
3. Progress, History and manual editing.
4. Portions screen and custom portions.
5. Design polish, offline install, backup, `CLAUDE.md`, and simple instructions for free hosting so I can install it on my phone. The host must work with a private repository on its free plan (GitHub Pages does not, so check an option such as Cloudflare Pages or Netlify). Ask me before deploying.

## Not now

Audio, Quran text display, notifications, accounts and syncing between devices. Do not build these, but do not make choices that would block them.
