// Builds Copper Mountain from its three official trail maps (the main map, and the close-ups of Copper Bowl
// and Spaulding Bowl):
//   public/data/copper.json                    where every run name is printed on each map, and each run's stats
//   public/maps/copper-<map>.jpg, -small.jpg   the three maps as pictures
//   public/maps/copper-card.jpg, copper-og.jpg pictures for the home page and for shared links
//
// Run from the project folder:  node tools/build_copper.mjs [--fetch] [--no-images]
// One-time setup, as for the other build tools (see the README):
//   npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100
//   pdf_download/copper_front_map.pdf, copper_bowl_map.pdf, copper_spaulding_map.pdf  (links in the README)
//
// How it works. Copper draws its run names as letter shapes, not as text, so a PDF reader finds no words.
// tools/outline_labels.mjs finds the names by shape instead: letters of the right color and size, grouped
// into words and then into whole names, which gives exactly where each name sits and how it bends. What each
// group SAYS was read off the map by eye: the tables below give a point on each name and the name there.
// The tool reports any group nobody named and any name that found no group, so nothing is skipped silently.
// The handful of names that are real text in the PDF are picked up as text.
//
// Stats come from OpenSkiMap by name, with the same code the app uses (public/runstats.js). --fetch downloads
// a fresh copy of Copper's runs into tools/out/copper_runs.json.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import vm from 'node:vm';
import { createCanvas } from '@napi-rs/canvas';
import { shapesOf, findLabels, distToLine, hitShape } from './outline_labels.mjs';

const root = new URL('../', import.meta.url);
const arg = a => process.argv.includes(a);
const r1 = n => +n.toFixed(1);

