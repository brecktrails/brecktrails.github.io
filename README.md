# Trail Explorer (Breckenridge, Zermatt / Cervinia and Pila)

**Live site: https://brecktrails.github.io**

Interactive versions of official ski trail maps for planning a trip. The home page lets you pick a resort: **Breckenridge, Colorado** (`/breck/`), **Zermatt / Cervinia** (`/zermatt/`, which also covers Valtournenche) or **Pila**, above Aosta in Italy (`/pila/`). All run the same app. Tap any run on the official map to see its length, vertical drop, steepness and elevation profile (from [OpenSkiMap](https://openskimap.org)), and jump to YouTube videos of it. Tap a lift's line (or, at Breckenridge, its name; at Pila, its letter) to see what kind of lift it is, seats and capacity, whether it is a high-speed detachable, ride time, vertical rise, a short description, a photo where a freely licensed one exists, and the runs you can reach from the top. Tools for first-time visitors: run suggestions by level, a filterable list of all runs, a guide to the five peaks, side-by-side run comparison, a "Compared to Vail" view on every run (stats and commentary against a signature Vail run), difficulty highlighting, live mountain weather (from [Open-Meteo](https://open-meteo.com)), snow measured on the ground at Breckenridge's nearest snow station (the USDA's [Copper Mountain SNOTEL](https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=415)) and tips.

Zermatt / Cervinia differs where the mountain does: pistes are numbered rather than named on the map, ratings are European (blue, red, black, and yellow off-piste itineraries, read from the color printed on the map), and measurements default to meters (a button switches between meters and feet at any resort).

Pila works like Zermatt / Cervinia, with three differences. Its map has no yellow itineraries, so there are only blue, red and black. The discs marked R on its map are connecting pistes (raccordi), which the map does not name: each is listed as "Raccordo" with the two pistes it joins. And the map has no sectors, so the six used here are this site's own grouping, by the lift that serves each piste.

Unofficial planning tool, not affiliated with any ski resort. Trail maps © Breckenridge Ski Resort, Zermatt Bergbahnen AG and Pila S.p.A. Run data © OpenStreetMap contributors via OpenSkiMap.

## What's where

| Path | What it is |
|---|---|
| `public/` | The website itself: everything that gets hosted |
| `public/index.html` | Home page: pick a resort |
| `public/breck/`, `public/zermatt/`, `public/pila/` | One small page per resort; each loads its settings and the shared app |
| `public/resorts/<resort>.js` | Everything specific to a resort: wording, peaks or sectors, tips, weather spots, map files, units |
| `public/app.js` | The app itself, shared by every resort: page layout, map, tappable runs, panels, suggestions, search |
| `public/styles.css` | Look and layout, including the phone layout |
| `public/runstats.js` | Looks runs up on OpenSkiMap and works out their stats; shared by the app (live) and the build tools (saved copy) |
| `public/data/breck.json`, `zermatt.json`, `pila.json` | Run label positions on the map + a saved copy of OpenSkiMap details per run |
| `public/data/breck-lifts.json`, `zermatt-lifts.json`, `pila-lifts.json` | Lifts: where each one's line is on the map, its details, photo credit and the runs from its top (built by `tools/build_lifts.mjs`) |
| `tools/lifts/<resort>.mjs` | The hand-written part of the lift data: descriptions, year opened, which photo, and for Zermatt and Pila where each lift's line is |
| `public/data/vail.json` | Vail runs for the "Compared to Vail" section |
| `public/maps/` | Zermatt / Cervinia and Pila map images (built by `tools/build_zermatt.mjs` and `tools/build_pila.mjs`) |
| `public/icons/`, `manifest.webmanifest`, `sw.js` | Logo, browser tab and home-screen icons, and what lets the site install as an app |
| `public/run/<run>/`, `og-image.jpg` | Share-link pages and preview-card images, one per run (built by `tools/make-share-pages.html`) |
| `public/trailmap*.jpg` | The Breckenridge trail map rendered from the official PDF (with the sponsor/ad panes removed) |
| `tools/` | One-off build tools that produced the data and map images |
| `.github/workflows/pages.yml` | Automatic publishing to GitHub Pages |

## Run it locally

From this folder, in PowerShell:

```
powershell -ExecutionPolicy Bypass -File tools/serve.ps1
```

Then open http://localhost:8765/public/

## Publishing

Every change merged into `main` is published automatically by the GitHub Actions workflow in `.github/workflows/pages.yml`, which deploys the `public/` folder to GitHub Pages. Progress shows on the repo's **Actions** tab; the site updates a minute or two after a merge.

## Where run stats come from

Opening a run looks it up on OpenSkiMap there and then, so its stats, elevation profile and "View on OpenSkiMap" link match what OpenSkiMap shows at that moment. Length, slope and profile colors are worked out the way OpenSkiMap's own site does it (`public/runstats.js`).

The data files hold a saved copy of every run. It is what lists, search, suggestions and comparisons start from, what shows for a moment while a lookup is in flight, and what shows with no signal (labeled with the date it was saved). Runs someone has opened are remembered in their browser, so lists catch up as they go.

- Breckenridge and Vail runs are found by name, so they keep working when OpenSkiMap changes its IDs.
- Zermatt and Pila pistes are matched by number when the data is built, and looked up live by the OpenSkiMap IDs saved then. If a piste is re-edited and its ID changes, it shows the saved copy until the data is rebuilt.
- A long piste is often drawn on OpenSkiMap as several pieces. They count as one line where one piece ends within 40 m of where the next starts; pieces that don't join are left out, and the run's panel says so. Pila uses 60 m (`joinGap` in `public/resorts/pila.js`), because the two halves of Couis 1 stop 45 m apart. Lengths here are often shorter than the ones printed on a resort's own map, which tend to measure all the way down to the lift.

To refresh the saved copies: `node tools/build_breck.mjs`, `node tools/build_vail.mjs`, `node tools/build_zermatt.mjs --no-images` and `node tools/build_pila.mjs --no-images` (the last two need the setup under Zermatt below, and a fresh `--bulk` or `--fetch` download to pick up changes).

## Where lift details come from

`node tools/build_lifts.mjs breck`, `node tools/build_lifts.mjs zermatt` and `node tools/build_lifts.mjs pila` write the lift files (same one-time setup and PDFs as Zermatt below; add `--fetch` to download OpenSkiMap's current lift list, about 70 MB, read once and not kept).

- **The line on the map** is read out of the trail map PDF, where lift lines are drawn in one color and width. Breckenridge prints each lift's name along its line, which says whose line it is. Zermatt prints no lift names, so `tools/lifts/zermatt.mjs` gives a point on each lift's line; the tool lists any line no lift has claimed. Pila's file does the same, and its lifts can also be tapped by the letter in a hexagon that the map gives each one.
- **Type, seats, capacity, ride time, length and elevations** are OpenSkiMap's. Breckenridge's seats and vertical rise come from the "Lift stats" table printed on its map; Pila's seats, elevations and ride times come from the lift table on its map.
- **Year built, builder, and any capacity or ride time OpenSkiMap lacks** are in `tools/lifts/reference.mjs`, collected by hand from skiresort.info's lift pages. The few ride times nobody publishes are worked out from the lift's length and a typical line speed, and the panel marks them "estimate".
- **Descriptions** are written by hand in `tools/lifts/<resort>.mjs`.
- **Photos** are shown straight from Wikimedia Commons, or from Creative Commons photos on Flickr, with author and license under each. Only freely licensed photos are used, so only lifts that have one get a photo; every lift has a "Find photos" button that opens an image search instead.
- **Runs from the top** are worked out from where runs start on OpenSkiMap: runs that begin by a top station, then runs that branch off those on the way down, staying between the lift's bottom and top. It is a guide, not a route planner.

Unlike runs, lifts are not looked up live: the panel shows the saved copy and its date. Small beginner carpets are left out.

## Where the snow station comes from

The Weather panel's "Snow on the ground" section at Breckenridge is read live from the USDA Natural Resources Conservation Service's snow and water data service ([wcc.nrcs.usda.gov](https://www.wcc.nrcs.usda.gov/); free, no account) for the Copper Mountain SNOTEL station, a snowpack gauge at 10,500 ft across the Tenmile Range from the resort. It shows the latest snow depth and its change over 24 hours, the water held in the snowpack against the 1991 to 2020 median for the date, the temperature at the station, and the depth at the start of each of the last seven days (the same start-of-day figures NRCS's own reports show).

Below the forecast, "Snowpack this winter" is the USDA's own [snow water equivalent projection graph](https://www.wcc.nrcs.usda.gov/ftpref/support/states/CO/products/#state=co&element=wteq&stationBasin=415:CO:SNTL) for the station, redrawn to fit a phone. It reads the data file behind that graph, which the USDA rebuilds every day, each time the panel opens: this winter's snowpack day by day, the normal, the range of past winters, and the USDA's projections for the rest of the season (where the snowpack would go from today if the winter went on like each past one). Nothing is saved in this project.

The USDA's servers are slower and less steady than the forecast's, and phones on the mountain drop connections, so both USDA lookups are built to hold up: they start as soon as the page loads rather than when Weather is opened, give up on a connection that stalls for 10 seconds, and try three times. The last good answer is kept in the visitor's browser; if the USDA still hasn't answered after a few seconds, or can't be reached at all, that copy is shown with the time it was saved (readings for up to a day, the graph for up to a week), along with a "Try again" link. The app also tries again by itself when the phone comes back online or the page is looked at again.

The station is set under `weather.station` in `public/resorts/breck.js`. A resort without one has no such section (Zermatt: SNOTEL only covers the western United States).

## Rebuilding the map and data

Only needed for a new season's trail map.

### Breckenridge

1. Download the official trail map PDF from breckenridge.com and save it as `pdf_download/breck_map.pdf`.
2. Start the local server (above) and open http://localhost:8765/tools/extract.html
3. In the browser console run, in order: `saveLabels()`, `saveRuns()`, `saveBundle()`, then
   `renderMap(3, 'public/trailmap.jpg', 0.82)` and `renderMap(1.6, 'public/trailmap-small.jpg', 0.8)`.

Map cleanup (cropping and removed panes) is configured at the top of `tools/extract.html`.

### Zermatt / Cervinia

1. Download the official winter piste map PDF from zermatt.swiss and save it as `pdf_download/zermatt_map.pdf`.
2. Download https://tiles.openskimap.org/geojson/runs.geojson (about 850 MB; every ski run in the world).
3. One-time setup: `npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100`
4. Run `node tools/build_zermatt.mjs --bulk path/to/runs.geojson`. It prints which piste numbers it could not match so they can be checked by eye. Later runs can leave out `--bulk`.

How the numbers on the map are matched to names, areas and difficulty is explained at the top of `tools/build_zermatt.mjs`.

### Pila

1. Download the official piste map PDF ("skirama") from pila.it and save it as `pdf_download/pila_map.pdf`.
2. Same one-time setup as Zermatt (step 3 above).
3. Run `node tools/build_pila.mjs --fetch`, which reads OpenSkiMap's runs.geojson straight from their site and keeps only Pila's runs (or `--bulk path/to/runs.geojson` if you already have the file). Later runs can leave both out.
4. Run `node tools/build_lifts.mjs pila`.

The tool prints each piste's length on OpenSkiMap next to the length printed on the map, and lists anything it could not match. Three things are written by hand at the top of `tools/build_pila.mjs` and need a look when the map changes: which sector each piste number belongs to, which connecting piste each "R" disc stands for, and names OpenSkiMap spells differently.

## Adding another resort

Add `public/resorts/<id>.js` (copy an existing one), a `public/<id>/index.html` page (copy an existing one and change the names), its data file and map images, and a button on the home page.
