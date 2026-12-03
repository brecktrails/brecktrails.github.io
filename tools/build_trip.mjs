// Builds public/data/<resort>-trip.json: what the trip's dates (public/trip.js) were like in each past winter
// at one resort. The "My trip" panel works its odds out from this file. History doesn't change, so it is
// looked up once here and saved; the page never asks for 30 years of weather.
//
// Run from the project folder:  node tools/build_trip.mjs breck|copper|steamboat   (no setup needed)
//
// Where each part comes from:
//   - Snow: the resort's USDA snow station (weather.station in public/resorts/<id>.js), start-of-day
//     values, the same figures the Weather panel shows. "New snow that day" is the water the snowpack
//     gained: the next morning's water content minus that morning's. It can come out below zero when the
//     snowpack settles or melts. Snow depth is only measured from the 2000s on (2006 at Copper Mountain,
//     2007 at Rabbit Ears), so earlier winters have none.
//   - Sun, temperature and wind: Open-Meteo's weather archive (a model's reconstruction of past weather,
//     not readings taken on the mountain) for the resort's two forecast spots, base and summit
//     (weather.spots). One small request per winter.
// Everything is saved in inches, °F, mph and hours; the page converts for metric.
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const sandbox = vm.createContext({ window: {} });
const load = file => vm.runInContext(readFileSync(new URL(file, root), 'utf8'), sandbox);
load('public/trip.js');
const TRIP = sandbox.window.TRIP;
const id = process.argv[2];
if (!TRIP.resorts.some(r => r.id === id)) throw new Error('usage: node tools/build_trip.mjs <resort>, one of: ' + TRIP.resorts.map(r => r.id).join(', '));
load(`public/resorts/${id}.js`);
const { spots, station, timezone } = sandbox.window.RESORT.weather;

const tripYear = +TRIP.days[0].date.slice(0, 4);
const years = Array.from({ length: TRIP.winters }, (_, i) => tripYear - TRIP.winters + i); // 1997 … 2026
const dates = TRIP.days.map(d => d.date.slice(5)); // '02-16' …
const today = new Date().toLocaleDateString('en-CA'); // 2026-12-02, by this computer's calendar
const sleep = ms => new Promise(r => setTimeout(r, ms));
const r1 = n => (n == null ? null : +n.toFixed(1));
const nextDay = date => new Date(Date.parse(date + 'T12:00Z') + 864e5).toISOString().slice(0, 10);

// Both services have slow moments: wait up to five minutes for an answer, and try three times
async function getJson(url) {
  let failure;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await sleep(attempt * 5000);
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(300e3) });
      if (!res.ok) throw new Error(`${res.status} from ${new URL(url).host}`);
      return await res.json();
    } catch (err) { failure = err; }
  }
  throw failure;
}

// ---------- Snow station ----------
console.log(`${station.name} snow station (${station.id})…`);
const stationData = await getJson('https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?' + new URLSearchParams({
  stationTriplets: station.id, returnFlags: 'false', elements: 'SNWD,WTEQ', duration: 'DAILY', periodRef: 'START',
  centralTendencyType: 'MEDIAN', beginDate: `${years[0] - 2}-10-01`, endDate: today,
}));
const byElement = Object.fromEntries(stationData[0].data.map(e => [e.stationElement.elementCode, Object.fromEntries(e.values.map(v => [v.date, v]))]));
const water = date => byElement.WTEQ?.[date]?.value ?? null, depth = date => byElement.SNWD?.[date]?.value ?? null;
// The 1991–2020 median for each date, which the station's answer carries alongside every reading
const normal = dates.map(d => byElement.WTEQ?.[`${last(years)}-${d}`]?.median ?? null);
function last(list) { return list[list.length - 1]; }

// ---------- Weather archive ----------
const winters = {};
for (const year of years) {
  const days = dates.map(d => `${year}-${d}`);
  const [base, top] = await getJson('https://archive-api.open-meteo.com/v1/archive?' + new URLSearchParams({
    latitude: spots.map(s => s.lat).join(','), longitude: spots.map(s => s.lon).join(','), elevation: spots.map(s => s.elev).join(','),
    start_date: days[0], end_date: last(days),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,wind_gusts_10m_max,wind_speed_10m_max,sunshine_duration',
    temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch', timezone,
  })).then(a => a.map(spot => spot.daily));
  if (top.time.join() !== days.join()) throw new Error(`the weather archive answered other dates for ${year}`);
  const gain = days.map(d => (water(d) == null || water(nextDay(d)) == null ? null : r1(water(nextDay(d)) - water(d))));
  winters[year] = {
    gain, // inches of water the snowpack gained that day
    water: days.map(water), // inches of water in the snowpack at the start of the day
    depth: days.map(depth), // inches of snow on the ground at the start of the day
    hi: top.temperature_2m_max.map(r1), lo: top.temperature_2m_min.map(r1), // summit, °F
    baseHi: base.temperature_2m_max.map(r1), // °F
    gust: top.wind_gusts_10m_max.map(r1), // strongest gust at the summit, mph
    sun: top.sunshine_duration.map(s => +(s / 3600).toFixed(3)), // hours of sunshine at the summit (to the nearest few seconds: many days sit right at 9)
  };
  process.stdout.write(`\r  weather archive: ${year}`);
  await sleep(300);
}
console.log();

