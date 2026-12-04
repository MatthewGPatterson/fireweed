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
| `npm run build:artifact` | Builds a copy to publish as a Claude artifact into `dist-artifact/`: hash routes, relative paths, no service worker or hillshade, and the map's label glyphs packed into `map/glyphs.json` |
| `npm run data:status -- 2026-07-18` | Works out every meadow's stage for a day and writes `public/data/status.json` |

## Preview data

The app runs on **Saturday, July 18, 2026**, the day the designs show. `.env` sets `VITE_DEMO_DATE=2026-07-18`, and a banner says so.

- **Real:** meadows, home areas, drive times, usual timing, people and sightings per week, species and trails (from the export kit), and every stage, which `scripts/build-status.ts` works out with the bloom rules.
- **Real for the 19 meadows the designs don't show:** what's flowering, that week's sightings and their photos, from iNaturalist as the nightly job would have seen that Saturday (`scripts/backfill/sample-day.ts`, run as Backfill › sample-day; Recent photos' three per meadow are kept in `public/photos/sightings/` so the Claude preview can show them). Their facts (elevation, trails, access, tips) come from BC Parks, Parks Canada, the resorts and hiking guides.
- **Samples from the designs:** `conditions.json` (notices and weather), and for the nine meadows the designs show, their flowers and `sightings/*.json`. They show what the nightly job writes, and their `about` field says so.

## Nightly data

`scripts/nightly/run.ts` reads this week's plant sightings and flowering tags from iNaturalist and a 5-day forecast from Open-Meteo, works out every meadow's stage with the bloom rules, and writes `weekly.json`, `status.json`, `meadow-flowers.json`, `sightings/*.json`, `conditions.json` and `bc-months.json` (flowering sightings across BC by month, one more request). Neither source needs a key. It makes about 90 requests to iNaturalist, one a second, so a run takes under two minutes. `node scripts/nightly/run.ts --dry-run` does everything but write.

`.github/workflows/nightly.yml` runs it and commits the data. It's off until you choose:

1. **Try it once:** Actions › Nightly data › Run workflow. This commits live data for today, replacing the July sample.
2. **Every night:** add the repository variable `NIGHTLY_ENABLED` = `true` (Settings › Secrets and variables › Actions › Variables). It runs at 8:40 a.m. BC time in summer. With `PAGES_ENABLED` = `true` too, each run republishes the app, and the Pages build leaves preview mode so the app shows today.

The nightly commit counts as activity, so GitHub won't switch the schedule off after 60 quiet days. To check the sources without changing anything, tick **dry run** in Run workflow: the job fetches and works everything out, logs what each meadow would get, and commits nothing. A dry run on December 4, 2026 reached all four sources (iNaturalist, Open-Meteo, BC Parks with 46 advisories in 12 parks, DriveBC with 372 road events); it gave Heather Trail the Blackwall Road closure and marked it closed for winter, and Whistler alpine the Singing Pass winter access notice.

**Park advisories.** For the 15 meadows inside a provincial park, the job also reads BC Parks' published advisories and campfire bans from the [BC Parks API](https://bcparks.api.gov.bc.ca/api) (Open Government Licence – BC; 13 requests). An advisory reaches a meadow when it's urgent, shuts the whole park, or names the meadow's trails or the road to its trailhead; reservation, campground and facility notices never do. Out of season, a closure that reaches a meadow shows it as Closed for winter. Each notice links to the park's page. The parks, their ORCS numbers and each meadow's trail words are in `scripts/nightly/parks.ts`. Meadows in national parks, at resorts or on Crown land have no advisory feed yet, so they get no park notices.

