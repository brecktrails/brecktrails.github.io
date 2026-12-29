# Trail Explorer (Breckenridge, Copper Mountain, Steamboat, Mt. Rose, Zermatt / Cervinia, Pila and Courmayeur)

**Live site: https://brecktrails.github.io**

Interactive versions of official ski trail maps for planning a trip. The home page lets you pick a resort: **Breckenridge, Colorado** (`/breck/`), **Copper Mountain, Colorado** (`/copper/`), **Steamboat, Colorado** (`/steamboat/`), **Mt. Rose, Nevada** (`/rose/`), **Zermatt / Cervinia** (`/zermatt/`, which also covers Valtournenche), **Pila**, above Aosta in Italy (`/pila/`), or **Courmayeur**, under Mont Blanc (`/courmayeur/`). All run the same app. Tap any run on the official map to see its length, vertical drop, steepness and elevation profile (from [OpenSkiMap](https://openskimap.org)), and jump to YouTube videos of it. Tap a lift's line (or, at Breckenridge, its name; at Pila, its letter) to see what kind of lift it is, seats and capacity, whether it is a high-speed detachable, ride time, vertical rise, a short description, a photo where a freely licensed one exists, and the runs you can reach from the top. Tools for first-time visitors: run suggestions by level, a filterable list of all runs, a guide to the five peaks, side-by-side run comparison, a comparison on every run (stats and commentary against a signature Vail run, or any run you search for at any resort on OpenSkiMap), difficulty highlighting, today's lift status and grooming at Breckenridge (from the resort's own report, every few minutes through the ski day: see "Where lift status and grooming come from"), on-mountain and base-area dining at Breckenridge (tap a restaurant's name plate on the map, or "Dining" on the toolbar, for hours, menus, how to get there, and links to its reviews: see "Where dining details come from"), live mountain weather (from [Open-Meteo](https://open-meteo.com)), snow measured on the ground at the nearest USDA snow station for the Colorado resorts and Mt. Rose (the [Copper Mountain SNOTEL](https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=415) for Breckenridge and Copper, [Rabbit Ears](https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=709) for Steamboat, [Mt Rose Ski Area](https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=652) for Mt. Rose) and tips. The three Colorado pages also have "My trip": a countdown to one trip, what its dates were like over the last 30 winters, and the forecast once it is close (see "Where the trip odds come from").

Zermatt / Cervinia differs where the mountain does: pistes are numbered rather than named on the map, ratings are European (blue, red, black, and yellow off-piste itineraries, read from the color printed on the map), and measurements default to meters (a button switches between meters and feet at any resort).

Pila works like Zermatt / Cervinia, with three differences. Its map has no yellow itineraries, so there are only blue, red and black. The discs marked R on its map are connecting pistes (raccordi), which the map does not name: each is listed as "Raccordo" with the two pistes it joins. And the map has no sectors, so the six used here are this site's own grouping, by the lift that serves each piste.

Courmayeur is numbered like Pila, but its map, like Steamboat's, is a picture with no text in it, so where each numbered disc and lift is was read off it by eye (`tools/courmayeur_labels.json`). Discs with a letter after the number (14a, 16b) are not in the map's table: they take the name of the piste with that number. Its three sectors are this site's own grouping. Skyway Monte Bianco is on the map and listed with the lifts, but serves no pistes. OpenSkiMap now calls 14 "Federica Brignone (ex Aretù)"; the site keeps the map's name.

Copper Mountain publishes three trail maps: the main one, and close-ups of Copper Bowl and Spaulding Bowl, which the main map only sketches. Copper's page opens on a tile for each, and buttons over the map switch between them. Everything else is shared: search, the run list, suggestions, areas and lifts cover all three maps at once, and opening a run that isn't on the map in front of you switches to the map it is on. A run printed on two maps says so in its panel, with a button for each. Tapping a "see inset" box on the main map opens that close-up.

Steamboat's map is a picture rather than a PDF, so nothing on it can be read by a program: the place of every run name and lift was read off it by eye (`tools/steamboat_labels.json`).

Mt. Rose has two maps, switched between as Copper’s are: the Main Lodge side, and Slide Bowl above Winters Creek Lodge. Both are pictures, so where every run name and lift is was read off them by eye (`tools/rose_labels.json`). Tapping the Winters Creek Lodge sign on the first opens the second. The Slide Bowl map is from 2019 and prints old lift names (Blazing Zephyr 6 is now Zephyr Express, and Northwest Magnum 6 is Northwest Express), so the site uses the new ones. Double Down, a terrain park printed only on that map, is left out. The official maps name only the Chutes and Slide Bowl as areas, so the grouping into five areas is partly this site’s own.

Unofficial planning tool, not affiliated with any ski resort. Trail maps © Breckenridge Ski Resort, Copper Mountain Resort, Steamboat Ski & Resort, Mt. Rose Ski Tahoe, Zermatt Bergbahnen AG, Pila S.p.A. and Courmayeur Mont Blanc Funivie S.p.A. Run data © OpenStreetMap contributors via OpenSkiMap.

## What's where

| Path | What it is |
|---|---|
| `public/` | The website itself: everything that gets hosted |
| `public/index.html` | Home page: pick a resort |
| `public/breck/`, `public/copper/`, `public/steamboat/`, `public/rose/`, `public/zermatt/`, `public/pila/`, `public/courmayeur/` | One small page per resort; each loads its settings and the shared app |
| `public/resorts/<resort>.js` | Everything specific to a resort: wording, peaks or sectors, tips, weather spots, map files, units |
| `public/app.js` | The app itself, shared by every resort: page layout, map, tappable runs, panels, suggestions, search |
| `public/styles.css` | Look and layout, including the phone layout |
| `public/runstats.js` | Looks runs up on OpenSkiMap and works out their stats; shared by the app (live) and the build tools (saved copy) |
| `public/data/breck.json`, `copper.json`, `steamboat.json`, `rose.json`, `zermatt.json`, `pila.json`, `courmayeur.json` | Run label positions on the map + a saved copy of OpenSkiMap details per run |
| `public/data/breck-lifts.json`, `copper-lifts.json`, `steamboat-lifts.json`, `rose-lifts.json`, `zermatt-lifts.json`, `pila-lifts.json`, `courmayeur-lifts.json` | Lifts: where each one's line is on the map, its details, photo credit and the runs from its top (built by `tools/build_lifts.mjs`) |
| `tools/lifts/<resort>.mjs` | The hand-written part of the lift data: descriptions, year opened, which photo, and where each lift's line is (a point on it for Zermatt and Pila, the whole line for Copper; Steamboat's, Mt. Rose's and Courmayeur's are in `tools/steamboat_labels.json`, `tools/rose_labels.json` and `tools/courmayeur_labels.json`) |
| `public/data/breck-dining.json` | Breckenridge's restaurants: hours, menu links, the lifts that reach them and where each one's name plate is on the map (written by hand) |
| `public/trip.js` | The trip that "My trip" counts down to: its days, where it is going, and which resorts show it |
| `public/data/breck-trip.json`, `copper-trip.json`, `steamboat-trip.json` | What the trip's dates were like in each of the last 30 winters (built by `tools/build_trip.mjs`) |
| `public/data/vail.json` | Vail runs, the default choice in the run comparison |
| `public/maps/` | Copper, Steamboat, Mt. Rose, Zermatt / Cervinia, Pila and Courmayeur map images (built by each resort's `tools/build_<resort>.mjs`) |
| `tools/outline_labels.mjs` | Finds run names that a PDF draws as letter shapes instead of text (Copper), and turns a line along a name into the shape the app makes tappable |
| `tools/steamboat_labels.json` | Where every run name and lift is on Steamboat's map picture, read off it by eye |
| `tools/rose_labels.json` | Where every run name and lift is on Mt. Rose's two map pictures, read off them by eye, with each run's area |
| `tools/courmayeur_labels.json` | Where every piste disc and lift is on Courmayeur's map picture, read off it by eye |
| `public/icons/`, `manifest.webmanifest`, `sw.js` | Logo, browser tab and home-screen icons, and what lets the site install as an app |
| `public/run/<run>/`, `og-image.jpg` | Share-link pages and preview-card images, one per run (built by `tools/make-share-pages.html`) |
| `public/trailmap*.jpg` | The Breckenridge trail map rendered from the official PDF (with the sponsor/ad panes removed) |
| `tools/` | One-off build tools that produced the data and map images |
| `.github/workflows/pages.yml` | Automatic publishing to GitHub Pages |
| `.github/workflows/status.yml`, `tools/fetch_status.mjs` | Breckenridge's lift status and grooming: read off the resort's report every 5 minutes through the ski day and published as `data/breck-status.json` (not in the repo) |

## Run it locally

From this folder, in PowerShell:

```
powershell -ExecutionPolicy Bypass -File tools/serve.ps1
```

Then open http://localhost:8765/public/

## Publishing

Every change merged into `main` is published automatically by the GitHub Actions workflow in `.github/workflows/pages.yml`, which deploys the `public/` folder to GitHub Pages. Progress shows on the repo's **Actions** tab; the site updates a minute or two after a merge. The status workflow below also republishes `main` every time it runs, and a merge carries the live status file over, so neither one undoes the other.

## Where run stats come from

Opening a run looks it up on OpenSkiMap there and then, so its stats, elevation profile and "View on OpenSkiMap" link match what OpenSkiMap shows at that moment. Length, slope and profile colors are worked out the way OpenSkiMap's own site does it (`public/runstats.js`).

The data files hold a saved copy of every run. It is what lists, search, suggestions and comparisons start from, what shows for a moment while a lookup is in flight, and what shows with no signal (labeled with the date it was saved). Runs someone has opened are remembered in their browser, so lists catch up as they go.

- Breckenridge, Copper, Steamboat, Mt. Rose and Vail runs are found by name, so they keep working when OpenSkiMap changes its IDs. Where OpenSkiMap spells a name differently from the trail map, or keeps a run in parts ("Rainbow Upper", "Rainbow Lower"), the build tool's `OSM_NAMES` table says what to look for, and the parts are added together.
- Zermatt, Pila and Courmayeur pistes are matched by number when the data is built, and looked up live by the OpenSkiMap IDs saved then. If a piste is re-edited and its ID changes, it shows the saved copy until the data is rebuilt.
- A long piste is often drawn on OpenSkiMap as several pieces. They count as one line where one piece ends within 40 m of where the next starts; pieces that don't join are left out, and the run's panel says so. Pila uses 60 m (`joinGap` in `public/resorts/pila.js`), because the two halves of Couis 1 stop 45 m apart. Lengths here are often shorter than the ones printed on a resort's own map, which tend to measure all the way down to the lift.
- The run comparison searches runs at other resorts live on OpenSkiMap and does not save them. That search gives 10 results at a time and needs every word to match, so the box also lets you pick a resort first. Without signal only the Vail runs can be compared.

To refresh the saved copies: `node tools/build_breck.mjs`, `node tools/build_vail.mjs`, `node tools/build_copper.mjs --no-images`, `node tools/build_steamboat.mjs --no-images`, `node tools/build_rose.mjs --no-images`, `node tools/build_zermatt.mjs --no-images`, `node tools/build_pila.mjs --no-images` and `node tools/build_courmayeur.mjs --no-images` (all but the first two need the setup under Zermatt below, and a fresh `--bulk` or `--fetch` download to pick up changes).

## Where lift details come from

`node tools/build_lifts.mjs <resort>` (`breck`, `copper`, `steamboat`, `rose`, `zermatt`, `pila` or `courmayeur`) writes a resort's lift file (same one-time setup and PDFs as Zermatt below; add `--fetch` to download OpenSkiMap's current lift list, about 70 MB, read once and not kept).

- **The line on the map** is read out of the trail map PDF, where lift lines are drawn in one color and width. Breckenridge prints each lift's name along its line, which says whose line it is. Zermatt prints no lift names, so `tools/lifts/zermatt.mjs` gives a point on each lift's line; the tool lists any line no lift has claimed. Pila's file does the same, and its lifts can also be tapped by the letter in a hexagon that the map gives each one. Copper's, Steamboat's, Mt. Rose's and Courmayeur's lifts are placed by hand, line and name, because none of those maps has lift lines a program can pick out; Copper's and Mt. Rose's are given once for each of their maps the lift is on.
- **Type, seats, capacity, ride time, length and elevations** are OpenSkiMap's. Breckenridge's seats and vertical rise come from the "Lift stats" table printed on its map; Pila's seats, elevations and ride times come from the lift table on its map.
- **Year built, builder, and any capacity or ride time OpenSkiMap lacks** are in `tools/lifts/reference.mjs`, collected by hand from skiresort.info's lift pages. Copper, Steamboat, Mt. Rose and Courmayeur have no entries there yet, so their lifts show no year or builder, and no photos have been picked for them. The few ride times nobody publishes are worked out from the lift's length and a typical line speed, and the panel marks them "estimate".
- **Descriptions** are written by hand in `tools/lifts/<resort>.mjs`.
- **Photos** are shown straight from Wikimedia Commons, or from Creative Commons photos on Flickr, with author and license under each. Only freely licensed photos are used, so only lifts that have one get a photo; every lift has a "Find photos" button that opens an image search instead.
- **Runs from the top** are worked out from where runs start on OpenSkiMap: runs that begin by a top station, then runs that branch off those on the way down, staying between the lift's bottom and top. It is a guide, not a route planner.

Unlike runs, lifts are not looked up live: the panel shows the saved copy and its date. Small beginner carpets are left out.

## Where lift status and grooming come from

Breckenridge only, for now. Vail Resorts publishes no API, but the resort's [Terrain & Lift Status](https://www.breckenridge.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx) page carries its whole report in the HTML, as a script that sets `FR.TerrainStatusFeed`: every lift with open, closed, on hold or scheduled, its hours and the wait in minutes, and every run with open or closed and whether it was groomed today. The site turns away plain downloads, so `tools/fetch_status.mjs` opens the page in a headless Chrome and reads that object. It matches the resort's names to the app's the way the app compares names (case, apostrophes and punctuation don't count); `liftNames` and `runNames` in the tool cover the rest (just "El Dorado Platter" so far). Rip's Ravine and Pat's Wonderland aren't in the resort's report, so they show no status.

