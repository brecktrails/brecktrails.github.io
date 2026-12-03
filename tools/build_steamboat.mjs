// Builds Steamboat from its official winter trail map:
//   public/data/steamboat.json                     where every run name is printed on the map, and each run's stats
//   public/maps/steamboat.jpg, steamboat-small.jpg the map as a picture
//   public/maps/steamboat-card.jpg, steamboat-og.jpg  pictures for the home page and for shared links
//
// Run from the project folder:  node tools/build_steamboat.mjs [--fetch] [--no-images]
// One-time setup, as for the other build tools (see the README):
//   npm i --no-save @napi-rs/canvas@0.1.100
//   pdf_download/steamboat_map.jpg   the trail map picture from steamboat.com (link in the README)
//
// How it works. Steamboat publishes its map as a picture, with no text a program can read. So the place of
// every run name and lift was read off the picture by eye and written down in tools/steamboat_labels.json:
// for each name, a line along the middle of its lettering (in the picture's pixels), the height of its
// capitals, and the difficulty symbol printed with it. This tool turns those into the app's tappable shapes
// and looks every name up on OpenSkiMap, with the same code the app uses (public/runstats.js).
// A new season's map means checking that file against the new picture: the tool draws every line in the file
// over the map in tools/out/steamboat_check.jpg, so a name that has moved shows up at a glance.
// --fetch downloads a fresh copy of Steamboat's runs into tools/out/steamboat_runs.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import vm from 'node:vm';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { hitShape } from './outline_labels.mjs';

const root = new URL('../', import.meta.url);
const arg = a => process.argv.includes(a);
const r1 = n => +n.toFixed(1);
const UNIT = 0.5; // the app's coordinates are half the picture's pixels, which keeps lettering the size it is at other resorts

// Names that OpenSkiMap spells differently from the map, or keeps in more than one part
const OSM_NAMES = {
  'Buddy’s Run': ['Buddy’s Run Upper', 'Buddy’s Run Lower'], 'Rainbow': ['Rainbow Upper', 'Rainbow Lower'], 'Vagabond': ['Vagabond Upper', 'Vagabond Lower'],
  'Why Not': ['Why Not Upper', 'Why Not Lower'], 'Sunshine Lift Line': ['Sunshine Lift Line Upper', 'Sunshine Liftline Lower'],
  'Highline': ['High Line'], 'Four Points Liftline': ['Four Points Lift Line'], 'BC Lift Line': ['BC Liftline'], 'Pony Express Liftline': ['Pony Express Liftline', 'Pony Express Lift Line'],
  'Skidaddle': ['Ski Daddle'], 'Head Wall': ['Headwall'], 'Maverick’s Superpipe': ['Maverick’s Half Pipe'], 'Lil’ Rodeo Terrain Park': ['Lil’ Rodeo Park'],
};
const LEAVE_OUT = ['Tomahawk Walk']; // a hiking route out of Morningside Park, not a run
// Sectors (see public/resorts/steamboat.js), from where a name sits on the map, in the picture's pixels.
// Approximate: the boundaries are drawn by eye.
function areaOf(l, x, y) {
  if (l.inset) return 'morningside';
  if (x < 760 && y > 500) return 'pioneer';
  if (x < 1350 && y < 720) return 'storm';
  if (x >= 1350 && y < 1000) return 'sunshine';
  return y < 1000 ? 'thunderhead' : 'base';
}

const typo = s => s.replace(/'/g, '’');
const src = JSON.parse(readFileSync(new URL('tools/steamboat_labels.json', root), 'utf8'));
const labels = [];
for (const r of src.runs) {
  const name = typo(r.name);
  if (LEAVE_OUT.includes(name)) continue;
  const mid = r.lines[0][r.lines[0].length >> 1];
  // one tappable shape per printed line (and one for a difficulty symbol printed apart from the name)
  for (const line of r.lines) labels.push({ name, area: areaOf(r, ...mid), ...(r.symbol ? { symbol: r.symbol } : {}), ...hitShape(line, r.h, UNIT, 0) });
}
// A run printed on both the main map and the Morningside close-up belongs where the main map has it
const byName = {};
for (const l of labels) (byName[l.name] ||= []).push(l);
for (const ls of Object.values(byName)) { const main = ls.find(l => l.area !== 'morningside'); if (main) for (const l of ls) l.area = main.area; }

// ---------- OpenSkiMap ----------
const sandbox = vm.createContext({ fetch, setTimeout, console, URLSearchParams });
vm.runInContext(readFileSync(new URL('public/runstats.js', root), 'utf8'), sandbox);
const { RunStats } = sandbox, b = RunStats.AREAS.steamboat.bbox;
mkdirSync(new URL('tools/out/', root), { recursive: true });
const osmPath = new URL('tools/out/steamboat_runs.json', root);
if (arg('--fetch') || !existsSync(osmPath)) {
  console.log('downloading runs.geojson from OpenSkiMap (about 850 MB, a few minutes)…');
  const res = await fetch('https://tiles.openskimap.org/geojson/runs.geojson');
  const keep = [];
  for await (const line of readline.createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity })) {
    if (!line.includes('-106.7') && !line.includes('-106.8')) continue;
    let f; try { f = JSON.parse(line.replace(/,\s*$/, '')); } catch { continue; }
    let c = f.geometry?.coordinates; while (Array.isArray(c?.[0])) c = c[0];
    if (c && c[0] > b.w && c[0] < b.e && c[1] > b.s && c[1] < b.n) keep.push(f);
  }
  writeFileSync(osmPath, JSON.stringify(keep));
}
const osm = JSON.parse(readFileSync(osmPath, 'utf8')).filter(f => f.properties.type === 'run' && (f.properties.uses || []).includes('downhill') && ['LineString', 'Polygon'].includes(f.geometry.type))
  .filter(f => { let c = f.geometry.coordinates; while (Array.isArray(c[0])) c = c[0]; return c[0] > b.w && c[0] < b.e && c[1] > b.s && c[1] < b.n; });
