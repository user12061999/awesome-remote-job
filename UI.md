# Remote Atlas web interface

A Vietnamese interface for exploring the resources in Awesome Remote Job. Search by source name, skill, description, or category; filter by field, region, and source type; browse remote companies and learning resources; and save favorites in your browser.

This is a directory of sources, not a live job listing service. Open the original source to check current vacancies, pay, location restrictions, and application requirements. Region and field labels come from source descriptions and a small set of editorial annotations; an untagged source is not necessarily ineligible for your region or field.

## Run locally

Install [Node.js](https://nodejs.org/) 20 or newer. No third-party packages or API keys are required.

```sh
npm run dev
```

Open **http://localhost:4173**. In Windows PowerShell, use `npm.cmd run dev` if the execution policy blocks `npm.ps1`.

To use another port, set the `PORT` environment variable before starting the server. The server binds to `127.0.0.1`.

## Build and preview

```sh
npm run build
npm run preview
```

The build writes a static website to `dist/`. Host that directory on any static file host. Asset paths are relative, so a subdirectory such as a GitHub Pages project site also works. This does not deploy or publish the site.

## Data and implementation

- `README.md` remains the source of truth. Both `dev` and `build` regenerate `assets/catalog.json` from it. Restart the dev server after editing the source, or run `npm run data` and refresh.
- `scripts/catalog.mjs` parses supported Markdown sections, validates HTTP(S) URLs, removes duplicate destinations within a source type, and derives labels from descriptions.
- `assets/catalog-meta.mjs` adds Vietnamese summaries and field labels for selected sources. Recommendation order is editorial, not a ranking of active vacancies. Region labels do not guarantee that every listing accepts applicants from that region.
- `assets/domain.mjs` implements accent-insensitive search, combined filters, sorting, and URL state. Searches are scoped to the selected sidebar section.
- `assets/app.mjs`, `assets/styles.css`, and `index.html` implement the UI without a framework or runtime dependencies.
- Favorites and the selected display mode stay in local storage on the current browser. If storage is blocked, favorites remain available for the current session and the UI explains the limitation. Search and filter settings are reflected in the URL for sharing.
- Fonts are bundled locally. No analytics, third-party font requests, or external accounts are used by this interface.

Run the data and search checks with:

```sh
npm test
```

Use `/` to focus search. The interface supports keyboard navigation, reduced motion, grid/list views, and mobile navigation.
