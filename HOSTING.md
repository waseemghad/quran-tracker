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

Do this twice: once for **Preview** (the test app) and once for **Production** (the
real app). Use a different database *and* a different code each time.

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
the names must be exactly `DB` and `SYNC_CODE`, in the right environment. It says the same
if two people were given the same code.

**To change the code** (for example if someone saw it): repeat steps 1, 2, 5 and 6,
keeping the secret's name the same, then on each device choose **Stop syncing on this
device** and connect again. The records belong to the name, so they stay.

### Letting someone else sync too

Anyone can use the app at your address without syncing: their records stay on their own
device. If they want syncing as well, give them a code of their own. Their records are
kept in the same database but apart from yours, and neither of you can reach the other's
through the app. **Never give anyone your own code:** their records would be merged into
yours. You can see everything in the database in Cloudflare, so tell them that.

1. Make a new code, as in step 1 above.
2. Add it as another **Secret** in the Production environment, named `SYNC_CODE_` and their
   name in capital letters, such as `SYNC_CODE_AHMED`. Yours stays `SYNC_CODE`.
3. Deploy again (step 6), then give them the code privately. They enter it in
   **Settings → Sync** on each of their own devices.

Each person needs their own device, or at least their own browser profile, because the
app holds one person's records at a time.

**To stop someone syncing,** delete their secret and deploy again. Their devices keep their
records. The copy in the cloud stays too, and a new person given the same name would get
it, so use a new name each time or remove the copy first: in the Cloudflare dashboard open
the database's **Console** and run these with the right name, one at a time.

```sql
DELETE FROM person_records WHERE person = 'SYNC_CODE_AHMED';
```

```sql
DELETE FROM stores WHERE person = 'SYNC_CODE_AHMED';
```

```sql
DELETE FROM stored_sizes WHERE person = 'SYNC_CODE_AHMED';
```

### The storage limit

Each person can store up to **10 MB** in the cloud, so nobody can fill the database for
everyone else. Normal use stays far below that. The limit needs no setting up, and
people who already sync are counted from their next change.

Someone who reaches it sees "Your cloud storage is full. Everything is still saved on this
device." Their app keeps working and still receives changes from their other devices, but
new records stay on the device where they were made. Deleting is always possible, and
syncing goes on by itself once there is room. Nobody else notices anything.

To see how much each person stores, run this in the database's **Console**:

```sql
SELECT person, bytes / 1000000.0 AS megabytes FROM stored_sizes;
```

The limit is `MOST_BYTES` in `server/sync.ts`. The database itself holds 500 MB on the free
plan, so keep the limit times the number of people well below that.

**Free limits** (checked December 2026): 100,000 requests a day, 100,000 rows written
and 5 million rows read a day, and 500 MB for each database. Everyone who syncs
shares these, but one person's records use a tiny part of them. If a limit is ever reached, the app keeps working and syncs later.

## Moving from version 1 to version 2

Version 2 converts the records on each device the first time it opens. Nothing is
lost, but version 1 cannot read them afterwards, so make the backups first.

1. **On both devices, while they still have version 1:** open **Settings → Save a
   backup file**, and keep the two files somewhere safe, such as iCloud Drive. Do not
   delete them until you have used version 2 for a while.
2. **Set up syncing for Production:** steps 1 to 5 above. Step 6 is not needed, because
   the next step deploys anyway.
3. **Merge `version-2` into `main`** and push. Cloudflare publishes it in a minute or two.
4. **On each device,** open the app, close it fully and open it again. Check that
   Progress shows the same total as before, and Today the same portion.
5. **Connect the devices** (step 7 above), one after the other. Each saves another backup
   and shows how much is on both sides before anything is merged.

## Going back to version 1

First ask whether you need to: a fault in version 2 can usually be fixed without going
back, and your records stay on the device meanwhile. Whatever you recorded in version 2
is not in the version 1 backups, so it would have to be entered again.

1. **On both devices, in version 2:** choose **Settings → Save a separate backup with
   today's date**. Version 1 cannot load this file, but version 2 can, later.
2. **Put version 1 back online:** in the Cloudflare dashboard open **Workers & Pages →
   quran-tracker → Deployments**, find the last Production deployment from before the
   merge, and choose **Rollback to this deployment** in its **⋯** menu.
3. **Clear the app on each device.** Without this, version 1 shows an empty screen.
   - **iPhone:** delete the app from the Home Screen, then add it again from Safari.
   - **Mac (Chrome):** open the address, click the icon to the left of it, then
     **Cookies and site data → Manage on-device site data**, and delete the entry for
     this address.
4. **Load the version 1 backup** made on that device: **Settings → Restore from a backup**.

If you see an empty screen after going back, the records are still there: they reappear
as soon as version 2 is online again.

## Netlify, if you prefer it

Syncing needs Cloudflare, so on Netlify the app works without it.

Netlify's free plan can also host this, either by connecting the repo or with
`npx netlify-cli deploy --prod --dir dist`. Use build command `npm run build`
and publish directory `dist`.

## Installing it on your phone

- **iPhone (Safari):** open the address, tap **Share → Add to Home Screen**.
- **Android (Chrome):** open the address, tap **⋮ → Install app** (or **Add to Home screen**).
- **Laptop (Chrome or Edge):** click the install icon in the address bar.

Once installed, it works offline. After a new version is deployed, open the app with
a connection, close it fully, and open it again: the first opening fetches the new
version and the second one shows it.

**Each device has its own data.** To bring two together, or to move to a new
phone, press **Save locally** on one and use **Settings → Load a save file** on
the other. If both have data, choose **Merge** to keep what is in both. Save now
and then anyway, as a backup. Save files and backups contain your records, so they
are never committed (see `.gitignore`).

**Safari note:** Safari may delete a website's data after weeks without a
visit. Adding the app to the Home Screen avoids this, and the app also asks
the browser to keep its data. Regular backups are still the safest habit.