`.github/workflows/status.yml` runs it about every 5 minutes from 5am to 5pm Breckenridge time, November through May, and publishes the site with the result as `data/breck-status.json`. The file is never committed (it is in `.gitignore`). Expect the report on the site to be about 5 minutes behind the resort's.

The runs chain: each one publishes, waits, then starts the next, because GitHub skips most scheduled runs (in December 2026 this job, scheduled every 5 minutes, got 1 to 4 a day). `tools/status_wait.mjs` says how long to wait: 4 minutes during the day, and overnight until 5am (in steps of up to 5 hours, because GitHub ends a job at 6). From June to October the chain ends. The schedule is still there to start it in November and to restart it if it ever breaks.

To stop it, disable the workflow on the Actions tab, then cancel the run in progress. To restart it, enable the workflow and press "Run workflow". A run started by hand while another is waiting doesn't begin until that wait ends (when the chain's own next run takes its place): to run one now, cancel the waiting run first. **GitHub turns off scheduled workflows after 60 days with no commits to the repo**, and a disabled workflow can't start its next run either, so this ends the chain too: if status stops updating, re-enable it on the Actions tab and press "Run workflow".

If the page can't be read, the run publishes nothing and the site keeps its last copy; the run shows a warning on the Actions tab rather than failing, so GitHub doesn't send an email every 5 minutes.

