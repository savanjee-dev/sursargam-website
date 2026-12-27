# SurSargam public statistics backend

This Cloudflare Worker powers the public statistics on the official GitHub Pages website.

## Measurements
- Monthly unique website browsers, using a random first-party browser ID hashed by the Worker.
- Website APK download requests initiated through the official website.
- Public GitHub APK asset downloads only, sampled hourly. Non-APK release assets are excluded.
- Monthly history and all-time totals.

It does not collect names, email addresses, precise location, or cross-site identifiers. Website download requests are not proof of completed downloads or installations. GitHub download counts are asset downloads, not unique people.

## Deploy
1. Create a Cloudflare D1 database named `sursargam-stats`.
2. Replace `REPLACE_WITH_YOUR_CLOUDFLARE_D1_DATABASE_ID` in `wrangler.toml` with its database ID.
3. Install Wrangler and authenticate: `npm install -g wrangler`, then `wrangler login`.
4. From this directory, run `wrangler d1 migrations apply sursargam-stats --remote`.
5. Deploy with `wrangler deploy`.

The Worker has a D1 binding named `DB` and an hourly scheduled trigger. The first successful GitHub snapshot establishes a baseline. Monthly GitHub history starts accumulating after that point; older monthly totals cannot be reconstructed from cumulative GitHub counters.

## Configure the website
After deployment, copy the Worker URL (for example, `https://sursargam-stats.YOUR-SUBDOMAIN.workers.dev`) into `assets/stats-config.js`:
```js
window.SURSARGAM_STATS_API = "https://YOUR-WORKER-URL";
```
The allowed website origin is currently `https://savanjee-dev.github.io`.

## Optional GitHub token
The public GitHub Releases API is sufficient for a small project. If a higher rate limit is needed, add a fine-grained read-only token as a Worker secret using `wrangler secret put GITHUB_TOKEN`. Never place it in public website JavaScript.

## Endpoints
- `POST /api/visit` records a monthly unique browser.
- `GET /api/stats` returns public aggregate statistics.
- `GET /download?url=...&tag=...&asset=...` counts an APK request and redirects only to an allow-listed SurSargam release APK.
- Hourly scheduled event snapshots GitHub release asset counts.

## Counting limitations
A browser that clears local storage or switches browser/device may be counted again. The visitor figure is a unique-browser estimate, not verified individual people. Website APK totals count requests, not completed downloads. GitHub monthly deltas start from the first stored snapshot; the initial snapshot records the baseline rather than attributing all historical downloads to the current month.
