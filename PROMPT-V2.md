# Version 2: Quran memorisation and revision tracker

Version 1 is live and I am happy with it. Version 2 makes it better at the same three jobs: **memorisation**, **short-term revision** and **long-term revision**. It adds part pages, syncing between my iPhone and MacBook, a colour for each job, and a sleeker look.

`PROMPT.md` still applies, including the "Help me understand the code" section. Where the two files disagree, this one wins. Anything not mentioned here must keep working exactly as it does now, including how swapping a portion moves the loop.

## How to work

- Read this file, `CLAUDE.md`, `PROMPT.md`, `GUIDE.md` and the code first. Then give me a short plan: the new data model, the migration, how sync will work, and anything you would do differently. Wait for my OK before writing code.
- Tag the current `main` as `v1.0`, then do all the work on a branch called `version-2`. Do not merge or push to `main` until I say so: every push to `main` updates the live app.
- Pushing the branch should give a Cloudflare Pages preview address. Give me that link after each phase. The preview has its own separate data, so I can test it without touching my real records.
- Work in the phases at the end. After each one: run the tests, commit, push, tell me in a few lines what to try, and stop until I say continue.
- Where I leave something to you, choose the simplest option that works well and tell me what you chose. Ask only if it changes the data model or what I do each day.

## Rebuild or not

Do not rewrite the app from scratch. The three layers, the "store facts, not conclusions" rule and the tests are good, so keep them. Restructure where version 2 needs it:

- The logic assumes a page is either memorised or not. Change this everywhere to work with **parts of a page**, rather than adding special cases on top.
- Split `src/ui/styles.css` (about 775 lines) into a small shared file and one file per area. Put all colours in one place.
- If you find other parts worth restructuring, list them in the plan with a reason for each.

## 1. Part pages

### The model

- Store a part as a page plus a start and an end, measured in **twelfths of a page**. Halves, thirds and quarters all fit exactly: a half is 6, a third is 4, a quarter is 3. A whole page is 0 to 12.
- Use the same part type for memorisations, short-term changes, revision records, portion selections and loop starts.
- Parts of a page can never overlap in what I have memorised. Two parts that touch and have the same dates are shown as one.
- Use plain labels: "Page 241 (first half)", "Page 242 (last two thirds)", "Page 245 (first ¾)". A whole page is just "Page 241". No ayah numbers or line counts are needed.

### Memorising

- When I record a page, show **Whole page** (already chosen), **Half** and **Third**.
- Fill in the next part I have not learned, starting from the top of the page, and let me change it. Only offer parts that fit in what is left, plus "Rest of the page".
- If I have learned part of a page, the next thing to memorise is the rest of that page. This is also true when I move backwards through the Quran: the pages go backwards, but each page is still learned from top to bottom.
- The daily question becomes "Have you memorised anything new today?"

### Short-term revision

- Each part has its own 14 days, starting the day after I memorised it.
- On Today, show **one row per page** with one tick that covers every part of it due that day. If the parts are on different days, show both, such as "first half: day 9, second half: day 7".
- History records which parts I revised or missed.

Worked example (use it as a test):

| Date | What happens |
|---|---|
| 12 March | Memorise page 241 (first half). Next to memorise: page 241 (second half) |
| 14 March | Memorise page 241 (second half). Next to memorise: page 242 |
| 15 March | Memorise page 242 (first third). Next to memorise: page 242 (last two thirds) |

| Dates | Short-term revision shown |
|---|---|
| 13 to 14 March | Page 241 (first half) |
| 15 March | Page 241 |
| 16 to 26 March | Page 241, page 242 (first third) |
| 27 to 28 March | Page 241 (second half), page 242 (first third) |
| 29 March | Page 242 (first third) |
| 30 March | "There's nothing to revise (short-term) today." |

From 27 March, page 241 (first half) is in long-term revision.

### Long-term portions

- When I choose pages for a custom portion, let the range **start and end partway through a page**. Example: from page 440 to the first half of page 446.
- For a single page, give quick choices: **¼, ½, ¾ and whole**, counted from the top or from the bottom of the page.
- Each part belongs to only one portion. If a portion takes the first ¾ of page 241, the last ¼ stays in the juz 12 portion.
- If a portion includes a part I have not finished learning, revise what is ready now, and let the rest join automatically once it qualifies.

### Progress

Count part pages in all totals, such as "241½ of 604 pages". Pages 241 and 242 in the example above count as 1⅓ pages on 15 March.

## 2. Syncing and the save file

I want the same progress on my iPhone and MacBook without thinking about it, and a save file I control.