In the app, "Open today" on the toolbar shows lifts open (also counted on the button), runs open and groomed, every lift with its status and hours, and today's groomed runs; "Show on the map" there is the same switch as "Full map / Open now" at the top left of the map (off to start with, and remembered in the browser). "Open now" washes out the trail map except around the names of open runs, which are outlined in their difficulty color and tinted if groomed; lift lines are colored by status, with a badge for the minutes in line (only 10 and up when zoomed right out) or for a hold. A one-line key under the switch opens into the full key, the counts and the report's time, and says how old the report is once it is over half an hour old with lifts due to be running. The difficulty buttons filter the outlines. The color is the one printed beside each name on the map, so `printedAt` in `resorts/breck.js` lists the few that differ from the run's rating. Run and lift panels show their status too, and All runs gains "Open now" and "Groomed today" filters. Wait times show beside open lifts (in "Open today" with the longest one, in Lifts, on hover and in the lift's panel) whenever the report has them. Vail fills them in from the lift lines' own counts, but not always: Breckenridge's report had none at all in early December 2026 while Vail Mountain's did, though Breckenridge's had them most days of the 2025–26 season. When there are none, "Open today" says so. Only today's report is used (by the date in Breckenridge): before the first one of the morning, nothing shows. The app checks for a new copy every 5 minutes while it is open.

