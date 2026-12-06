// Builds everything the Courmayeur app needs from the official piste map and OpenSkiMap:
//   public/data/courmayeur.json                              piste discs on the map + stats per piste
//   public/maps/courmayeur.jpg, courmayeur-small.jpg         the map as a picture
//   public/maps/courmayeur-card.jpg, courmayeur-og.jpg       pictures for the home page and for shared links
//
// One-time setup (not committed):  npm i --no-save pdfjs-dist@4.10.38 @napi-rs/canvas@0.1.100
// Inputs (not committed):
//   pdf_download/courmayeur_map.pdf  the official piste map ("skirama"), from courmayeurmontblanc.it
//   tools/out/courmayeur_runs.json   this resort's runs from OpenSkiMap. Created on first use with --fetch, which
//                                    reads https://tiles.openskimap.org/geojson/runs.geojson (about 850 MB, every
//                                    ski run in the world) without keeping it, or with --bulk <path to a copy of it>
// Run from the project folder:  node tools/build_courmayeur.mjs [--fetch | --bulk path/to/runs.geojson] [--no-images]
//
// How it works. Pistes are numbered, as at Pila, but Courmayeur's PDF is a single picture with no text in it,
// as at Steamboat. So where each numbered disc is on the map was read off the picture by eye and written down in
// tools/courmayeur_labels.json, in the picture's pixels (1920 × 1262). This tool moves each one onto the middle
// of the disc it was read from. The table of names and colors printed beside the map ("Piste - Slopes -
// Pistes") is copied into LEGEND below, and pistes are found on OpenSkiMap by number. Which sector each piste
// belongs to is written by hand too: the map has none.
// A new season's map means checking that file against the new picture: the tool draws every disc and lift it
// knows about over the map in tools/out/courmayeur_check.jpg.
import { readFileSync, writeFileSync, existsSync, mkdirSync, createReadStream, statSync } from 'node:fs';
import readline from 'node:readline';
import { Readable } from 'node:stream';
import vm from 'node:vm';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { createCanvas } from '@napi-rs/canvas';

const root = new URL('../', import.meta.url);
const arg = k => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1] || true; };
const BOX = { w: 6.86, e: 7.02, s: 45.76, n: 45.87 }; // the ski area, the valley floor and Skyway up to Punta Helbronner
const key = ref => ref.toLowerCase().replace(/\s+/g, '');
const r1 = n => +n.toFixed(1);

// The table printed beside the map: number, name and the color of its dot
const LEGEND = {
  1: ['Gigante', 'red'], 2: ['Val Veny', 'blue'], 3: ['Chetif', 'blue'], 4: ['Campetto Prato', 'blue'], 5: ['Pista dell’Orso', 'black'],
  6: ['Pra Neyron', 'blue'], 7: ['Dzeleuna', 'red'], 8: ['Diretta', 'black'], 9: ['Diagonale Peindent', 'blue'], 10: ['Tzaly', 'blue'],
  11: ['Le Greye', 'red'], 12: ['Lavechon', 'red'], 13: ['Checrouit', 'red'], 14: ['Aretù', 'red'], 15: ['Maison Vieille', 'blue'],
  16: ['Stadio Slalom', 'red'], 17: ['Chiecco', 'blue'], 18: ['Internazionale', 'red'], 19: ['Comba Moretta', 'red'], 20: ['Lazey', 'red'],
  21: ['Youla', 'red'], 22: ['Courba', 'blue'], 23: ['Des Eves', 'black'], 24: ['Rocce Bianche', 'black'], 25: ['Dolonne', 'red'],
  26: ['Snow Park', 'red'], 27: ['Lassy', 'red'], 28: ['Variante Verde', 'blue'], 29: ['Pista del Cervo', 'red'],
  30: ['Raccordo Piste Plan Checrouit', 'blue'], 31: ['Canalino', 'red'],
};
// Discs on the map with a letter after the number (14a, 16b) are not in the table: they are variants of the
// piste with that number, and take its name and color
const legendOf = ref => LEGEND[ref] || LEGEND[ref.replace(/[a-z]$/, '')];
// Sector of each piste number. The map has none of its own: these group the pistes by where they are, as in
// public/resorts/courmayeur.js.
const AREA_OF = {
  checrouit: ['6', '10', '15', '16', '16b', '17', '25', '26', '29', '30', '31'],
  col: ['11', '12', '13', '14', '14a', '18', '19', '20', '21', '23', '24'],
  valveny: ['1', '2', '3', '4', '5', '7', '8', '9', '22', '27', '28'],
};
// OpenSkiMap lines to leave out of a numbered piste: "21/20 Raccordo" is a link between Youla and Lazey, not part of either
const NOT_PART = f => /^raccordo$/i.test(f.properties.name || '');

