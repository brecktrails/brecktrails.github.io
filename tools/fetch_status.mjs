// Fetches today's lift status and grooming report for Breckenridge from the resort's own "Terrain & Lift
// Status" page, and writes public/data/breck-status.json for the app to show.
//
// Vail Resorts publishes no API for this. Their status page carries the whole report in its HTML, as a script
// that sets FR.TerrainStatusFeed (lifts with open/closed and hours; runs with open/closed and groomed today).
// The site turns away plain downloads, so this opens the page in a real (headless) Chrome and reads that object.
//
// Run every few minutes by .github/workflows/status.yml. To run by hand, from the project folder:
//   One-time setup (not committed):  npm i --no-save puppeteer-core@24 pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100
//   (install them together: npm removes whatever a --no-save install doesn't name)
//   node tools/fetch_status.mjs            (uses Chrome or Edge where Windows, macOS or Linux usually puts it;
//                                           set CHROME_PATH to use another)
// Exits with code 2, writing nothing, if the page couldn't be read, so an old file is never replaced by a bad one.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const RESORTS = {
  breck: {
    page: 'https://www.breckenridge.com/the-mountain/mountain-conditions/terrain-and-lift-status.aspx',
    // Where the resort's name for a lift differs from the one on its trail map (and so in this app)
    liftNames: { 'El Dorado Platter': 'Eldorado Platter' },
    runNames: {},
  },
};
const id = process.argv[2] || 'breck';
const cfg = RESORTS[id];
if (!cfg) throw new Error(`No status page known for "${id}"`);

const file = name => new URL(`../public/data/${name}`, import.meta.url);
const ours = {
  runs: Object.keys(JSON.parse(readFileSync(file(`${id}.json`), 'utf8')).runs),
  lifts: JSON.parse(readFileSync(file(`${id}-lifts.json`), 'utf8')).lifts.map(l => l.name),
};
// Same as the app's norm(): "Rip’s Ride" and "Rip's Ride", "FIVE SuperChair" and "Five SuperChair" are one name
const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

function chromePath() {
  const tries = [process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = tries.find(p => p && existsSync(p));
  if (!found) throw new Error('No Chrome found: set CHROME_PATH');
  return found;
}

async function readFeed() {
  const browser = await puppeteer.launch({ executablePath: chromePath(), headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage();
    // Headless Chrome says so in its user agent, which bot filters look for; show the ordinary one instead
    await page.setUserAgent((await browser.userAgent()).replace('HeadlessChrome', 'Chrome'));
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(cfg.page, { waitUntil: 'domcontentloaded', timeout: 60e3 });
    await page.waitForFunction(() => window.FR?.TerrainStatusFeed?.Lifts, { timeout: 30e3 });
    return await page.evaluate(() => window.FR.TerrainStatusFeed);
  } finally {
    await browser.close();
  }
}

let feed;
try {
  feed = await readFeed();
  if (!feed.IsSuccessful || !feed.Lifts?.length) throw new Error('the page has no lift status in it' + (feed.ErrorDetails ? ': ' + JSON.stringify(feed.ErrorDetails) : ''));
} catch (e) {
  console.error(`Couldn’t read ${cfg.page}: ${e.message}`);
  process.exit(2);
}

// The resort's names -> this app's names
const byNorm = names => Object.fromEntries(names.map(n => [norm(n), n]));
const ourLift = byNorm(ours.lifts), ourRun = byNorm(ours.runs);
const lifts = {}, runs = {};
for (const l of feed.Lifts) {
  const name = ourLift[norm(cfg.liftNames[l.Name] || l.Name)];
  if (!name) continue; // carpets and others the app doesn't show
  lifts[name] = {
    status: l.Status, // "Open", "Closed", "OnHold", "Scheduled": the resort's own word, shown as it is
    opens: l.OpenTime || null, closes: l.CloseTime || null, // "08:30", Breckenridge time
    wait: l.WaitTimeInMinutes ?? null,
  };
}
for (const area of feed.GroomingAreas || []) {
  for (const t of area.Trails || []) {
    const name = ourRun[norm(cfg.runNames[t.Name] || t.Name)];
    if (!name || runs[name]) continue; // the same run listed twice: the first one wins
    runs[name] = { open: !!t.IsOpen, groomed: !!t.IsGroomed };
  }
}

// When the resort last updated the report. Vail writes it either as "2026-12-04T09:29:25.09-07:00" or as "/Date(1796401765099)/".
const ms = String(feed.Date).match(/\/Date\((\d+)\)\//);
const updated = ms ? new Date(+ms[1]).toISOString() : new Date(feed.Date).toISOString();

const out = {
  resort: id,
  source: cfg.page,
  fetched: new Date().toISOString(),
  updated,
  lifts, runs,
  // Lifts and runs in the app that the report doesn't list: they show no status
  missing: { lifts: ours.lifts.filter(n => !lifts[n]), runs: ours.runs.filter(n => !runs[n]) },
};
writeFileSync(file(`${id}-status.json`), JSON.stringify(out, null, 1));
const open = Object.values(lifts).filter(l => /open/i.test(l.status)).length;
const groomed = Object.values(runs).filter(r => r.groomed).length;
console.log(`${id}: ${open} of ${Object.keys(lifts).length} lifts open, ${groomed} runs groomed (report updated ${updated})` +
  (out.missing.lifts.length ? `; no status for lifts: ${out.missing.lifts.join(', ')}` : '') +
  (out.missing.runs.length ? `; no status for runs: ${out.missing.runs.join(', ')}` : ''));