A web app on an iPhone cannot open or write to an iCloud folder by itself, so a file alone cannot sync automatically. Use cloud sync for everyday use, with the save file for backups, for sharing, and for when the cloud is not available.

### One merge for both

Write one function that merges two sets of data, and use it for both the cloud and the file. Keep it in the logic layer with its own tests.

- Merge record by record: the newest change wins. Never replace all of one device's data with the other's.
- Remember deletions, so something I delete on one device does not come back from the other.
- The same fact recorded on both devices must become one record, not two. For example, both devices ticking page 241 on the same day, or both marking juz 4 complete. Building record ids from the fact itself, instead of using random ids, is one way to do this.

### Cloud sync

- Use what already hosts the app: a small Cloudflare Pages Function with a D1 database, on the free plan. Store records as rows, not as one growing file, because a D1 row is limited to 2 MB. Check the current free limits before you build.
- Sync when the app opens, when it comes back into view, and shortly after a change. The device's own copy always comes first: the app opens instantly, works fully offline, and catches up later.
- No accounts. Protect it with one long random **sync code**, stored as a Cloudflare secret. I enter it once on each device in Settings. Without the right code, the server must not read or save anything.
- Give me the steps to create the code and set the secret myself. Never ask me to paste it into this chat, and never commit it, log it, or put it in a web address or the save file.
- The preview must use a separate test database and its own code, so testing can never touch my real data.
- The offline service worker must not cache the sync requests.
- The first time I connect a device that already has data, save a backup file first. Then show me how much is on each side before merging.
- Show a small, quiet status: "Synced", "Saved on this device, will sync later", or a clear reason if something is wrong.

### Several people, one database

Added in phase 6.

- A few people I know can sync through my one database, each with a code of their own: a secret named `SYNC_CODE` for me, and `SYNC_CODE_` and a name for anyone else.
- The code alone decides whose records are used. One person can never see, change or merge into another's.
- Changing someone's code keeps their records. The same code given to two people is refused.
- Still no accounts, and the app still holds one person's records on each device.

### Save file and "Save locally"

- Put a simple **Save locally** button on Today and in Settings. It writes one file, `quran-tracker-save.json`, and also syncs with the cloud if it can.
- **On the Mac in Chrome:** I choose my iCloud `BACKUP` folder once. After that the button writes straight to the file there, keeping the previous save as a second file. When the app opens, it also merges in the file from that folder if the browser still allows access.
- **On the iPhone, and in browsers that cannot open folders:** the button opens the share sheet so I can choose Save to Files. If sharing a file is not supported, download it instead.
- **Load a save file:** works in any browser, by choosing the file. If the app is empty, load it straight away. If it has data, ask whether to **merge** or **replace**, and save a backup before replacing. After a replace, my other device should follow it and not bring the old data back.
- Someone else must be able to open the file in their own browser and see everything correctly, without getting access to my sync.
- Version 1 backup files must still load.

## 3. Colours

One colour for each job, used the same way on every screen:

| Job | Colour | Light: fill / text / soft background | Dark: fill / text / soft background |
|---|---|---|---|
| Memorisation | Purple | `#6b4fa0` / `#6b4fa0` / `#f0ebf8` | `#a78bdc` / `#c3aef0` / `#2a2538` |
| Short-term | Amber | `#d9952b` / `#875300` / `#fcf1dc` | `#e9b44c` / `#f0c36b` / `#33290f` |
| Long-term | Brown | `#7b4f33` / `#7b4f33` / `#f3e9e1` | `#a9764f` / `#d3a684` / `#30251d` |

The text colours are readable on the cards and on their soft backgrounds. You can adjust them slightly, but keep the contrast at 4.5:1 or better, and keep amber and brown easy to tell apart.

- **Green stays the app's own colour** for navigation, links and general buttons. Long-term revision currently uses that green, so give it its own brown.
- **Today:** each of the three sections has its colour on the heading, a thin edge, the ticks and the main button.
- **Progress:** use the colours in the juz bars and on each page's edge. Also colour each line lightly: "Memorised" purple, "Short-term ended" amber, long-term brown.
- **History and Portions:** use the same colours for labels and chips. The "Memorising" highlight in Portions is yellow now, so make it purple.
- Keep it light: mostly edges, labels and soft backgrounds, not large blocks of strong colour. Always keep a word next to the colour, so nothing depends on colour alone.

## 4. Surah names

English and Arabic names run together at the moment, and an Arabic name can split across two lines.

