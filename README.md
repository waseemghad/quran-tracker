# Quran Tracker

A calm app for tracking your own Quran memorisation and revision. It has three jobs:

- **Memorisation:** what to memorise next, as a whole page or part of one.
- **Short-term revision:** everything new is revised daily for 14 days.
- **Long-term revision:** the rest, one portion a day, in a loop. Portions can be
  customised, and some weekdays can be break days.

It works fully offline. Records stay on the device, can be saved to a file, and can be
kept the same on several devices through a small private server, with a code for each
person.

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