To run it by hand: `npm i --no-save puppeteer-core@24 pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100` once (install all of these together: npm removes whatever a `--no-save` install leaves out), then `node tools/fetch_status.mjs`. It uses Chrome or Edge from where they are usually installed (`CHROME_PATH` to use another) and writes `public/data/breck-status.json`, which the local server then serves.

## Where dining details come from

Breckenridge only, for now. `public/data/breck-dining.json` is written by hand from the resort's [dining page](https://www.breckenridge.com/explore-the-resort/during-your-stay/dining.aspx), each restaurant's own page there, and its [hours of operation](https://www.breckenridge.com/explore-the-resort/about-the-resort/hours-of-operation.aspx) page, and says when it was checked (`checked`). It covers every place those pages list (11, at the Peak 7, 8 and 9 bases and on the mountain) plus Horizon Hut on Peak 6, which the trail map marks with food and the resort lists for its pass-holder discount, but which has no page, menu or hours of its own.

- **Hours** are the season's published ones, per restaurant (building, hot food, grab and go, bar). `open` is the building's hours, used for "Open until 3:30 PM" and the like; a third entry there gives other hours by weekday (0 is Sunday). That label only shows on a day the resort has posted a lift report (so in season, on a day the mountain runs), and where a lift up to the restaurant is running: restaurants open with their peak, and "Lifts to it closed today" shows when none is.
- **Menus** link to the resort's own PDFs; they aren't copied here. The resort renames them each season (the date is in the file name), so they need a new link when it does. The Living Room's is the summer one, the only one it links.
- **Ratings and reviews** open Google Maps and Yelp in a new tab. Neither allows its ratings to be copied onto another site, so the app shows none of its own. Showing Google's star rating in the app would take a Google Maps Platform API key and a daily job to fetch it.
- **Where the name plate is** (`box`): left, top, right and bottom in map points (`public/trailmap.jpg` pixels divided by 3). On the base plates, each restaurant's own line is tappable. Gravity Haus's line opens a list of its two places (`groups`). The base plates' hotels (Beaver Run Resort, Village at Breckenridge, Crystal Peak Lodge and the rest) aren't tappable, since the resort lists no restaurants in them.

For a new season: reread those pages, update the hours, menu links and `checked`, and add or remove places. A new trail map means measuring the plates again.

## Where the snow station comes from

The Weather panel's "Snow on the ground" section at Breckenridge (and at Copper, Steamboat and Mt. Rose, each from its own station) is read live from the USDA Natural Resources Conservation Service's snow and water data service ([wcc.nrcs.usda.gov](https://www.wcc.nrcs.usda.gov/); free, no account) for the Copper Mountain SNOTEL station, a snowpack gauge at 10,500 ft across the Tenmile Range from the resort. It shows the latest snow depth and its change over 24 hours, the water held in the snowpack against the 1991 to 2020 median for the date, the temperature at the station, and the depth at the start of each of the last seven days (the same start-of-day figures NRCS's own reports show).

Below the forecast, "Snowpack this winter" is the USDA's own [snow water equivalent projection graph](https://www.wcc.nrcs.usda.gov/ftpref/support/states/CO/products/#state=co&element=wteq&stationBasin=415:CO:SNTL) for the station, redrawn to fit a phone. It reads the data file behind that graph, which the USDA rebuilds every day, each time the panel opens: this winter's snowpack day by day, the normal, the range of past winters, and the USDA's projections for the rest of the season (where the snowpack would go from today if the winter went on like each past one). Nothing is saved in this project.

The USDA's servers are slower and less steady than the forecast's, and phones on the mountain drop connections, so both USDA lookups are built to hold up: they start as soon as the page loads rather than when Weather is opened, give up on a connection that stalls for 10 seconds, and try three times. The last good answer is kept in the visitor's browser; if the USDA still hasn't answered after a few seconds, or can't be reached at all, that copy is shown with the time it was saved (readings for up to a day, the graph for up to a week), along with a "Try again" link. The app also tries again by itself when the phone comes back online or the page is looked at again.

The station is set under `weather.station` in the resort's file in `public/resorts/`. Copper uses the same Copper Mountain station, which stands on its own slopes. Steamboat uses Rabbit Ears, on the pass about 6 miles south of the ski area at 9,400 ft, close to the height of the middle of the mountain. Mt. Rose uses Mt Rose Ski Area (SNOTEL 652), on its own slopes near the top of the Galena chair. A resort without a station has no such section (Zermatt and Pila: SNOTEL only covers the western United States).

## Where the trip odds come from

"My trip" is a countdown to one trip and a look at what its dates are usually like. It shows on the Breckenridge, Copper and Steamboat pages (a button next to Weather, a card on the resort's front page, and the link `#trip`, as in `/breck/#trip`) and nowhere else. Breckenridge is where the trip is going; the other two show the same dates there, for comparison.

**The trip itself** is written down in one place, `public/trip.js`: the five days, which are ski days and which are travel, where it is going, and which resorts show it. Everything else follows from that file and from the date on the visitor's device: the countdown, the forecast taking over from the odds, and all of it disappearing the day after the trip ends. No new version of the site is needed for any of that.

**The history** is what the same five dates were like in each of the last 30 winters (1997 to 2026). It never changes, so it is looked up once and saved in `public/data/<resort>-trip.json`; the page does not ask for 30 years of weather. To rebuild it (no setup needed, under a minute each):

```
node tools/build_trip.mjs breck
node tools/build_trip.mjs copper
node tools/build_trip.mjs steamboat
```

The tool prints the headline odds as it goes, to check by eye. It reads two sources:

- **Snow** is from the resort's USDA snow station (the same one the Weather panel uses), start-of-day values. A day's new snow is the water the snowpack gained by the next morning. Snow depth has only been measured since 2006 at Copper Mountain and 2007 at Rabbit Ears. Breckenridge and Copper share the Copper Mountain station, so their snow figures are the same.
- **Sun, temperature and wind** are from [Open-Meteo's weather archive](https://open-meteo.com/en/docs/historical-weather-api) for the resort's base and summit: a weather model's picture of the past, not readings taken on the mountain. Breckenridge's and Copper's summits fall in the same square of that model, so the small gaps between them mean nothing.

**How a day is classed** is this site's own choice (`TRIP_RULES` in `public/app.js`), and the panel says so: a dusting is 0.1 in of water or more, fresh snow 0.2 or more (roughly 2 to 4 in of snow), a big day 0.4 or more (roughly 5 in or more); mostly sunny is 9 hours of sunshine or more at the summit, grey is under 6; very windy is a summit gust of 50 mph or more. Very windy is not "lifts closed": no public record of wind holds exists.

**What is live:** the countdown, "This winter so far" (the USDA season feed the Weather panel's graph uses, with the same saved-copy fallback), and the forecast. Open-Meteo's forecast reaches 15 days ahead, so the trip's days come into range one at a time from Feb 1. A day in range shows its forecast in place of its odds, marked "early outlook" with the odds still beside it until it is a week away or less. During the trip the panel points to Weather for live readings.

"Last winter on Feb 17" in that section comes from the saved history, not from the season feed. The feed has a column for each past winter, but those are not what the station read that winter: each one is that winter replayed from today's snowpack (today's reading plus what that winter gained from this date on), which is what USDA's projections are built from. They shift every day.

**To test other dates**, add `?today=` to the address, for example `/breck/?today=2027-02-10#trip`. The page then acts as if it were that day, and says so at the top of the panel. Any forecast shown is today's real one moved onto the pretend dates, so the layout can be checked but the numbers mean nothing.

**For a different trip**, change the days in `public/trip.js` and rebuild the three files.

## Rebuilding the map and data

Only needed for a new season's trail map.

### Breckenridge

1. Download the official trail map PDF from breckenridge.com and save it as `pdf_download/breck_map.pdf`.
2. Start the local server (above) and open http://localhost:8765/tools/extract.html
3. In the browser console run, in order: `saveLabels()`, `saveRuns()`, `saveBundle()`, then
   `renderMap(3, 'public/trailmap.jpg', 0.82)` and `renderMap(1.6, 'public/trailmap-small.jpg', 0.8)`.

Map cleanup (cropping and removed panes) is configured at the top of `tools/extract.html`.

### Copper Mountain

1. Download the three trail map PDFs from [coppercolorado.com](https://www.coppercolorado.com/the-mountain/trail-area-maps/winter-trail-map/) and save them as `pdf_download/copper_front_map.pdf` (the main map), `copper_bowl_map.pdf` and `copper_spaulding_map.pdf`.
2. Same one-time setup as Zermatt (step 3 below).
3. Run `node tools/build_copper.mjs --fetch`, which reads OpenSkiMap's runs.geojson straight from their site and keeps only Copper's runs. Later runs can leave `--fetch` out.
4. Run `node tools/build_lifts.mjs copper`.

Copper draws its run names as letter shapes, not text, so the tool finds each name by shape (`tools/outline_labels.mjs`) and a table at the top of `tools/build_copper.mjs` says what each one reads. The tool reports any lettering nobody named and any name it could not find, and draws what it found over each map in `tools/out/copper_check_<map>.jpg`. Also written by hand there: the "see inset" boxes that link the main map to the close-ups, and names OpenSkiMap spells differently. Lift lines and name plates are in `tools/lifts/copper.mjs`, as points read off those check pictures. A fourth map would be one more entry in `MAPS` in the tool and in `maps` in `public/resorts/copper.js`.

### Steamboat

1. Download the trail map picture from steamboat.com (the "Winter Trail Map" on its trail maps page) and save it as `pdf_download/steamboat_map.jpg`.
2. One-time setup: `npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100`
3. Run `node tools/build_steamboat.mjs --fetch` (later runs can leave `--fetch` out), then `node tools/build_lifts.mjs steamboat`.

The positions in `tools/steamboat_labels.json` are in the picture's pixels (2400 × 1682): for each run name, a line along the middle of its lettering and the height of its capitals; for each lift, its line and where its name is. For a new season's map, open `tools/out/steamboat_check.jpg`, which the tool draws from that file, and fix whatever no longer sits on its name. Which area a run belongs to is decided by where its name is (`areaOf` in the tool), and names OpenSkiMap spells differently are in `OSM_NAMES`.

### Mt. Rose

1. Download the two trail map pictures from skirose.com and save them as `pdf_download/rose_front_map.jpg` ([the Main Lodge side](https://skirose.com/wp-content/uploads/2025/08/MtROSE-frontside-1.jpg), 2000 × 894) and `pdf_download/rose_slide_map.jpg` ([Slide Bowl](https://skirose.com/wp-content/uploads/2025/06/Slide2019.jpg), 1352 × 800).
2. One-time setup: `npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100`
3. Run `node tools/build_rose.mjs --fetch` (later runs can leave `--fetch` out), then `node tools/build_lifts.mjs rose`.

`tools/rose_labels.json` gives, for each of the two maps in its own picture's pixels, a line along the middle of every run name and the height of its capitals, each run's area, and each lift's line and name. For a new season's map, open `tools/out/rose_check_front.jpg` and `rose_check_slide.jpg`, which the tool draws from that file, and fix whatever no longer sits on its name. The tool stops if a picture's size has changed. Sky Tavern, the ski area next door, has its own Six Gun and Pony Express, so the box in `AREAS` in `public/runstats.js` must stop at 39.330° north: a larger one gives Six Gun the wrong stats and shows the other area's Pony Express.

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

### Courmayeur

1. Download the official piste map PDF ("skirama") from [courmayeurmontblanc.it](https://www.courmayeurmontblanc.it/wp-content/uploads/2025/10/skirama_web_1.pdf) and save it as `pdf_download/courmayeur_map.pdf`.
2. Same one-time setup as Zermatt (step 3 above).
3. Run `node tools/build_courmayeur.mjs --fetch` (later runs can leave `--fetch` out), then `node tools/build_lifts.mjs courmayeur`.

The PDF is a single 1920 × 1262 picture. `tools/courmayeur_labels.json` gives each disc's number and a point on it, and each lift's line and name, in the picture's pixels; the tool moves each point onto the middle of its disc and reports any it cannot find. It draws what it has over the map in `tools/out/courmayeur_check.jpg`, to check against a new season's map. Written by hand at the top of `tools/build_courmayeur.mjs`: the map's table of names and colors, and the sector of each piste. OpenSkiMap's figures for the Val Veny gondola's seats, capacity and ride time are wrong, so the lift table leaves them out (`ignoreOsm`).

## Adding another resort

Add `public/resorts/<id>.js` (copy an existing one), a `public/<id>/index.html` page (copy an existing one and change the names), its data file and map images, and a button on the home page. To show "My trip" there too, list the resort in `public/trip.js` and run `node tools/build_trip.mjs <id>`; it needs a snow station (`weather.station`). A resort whose runs should be looked up live by name also needs an entry in `AREAS` in `public/runstats.js`. For a resort with more than one map, copy Copper: `maps` in the resort's file, and in its data file a `map` on each label and the size of each map under `maps`.
