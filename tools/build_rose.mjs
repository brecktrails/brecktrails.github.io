// Builds Mt. Rose from its two official trail maps (the Main Lodge side, and Slide Bowl above Winters Creek
// Lodge):
//   public/data/rose.json                      where every run name is printed on each map, and each run's stats
//   public/maps/rose-<map>.jpg, -small.jpg     the two maps as pictures
//   public/maps/rose-card.jpg, rose-og.jpg     pictures for the home page and for shared links
//
// Run from the project folder:  node tools/build_rose.mjs [--fetch] [--no-images]
// One-time setup, as for the other build tools (see the README):
//   npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100
//   pdf_download/rose_front_map.jpg, rose_slide_map.jpg   the map pictures from skirose.com (links in the README)
// (No PDF is read here, but tools/outline_labels.mjs, used for the tappable shapes, needs pdfjs installed.)
//
// How it works. Mt. Rose publishes its maps as pictures, with no text a program can read. So the place of
// every run name and lift was read off the pictures by eye and written down in tools/rose_labels.json: for
// each map, each run's area and difficulty symbol, and for each place its name is printed, a line along the
// middle of the lettering (in the picture's pixels) and the height of its capitals. This tool turns those
// into the app's tappable shapes and looks every name up on OpenSkiMap, with the same code the app uses
// (public/runstats.js).
// A new season's map means checking that file against the new picture: the tool draws every line in the file
// over each map in tools/out/rose_check_<map>.jpg, so a name that has moved shows up at a glance.
// --fetch downloads a fresh copy of Mt. Rose's runs into tools/out/rose_runs.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import vm from 'node:vm';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { hitShape } from './outline_labels.mjs';

const root = new URL('../', import.meta.url);
const arg = a => process.argv.includes(a);
const r1 = n => +n.toFixed(1);
const UNIT = 0.6; // the app's coordinates, as a multiple of either picture's pixels: keeps lettering the size it is at other resorts

// Names that OpenSkiMap spells differently from the map
const OSM_NAMES = { 'Hollywood Chute': ['Hollywood'] };
// Tapping the Winters Creek Lodge sign on the front map opens the Slide map. [x0, y0, x1, y1] in pixels.
const LINKS = [{ map: 'front', to: 'slide', box: [245, 344, 309, 384] }];

// ---------- The maps ----------
const typo = s => s.replace(/'/g, '’');
const src = JSON.parse(readFileSync(new URL('tools/rose_labels.json', root), 'utf8'));
const labels = [], maps = {}, pictures = {};
for (const [id, m] of Object.entries(src.maps)) { // front, then slide
  const file = readFileSync(new URL('pdf_download/' + m.image, root)), im = await loadImage(file);
  if (im.width !== m.width || im.height !== m.height) throw new Error(`${m.image} is ${im.width} × ${im.height}, not ${m.width} × ${m.height}: the resort has published a new map, so the positions in tools/rose_labels.json no longer apply`);
  pictures[id] = { file, im };
  maps[id] = { width: r1(im.width * UNIT), height: r1(im.height * UNIT) };
  // one tappable shape per printed line
  for (const r of m.runs) for (const line of r.lines) labels.push({ name: typo(r.name), area: r.area, map: id, ...(r.symbol ? { symbol: r.symbol } : {}), ...hitShape(line, r.h, UNIT, 0) });
}
const links = LINKS.map(k => ({ ...k, box: k.box.map(v => r1(v * UNIT)) }));
const byName = {};
for (const l of labels) (byName[l.name] ||= []).push(l);

// ---------- OpenSkiMap ----------
const sandbox = vm.createContext({ fetch, setTimeout, console, URLSearchParams });
vm.runInContext(readFileSync(new URL('public/runstats.js', root), 'utf8'), sandbox);
const { RunStats } = sandbox, b = RunStats.AREAS.rose.bbox;
mkdirSync(new URL('tools/out/', root), { recursive: true });
const osmPath = new URL('tools/out/rose_runs.json', root);
if (arg('--fetch') || !existsSync(osmPath)) {
  console.log('downloading runs.geojson from OpenSkiMap (about 850 MB, a few minutes)…');
  const res = await fetch('https://tiles.openskimap.org/geojson/runs.geojson');
  if (!res.ok) throw new Error('runs.geojson ' + res.status);
  const keep = [];
  for await (const line of readline.createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity })) {
    if (!line.includes('-119.8') && !line.includes('-119.9')) continue;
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
  const find = OSM_NAMES[name] || [name];
  const fs = osm.filter(f => find.some(n => RunStats.norm(n) === RunStats.norm(f.properties.name || '')));
  if (!fs.length) { noData.push(name); continue; }
  fs.forEach(f => used.add(f));
  runs[name] = { osmName: fs[0].properties.name, ...(OSM_NAMES[name] ? { find } : {}), ...RunStats.summarize(fs) };
  // The symbol printed on the map against OpenSkiMap's rating
  const printed = ls.find(l => l.symbol)?.symbol, theirs = LEVEL[runs[name].difficulty];
  if (printed && theirs && printed !== theirs) mismatch.push(`${name} (map ${printed}, OpenSkiMap ${runs[name].difficulty})`);
}
const unused = [...new Set(osm.filter(f => !used.has(f) && f.properties.name).map(f => f.properties.name))];