// ---------- The three maps ----------
// unit: what the app's coordinates are, as a multiple of the PDF's points. The Copper Bowl close-up is drawn
//       three times the size of the others; a third of a point keeps its lettering about the same size on screen.
// h:    the height of a capital letter in run names, in PDF points
// names: [x, y, name]: a point (PDF points) on a name printed on this map. A name on two lines gets two entries.
// text:  names that are real text in the PDF: the words to look for (in capitals, as printed)
// skip:  points on lettering that isn't a run (boundary signs, peak names)
const BLACK = ['35,31,32', '1,1,1', '0,0,0', '13,13,13', '44,46,53', '12,13,12'], BLUE = ['10,132,199', '3,138,205'], GREEN = ['0,165,77'];
const families = Object.fromEntries([...BLACK.map(c => [c, 'black']), ...BLUE.map(c => [c, 'blue']), ...GREEN.map(c => [c, 'green'])]);
const MAPS = [
  { id: 'bowl', pdf: 'pdf_download/copper_bowl_map.pdf', unit: 1 / 3, h: 21, sharp: 1.9, small: 0.75,
    names: [
      [1111, 486, 'Lallarookh'], [1194, 542, 'Iron Mask'], [1285, 535, 'Schaefer’s'], [1368, 597, 'Bradley’s Plunge'],
      [917, 597, 'Summit Stash'], [889, 632, 'Falcon Alley'], [819, 708, 'Western Slope'], [764, 743, 'The Taco'],
      [1472, 694, 'Matchless'], [1680, 680, 'Six Shooter'], [1653, 757, 'Julie’s Vision'], [1472, 972, 'Golden Crest'],
      [1462, 934, 'Otto Bahn'], [1570, 1033, 'Otto Bahn'], [1174, 1180, 'Colorado Blvd'], [1417, 1118, 'Alicante'],
      [1333, 1201, 'Rattler'], [1792, 1292, 'Lillie G'], [736, 910, 'Ram’s Run'], [944, 1056, 'Buffalo Stampede'],
      [861, 1243, 'The Springs'], [354, 1125, 'Boulderado'], [528, 1180, 'Valentine’s'], [653, 1222, 'Denverite'],
    ],
    skip: [[630, 494], [283, 1312], [376, 1512], [944, 1553]] },
  { id: 'spaulding', pdf: 'pdf_download/copper_spaulding_map.pdf', unit: 1, h: 6.3, sharp: 4.6, small: 2.4,
    names: [
      [37, 123, 'Boardwalk'], [104, 185, 'Calendar Chute'], [121, 169, 'Patrol Chute'], [142, 162, 'Cornice Chute'],
      [187, 160, 'So Fine'], [217, 173, 'Pacific Cornice'], [254, 185, 'Atlantic Cornice'], [290, 192, 'Triple Zero'],
      [312, 192, 'Double Zero'], [352, 188, 'Drain Pipe'], [395, 185, 'Resolution Bowl'], [395, 193, 'Resolution Bowl'],
      [98, 221, 'Marvin Garden'], [87, 238, 'Park Place'], [285, 268, 'Spaulding Glades'], [285, 277, 'Spaulding Glades'],
      [360, 308, 'Hodson’s Cut'], [431, 304, 'Highline'], [452, 296, 'Sawtooth'], [481, 308, 'Cabin Chute'], [473, 233, 'Slot Car Track'],
    ],
    skip: [[139, 57], [172, 277], [552, 300], [529, 353], [499, 475]] },
  { id: 'front', pdf: 'pdf_download/copper_front_map.pdf', unit: 1, h: 4.5, sharp: 3.2, small: 1.3,
    names: [
      [443, 402, 'Spaulding Ridge'], [351, 432, 'Triple Zero'], [341, 457, 'Drain Pipe'], [226, 486, 'Hodson’s Cut'],
      [335, 477, 'Resolution Bowl'], [335, 483, 'Resolution Bowl'], [252, 513, 'Highline'], [220, 552, 'Sawtooth'], [208, 579, 'Cabin Chute'],
      [311, 533, 'Slot Car Track'], [302, 566, 'Oh No'], [355, 502, 'Andy’s Encore'], [360, 564, 'West Encore'], [391, 555, 'Collage'],
      [414, 517, 'Copperopolis'], [411, 488, 'Brennan’s Grin'], [410, 460, 'CDL’s Trail #20'], [458, 486, 'Mine Dump'], [423, 596, '17 Glade'],
      [478, 252, 'Boulderado'], [512, 255, 'Denverite'], [544, 294, 'Ram’s Run'], [574, 285, 'Buffalo Stampede'], [594, 271, 'The Taco'],
      [611, 288, 'Western Slope'], [525, 324, 'Lillie G'], [665, 311, 'Buzzard’s Alley'], [678, 327, 'Union Peak'], [699, 333, 'Kaboom'],
      [734, 349, 'Revenge'], [744, 377, 'Endeavor'], [727, 399, 'Little Trees'], [684, 433, 'Spillway'], [675, 448, 'Upper Sluice'],
      [831, 335, 'Far West'], [822, 329, 'Far West'], [783, 342, 'Timber Ridge'], [840, 395, 'Gold Digger'], [818, 416, 'Guthrie’s Chute'], [831, 460, 'Soliloquy'], [925, 579, 'Soliloquy'],
      [566, 376, 'Upper Enchanted Forest'], [566, 383, 'Upper Enchanted Forest'], [566, 390, 'Upper Enchanted Forest'],
      [475, 411, 'Bariloche'], [499, 391, 'Hallelujah Ridge'], [499, 491, 'Hallelujah'], [564, 464, 'Ute Overlook'], [561, 474, 'Slip Not'],
      [555, 491, 'Looking Glass'], [547, 508, 'Cache Glades'], [594, 438, 'Wheeler Creek'], [634, 386, 'Union Park'], [609, 464, 'Union Gap'],
      [618, 480, 'Sluice'], [643, 482, 'Coppertone'], [588, 610, 'Coppertone'], [671, 508, 'High Point'], [686, 520, 'Family Cross'],
      [475, 485, 'Ptarmigan'], [474, 577, 'Rhapsody'], [572, 558, 'See & Ski'], [606, 555, 'EZ Road'], [561, 577, 'Sail Away Glade'],
      [628, 573, 'I-Dropper'], [665, 594, 'Liberty'], [711, 588, 'Woodwinds'], [737, 549, 'American Flyer'], [790, 508, 'Little Burn'],
      [786, 558, 'The Moz'], [828, 558, 'Windsong'], [843, 511, 'Tempo'], [855, 573, 'Copperfield'], [882, 538, 'Jacque’s Pique'],
      [907, 303, 'Union Meadows'], [885, 399, 'Colman’s Retreat'], [973, 579, 'Roundabout'], [860, 827, 'Roundabout'],
      [249, 622, 'Far East'], [249, 650, 'Too Much'], [261, 679, 'Triple Treat'], [282, 706, 'Formidable'], [294, 721, 'Black Bear Glade'],
      [307, 734, 'Free Fall Glade'], [320, 760, 'Treble Cliff'], [264, 788, 'Bee Traverse'], [307, 825, 'Home Run'], [358, 759, 'Rosi’s Run'],
      [377, 726, 'Overlode'], [396, 760, 'Ore Deal'], [391, 676, 'Andy’s Encore'], [427, 666, 'Collage'], [444, 794, 'Skid Road'], [584, 662, 'Skid Road'],
      [408, 837, 'Green Acres'], [408, 842, 'Green Acres'], [499, 622, 'Main Vein'], [489, 666, 'Bouncer'], [537, 621, 'Bittersweet'],
      [544, 669, 'Foul Play'], [530, 682, 'Fair Play'], [591, 699, 'Leap Frog'], [656, 653, 'Carefree'], [559, 772, 'Lower Carefree'],
      [497, 800, 'Frank’s Fave'], [619, 791, 'Loverly'], [633, 843, 'Bridgeway'], [683, 774, 'Scooter'], [668, 835, 'Sno-Deal'],
      [708, 803, 'Hidden Vein'], [718, 732, 'Vein Glory'], [743, 706, 'Easy Feelin’'], [772, 644, 'Minor Matter'], [793, 709, 'Woodwinds Traverse'],
      [847, 768, 'Prospector'], [873, 655, 'Clear Cut'], [669, 693, 'Central Park'], [669, 699, 'Central Park'],
      [935, 634, 'I-Way'], [922, 729, 'Fairway'], [1020, 732, 'West Ten Mile'],
    ],
    text: { 'Lower Enchanted Forest': ['LOWER', 'ENCHANTED', 'FOREST'], 'Log Chute': ['LOG', 'CHUTE'], 'West Village Traverse': ['WEST VILLAGE', 'TRAVERSE'], 'High Point Bypass': ['HIGH POINT', 'BYPASS'],
      'Jackstraw Trees': ['JACKSTRAW', 'TREES'], 'Lyman Lane': ['LYMAN LANE'], 'Kokomo Glade': ['KOKOMO', 'GLADE'] },
    letters: ['Pine Cone Alley', 'Timber Road'], // printed as text, one letter at a time along a bend
    skip: [ // terrain parks and progression parks, the two bowls' own names (they are links, below), boundary and
      // closure signs, roads, parking and village names; and two names the PDF draws twice (Sno-Deal, Carefree)
      [541, 827], [863, 784], [723, 626], [468, 814], [452, 820], [407, 350], [403, 357], [789, 231], [353, 348], [756, 215], [156, 528],
      [1013, 404], [1033, 748], [193, 605], [80, 536], [257, 821], [106, 204], [523, 533], [101, 717], [194, 993], [712, 865], [515, 983],
      [555, 983], [700, 943], [326, 950], [261, 951], [371, 990], [969, 983], [945, 576], [667, 836], [559, 770],
    ],
    // "See inset" boxes on the main map: tapping one opens that close-up. [x0, y0, x1, y1] in PDF points.
    links: [{ to: 'spaulding', box: [386, 344, 426, 386] }, { to: 'bowl', box: [768, 226, 818, 260] }, { to: 'bowl', box: [521, 209, 553, 220] }] },
];
// Names that OpenSkiMap spells differently from the map, or keeps in more than one part
const OSM_NAMES = {
  'The Taco': ['The Taco / Curecanti'], 'Slip Not': ['Slip Knot'], 'Free Fall Glade': ['Freefall Glade'], 'Marvin Garden': ['Marvin Gardens'],
  'Lallarookh': ['Lallarookn', 'Lallarookh'], 'Colorado Blvd': ['Colorado Boulevard'],
};
// Sectors (see public/resorts/copper.js). A run printed on a close-up belongs to that bowl; the rest go by
// where their name sits on the main map: Union Peak's side of the upper mountain (above about y = 470), then east to west.
function frontArea(x, y) {
  if (y < 470) return x >= 585 ? 'union' : 'center';
  return x < 470 ? 'east' : x < 690 ? 'center' : 'west';
}

