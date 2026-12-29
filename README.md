# Quran Tracker

A calm app for tracking your own Quran memorisation and revision, whether you're on your first few pages or have completed it and want to keep it fresh in your memory. It has three jobs:

- **Memorisation:** what to memorise next, as a whole page or part of one.
- **Short-term revision:** everything new is revised daily for 14 days.
- **Long-term revision:** the rest, one portion a day, in a loop. Portions can be customised, and some weekdays can be break days.

**Try it: [quran-tracker-8xd.pages.dev](https://quran-tracker-8xd.pages.dev).** It's free, needs no account, and can be added to your phone's Home Screen.

The app works fully offline. Records stay on the device, can be saved to a file, and can be kept the same on several devices through a small private server, with a code for each person.

It keeps track of your pages but doesn't show the Quran's text, so use it alongside your own copy.

## New to the Quran?

The Quran is the holy book of Islam. Many Muslims learn some or all of it by heart, in its original Arabic, and someone who has memorised the whole book is called a *hafiz* (or *hafiza* for feminine). It is about 600 pages long, so this usually takes years, and what has been learned has to be revised constantly, or else it slowly fades away from memory. This app keeps track of both: what to learn next, and what to go over today.

| Word | What it means |
|---|---|
| **Surah** | A chapter. There are 114, from a few lines long to nearly 50 pages. |
| **Juz** | One of 30 roughly equal parts of the Quran, about 20 pages each. A juz can begin or end partway through a surah. |
| **Page** | The app follows the widely used 604-page layout, so page 241 here is page 241 in any printed copy with that layout. |
| **Portion** | This app's word for what you revise in one day of long-term revision. By default, one juz. |
## Why two kinds of revision?

Memorising a page once is not enough to keep it. New pages fade quickly, and old ones fade slowly, so each needs its own kind of revision.

**Short-term revision** is for what you have just memorised. You go over it every day for about two weeks, until it settles into your long-term memory. The app uses 14 days, and you can change that in Settings.

**Long-term revision** is for everything after that. You come back to it every now and then, so it isn't forgotten. The app splits it into portions and gives you one a day, starting again from the first after the last. How often a page needs to come round depends on you: newer memorisers usually need to revise more often, while experienced ones can leave longer gaps because their memory for it is stronger. Bigger portions bring each page round sooner. Smaller portions and break days leave longer in between.

For example, if you memorise page 241 on 1 March, you revise it daily from 2 to 15 March. From 16 March, it joins the rest of its juz in long-term revision. The app moves it for you.

## Why portions?

One person for instance may have memorised the beginning 5 Juz in order, and also happen to know some other Surahs or pages in random parts of the Quran. The design choice for supporting different custom portions is so that a user can evenly merge and split whatever they've memorised, whether that includes two of their favourite Surahs in random parts of the Quran, into manageable parts to come across when revising everything they've learnt. If the other Surahs they've memorised total up to roughly 2 Juz (\~ 40 pages), then they can create two portions for those, and in total they will have 7 portions, each rougly 1 Juz long, to revise.

While the default setting for a portion is to split it into Ajzaa' (plural for Juz), a person can adjust these according to their own proficiency - how much they've memorised, and how often they go over it. A beginner who's only memorised three Juz, and still finds it difficult to read alot & manage what they've memorised can split that into *6* manageable portions of *half a Juz each*, having gone over what they've memorised within a week. Whereas a more experienced learner knowing 20 Juz by heart who **also** decided to spend more of their day for revsion (more frequent revision means stronger retention) can create *10 porions* of *2 Juz each*, completing what they've memorised in 10 days,. There is flexibility with choosing your portions.

Break days (a day of no revision) is also supported, and one or more weekdays can be chosen to fit each user's plans throughout the week.

## Syncing your devices

The app works fully without syncing. If you would like the same progress on more than one device, after reading **PRIVACY.md**, **contact me and I'll make you a personal sync code**: my email is **w.h.ghadari@hotmail.com**. Then enter the code once on each device, in **Settings → Sync**.

- Keep your code private. Anyone who has it can see and change your records.
- Your records are kept apart from everyone else's, but as the host I can see what is stored in the database.
- Without a code, you can still move your progress yourself: press **Save locally** on one device, then choose **Load a save file** in Settings on the other.

### Using it on a Mac

The first time you press **Save locally**, you choose a folder, and after that your progress saves straight to that folder every time you press save, however for this feature you would have to use Chrome or Edge; Safari doesn't let websites save to a folder automatically, so you would have to save the file yourself each time.

Note that this is only for not having to choose the right folder everytime when **saving locally** - if you have a **cloud syncing code**, it will be saved online anyway through an internet connection.

You can also install it as an app: open it in Chrome or Edge and click the install icon in the address bar, or on Safari click Share > Add to dock (or Add to home screen).

## Running it yourself

`HOSTING.md` explains how to put up your own copy, including syncing.

```bash
npm install
npm test
npm run dev
```

| File | What it is for |
|---|---|
| `GUIDE.md` | How the code works, in plain English. |
| `HOSTING.md` | Putting it online, syncing, installing, and changing version. |
| `PROMPT.md`, `PROMPT-V2.md` | The full specification, and what version 2 changes. |
| `CLAUDE.md` | Notes for AI-assisted sessions. |
