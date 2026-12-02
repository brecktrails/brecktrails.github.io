// Builds everything the Pila app needs from the official piste map PDF and OpenSkiMap:
//   public/data/pila.json                                  piste labels on the map + stats per piste
//   public/maps/pila.jpg, pila-small.jpg                   the mountain painting, cropped out of the PDF
//   public/maps/pila-card.jpg, pila-og.jpg                 pictures for the home page and for shared links
//
// One-time setup (not committed):  npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100
// Inputs (not committed):
//   pdf_download/pila_map.pdf      the official piste map ("skirama"), from pila.it
//   tools/out/pila_runs.json       this resort's runs from OpenSkiMap. Created on first use with --fetch, which
//                                  reads https://tiles.openskimap.org/geojson/runs.geojson (about 850 MB, every
//                                  ski run in the world) without keeping it, or with --bulk <path to a copy of it>
// Run from the project folder:  node tools/build_pila.mjs [--fetch | --bulk path/to/runs.geojson] [--no-images]
//
// How it works: as at Zermatt, pistes are numbered. The PDF holds every number printed on the map as text
// (with its position) and a table below the map that gives each number a name and a length. The color of
// the disc behind a number is the official difficulty. Two things are written by hand below, because the
// map doesn't say them: which part of the mountain each piste belongs to, and which connecting piste each
// "R" (raccordo) disc stands for.
import { readFileSync, writeFileSync, existsSync, mkdirSync, createReadStream, statSync } from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import vm from 'node:vm';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';

const root = new URL('../', import.meta.url);
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true; };

// The mountain painting within the PDF page (PDF points, origin top-left); the tables are below it
const CROP = { x0: 0, y0: 0, x1: 1048.8, y1: 557 };
const BOX = { w: 7.26, e: 7.35, s: 45.64, n: 45.75 }; // around the ski area, down to Aosta
const key = ref => ref.toLowerCase().replace(/\s+/g, '');
const r1 = n => +n.toFixed(1);
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

// Sector of each piste number. The map has no sectors of its own: these group pistes by the lift that
// serves them, as in public/resorts/pila.js.
const AREA_OF = {
  village: ['20', '26', '28', '29'],
  chamole: ['1', '2', '3'],
  lanouva: ['4', '5', '6', '22', '23', '24'],
  couis1: ['7', '8', '9', '9a', '9b', '27'],
  leisse: ['12', '13', '14', '15', '25', '30'],
  couis2: ['10', '11', '16', '17', '18', '19', '19a'],
};
// Names OpenSkiMap spells differently from the map
const ALIASES = { 8: ['Tsa Creusia', '8 Tsa Creusia'] };
// The "R" discs: connecting pistes, which the map's table only calls "Raccordo". Each is told apart by
// where its disc is on the map (PDF points) and named here after the pistes it links. `from` is where the
// piste starts on OpenSkiMap [longitude, latitude], which is how its line is found there.
const CONNECTIONS = [
  { at: [282, 210], title: 'Chamolé–La Châtelaine', area: 'chamole', from: [[7.3259, 45.6755], [7.3252, 45.675]], ref: 'R' },
  { at: [255, 236], title: 'Du Bois–Gorraz (upper)', area: 'chamole', from: [[7.3226, 45.6794]] },
  { at: [268, 349], title: 'Gorraz–Du Bois (lower)', area: 'chamole', from: [[7.3162, 45.6799]] },
  { at: [331, 274], title: 'Plan Perdu–Gorraz', area: 'lanouva', from: [[7.3186, 45.6752]] },
  { at: [435, 196], title: 'La Nouva–Couis', area: 'couis1', from: [[7.3208, 45.6687]] },
  { at: [478, 186], title: 'Couis 1–Platta de Grévon', area: 'couis1', from: [[7.3148, 45.6644]] },
  { at: [635, 82], title: 'Platta de Grévon–Couis 2', area: 'couis1', from: [[7.3074, 45.6554]] },
  { at: [492, 268], title: 'La Nouva–Pré Noir', area: 'leisse', from: [[7.3094, 45.674], [7.3078, 45.6757]] },
];

// ---------- Read the PDF ----------
const pdf = await getDocument({ data: new Uint8Array(readFileSync(new URL('pdf_download/pila_map.pdf', root))) }).promise;
const page = await pdf.getPage(1);
const pageH = page.getViewport({ scale: 1 }).height;
const items = (await page.getTextContent()).items.filter(i => i.str.trim()).map(i => {
  const [a, b, c, d, e, f] = i.transform;
  return { s: i.str.trim(), x: e, y: pageH - f, h: Math.hypot(c, d), w: i.width, font: i.fontName.replace(/^.*_/, '') };
});