const out = {
  built: today, resort: id, station: station.id, dates, normal,
  spots: spots.map(s => ({ name: s.name, lat: s.lat, lon: s.lon, elev: s.elev })),
  winters,
};
const path = new URL(TRIP.data(id), new URL('public/', root));
// One winter per line, so a rebuild shows up in a diff as the lines that changed
writeFileSync(path, JSON.stringify(out).replace(/"winters":\{/, '"winters":{\n').replace(/\]\},"(\d{4})":/g, ']},\n"$1":').replace(/\}\}$/, '}\n}') + '\n');

// ---------- A summary to check by eye ----------
const SKI = TRIP.days.map((d, i) => (d.kind === 'ski' ? i : -1)).filter(i => i >= 0);
const skiDays = years.flatMap(y => SKI.map(i => ({ y, i, w: winters[y] })));
const pct = (list, test) => { const known = list.filter(d => test(d) != null); return known.length ? Math.round(100 * known.filter(test).length / known.length) + '%' : 'n/a'; };
const trips = test => years.filter(y => SKI.some(i => test({ w: winters[y], i }))).length;
const q = (list, p) => { const s = list.filter(v => v != null).sort((a, b) => a - b), k = (s.length - 1) * p, lo = Math.floor(k); return s[lo] + (s[Math.ceil(k)] - s[lo]) * (k - lo); };
const g = d => d.w.gain[d.i];
console.log(`Wrote ${TRIP.data(id)} (${years[0]} to ${last(years)}; ski days ${SKI.map(i => dates[i]).join(', ')})`);
console.log(`  fresh snow (0.2"+ of water): ${pct(skiDays, d => (g(d) == null ? null : g(d) >= 0.2))} of ski days, at least one in ${trips(d => g(d) >= 0.2)} of ${years.length} trips; none at all (under 0.1") in ${years.filter(y => SKI.every(i => winters[y].gain[i] < 0.1)).length}`);
console.log(`  big day (0.4"+): ${pct(skiDays, d => (g(d) == null ? null : g(d) >= 0.4))}`);
console.log(`  mostly sunny (9+ h): ${pct(skiDays, d => d.w.sun[d.i] >= 9)}; grey (under 6 h): ${pct(skiDays, d => d.w.sun[d.i] < 6)}`);
console.log(`  summit high: median ${Math.round(q(skiDays.map(d => d.w.hi[d.i]), 0.5))}°F (${Math.round(q(skiDays.map(d => d.w.hi[d.i]), 0.1))} to ${Math.round(q(skiDays.map(d => d.w.hi[d.i]), 0.9))}); base high ${Math.round(q(skiDays.map(d => d.w.baseHi[d.i]), 0.5))}°F`);
console.log(`  very windy (50+ mph gust): ${pct(skiDays, d => d.w.gust[d.i] >= 50)} of ski days, ${trips(d => d.w.gust[d.i] >= 50)} of ${years.length} trips`);
const depths = skiDays.map(d => [d.y, d.w.depth[d.i]]).filter(d => d[1] != null).sort((a, b) => a[1] - b[1]);
if (depths.length) console.log(`  station depth on ski days: median ${Math.round(q(depths.map(d => d[1]), 0.5))}" (${depths[0][1]}" in ${depths[0][0]} to ${last(depths)[1]}" in ${last(depths)[0]}), from ${Math.min(...depths.map(d => d[0]))}`);
console.log('  fresh snow by date: ' + dates.map((d, i) => `${d} ${pct(years.map(y => ({ w: winters[y], i })), g2 => (g2.w.gain[g2.i] == null ? null : g2.w.gain[g2.i] >= 0.2))}`).join(', '));
console.log(`  ${last(years)}: ${winters[last(years)].water[SKI[0]]}" of water on ${dates[SKI[0]]}, against a normal of ${normal[SKI[0]]}"`);
