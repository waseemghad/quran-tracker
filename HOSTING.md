# Putting the app online (free) and installing it on your phone

**Live at https://quran-tracker-8xd.pages.dev** (Cloudflare Pages, connected to
GitHub: every push to `main` deploys automatically).

The app is a set of static files (`npm run build` puts them in `dist/`). Any
static host works. Your data never goes to the host: it stays on each device.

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

## Netlify, if you prefer it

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