- Put each surah in its own **faint tile** with slightly rounded corners: English on the left, Arabic on the right, with a clear gap.
- A tile never breaks inside. If there is no room, the whole tile moves to the next line.
- The tiles replace the "·" between surahs. Use a faint neutral background that works on every card, in light and dark.
- Use one shared component everywhere, and check it with the longest names on a small iPhone screen.

## 5. Sleeker, but the same app

Keep the calm feel: the warm paper background, the green, the Amiri font, the large tap targets. Improve what is there instead of redesigning it.

- **Today should fit on as little scrolling as possible.** Tighten spacing, put "Portion 4 of 15" and "Next: Juz 5" on one line, and make finished sections shrink to one line that I can open again.
- **Pages in a juz** take four lines each now. Show the page, its status and the most useful date on one or two lines, with everything else when I tap it.
- **Portions:** make the rows more compact, and make reordering less prominent than the portion itself.
- **Navigation:** add simple icons above the tab names.
- Use one consistent set of spacing, corner sizes and text sizes. Add small, quick transitions for ticking and opening, and respect the device's reduced motion setting.
- You may add one subtle touch that suits the theme, such as a very faint geometric pattern behind the date. Leave it out if it distracts.
- No streaks, guilt messages, badges or celebrations.

Before changing any screens, show me screenshots of the new Today and one juz page, in light and dark, at iPhone size. Wait for my OK.

## 6. Break days

Added between phases 5 and 6.

- A "Break days" button on Portions, next to "Change order", opens a page where I choose which weekdays are **break days**, such as every Sunday, in one column. None are chosen by default, and never all seven.
- They affect long-term revision only. Memorising and short-term revision carry on as normal.
- The loop still only moves when I complete a portion. A break day only changes what is shown and what counts as missed.
- **Today**, on a break day: "Break day. Juz 5 is next, tomorrow." If tomorrow is a break day too, name the next day that isn't. A small "Revise anyway" button shows the portion as usual, and completing it moves the loop on as normal.
- When I finish a portion the day before a break: "Tomorrow is a break day. Juz 6 is next, on Monday."
- **History** says "Break day" for long-term, not "Missed". If I revised anyway, it shows what I revised.
- **Portions** labels the waiting portion "Next" on a break day, not "Today".
- Each change is saved with the date it starts from, so past days never change.
- Break days are in the save file, merging and cloud sync. Older data and save files load with none set.
- Keep the wording short and plain. This is a small extra, not the main point of the app.

## My data comes first

- Upgrading must keep every version 1 record: whole pages become 0 to 12, and all dates, history, portions, their order and my place in the loop stay the same.
- Add a new database version with an upgrade step. Never edit version 1. Raise the backup version and convert old files.
- Before the merge, tell me to save a version 1 backup on both devices, and tell me how to go back to `v1.0` if something goes wrong.

## Tests that must pass

- All existing tests. Update one only where this file changes the behaviour, and tell me which.
- The part page example above, including what to memorise next and the 1⅓ total.
- Moving backwards: after page 241 (first half) comes the second half of 241, then page 240.
- A portion from page 440 to the first half of page 446 leaves the second half of 446 in juz 23. A portion with the first ¾ of page 241 leaves the last ¼ in juz 12.
- A portion that includes a half page of which I know only the first third revises that third now, and the rest joins later.
- A version 1 database and a version 1 backup file both upgrade with the same totals, statuses, history and loop place as before.
- Merging: different changes on two devices are all kept; the same tick on both becomes one; a deletion stays deleted; merging twice, or in the other order, gives the same result.
- Two devices completing the same portion on the same day move the loop on once.
- The save file loads into an empty browser exactly, and contains no sync code.
- The server refuses a missing or wrong code.
- Break days, with Sunday chosen: juz 4 is completed on Saturday 2 January 2027, Sunday 3 January is a break, and juz 5 is due on Monday 4 January. Changing to Friday that Monday leaves 3 January a break day, makes Friday 8 January one, and Sunday 10 January a normal day. "Revise anyway" moves the loop on once. Short-term revision is the same on a break day.
- Offline changes sync once the connection returns.

## Phases

1. Branch, tag, restructure, the part page model and the upgrade from version 1. The app should look and work the same as now.
2. Part pages on every screen: memorising, short-term, portions, progress, history and manual editing.
3. Colours, surah tiles and the sleeker look, starting with the screenshots.
4. The merge function, the save file and "Save locally".
5. Cloud sync, tested on the preview with my iPhone and MacBook.
6. Full check on both devices. Update `GUIDE.md`, `HOSTING.md`, `README.md` and `CLAUDE.md` (which currently says not to build sync). Then ask me before merging to `main`.

## Not now

Audio, Quran text, notifications, accounts, and sharing progress live with other people.