const runs = {}, noData = [], used = new Set(), mismatch = [];
const LEVEL = { novice: 'green', easy: 'green', intermediate: 'blue', advanced: 'black', expert: 'double', extreme: 'double', freeride: 'double' };
for (const [name, ls] of Object.entries(byName)) {
  const find = (OSM_NAMES[name] || [name]);
  const fs = osm.filter(f => find.some(n => RunStats.norm(n) === RunStats.norm(f.properties.name || '')));
  if (!fs.length) { noData.push(name); continue; }
  fs.forEach(f => used.add(f));
  runs[name] = { osmName: fs[0].properties.name, ...(OSM_NAMES[name] ? { find } : {}), ...RunStats.summarize(fs) };
  // The symbol printed on the map against OpenSkiMap's rating ("blueblack" is the map's advanced intermediate)
  const printed = ls.find(l => l.symbol)?.symbol, theirs = LEVEL[runs[name].difficulty];
  if (printed && theirs && printed.replace('blueblack', 'blue') !== theirs) mismatch.push(`${name} (map ${printed}, OpenSkiMap ${runs[name].difficulty})`);
}
const unused = [...new Set(osm.filter(f => !used.has(f) && f.properties.name).map(f => f.properties.name))];

// ---------- Output ----------
const im = await loadImage(readFileSync(new URL('pdf_download/steamboat_map.jpg', root)));
const W = r1(im.width * UNIT), H = r1(im.height * UNIT);
mkdirSync(new URL('public/data/', root), { recursive: true });
writeFileSync(new URL('public/data/steamboat.json', root), JSON.stringify({ built: statSync(osmPath).mtime.toISOString().slice(0, 10), width: W, height: H, labels: labels.map(({ symbol, ...l }) => l), runs }));
console.log(`${labels.length} labels for ${Object.keys(byName).length} runs (${Object.keys(runs).length} with stats)`);
if (noData.length) console.log('not on OpenSkiMap under this name: ' + noData.join(', '));
if (unused.length) console.log('on OpenSkiMap but not on the map: ' + unused.sort().join(', '));
if (mismatch.length) console.log(`rated differently on the map and on OpenSkiMap (${mismatch.length}): ` + mismatch.join('; '));

// The check picture: every run name's line in yellow and every lift's line and name in light blue
{
  const c = createCanvas(im.width, im.height), g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const draw = (line, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
  g.globalAlpha = 0.55;
  for (const r of src.runs) for (const line of r.lines) draw(line, '#ffe600', r.h * 1.3);
  for (const l of src.lifts) { draw(l.line, '#00d5ff', 4); draw(l.label, '#00d5ff', 12); }
  writeFileSync(new URL('tools/out/steamboat_check.jpg', root), c.toBuffer('image/jpeg', 80));
}

if (!arg('--no-images')) {
  mkdirSync(new URL('public/maps/', root), { recursive: true });
  for (const [file, scale, quality] of [['steamboat.jpg', 1, 86], ['steamboat-small.jpg', 0.5, 74]]) {
    const c = createCanvas(Math.round(im.width * scale), Math.round(im.height * scale));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    writeFileSync(new URL('public/maps/' + file, root), c.toBuffer('image/jpeg', quality));
  }
  // The upper mountain: the picture on the home page's Steamboat button (steamboat-card.jpg) and the preview
  // card when a Steamboat link is shared (steamboat-og.jpg, with the title on it). x, y, span in pixels.
  for (const [file, w, h, x, y, span, title] of [['steamboat-card.jpg', 900, 600, 760, 330, 1150], ['steamboat-og.jpg', 1200, 630, 300, 330, 1950, 'Steamboat Trail Explorer']]) {
    const c = createCanvas(w, h), g = c.getContext('2d');
    g.drawImage(im, x, y, span, span * h / w, 0, 0, w, h);
    if (title) {
      const shade = g.createLinearGradient(0, h - 240, 0, h);
      shade.addColorStop(0, 'rgba(8,22,40,0)'); shade.addColorStop(1, 'rgba(8,22,40,.92)');
      g.fillStyle = shade; g.fillRect(0, h - 240, w, 240);
      g.fillStyle = '#fff'; g.font = 'bold 58px Arial, sans-serif'; g.fillText(title, 56, h - 96);
      g.font = '30px Arial, sans-serif'; g.fillText('Tap any run on the map for its length, drop and steepness', 56, h - 48);
    }
    writeFileSync(new URL('public/maps/' + file, root), c.toBuffer('image/jpeg', 84));
  }
}
