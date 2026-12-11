# Remote Atlas

A Vietnamese interface for finding remote vacancies, exploring Awesome Remote Job sources, and managing applications.

Live website: **https://user12061999.github.io/awesome-remote-job/**

## Run locally

Install Node.js 20 or newer. No packages, API keys, database, or account are required.

```sh
npm run dev
```

Open http://localhost:4173. On Windows PowerShell, use `npm.cmd run dev` if the execution policy blocks `npm.ps1`. Set `PORT` to choose another port. The server listens on `127.0.0.1`.

```sh
npm test
npm run sync:jobs
npm run build
npm run preview
```

The checked-in `data/jobs.json` makes local development and builds work offline. `sync:jobs` requires network access and refreshes it. `dev` and `build` copy the snapshot to `assets/jobs.json` for the browser and regenerate the source directory from `README.md`. Restart the dev server after syncing, or run `build` and `preview`.

## What you can do

- **Việc đang tuyển:** read real vacancies with employer, salary when disclosed, publication date, source attribution, original application link, and a detail dialog.
- **Filters:** keywords, field, explicit Vietnam/global eligibility, skills, seniority, employment type, timezone mentions, date posted, and disclosed salary. Filters live in the URL for sharing. `/` focuses search.
- **Theo dõi ứng tuyển:** track interest, application, interview, offer, and closure. Store notes, application date, and the CV link used. Add jobs from the feed or enter a job manually. Changing a status records an application date when appropriate; it never submits an application.
- **Tìm kiếm đã lưu:** save a named filter. Its currently matching IDs become the baseline. On the next visit, matching IDs not yet seen count as new. View new results or mark them seen. Notifications appear in the app when opened; no email or unattended browser notifications are sent.
- **Nguồn việc làm / Công ty remote / Góc tài nguyên:** browse the original 515-resource directory with independent source filters and favorites.
- **Backup:** export applications and saved searches as JSON. Import validates file size, fields, URLs, statuses, and duplicate IDs; review counts before merging. Existing IDs take precedence. Source favorites remain in the original local-storage key.

## Jobs data and limitations

The integration uses the [public Jobicy API](https://jobicy.com/jobs-rss-feed), with clickable attribution on every vacancy. It requests the public listing URL, without paid access or direct ATS links. Do not remove attribution when extending the interface.

`scripts/sync-jobs.mjs` uses bounded cursor traversal: up to four pages of Asia/global-related results followed by eight pages of the broader feed (100 jobs per page). The displayed sample is not all jobs on the internet or necessarily the full Jobicy feed. Each record's own location field determines its eligibility; a match from an APAC API query does not establish that a candidate in Vietnam is eligible.

Only explicit Vietnam or global/anywhere fields can receive the positive Vietnam badge. APAC, Asia, generic remote, selected/approved-country lists, work-authorization requirements, and conflicting location requirements (including “Based in:” fields in the description) stay unknown. Non-global location restrictions that name another region receive the other-location badge. Labels are conservative automated extraction, not employer confirmation, visa advice, or a guarantee of work authorization. Always confirm the original posting's requirements. Skill tags and seniority come from source fields and text patterns. UTC+7 filtering only detects stated offsets or ranges and cannot establish actual working-hour overlap.

On synchronization, the script deduplicates URLs and employer/title/location combinations, removes records past an explicit expiry, and batch-checks previously stored IDs that left the seven-day feed. Absence alone does not mean closed. Closed and unknown statuses, plus listings explicitly described as future roles or inactive talent-network registrations, are excluded from active search; application history remains local. The browser also excludes records unchecked for more than 48 hours and warns after 24 hours. On API failure, the last successful timestamp stays unchanged and the interface displays a warning.

Descriptions are stripped to text and escaped when displayed. No third-party HTML, tracking images, scripts, or company logos are embedded. Dates are displayed in Vietnam time (UTC+7). There are no currency conversions or invented salary estimates.

## Privacy and persistence

Applications, notes, CV links, searches, and source favorites stay in the current browser's local storage. They are not uploaded to GitHub, Jobicy, or a server. Another browser, device, or origin has separate data; export and import to move it. There is no login or cloud synchronization. Storage errors are shown instead of reporting an application as saved. Fonts are bundled locally and there are no analytics.

## GitHub Pages and scheduled updates

`.github/workflows/pages.yml` builds and publishes on `main` pushes, manual dispatch, and at minute 23 every six hours (UTC). GitHub can delay scheduled runs. The workflow restores the latest cached snapshot, synchronizes jobs, runs tests, builds `dist/`, and deploys via GitHub Pages. It preserves snapshots in the Actions cache rather than making automated data commits. GitHub may evict caches; the checked-in snapshot remains a fallback.

Repository Settings → Pages must use **GitHub Actions** as its build source. The deployment requires `pages: write` and `id-token: write`. The standard `github-pages` environment must allow `main`. GitHub disables scheduled workflows after a period of repository inactivity; re-enable them in Actions if necessary.

`npm run build` itself does not publish anything. `dist/` contains static files using relative paths and can also be hosted under a subdirectory on another static host.