// ---------- Read the maps ----------
const labels = [], links = [], maps = {}, rendered = {};
for (const M of MAPS) {
  const { shapes, text, page, W, H } = await shapesOf(new URL(M.pdf, root));
  maps[M.id] = { width: r1(W * M.unit), height: r1(H * M.unit) };
  const found = findLabels(shapes, { families, h: M.h });
  const taken = new Map();
  for (const [x, y, name] of M.names) {
    const best = found.map(l => [distToLine([x, y], l.line), l]).sort((a, b) => a[0] - b[0])[0];
    if (!best || best[0] > 4 * M.h) { console.log(`${M.id}: NO LETTERING FOUND at ${x},${y} for ${name}`); continue; }
    if (taken.has(best[1])) { if (taken.get(best[1]) !== name) console.log(`${M.id}: ${name} at ${x},${y} points at the lettering already read as ${taken.get(best[1])}`); continue; }
    taken.set(best[1], name);
    labels.push({ name, map: M.id, at: best[1].line[best[1].line.length >> 1], ...hitShape(best[1].line, best[1].h, M.unit) });
  }
  for (const [name, words] of Object.entries(M.text || {})) {
    const items = text.filter(i => words.includes(i.s) && i.h < 8).filter((i, n, all) => all.findIndex(o => o.s === i.s && Math.hypot(o.x - i.x, o.y - i.y) < 2) === n);
    if (items.length !== words.length) console.log(`${M.id}: expected ${words.length} pieces of text for ${name}, found ${items.length}`);
    for (const i of items) labels.push({ name, map: M.id, at: [i.x, i.y], x: r1(i.x * M.unit), y: r1(i.y * M.unit), w: r1(i.w * M.unit), h: r1(i.h * 0.72 * M.unit), rot: r1(i.rot), lines: 1, lead: 0 });
  }
  const single = text.filter(i => i.s.length === 1), row = single.map(i => i.s).join('');
  for (const name of M.letters || []) {
    const want = name.toUpperCase().replace(/[^A-Z]/g, ''), n = row.indexOf(want);
    if (n < 0) { console.log(`${M.id}: the letters of ${name} were not found`); continue; }
    const items = single.slice(n, n + want.length);
    labels.push({ name, map: M.id, at: [items[0].x, items[0].y], x: r1(items[0].x * M.unit), y: r1(items[0].y * M.unit), w: r1(items[0].w * M.unit), h: r1(items[0].h * 0.72 * M.unit), rot: r1(items[0].rot), lines: 1, pts: items.map(i => [r1(i.x * M.unit), r1(i.y * M.unit)]) });
  }
  const skipped = l => (M.skip || []).some(p => distToLine(p, l.line) < 2 * M.h);
  // The same name drawn a second time on top of itself is not a second label
  const twin = l => [...taken.keys()].some(o => o.fam === l.fam && l.line.filter(p => distToLine(p, o.line) < 0.8 * M.h).length > 0.8 * l.line.length);
  const loose = found.filter(l => !taken.has(l) && !skipped(l) && !twin(l));
  if (loose.length) console.log(`${M.id}: lettering nobody named (middle point, color, letters): ` + loose.map(l => `${l.line[l.line.length >> 1].map(Math.round)} ${l.fam} ${l.letters}`).join(' | '));
  for (const k of M.links || []) links.push({ map: M.id, to: k.to, box: k.box.map(v => r1(v * M.unit)) });

  // The map as a picture
  const S = M.sharp, vp = page.getViewport({ scale: S });
  const canvas = createCanvas(Math.round(vp.width), Math.round(vp.height)), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  rendered[M.id] = { canvas, S, W, H };
}
// Sectors
const byName = {};
for (const l of labels) (byName[l.name] ||= []).push(l);
for (const [name, ls] of Object.entries(byName)) {
  const inset = ls.find(l => l.map !== 'front');
  const area = inset ? inset.map : frontArea(...ls[0].at);
  for (const l of ls) l.area = area;
}