// ---------- Output ----------
mkdirSync(new URL('public/data/', root), { recursive: true });
writeFileSync(new URL('public/data/rose.json', root), JSON.stringify({ built: statSync(osmPath).mtime.toISOString().slice(0, 10), maps, labels: labels.map(({ symbol, ...l }) => l), links, runs }));
console.log(`${labels.length} labels for ${Object.keys(byName).length} runs (${Object.keys(runs).length} with stats) on ${Object.keys(maps).length} maps`);
console.log(Object.keys(maps).map(id => `${id}: ${labels.filter(l => l.map === id).length}`).join(', '));
if (noData.length) console.log('not on OpenSkiMap under this name: ' + noData.join(', '));
if (unused.length) console.log('on OpenSkiMap but not on the maps: ' + unused.sort().join(', '));
if (mismatch.length) console.log(`rated differently on the map and on OpenSkiMap (${mismatch.length}): ` + mismatch.join('; '));

// The check pictures: every run name's line in yellow, every lift's line and name in light blue, and the
// places that open the other map outlined in pink
for (const [id, m] of Object.entries(src.maps)) {
  const { im } = pictures[id];
  const c = createCanvas(im.width, im.height), g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const draw = (line, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
  g.globalAlpha = 0.55;
  for (const r of m.runs) for (const line of r.lines) draw(line, '#ffe600', r.h * 1.3);
  for (const l of m.lifts) { draw(l.line, '#00d5ff', 4); draw(l.label, '#00d5ff', 12); }
  for (const { box: [x0, y0, x1, y1] } of LINKS.filter(k => k.map === id)) draw([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], '#ff00ff', 3);
  writeFileSync(new URL(`tools/out/rose_check_${id}.jpg`, root), c.toBuffer('image/jpeg', 80));
}

if (!arg('--no-images')) {
  mkdirSync(new URL('public/maps/', root), { recursive: true });
  for (const [id, scale] of [['front', 0.5], ['slide', 0.7]]) {
    const { file, im } = pictures[id];
    // The full-size picture is the resort's own file: it is already small, and saving it again only blurs it
    writeFileSync(new URL(`public/maps/rose-${id}.jpg`, root), file);
    const c = createCanvas(Math.round(im.width * scale), Math.round(im.height * scale));
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    writeFileSync(new URL(`public/maps/rose-${id}-small.jpg`, root), c.toBuffer('image/jpeg', 78));
  }
  // The middle of the front map: the picture on the home page's Mt. Rose button (rose-card.jpg) and the
  // preview card when a Mt. Rose link is shared (rose-og.jpg, with the title on it). x, y, span in pixels.
  const { im } = pictures.front;
  for (const [file, w, h, x, y, span, title] of [['rose-card.jpg', 900, 600, 620, 60, 1000], ['rose-og.jpg', 1200, 630, 250, 60, 1500, 'Mt. Rose Trail Explorer']]) {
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