// ---------- The map picture ----------
const pdf = await getDocument({ data: new Uint8Array(readFileSync(new URL('pdf_download/courmayeur_map.pdf', root))) }).promise;
const page = await pdf.getPage(1);
const S = 2; // render at twice the picture's size, to find the middle of each disc to half a pixel
const vp = page.getViewport({ scale: S });
const canvas = createCanvas(Math.round(vp.width), Math.round(vp.height));
const ctx = canvas.getContext('2d');
ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
await page.render({ canvasContext: ctx, viewport: vp }).promise;
const W = r1(vp.width / S), H = r1(vp.height / S); // 1920 × 1262: the app's coordinates are the picture's pixels

// ---------- Discs ----------
// Is this pixel the color of a piste disc of this difficulty?
const isColor = {
  red: (r, g, b) => r > 170 && g < 100 && b < 100,
  blue: (r, g, b) => b > 170 && r < 140 && g > 110 && g < 210 && b - r > 70,
  black: (r, g, b) => r < 70 && g < 70 && b < 70,
};
const R = 6.5; // a disc's radius on the picture
// Move a point read by eye onto the middle of its disc: the spot within 4 px with the most of the disc's color around it
function snap([x0, y0], color) {
  const span = Math.round((4 + R + 1) * S), ox = Math.round((x0 - 4 - R - 1) * S), oy = Math.round((y0 - 4 - R - 1) * S);
  const d = ctx.getImageData(ox, oy, 2 * span, 2 * span).data, on = new Uint8Array(4 * span * span);
  for (let i = 0; i < on.length; i++) on[i] = isColor[color](d[4 * i], d[4 * i + 1], d[4 * i + 2]) ? 1 : 0;
  let best = [-1, x0, y0];
  for (let dy = -4; dy <= 4; dy += 0.5) for (let dx = -4; dx <= 4; dx += 0.5) {
    const cx = (x0 + dx) * S - ox, cy = (y0 + dy) * S - oy, rr = R * S;
    let n = 0;
    for (let y = Math.floor(cy - rr); y <= cy + rr; y++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= rr * rr && x >= 0 && y >= 0 && x < 2 * span && y < 2 * span) n += on[y * 2 * span + x];
    }
    if (n > best[0]) best = [n, x0 + dx, y0 + dy];
  }
  return { at: [best[1], best[2]], fill: best[0] / (Math.PI * (R * S) ** 2) };
}

const src = JSON.parse(readFileSync(new URL('tools/courmayeur_labels.json', root), 'utf8'));
const labels = [], weak = [];
for (const disc of src.discs) {
  const [title, official] = legendOf(disc.ref) || [null, null];
  const s = disc.noSnap ? { at: disc.at, fill: 1 } : snap(disc.at, official);
  if (s.fill < 0.4) weak.push(`${disc.ref} at ${disc.at} (${Math.round(s.fill * 100)}% ${official})`);
  const r = disc.r || R, [cx, cy] = s.at, h = 2 * r / 1.3;
  labels.push({
    ref: disc.ref, area: Object.keys(AREA_OF).find(a => AREA_OF[a].includes(disc.ref)) || null,
    // Display name: "9 Diagonale Peindent"
    name: title ? `${disc.ref} ${title}` : `Piste ${disc.ref}`, official,
    // The box the app makes tappable: a square around the disc (it reads x, y as the left end of a line of
    // text w wide and h tall, and adds 0.3 h below it), as at Pila
    x: r1(cx - r), y: r1(cy + r - 0.3 * h), w: r1(2 * r), h: r1(h), rot: 0, lines: 1, lead: 0, pad: 0.5,
  });
}

// ---------- OpenSkiMap ----------
const firstPoint = f => (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates)[0];
const inBox = ([lon, lat]) => lon > BOX.w && lon < BOX.e && lat > BOX.s && lat < BOX.n;
const osmPath = new URL('tools/out/courmayeur_runs.json', root);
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
if (!existsSync(osmPath)) throw new Error('tools/out/courmayeur_runs.json is missing: run once with --fetch (or --bulk <runs.geojson>)');
const features = JSON.parse(readFileSync(osmPath, 'utf8')).filter(f => f.properties.uses?.includes('downhill') &&
  ['LineString', 'Polygon'].includes(f.geometry.type) && inBox(firstPoint(f)));

// A numbered piste: every line OpenSkiMap has under that number, plus lines that have no number there but carry
// the piste's name (Chiecco, parts of Rocce Bianche)
const plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function featuresOf(l) {
  const title = legendOf(l.ref)?.[0];
  const names = /[a-z]$/.test(l.ref) || !title ? [] : [plain(title)];
  return features.filter(f => {
    if (NOT_PART(f)) return false;
    const refs = (f.properties.ref || '').split(/[\/,;]/).map(key).filter(Boolean);
    return refs.length ? refs.includes(key(l.ref)) : names.includes(plain(f.properties.name || ''));
  });
}
const sandbox = vm.createContext({ fetch, setTimeout, console, URLSearchParams, window: {} });
vm.runInContext(readFileSync(new URL('public/runstats.js', root), 'utf8'), sandbox);
vm.runInContext(readFileSync(new URL('public/resorts/courmayeur.js', root), 'utf8'), sandbox);
const JOIN_GAP = sandbox.window.RESORT.joinGap;
const runs = {}, noData = [], used = new Map();
for (const name of [...new Set(labels.map(l => l.name))]) {
  const l = labels.find(o => o.name === name), fs = featuresOf(l);
  if (!fs.length) { noData.push(name); continue; }
  for (const f of fs) used.set(f, used.has(f) ? used.get(f) + ', ' + name : name);
  runs[name] = { osmName: fs[0].properties.name || null, ...sandbox.RunStats.summarize(fs, JOIN_GAP) };
}

