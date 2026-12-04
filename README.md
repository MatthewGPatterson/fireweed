# Fireweed

When and where BC's alpine meadows are in bloom. Fireweed shows each meadow's bloom stage, worked out from its usual timing and from people posting plant sightings to iNaturalist this week, and helps plan a visit.

It's an installable web app: React, Vite and TypeScript, served as static files from GitHub Pages. A nightly job writes the data as JSON, so there is no server.

- **Build spec:** https://claude.ai/artifact/Gg4ujwxgeY2g2JkrPKLRe7
- **Decisions and data spike:** https://claude.ai/artifact/A3DEMc3gwCBpJMKrLtTPQF
- **Design system:** https://claude.ai/artifact/EdTmALhcCTANWtBFEeSF5Y

## Run it

```sh
nvm use          # Node 22.22 or later
npm install
npm run dev
```

| Script | Does |
| --- | --- |
| `npm run dev` | Starts the dev server |
| `npm run build` | Typechecks, then builds into `dist/` |
| `npm test` | Runs the unit tests |
| `npm run data:status -- 2026-07-18` | Works out every meadow's stage for a day and writes `public/data/status.json` |

## Preview data

Until the nightly job exists, the app runs on **Saturday, July 18, 2026**, the day the designs show. `.env` sets `VITE_DEMO_DATE=2026-07-18`, and a banner says so. Remove that line once the job writes `status.json` every night.

- **Real:** meadows, home areas, drive times, usual timing, people and sightings per week, species and trails (from the export kit), and every stage, which `scripts/build-status.ts` works out with the bloom rules.
- **Samples from the designs:** `meadow-flowers.json`, `conditions.json` and `sightings/*.json`. They show what the nightly job will write, and their `about` field says so. Replace them when the job runs.

## Feedback

Send feedback posts `{ about, meadow, note, page, sentAt }` as JSON to `VITE_FEEDBACK_URL`. Put the endpoint of a form service that accepts JSON (Formspree, Basin and the like) in `.env.local`, or set it as a repository variable for the Pages build. Without it, nothing leaves the browser.

## Map

The map is MapLibre GL. With a Protomaps key, it draws the Protomaps basemap in Fireweed's colours; without one it shows terrain relief from AWS Terrain Tiles, your home area and the meadow pins. Put the key in `.env.local` as `VITE_PROTOMAPS_KEY=…` for local work, and as a repository variable called `PROTOMAPS_KEY` for the Pages build. Protomaps' hosted tiles are free for non-commercial use; limit the key to your site's domain.

## Publish

Publishing is manual, so nothing goes public by accident:

1. In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**.
2. Optionally add the `PROTOMAPS_KEY` variable under **Settings → Secrets and variables → Actions → Variables**.
3. Run **Actions → Deploy to GitHub Pages → Run workflow**.

The workflow builds with the repository name as the base path and writes a page for every route (`scripts/pages-routes.ts`), so links to a meadow open directly and show its name when shared.

## Layout

| Window width | Layout | Navigation |
| --- | --- | --- |
| Under 600 px | Phone | Floating bottom nav |
| 600 to 1023 px | Tablet portrait | Floating bottom nav, centred |
| 1024 to 1199 px | Tablet landscape | 80 px icon rail |
| 1200 to 1679 px | Desktop | 240 px side nav |
| 1680 px and up | Large | 240 px side nav with saved meadows |

## What's built

- **Discover** (with the map), **Meadow** and **Plan a visit**, at every size, in dark and light, plus the phone Map tab and the meadow menu, save and undo.
- **Peak now** and **Coming into bloom**, the full lists behind Discover, with the count of meadows starting beyond your drive time.
- **Saved**: saved meadows sorted by bloom, plans coming up and past trips (Meadows and Plans tabs on phone), the empty states, and **Plan a trip**, which picks a meadow and opens Plan a visit on it.
- Plans: Plan a visit pages through the next eight weeks five days at a time and has **Save to my plans**. The designs show plans on Saved but no control that makes one, so this is the smallest addition that does; plans live in the browser like saved meadows.

- **Settings**: home area (with Use my location), drive time with the number of meadows each limit reaches, units, appearance and the **Accessibility** page (Reduce motion, Bolder map labels, Stronger outlines, each following the device until changed). Phone opens each preference as a page; wider windows open it as a dialog over Settings.
- **About and legal**: How bloom status works, Privacy and data, the accessibility statement, privacy policy, terms and licences. The statement, policy and terms are marked as samples until they're settled before release.
- **Send feedback**, with "Report a wrong status" filling in the topic and meadow. Set `VITE_FEEDBACK_URL` to a form service's endpoint and Send posts the note there as JSON; without it, the form says nothing is sent.
- **Search** across meadows, trails and flowers, with recent searches, meadows at peak, flowers to browse, a spelling fix when nothing matches ("Showing results for heather") and a no-match page. Meadows also turn up through the flowers in bloom there. Hidden meadows stay in search.
- **Flower** pages (how to spot it, when it blooms, typical peak by elevation from the meadows where it grows, where it's flowering now), **Trail** pages (stats, elevation profile, flowers along it, trailhead) and each meadow's **trails**.
- A meadow's own pages: **Why this date**, **This week's sightings** (filters, by flower, open on iNaturalist), **What's flowering** (by stage, with colour chips), **Directions** (Open in Maps) and the **photo viewer** (arrow keys, Esc).
- Discover's **Filters** (bloom stage, drive time, difficulty) and **area switch**, with the filters in the address so a filtered list can be shared.
- States: **offline** (what's on the device, refreshing by itself once back online), **out of season** ("Resting under snow"), **couldn't load** inside the frame, **closed for winter** on meadow pages, and **location off** on the map.
- **First run**: Welcome, then home area and drive time, then the location prompt for Use my location. Discover sends a first visit there once; links to other pages open directly.
- Units: data stays metric and Imperial converts on display, including distances written into the data's sentences.

- **Installable app**: a web app manifest and service worker (vite-plugin-pwa). The app shell is precached; bloom data is network-first, so the last copy shows offline; photos and terrain tiles are kept as they're seen. After the first save, Fireweed offers to install (Chrome and Edge show their prompt; Safari on iPhone gets the Share › Add to Home Screen hint) and asks the browser to keep its storage.

The nightly data job is next.

## Code map

| Folder | Holds |
| --- | --- |
| `src/ds/` | The design system's components, ported to typed React, and its stylesheet |
| `src/lib/` | Data loading, the bloom rules (`bloom.ts`), dates, formats and settings |
| `src/app/` | The frame: side nav, rail, bottom nav and layout by window width |
| `src/components/` | Pieces several screens share: meadow cards and rows, dialogs, the toast, page titles |
| `src/screens/` | One folder per screen: Discover, Meadow, Plan a visit, the lists and Saved |
| `src/map/` | The MapLibre map, loaded only where a map shows |
| `scripts/` | The nightly job's status step and the Pages route writer |
| `public/data/` | The data the app reads; see the export kit's data README |

## Licences

Code: MIT. Photos: see `public/photos/CREDITS.md` (Pexels License, CC BY 4.0 and CC0). Fonts: Inter and Inter Display, SIL Open Font License (`public/fonts/OFL.txt`). Icons: Lucide, ISC. Bloom data from iNaturalist. Map data © OpenStreetMap contributors.