// ---------- OpenSkiMap ----------
const sandbox = vm.createContext({ fetch, setTimeout, console, URLSearchParams });
vm.runInContext(readFileSync(new URL('public/runstats.js', root), 'utf8'), sandbox);
const { RunStats } = sandbox, AREA = RunStats.AREAS.copper;
mkdirSync(new URL('tools/out/', root), { recursive: true });
const osmPath = new URL('tools/out/copper_runs.json', root);
if (arg('--fetch') || !existsSync(osmPath)) {
  console.log('downloading runs.geojson from OpenSkiMap (about 850 MB, a few minutes)…');
  const res = await fetch('https://tiles.openskimap.org/geojson/runs.geojson');
  const keep = [], b = AREA.bbox;
  for await (const line of readline.createInterface({ input: Readable.fromWeb(res.body), crlfDelay: Infinity })) {
    if (!line.includes('-106.1') && !line.includes('-106.2')) continue;
    let f; try { f = JSON.parse(line.replace(/,\s*$/, '')); } catch { continue; }
    let c = f.geometry?.coordinates; while (Array.isArray(c?.[0])) c = c[0];
    if (c && c[0] > b.w && c[0] < b.e && c[1] > b.s && c[1] < b.n) keep.push(f);
  }
  writeFileSync(osmPath, JSON.stringify(keep));
}
const b = AREA.bbox;
const osm = JSON.parse(readFileSync(osmPath, 'utf8')).filter(f => f.properties.type === 'run' && (f.properties.uses || []).includes('downhill') && ['LineString', 'Polygon'].includes(f.geometry.type))
  .filter(f => { let c = f.geometry.coordinates; while (Array.isArray(c[0])) c = c[0]; return c[0] > b.w && c[0] < b.e && c[1] > b.s && c[1] < b.n; });