// The table below the map: a number, its name on the same line to the right, then its length in meters
const inTable = i => i.y > 585 && i.x < 555;
const legend = {}; // "9a" -> { ref, name, mapLengthM }
for (const n of items.filter(i => inTable(i) && i.font === 'f1' && /^\d+[ab]?$/.test(i.s))) {
  const onLine = (i, from, to) => inTable(i) && Math.abs(i.y - n.y) < 4 && i.x - n.x > from && i.x - n.x < to;
  const name = items.find(i => i.font === 'f8' && onLine(i, 5, 25));
  const length = items.find(i => i.font === 'f9' && onLine(i, 80, 125));
  legend[key(n.s)] = { ref: n.s, name: name ? name.s.replace(/[`']/g, '’') : null, mapLengthM: length ? +length.s.replace('.', '') : null };
}

// Render the page once at 3x: used for the map images and to read the disc color behind each number
const S = 3;
const vp = page.getViewport({ scale: S });
const canvas = createCanvas(Math.round(vp.width), Math.round(vp.height));
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
await page.render({ canvasContext: ctx, viewport: vp }).promise;

// Blue, red or black: the color of most of the disc (the number itself is white)
function officialColor(cx, cy, r) {
  const x0 = Math.round((cx - r) * S), y0 = Math.round((cy - r) * S), n = Math.round(2 * r * S);
  const d = ctx.getImageData(x0, y0, n, n).data, votes = {};
  for (let i = 0; i < d.length; i += 4) {
    const px = (i / 4) % n - n / 2, py = Math.floor(i / 4 / n) - n / 2;
    if (Math.hypot(px, py) > r * S * 0.85) continue; // stay inside the disc
    const [r_, g, b] = [d[i], d[i + 1], d[i + 2]], max = Math.max(r_, g, b), min = Math.min(r_, g, b);
    if (min > 190) continue;
    const c = max - min < 40 ? (max < 90 ? 'black' : null) : r_ > g + 80 && r_ > b + 80 ? 'red' : b > r_ + 60 ? 'blue' : null;
    if (c) votes[c] = (votes[c] || 0) + 1;
  }
  return Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

// ---------- Numbers printed on the map ----------
const onMap = i => i.font === 'f1' && i.x > CROP.x0 && i.x < CROP.x1 && i.y > CROP.y0 && i.y < CROP.y1 && i.h < 12;
const printed = items.filter(i => onMap(i) && /^(\d+[ab]?|R)$/.test(i.s)).map(i => ({ ...i }));
// "19a" is printed as "19" with a small raised "a" after it
for (const a of items.filter(i => onMap(i) && i.s === 'a')) {
  const n = printed.find(p => /^\d+$/.test(p.s) && a.x - (p.x + p.w) > -2 && a.x - (p.x + p.w) < 3 && Math.abs(a.y - p.y) < 6);
  if (n) { n.s += 'a'; n.w = a.x + a.w - n.x; }
}
const labels = [], noLegend = [], noConnection = [];
for (const l of printed) {
  // The disc is centered on the number: 15 points across on the map, 9 on the small inset of Plan Praz
  const r = l.h < 7 ? 4.5 : 7.5, cx = l.x + l.w / 2, cy = l.y - l.h * 0.345;
  let ref, title, area;
  if (l.s === 'R') {
    const c = CONNECTIONS.find(c => Math.hypot(c.at[0] - cx, c.at[1] - cy) < 6);
    if (!c) { noConnection.push(`${Math.round(cx)},${Math.round(cy)}`); continue; }
    ref = 'R'; title = c.title; area = c.area; l.connection = c;
  } else {
    const entry = legend[key(l.s)];
    if (!entry) noLegend.push(l.s);
    ref = entry?.ref || l.s; title = entry?.name || null;
    area = Object.keys(AREA_OF).find(a => AREA_OF[a].includes(key(ref))) || null;
  }
  // The box the app makes tappable: a square around the disc (it reads x, y as the left end of a line of
  // text w wide and h tall, and adds 0.3 h below it)
  const h = 2 * r / 1.3;
  labels.push({
    ref, title, area, connection: l.connection || null,
    // Display name: "9 Couis 1"; "Piste 9a" where the table has no name; "Raccordo Chamolé–La Châtelaine"
    name: ref === 'R' ? `Raccordo ${title}` : title ? `${ref} ${title}` : `Piste ${ref}`,
    official: officialColor(cx, cy, r), x: r1(cx - r - CROP.x0), y: r1(cy + r - 0.3 * h - CROP.y0), w: r1(2 * r), h: r1(h), rot: 0, lines: 1, lead: 0, pad: 0.5,
  });
}
const noArea = [...new Set(labels.filter(l => !l.area).map(l => l.name))];

// ---------- OpenSkiMap ----------
const firstPoint = f => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates)[0];
const inBox = ([lon, lat]) => lon > BOX.w && lon < BOX.e && lat > BOX.s && lat < BOX.n;
const osmPath = new URL('tools/out/pila_runs.json', root);
if (arg('--bulk') || arg('--fetch')) {
  const input = arg('--fetch') ? Readable.fromWeb((await fetch('https://tiles.openskimap.org/geojson/runs.geojson')).body) : createReadStream(arg('--bulk'));
  const keep = [];
  for await (const line of readline.createInterface({ input, crlfDelay: Infinity })) {
    const m = line.match(/"coordinates":\[+(-?[\d.]+),(-?[\d.]+)/); // where the run starts, without reading the whole line
    if (!m || !inBox([+m[1], +m[2]])) continue;
    try { keep.push(JSON.parse(line.replace(/,\s*$/, ''))); } catch { /* first and last lines of the file */ }
  }
  mkdirSync(new URL('tools/out/', root), { recursive: true });
  writeFileSync(osmPath, JSON.stringify(keep));
}
if (!existsSync(osmPath)) throw new Error('tools/out/pila_runs.json is missing: run once with --fetch (or --bulk <runs.geojson>)');
const features = JSON.parse(readFileSync(osmPath, 'utf8')).filter(f => f.properties.uses?.includes('downhill') &&
  ['LineString', 'Polygon'].includes(f.geometry.type) && inBox(firstPoint(f)));

// A numbered piste: every line OpenSkiMap has under that number, plus lines that have no number there but
// carry the piste's name. A connection: the lines that start where the table above says.
const meters = (a, b) => Math.hypot((a[0] - b[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (a[1] - b[1]) * 110540);
function featuresOf(l) {
  if (l.connection) {
    return features.filter(f => f.geometry.type === 'LineString' && l.connection.from.some(p => meters(firstPoint(f), p) < 25) &&
      (!l.connection.ref || f.properties.ref === l.connection.ref));
  }
  const names = [l.title, l.title && l.ref + ' ' + l.title, l.ref, ...(ALIASES[l.ref] || [])].filter(Boolean).map(plain);
  return features.filter(f => {
    const refs = (f.properties.ref || '').split(/[\/,;]/).map(key).filter(Boolean);
    return refs.length ? refs.includes(key(l.ref)) : names.includes(plain(f.properties.name || ''));
  });
}
// public/runstats.js (shared with the other resorts and the app itself) turns a run's pieces into stats and
// an elevation profile
const sandbox = vm.createContext({ fetch, setTimeout, console, URLSearchParams, window: {} });
vm.runInContext(readFileSync(new URL('public/runstats.js', root), 'utf8'), sandbox);
// The app joins a piste's pieces with the gap set in the resort's settings; the saved copy must do the same
vm.runInContext(readFileSync(new URL('public/resorts/pila.js', root), 'utf8'), sandbox);
const JOIN_GAP = sandbox.window.RESORT.joinGap;
const runs = {}, noData = [], used = new Map();
for (const name of [...new Set(labels.map(l => l.name))]) {
  const l = labels.find(o => o.name === name), fs = featuresOf(l);
  if (!fs.length) { noData.push(name); continue; }
  for (const f of fs) used.set(f, used.has(f) ? used.get(f) + ', ' + name : name);
  runs[name] = { osmName: fs[0].properties.name || null, ...sandbox.RunStats.summarize(fs, JOIN_GAP) };
}

// ---------- Output ----------
const W = r1(CROP.x1 - CROP.x0), H = r1(CROP.y1 - CROP.y0);
const out = labels.map(({ title, connection, ...l }) => l);
mkdirSync(new URL('public/data/', root), { recursive: true });
writeFileSync(new URL('public/data/pila.json', root), JSON.stringify({ built: statSync(osmPath).mtime.toISOString().slice(0, 10), width: W, height: H, labels: out, runs }));

if (!arg('--no-images')) {
  mkdirSync(new URL('public/maps/', root), { recursive: true });
  for (const [file, scale, quality] of [['pila.jpg', 3, 82], ['pila-small.jpg', 1.5, 72]]) {
    const c = createCanvas(Math.round(W * scale), Math.round(H * scale));
    c.getContext('2d').drawImage(canvas, CROP.x0 * S, CROP.y0 * S, W * S, H * S, 0, 0, c.width, c.height);
    writeFileSync(new URL('public/maps/' + file, root), c.toBuffer('image/jpeg', quality));
  }
  // The upper mountain: the picture on the home page's Pila button (pila-card.jpg) and the preview card
  // when a Pila link is shared (pila-og.jpg, with the title on it)
  for (const [file, w, h, x, y, span, title] of [['pila-card.jpg', 900, 600, 330, 2, 430], ['pila-og.jpg', 1200, 630, 60, 8, 720, 'Pila Trail Explorer']]) {
    const c = createCanvas(w, h), g = c.getContext('2d');
    g.drawImage(canvas, (CROP.x0 + x) * S, (CROP.y0 + y) * S, span * S, span * h / w * S, 0, 0, w, h);
    if (title) {
      const shade = g.createLinearGradient(0, h - 240, 0, h);
      shade.addColorStop(0, 'rgba(8,22,40,0)'); shade.addColorStop(1, 'rgba(8,22,40,.92)');
      g.fillStyle = shade; g.fillRect(0, h - 240, w, 240);
      g.fillStyle = '#fff'; g.font = 'bold 58px Arial, sans-serif'; g.fillText(title, 56, h - 96);
      g.font = '30px Arial, sans-serif'; g.fillText('Tap any piste on the map for its name, length and steepness', 56, h - 48);
    }
    writeFileSync(new URL('public/maps/' + file, root), c.toBuffer('image/jpeg', 84));
  }
}

// ---------- Report: what to check by eye ----------
const count = k => labels.reduce((o, l) => (o[l[k]] = (o[l[k]] || 0) + 1, o), {});
console.log(`${labels.length} discs on the map -> ${new Set(labels.map(l => l.name)).size} pistes, ${Object.keys(runs).length} with OpenSkiMap stats`);
console.log('by area', count('area'), 'by color', count('official'));
// The map's own lengths against OpenSkiMap's, as a check that each number found the right lines
for (const [name, run] of Object.entries(runs).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
  const l = labels.find(o => o.name === name), printedM = legend[key(l.ref)]?.mapLengthM;
  console.log(`  ${name}: ${run.lengthM} m, ${run.topM} -> ${run.bottomM} m, ${run.difficulty}, ${run.mainPieces} of ${run.pieces} lines` +
    (printedM ? `; the map says ${printedM} m` + (Math.abs(run.lengthM - printedM) > 0.3 * printedM ? '  <-- CHECK' : '') : ''));
}
const colors = Object.values(labels.reduce((o, l) => ((o[l.name] ||= new Set()).add(l.official), o), {}));
if (labels.some(l => !l.official)) console.log('NO COLOR READ FOR:', labels.filter(l => !l.official).map(l => l.name).join(', '));
if (colors.some(s => s.size > 1)) console.log('SAME PISTE PRINTED IN TWO COLORS:', Object.entries(labels.reduce((o, l) => ((o[l.name] ||= new Set()).add(l.official), o), {})).filter(([, s]) => s.size > 1).map(([n, s]) => `${n} (${[...s].join(', ')})`).join('; '));
if (noLegend.length) console.log('not in the table:', noLegend.join(', '));
if (noConnection.length) console.log('"R" discs not in CONNECTIONS (at):', noConnection.join(' | '));
if (noArea.length) console.log('NO SECTOR FOR:', noArea.join(', '));
if (noData.length) console.log('no OpenSkiMap stats:', noData.join(', '));
const unusedLegend = Object.values(legend).filter(e => !labels.some(l => key(l.ref) === key(e.ref)));
if (unusedLegend.length) console.log('in the table but not found on the map:', unusedLegend.map(e => `${e.ref} ${e.name || ''}`).join(', '));
const twice = [...used].filter(([, n]) => n.includes(', '));
if (twice.length) console.log('OPENSKIMAP LINE USED BY TWO PISTES:', twice.map(([f, n]) => `${f.properties.name || f.properties.id} (${n})`).join('; '));
const spare = features.filter(f => !used.has(f) && f.geometry.type === 'LineString' && (f.properties.name || f.properties.ref));
if (spare.length) console.log('named lines on OpenSkiMap that no disc on the map uses:', spare.map(f => `${f.properties.ref ? f.properties.ref + ' ' : ''}${f.properties.name || ''}`.trim()).join(' | '));