**Road closures.** Every meadow also gets road closures within 30 km of its trailhead from [DriveBC's Open511 API](https://api.open511.gov.bc.ca/help) (Open Government Licence – BC; one or two requests). The job runs once a night, so only closures likely to last the day count: the road fully closed now and for at least the next 12 hours, and for a crash or other incident, closed for 12 hours already. Each notice links to DriveBC for the road as it is when someone reads it.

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

## Backfill

`public/data/peak-years.json` holds when peak fell at each meadow in each of the last five seasons. Actions › Backfill › Run workflow reads iNaturalist for people posting the tracked flowers each week of each season (about 15 minutes) and prints the counts, which live in `scripts/backfill/season-people.json`; `node scripts/backfill/peak-years.ts` then works out the peaks from that file, so the rule in `scripts/backfill/peaks.ts` can change without asking iNaturalist again. One season is noisy, so a season's busiest week must sit within five weeks of the meadow's usual busiest week, and its peak needs 3 people in a week. Run it again each winter to add the season just ended (and move `YEARS` on by one).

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
- **Map peek panel** (large screens): choosing a pin opens a panel beside the map with the meadow's photo, stage, what's flowering, any notice, Open meadow and Plan a visit; the map keeps its left edge as the panel opens, Esc or Close shuts it and focus returns to the pin. Smaller windows keep the label card. Pointing at a card in the list points out its pin without opening anything.
- **Count bubbles on the map**: pins that would hide most of each other merge into a bubble with their count (the map boards' bubble); choosing it zooms in until they part, and focus moves to the first of them. The selected meadow always shows as its own pin, and pointing at a card lights the bubble that holds it.
- **Flowering sightings in BC** on the off-season screen (the DiscoverOffSeason board): the last 12 months of plant sightings tagged as flowering across BC against the year before, when the season peaked and when it usually picks up again, with tooltips by month. The nightly job keeps `bc-months.json` current; the copy in the repository was fetched on December 4, 2026.
- **Peak in other years** on Why this date (the ForecastWhy board): each of the last five seasons' peak on one calendar beside this year's, where three or more seasons have enough sightings (Paradise Meadows, Heather Trail and Trophy Meadows have all five), with "Peak lasted 1 to 3 weeks here" and the range past peaks ended in. Other meadows keep the usual timing chart. See Backfill below.
- **A photo for every meadow**: 18 new header photos from Wikimedia Commons and iNaturalist (of the meadow or its park), graded to match the kit, with Babine Mountains on a stand-in. Credits live on one page, About › Licences › **Photo credits**: each meadow and flower photo with its photographer, licence and original, and which are stand-ins. The pages that show the photos carry no credit line. See `public/photos/CREDITS.md`.
- **Chart tooltips**: pointing at, tapping or focusing a week on a meadow's chart tints its column and shows that week's people, sightings and last year's count. The weeks are one tab stop (arrow keys, Home, End; Esc closes), each reads its numbers to screen readers, and the chart's summary states the trend and the usual peak in words.

- **Lighter pages**: every photo has WebP copies at the widths the app draws (`scripts/photos/variants.py`), and each image asks for the copy that fits its box and the screen's density; header photos ask first, and on the Pages build each page's header photo is preloaded from its HTML. The fonts are cut to Latin-1 (English and French), with every other character in files that load only when a page needs them (`scripts/fonts/subset.py`). Screens other than Discover, the meadow page and Plan a visit load the first time they're opened. index.html asks for the bloom data while the app's code downloads, and the first page draws once that data is read, so it appears whole. A phone's first Discover page went from 7.9 MB to 3.0 MB and a meadow page from 4.1 MB to 1.9 MB.

- **Installable app**: a web app manifest and service worker (vite-plugin-pwa). The app shell is precached; bloom data is network-first, so the last copy shows offline; photos and terrain tiles are kept as they're seen. After the first save, Fireweed offers to install (Chrome and Edge show their prompt; Safari on iPhone gets the Share › Add to Home Screen hint) and asks the browser to keep its storage.

- **Nightly data job** (see Nightly data above), off until switched on, including BC Parks advisories and campfire bans for meadows in provincial parks, shown on meadow pages and in the peek panel with a link to the park.

## Code map

| Folder | Holds |
| --- | --- |
| `src/ds/` | The design system's components, ported to typed React, and its stylesheet |
| `src/lib/` | Data loading, the bloom rules (`bloom.ts`), dates, formats and settings |
| `src/app/` | The frame: side nav, rail, bottom nav and layout by window width |
| `src/components/` | Pieces several screens share: meadow cards and rows, dialogs, the toast, page titles |
| `src/screens/` | One folder per screen: Discover, Meadow, Plan a visit, the lists and Saved |
| `src/map/` | The MapLibre map, loaded only where a map shows |
| `scripts/` | The nightly data job (`nightly/`), the backfills (`backfill/`), the photo search and fetch and the WebP copies (`photos/`), the font subsetter (`fonts/`, with the full fonts in `fonts/source/`), the status step for the sample day, and the Pages route writer |
| `public/data/` | The data the app reads; see the export kit's data README |

## Licences

Code: MIT. Photos: see `public/photos/CREDITS.md` (Pexels License, CC BY, CC BY-SA and CC0; the six CC BY-SA photos stay under CC BY-SA, not MIT). Fonts: Inter and Inter Display, SIL Open Font License (`public/fonts/OFL.txt`). Icons: Lucide, ISC. Bloom data from iNaturalist. Map data © OpenStreetMap contributors.