const runs = {}, noData = [], used = new Set();
for (const name of Object.keys(byName)) {
  const find = OSM_NAMES[name] || [name];
  const fs = osm.filter(f => find.some(n => RunStats.norm(n) === RunStats.norm(f.properties.name || '')));
  if (!fs.length) { noData.push(name); continue; }
  fs.forEach(f => used.add(f));
  runs[name] = { osmName: fs[0].properties.name, ...(OSM_NAMES[name] ? { find } : {}), ...RunStats.summarize(fs) };
}
const unused = [...new Set(osm.filter(f => !used.has(f) && f.properties.name).map(f => f.properties.name))];

// ---------- Output ----------
mkdirSync(new URL('public/data/', root), { recursive: true });
const out = labels.map(({ at, ...l }) => l).sort((a, b) => MAPS.findIndex(m => m.id === b.map) - MAPS.findIndex(m => m.id === a.map)); // main map first
writeFileSync(new URL('public/data/copper.json', root), JSON.stringify({ built: statSync(osmPath).mtime.toISOString().slice(0, 10), maps, labels: out, links, runs }));
console.log(`${out.length} labels for ${Object.keys(byName).length} runs (${Object.keys(runs).length} with stats) on ${MAPS.length} maps`);
console.log(MAPS.map(m => `${m.id}: ${out.filter(l => l.map === m.id).length}`).join(', '));
if (noData.length) console.log('not on OpenSkiMap under this name: ' + noData.join(', '));
if (unused.length) console.log('on OpenSkiMap but not on the maps: ' + unused.sort().join(', '));

