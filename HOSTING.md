# Putting the app online (free) and installing it on your phone

**Live at https://quran-tracker-8xd.pages.dev** (Cloudflare Pages, connected to
GitHub: every push to `main` deploys automatically).

The app is a set of static files (`npm run build` puts them in `dist/`). Any
static host works. Your data stays on each device, unless you turn on syncing
(below). Then a copy is kept in your own Cloudflare database.

**Recommended: Cloudflare Pages.** It's free, and static files have no
request limit. The free plan allows 500 builds a month, one at a time, each up
to 20 minutes. The GitHub app can be limited to just this repository.

Cloudflare's docs don't say outright whether a private repo can be connected
on the free plan. They don't list it as a paid feature either, and the app can
be limited to chosen repositories. If connecting the repo doesn't work,
**Option B** below avoids it entirely: you upload the built files yourself,
so whether the repo is private doesn't matter.

## Option A: Cloudflare Pages, connected to GitHub (deploys on every push)

1. Sign up at dash.cloudflare.com (free).
2. Go to **Workers & Pages → Create application → Pages → Import an existing Git repository**.
3. Click **+ Add account**, choose your GitHub account, then **Install & Authorize**.
   When GitHub asks, choose **Only select repositories** and pick `quran-tracker`.
4. Select `quran-tracker`, then set:
   - Framework preset: **None** (or Vite)
   - Build command: `npm run build`
   - Build output directory: `dist`
5. **Save and Deploy.** After a minute you get an address like
   `https://quran-tracker.pages.dev`. Every push to `main` deploys again.

## Option B: Cloudflare Pages, uploading the files yourself

No connection to GitHub at all.

```bash
npm run build
npx wrangler pages deploy dist --project-name quran-tracker
```

The first time, `wrangler` opens a browser to sign in to Cloudflare. Run the
two commands again whenever you want to publish a new version.

## Syncing your devices

Syncing uses a small server that is already part of the app (`functions/`) and a
free Cloudflare D1 database. It stays off until you do the steps below, and
nobody can read or save anything without your **sync code**. Only ever type the
code into Cloudflare, your password manager and the app itself.

Do this twice: once for **Preview** (the test app) and, when version 2 goes live,
once for **Production**. Use a different database *and* a different code each time.

| | Preview (test app) | Production (real app) |
|---|---|---|
| Database name | `quran-tracker-test` | `quran-tracker` |
| Environment to choose | Preview | Production |

1. **Make a code.** In the Terminal on your Mac, run the line below. It puts a new
   random code on your clipboard without showing it.

   ```bash
   openssl rand -hex 32 | pbcopy
   ```

2. **Keep it.** Open the **Passwords** app, make a new entry called "Quran Tracker
   sync (test)" and paste the code as its password. It then reaches your iPhone too.
3. **Make the database.** In the Cloudflare dashboard, open **D1 SQL database →
   Create Database**, and give it the name from the table. Leave it empty: the app
   makes its own tables.
4. **Connect the database.** Open **Workers & Pages → quran-tracker → Settings** and
   choose the environment at the top. Under **Bindings → Add → D1 database**, set
   the variable name to `DB` and pick the database.
5. **Set the code.** On the same page, under **Variables and Secrets → Add**, choose
   the type **Secret**, name it `SYNC_CODE`, paste the code and save.
6. **Deploy again**, because both only count from the next deployment: open
   **Deployments**, find the latest one for that environment, and choose
   **Retry deployment**.
7. **On each device**, open the app, go to **Settings → Sync**, paste the code from
   Passwords and press **Connect**.

If the app says "the cloud is not set up at this address yet", check steps 4 to 6:
the names must be exactly `DB` and `SYNC_CODE`, in the right environment.

**To change the code** (for example if someone saw it): repeat steps 1, 2, 5 and 6,
then on each device choose **Stop syncing on this device** and connect again.

**Free limits** (checked December 2026): 100,000 requests a day, 100,000 rows written
and 5 million rows read a day, and 500 MB for each database. One person's records use
a tiny part of that. If a limit is ever reached, the app keeps working and syncs later.

## Netlify, if you prefer it

Syncing needs Cloudflare, so on Netlify the app works without it.

Netlify's free plan can also host this, either by connecting the repo or with
`npx netlify-cli deploy --prod --dir dist`. Use build command `npm run build`
and publish directory `dist`.

## Installing it on your phone

- **iPhone (Safari):** open the address, tap **Share → Add to Home Screen**.
- **Android (Chrome):** open the address, tap **⋮ → Install app** (or **Add to Home screen**).
- **Laptop (Chrome or Edge):** click the install icon in the address bar.

Once installed, it works offline. When a new version is deployed, it updates
itself the next time you open it with a connection.

**Each device has its own data.** To bring two together, or to move to a new
phone, press **Save progress** on one and use **Settings → Load a save file** on
the other. If both have data, choose **Merge** to keep what is in both. Save now
and then anyway, as a backup. Save files and backups contain your records, so they
are never committed (see `.gitignore`).

**Safari note:** Safari may delete a website's data after weeks without a
visit. Adding the app to the Home Screen avoids this, and the app also asks
the browser to keep its data. Regular backups are still the safest habit.