// ---------- Output ----------
mkdirSync(new URL('public/data/', root), { recursive: true });
writeFileSync(new URL('public/data/courmayeur.json', root), JSON.stringify({ built: statSync(osmPath).mtime.toISOString().slice(0, 10), width: W, height: H, labels, runs }));

// The check picture: every disc where the tool put it (green ring) and every lift's line and name (light blue)
{
  const c = createCanvas(Math.round(W), Math.round(H)), g = c.getContext('2d');
  g.drawImage(canvas, 0, 0, c.width, c.height);
  const draw = (line, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); line.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
  g.globalAlpha = 0.6;
  for (const l of src.lifts) { draw(l.line, '#00d5ff', 3); draw(l.label, '#00d5ff', 10); }
  g.globalAlpha = 1; g.font = 'bold 10px Arial';
  for (const l of labels) {
    const r = l.w / 2, cx = l.x + r, cy = l.y - r + 0.3 * l.h; // back from the box to the middle of the disc
    g.strokeStyle = '#00e000'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r + 1.5, 0, 7); g.stroke();
    g.fillStyle = '#000'; g.fillRect(cx + r + 2, cy - r - 10, 22, 11); g.fillStyle = '#ff0'; g.fillText(l.ref, cx + r + 3, cy - r - 1);
  }
  writeFileSync(new URL('tools/out/courmayeur_check.jpg', root), c.toBuffer('image/jpeg', 85));
}

if (!arg('--no-images')) {
  mkdirSync(new URL('public/maps/', root), { recursive: true });
  // The PDF's picture is 1920 × 1262: the sharp map is that size, the small one half of it
  for (const [file, scale, quality] of [['courmayeur.jpg', 1, 86], ['courmayeur-small.jpg', 0.5, 74]]) {
    const c = createCanvas(Math.round(W * scale), Math.round(H * scale));
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    writeFileSync(new URL('public/maps/' + file, root), c.toBuffer('image/jpeg', quality));
  }
  // The ski area under Mont Blanc: the picture on the home page's button (courmayeur-card.jpg) and the preview
  // card when a Courmayeur link is shared (courmayeur-og.jpg, with the title on it). x, y, span in pixels.
  for (const [file, w, h, x, y, span, title] of [['courmayeur-card.jpg', 900, 600, 560, 250, 800], ['courmayeur-og.jpg', 1200, 630, 420, 60, 1200, 'Courmayeur Trail Explorer']]) {
    const c = createCanvas(w, h), g = c.getContext('2d');
    g.drawImage(canvas, x * S, y * S, span * S, span * h / w * S, 0, 0, w, h);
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
const LEVEL = { easy: 'blue', novice: 'blue', intermediate: 'red', advanced: 'black', expert: 'black' };
for (const [name, run] of Object.entries(runs).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))) {
  const l = labels.find(o => o.name === name);
  console.log(`  ${name}: ${run.lengthM} m, ${run.topM} -> ${run.bottomM} m, ${run.difficulty}, ${run.mainPieces} of ${run.pieces} lines` +
    (LEVEL[run.difficulty] && LEVEL[run.difficulty] !== l.official ? `  <-- the map says ${l.official}` : ''));
}
if (weak.length) console.log('DISC COLOR NOT FOUND NEAR (check the position):', weak.join('; '));
const missing = Object.keys(LEGEND).filter(n => !labels.some(l => l.ref === n));
if (missing.length) console.log('in the table but no disc:', missing.join(', '));
if (labels.some(l => !l.area)) console.log('NO SECTOR FOR:', [...new Set(labels.filter(l => !l.area).map(l => l.ref))].join(', '));
if (noData.length) console.log('no OpenSkiMap stats:', noData.join(', '));
const twice = [...used].filter(([, n]) => n.includes(', '));
if (twice.length) console.log('OPENSKIMAP LINE USED BY TWO PISTES:', twice.map(([f, n]) => `${f.properties.name || f.properties.id} (${n})`).join('; '));
const spare = features.filter(f => !used.has(f) && f.geometry.type === 'LineString' && (f.properties.name || f.properties.ref));
if (spare.length) console.log('named lines on OpenSkiMap that no disc on the map uses:', spare.map(f => `${f.properties.ref ? f.properties.ref + ' ' : ''}${f.properties.name || ''}`.trim()).join(' | '));