if (!arg('--no-images')) {
  mkdirSync(new URL('public/maps/', root), { recursive: true });
  for (const M of MAPS) {
    const { canvas, S, W, H } = rendered[M.id];
    writeFileSync(new URL(`public/maps/copper-${M.id}.jpg`, root), canvas.toBuffer('image/jpeg', 82));
    const c = createCanvas(Math.round(W * M.small), Math.round(H * M.small));
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    writeFileSync(new URL(`public/maps/copper-${M.id}-small.jpg`, root), c.toBuffer('image/jpeg', 74));
    // For checking by eye: the tappable shapes drawn over the map (tools/out/copper_check_<map>.jpg)
    const chk = createCanvas(canvas.width, canvas.height), g = chk.getContext('2d');
    g.drawImage(canvas, 0, 0);
    const K = S / M.unit;
    const box = (x, y, w, h, rot, pad, color) => {
      const r = rot * Math.PI / 180, d = [Math.cos(r), -Math.sin(r)], u = [-Math.sin(r), -Math.cos(r)];
      const pt = (a, bb) => [(x + a * d[0] + bb * u[0]) * K, (y + a * d[1] + bb * u[1]) * K];
      const ps = [pt(-pad, -0.3 * h - pad), pt(w + pad, -0.3 * h - pad), pt(w + pad, h + pad), pt(-pad, h + pad)];
      g.fillStyle = color; g.beginPath(); ps.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill();
    };
    for (const l of out.filter(o => o.map === M.id)) {
      const color = runs[l.name] ? 'rgba(255,0,255,.4)' : 'rgba(255,120,0,.5)';
      if (l.pts) l.pts.forEach((p, i) => { const q = l.pts[i + 1] || [p[0] + (p[0] - l.pts[i - 1][0]), p[1] + (p[1] - l.pts[i - 1][1])]; box(p[0], p[1], Math.hypot(q[0] - p[0], q[1] - p[1]), l.h, -Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI, 1.5, color); });
      else box(l.x, l.y, l.w, l.h, l.rot, 2, color);
    }
    g.fillStyle = 'rgba(0,200,255,.4)';
    for (const k of links.filter(o => o.map === M.id)) g.fillRect(k.box[0] * K, k.box[1] * K, (k.box[2] - k.box[0]) * K, (k.box[3] - k.box[1]) * K);
    writeFileSync(new URL(`tools/out/copper_check_${M.id}.jpg`, root), chk.toBuffer('image/jpeg', 80));
  }
  // The upper mountain on the main map: the picture on the home page's Copper button (copper-card.jpg) and
  // the preview card when a Copper link is shared (copper-og.jpg, with the title on it)
  const { canvas, S } = rendered.front;
  for (const [file, w, h, x, y, span, title] of [['copper-card.jpg', 900, 600, 330, 215, 640], ['copper-og.jpg', 1200, 630, 120, 190, 1060, 'Copper Mountain Trail Explorer']]) {
    const c = createCanvas(w, h), g = c.getContext('2d');
    g.drawImage(canvas, x * S, y * S, span * S, span * h / w * S, 0, 0, w, h);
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
