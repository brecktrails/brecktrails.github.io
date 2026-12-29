// Trail explorer: a resort's official trail map with tappable run names, plus tools for first-time visitors.
// One copy of this file serves every resort. Each resort has a page (breck/, zermatt/, pila/, courmayeur/, copper/,
// steamboat/, rose/) that loads its settings from resorts/<id>.js into window.RESORT, then this file. A resort's data file holds:
//   labels: where each run name or number is printed on the map (PDF points, origin top-left)
//   runs:   OpenSkiMap details for each run that could be matched, as of the day the file was built.
//           Opening a run looks it up on OpenSkiMap again (see "Live data"), so this copy is only what
//           lists and search start from, and what shows when there is no signal.
// A second, optional file (R.lifts, built by tools/build_lifts.mjs) holds the lifts: where each one's line is
// drawn on the map, its details, and the runs you can reach from its top.
const R = window.RESORT;
const BASE = '../'; // resort pages live one folder down from the shared files
const FT = 3.28084;
const isTouch = matchMedia('(pointer: coarse)').matches;
const isMobile = () => matchMedia('(max-width: 767px)').matches;
const $ = id => document.getElementById(id);

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// Feet and miles or meters and kilometers: each resort has a default, and the choice is remembered
const UNITS_KEY = 'units:' + R.id;
let units = R.units;
try { units = localStorage.getItem(UNITS_KEY) || R.units; } catch { /* private browsing */ }
const metric = () => units === 'metric';
// Heights (elevation, vertical drop) and distances along a run. Everything is stored in meters.
const fmtFt = m => (metric() ? Math.round(m).toLocaleString() + ' m' : Math.round(m * FT).toLocaleString() + ' ft');
const fmtLen = m => (metric()
  ? (m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m).toLocaleString() + ' m')
  : (m * FT >= 5280 ? (m * FT / 5280).toFixed(2) + ' mi' : fmtFt(m)));
const deg = pct => Math.round(Math.atan(pct / 100) * 180 / Math.PI) + '°';
// "Lower 4 O’Clock" -> "lower-4-oclock": used in share links and the run/<slug>/ preview pages
const slugOf = name => norm(name).replace(/ /g, '-');
const SITE_URL = new URL(BASE, location.href).href;

// ---------- Difficulty ----------
// Two rating systems. North America (green circle, blue square, black diamonds): the rating comes from
// OpenSkiMap. Europe (blue, red, black pistes and yellow off-piste itineraries): the rating is the color
// of the number printed on the official map, read when the data was built.
// OpenSkiMap difficulty -> North American trail sign. `level` groups them for filters.
const DIFFICULTY = {
  novice: { label: 'Easiest', icon: 'circle', color: 'var(--green)', level: 'green' },
  easy: { label: 'Easiest', icon: 'circle', color: 'var(--green)', level: 'green' },
  intermediate: { label: 'More Difficult', icon: 'square', color: 'var(--blue)', level: 'blue' },
  advanced: { label: 'Most Difficult', icon: 'diamond', color: 'var(--black)', level: 'black' },
  expert: { label: 'Expert', icon: 'double', color: 'var(--black)', level: 'expert' },
  extreme: { label: 'Extreme', icon: 'double', color: 'var(--black)', level: 'expert' },
  freeride: { label: 'Freeride', icon: 'double', color: 'var(--black)', level: 'expert' },
};
const UNRATED = { label: 'Not rated', icon: 'none', color: 'var(--muted)', level: null };
const EU = R.scheme === 'eu';
const EU_DIFFICULTY = {
  blue: { label: 'Easy', icon: 'circle', color: 'var(--blue)', level: 'blue' },
  red: { label: 'Intermediate', icon: 'circle', color: 'var(--red)', level: 'red' },
  black: { label: 'Difficult', icon: 'circle', color: 'var(--black)', level: 'black' },
  yellow: { label: 'Itinerary (not groomed)', icon: 'circle', color: 'var(--yellow)', level: 'yellow' },
};
const EU_FROM_OSM = { novice: 'blue', easy: 'blue', intermediate: 'red', advanced: 'black', expert: 'black', freeride: 'yellow', extreme: 'yellow' };
// Roughly how European colors line up with North American signs, for comparing against Vail
const EU_TO_NA = { blue: 'green', red: 'blue', black: 'black', yellow: 'expert' };
const LEVELS = EU ? {
  blue: { name: 'Beginner', sign: 'Blue', icon: 'circle', color: 'var(--blue)', blurb: 'New or still learning to turn and stop' },
  red: { name: 'Intermediate', sign: 'Red', icon: 'circle', color: 'var(--red)', blurb: 'Comfortable on most groomed pistes' },
  black: { name: 'Advanced', sign: 'Black', icon: 'circle', color: 'var(--black)', blurb: 'Happy on steep, sometimes icy or bumpy pistes' },
  yellow: { name: 'Off-piste', sign: 'Yellow itinerary', icon: 'circle', color: 'var(--yellow)', blurb: 'Marked but ungroomed routes, for strong skiers' },
} : {
  green: { name: 'Beginner', sign: 'Green circle', icon: 'circle', color: 'var(--green)', blurb: 'New or still learning to turn and stop' },
  blue: { name: 'Intermediate', sign: 'Blue square', icon: 'square', color: 'var(--blue)', blurb: 'Comfortable on most groomed runs' },
  black: { name: 'Advanced', sign: 'Black diamond', icon: 'diamond', color: 'var(--black)', blurb: 'Happy on steeper runs and some bumps' },
  expert: { name: 'Expert', sign: 'Double black', icon: 'double', color: 'var(--black)', blurb: 'Bowls, chutes and the steepest terrain' },
};
// A resort can leave out ratings its map doesn't have (Pila has no yellow itineraries)
if (R.levels) for (const k of Object.keys(LEVELS)) if (!R.levels.includes(k)) delete LEVELS[k];
function signIcon(kind, color = 'var(--muted)') {
  const shapes = {
    circle: `<circle cx="10" cy="10" r="8" fill="${color}"/>`,
    square: `<rect x="2.5" y="2.5" width="15" height="15" fill="${color}"/>`,
    diamond: `<rect x="5" y="5" width="10" height="10" transform="rotate(45 10 10)" fill="${color}"/>`,
    double: `<rect x="1.5" y="6" width="7.5" height="7.5" transform="rotate(45 5.25 9.75)" fill="${color}"/><rect x="11" y="6" width="7.5" height="7.5" transform="rotate(45 14.75 9.75)" fill="${color}"/>`,
    none: `<circle cx="10" cy="10" r="7" fill="none" stroke="var(--muted)" stroke-width="2"/>`,
  };
  return `<svg viewBox="0 0 20 20" aria-hidden="true">${shapes[kind]}</svg>`;
}
// diffOf: the North American sign for an OpenSkiMap rating (Breck and Vail runs).
// Runs of this resort carry their own `diff` (see main), which follows the resort's rating system.
const diffOf = run => DIFFICULTY[run?.difficulty] || UNRATED;
const iconFor = r => `<span class="icon">${signIcon(r.diff.icon, r.diff.color)}</span>`;

// ---------- Areas (Breck's peaks, Zermatt's sectors) ----------
const AREAS = R.areas.map(a => ({ ...a, id: String(a.id) }));
const areaName = id => AREAS.find(a => a.id === id)?.name || '';
const T = R.text; // the resort's own wording: "Peaks" or "Sectors", and so on

// ---------- Trail maps ----------
// Most resorts have one map (R.map). Copper has three: its main map and close-ups of its two bowls, listed
// in R.maps. Search, lists, suggestions and the rest cover the runs of all of them, and opening a run
// switches to a map that shows it. In the data file each label then says which map it is printed on.
const MAP_LIST = R.maps || [{ id: 'main', ...R.map }];
if (R.maps) document.body.classList.add('multi-map');

// ---------- Is there a trip to show ----------
// The trip is set in trip.js: its dates, and the resorts whose pages show it. The page below gets a
// "My trip" button and card only at those resorts, and only until the trip's last day (see "My trip").
const TRIP = window.TRIP?.resorts.some(r => r.id === R.id) ? window.TRIP : null;
// For testing: ?today=2027-02-02 in the address makes the page act as if it were that day
const TEST_TODAY = (new URLSearchParams(location.search).get('today') || '').match(/^\d{4}-\d\d-\d\d$/)?.[0] || null;
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const todayIso = () => TEST_TODAY || isoDay(new Date()); // by the device's calendar
const daysFrom = (a, b) => Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 864e5); // whole days from a to b
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10);
const tripOn = () => !!TRIP && todayIso() <= TRIP.days[TRIP.days.length - 1].date; // nothing shows once the trip is over

// ---------- Page ----------
// The page itself is the same for every resort, so it is built here and filled in from the resort's settings.
document.body.innerHTML = `
  <section id="landing" class="landing">
    <div class="landing-bg" aria-hidden="true" style="background-image:url('${BASE + MAP_LIST[0].small}')"></div>
    <div class="landing-inner">
      <a class="all-resorts" href="${BASE}">‹ All resorts</a>
      <img class="landing-logo" src="${BASE}icons/logo.svg" alt="" width="72" height="72">
      <p class="eyebrow">${R.eyebrow} · <span id="run-count"></span> runs</p>
      <h1>${R.title}</h1>
      <p class="lead">${R.lead}</p>
      ${tripOn() ? '<a id="trip-card" class="trip-card" href="#trip"></a>' : ''}
      ${R.maps ? `<ul class="resorts map-tiles">${R.maps.map(m => `<li><a class="resort" href="#map/${m.id}" style="--photo:url('${m.small}')">
          <strong>${m.name}</strong>
          <span class="what">${m.blurb}</span>
          <span class="go">Open map
            <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6"/></svg></span></a></li>`).join('')}</ul>` : ''}
      <div class="cta-row">
        ${R.maps ? '' : `<a class="cta" href="#map">Open Trail Map
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6"/></svg></a>`}
        <button id="install" class="cta-secondary" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12m0 0-5-5m5 5 5-5M5 21h14"/></svg>
          Add to home screen</button>
      </div>
      <p id="install-help" class="install-help" hidden></p>
      <ul class="features">${R.features.map(([t, d]) => `<li><strong>${t}</strong><span>${d}</span></li>`).join('')}</ul>
    </div>
    <p class="disclaimer">${R.disclaimer}</p>
  </section>

  <section id="app" class="app" hidden>
    <header class="topbar">
      <div class="header-row">
        <a class="brand" href="#" aria-label="${R.title} home">
          <img src="${BASE}icons/logo.svg" alt="" width="30" height="30">
          <span>${R.title}</span>
        </a>
        <div class="search">
          <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="m20 20-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
          <input id="search" type="search" placeholder="${T.search}" autocomplete="off" aria-label="${T.search.replace(/…$/, '')}">
          <ul id="results" class="results" role="listbox" hidden></ul>
        </div>
        <a class="official" id="official-link" href="${MAP_LIST[0].official || R.map.official}" target="_blank" rel="noopener">Official map ↗</a>
      </div>
      <nav class="toolbar" aria-label="Tools">
        <button class="tool" data-open="suggest">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l1.8 5.2L19 9l-5.2 1.8L12 16l-1.8-5.2L5 9l5.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/></svg>
          Suggest a run</button>
        <button class="tool" data-open="list">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          All runs</button>
        ${R.lifts ? `<button class="tool" data-open="lifts">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 6.5 22 3.5M12 5v5M6.5 10h11M7 10v8h10M7 14h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Lifts</button>` : ''}
        ${R.status ? `<button class="tool" data-open="status">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Open today <span id="status-chip" class="badge" hidden></span></button>` : ''}
        ${R.dining ? `<button class="tool" data-open="dining">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v7.5M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 10.5V21M17.5 21V3c-2.2 1.2-3.5 4-3.5 7.5 0 1.7.9 2.5 2 2.5h1.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Dining</button>` : ''}
        <button class="tool" data-open="compare">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16M17 4v16M3 8h8M13 16h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          Compare <span id="cmp-count" class="badge" hidden></span></button>
        <button class="tool" data-open="peaks">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 20 9 7l4 7 2-3 7 9z"/></svg>
          ${T.areas}</button>
        <button class="tool" data-open="weather">
          <span id="wx-chip" class="wx-chip" aria-hidden="true">⛅</span>
          Weather</button>
        ${tripOn() ? `<button class="tool" data-open="trip">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v13H4zM4 10.5h16M8 4v4M16 4v4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          My trip <span id="trip-chip" class="badge"></span></button>` : ''}
        <div class="levels" role="group" aria-label="Highlight runs on the map by difficulty">
          <span class="levels-label">Show</span>
          ${Object.entries(LEVELS).map(([k, v]) => `<button class="level" data-level="${k}" aria-pressed="false" title="Highlight ${v.sign.toLowerCase()} runs">${signIcon(v.icon, v.color)}</button>`).join('')}
        </div>
        <button class="tool" data-open="tips">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.5v.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          First-timer tips</button>
        <button class="tool" id="units" title="Switch between feet and meters"></button>
      </nav>
    </header>

    <div class="map-wrap">
      <div id="map" aria-label="${R.name} trail map"></div>
      ${R.maps ? `<div id="map-switch" class="map-switch" role="group" aria-label="Trail maps">${R.maps.map(m => `<button data-map="${m.id}" aria-pressed="false">${m.short || m.name}</button>`).join('')}</div>` : ''}
      ${R.status ? `<div id="open-view" class="open-view">
        <div class="view-switch" role="group" aria-label="Map view">
          <button data-view="full" aria-pressed="true">Full map</button>
          <button data-view="open" aria-pressed="false" aria-describedby="view-why" disabled><i></i>Open now</button>
        </div>
        <p id="view-why" class="view-why" role="status"></p>
        <div id="open-key" class="open-key" hidden>
          <button class="key-row" aria-expanded="false" aria-controls="key-more" title="Map key">
            <span><i class="sw sw-open"></i>Open</span>
            <span><i class="sw sw-groomed"></i>Groomed</span>
            <span><i class="sw sw-closed"></i>Closed</span>
            <span><i class="sw sw-lift"></i>Lift</span>
            <span class="key-wait"><i class="sw-wait">7m</i>Wait</span>
            <span id="key-old" class="key-old" hidden></span>
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div id="key-more" class="key-more" hidden>
            <p id="key-count" class="key-count"></p>
            <ul>
              <li><i class="sw sw-open"></i>Open run</li>
              <li><i class="sw sw-groomed"></i>Open and groomed today</li>
              <li><i class="sw sw-closed"></i>Faded: closed</li>
              <li class="key-note">An outline’s color is the run’s difficulty, as printed on the map.</li>
              <li><i class="sw sw-lift"></i>Lift running</li>
              <li id="key-hold"><i class="sw sw-hold"></i>Lift on hold</li>
              <li id="key-later"><i class="sw sw-later"></i>Lift opens later</li>
              <li><i class="sw sw-shut"></i>Lift closed</li>
              <li><i class="sw-wait">7m</i>Minutes in line</li>
              <li class="key-note">Green under 10 minutes, amber from 10, red from 20.</li>
            </ul>
            <p id="key-time" class="key-time"></p>
          </div>
        </div>
      </div>` : ''}
      <div id="hovercard" class="hovercard" hidden></div>
    </div>

    <div id="toast" class="toast" role="status" hidden></div>

    <aside id="panel" class="panel" aria-live="polite" hidden>
      <div class="panel-head">
        <button id="back" class="icon-btn" aria-label="Back" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        <div class="grabber"></div>
        <button id="close" class="icon-btn" aria-label="Close">×</button>
      </div>
      <div id="panel-body"></div>
    </aside>
  </section>`;

// ---------- Install as an app ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register(BASE + 'sw.js').catch(() => {});
(function setupInstall() {
  const btn = $('install'), help = $('install-help');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return; // already installed
  // Chrome, Edge and Android offer a real install prompt
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; btn.hidden = false; });
  window.addEventListener('appinstalled', () => { btn.hidden = true; help.hidden = true; });
  // iPhone/iPad Safari has no prompt, so show how to do it by hand
  const iOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (iOS) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (deferred) { deferred.prompt(); await deferred.userChoice; deferred = null; return; }
    help.innerHTML = 'On iPhone: tap the <strong>Share</strong> button <span aria-hidden="true">(□↑)</span> in Safari, then <strong>Add to Home Screen</strong>.';
    help.hidden = false;
  });
})();

// ---------- Weather ----------
// Forecast from Open-Meteo (free, no account) for two spots: the base and the top of the mountain.
// Open-Meteo adjusts temperatures to the elevation we pass in, and answers in the units we ask for
// (°F, mph and inches, or °C, km/h and cm).
const WX_SPOTS = R.weather.spots; // [base, summit]
const wxUrl = () => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
  latitude: WX_SPOTS.map(s => s.lat).join(','), longitude: WX_SPOTS.map(s => s.lon).join(','),
  elevation: WX_SPOTS.map(s => s.elev).join(','),
  current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,is_day',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,wind_gusts_10m_max',
  ...(metric() ? {} : { temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch' }),
  timezone: R.weather.timezone, forecast_days: 5,
});
// WMO weather codes -> [label, emoji]
function wxCode(code, day = 1) {
  if (code === 0) return ['Clear', day ? '☀️' : '🌙'];
  if (code <= 2) return ['Partly cloudy', day ? '🌤️' : '☁️'];
  if (code === 3) return ['Cloudy', '☁️'];
  if (code <= 48) return ['Fog', '🌫️'];
  if (code <= 57) return ['Drizzle', '🌦️'];
  if (code <= 67) return ['Rain', '🌧️'];
  if (code <= 77) return ['Snow', '🌨️'];
  if (code <= 82) return ['Rain showers', '🌦️'];
  if (code <= 86) return ['Snow showers', '❄️'];
  return ['Thunderstorms', '⛈️'];
}
let wxCache = null; // { at, units, data } so reopening the panel doesn't refetch every time
async function getWeather() {
  if (wxCache && wxCache.units === units && Date.now() - wxCache.at < 15 * 60e3) return wxCache.data;
  const asked = units;
  const res = await fetch(wxUrl());
  if (!res.ok) throw new Error('weather ' + res.status);
  const data = await res.json();
  wxCache = { at: Date.now(), units: asked, data };
  return data;
}

// ---------- USDA lookups ----------
// The USDA's servers are slower and less steady than the forecast's: an answer can take several seconds
// when they are busy, and now and then one fails or never comes. A phone on the mountain drops
// connections too. So every USDA lookup gives up on a stalled connection, tries three times with a pause
// between, and falls back on the last good answer, which is kept in the browser and shown with its time.
async function usdaJson(url) {
  let failure;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(r => setTimeout(r, attempt * 1500));
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10e3); // covers the download too
    try {
      const res = await fetch(url, { signal: stop.signal });
      if (!res.ok) throw new Error('usda ' + res.status);
      return await res.json(); // a file caught halfway through being rebuilt doesn't parse, and is tried again
    } catch (err) { failure = err; } finally { clearTimeout(timer); }
  }
  throw failure;
}
const usdaFeeds = {}; // name -> { at, promise }: one lookup at a time per feed, its answer reused for 15 minutes
// How long a saved copy is worth showing: a day for the station's readings, a week for the season graph, which moves slowly
const USDA_KEEP = { station: 864e5, season: 7 * 864e5 };
// The copy saved in this browser, as { data, at, saved: true }, unless there is none or it is too old
function usdaSaved(name) {
  try {
    const saved = JSON.parse(localStorage.getItem(`usda:${R.id}:${name}`));
    return saved && Date.now() - saved.at < USDA_KEEP[name] ? { ...saved, saved: true } : null;
  } catch { return null; /* private browsing */ }
}
// Answers { data, at }, or the saved copy when the USDA can't be reached
function usdaFeed(name, load) {
  const feed = usdaFeeds[name];
  if (feed && Date.now() - feed.at < 15 * 60e3) return feed.promise;
  const promise = load().then(data => {
    const fresh = { data, at: Date.now() };
    try { localStorage.setItem(`usda:${R.id}:${name}`, JSON.stringify(fresh)); } catch { /* full or private browsing */ }
    return fresh;
  }, err => {
    if (usdaFeeds[name]?.promise === promise) delete usdaFeeds[name]; // so the next ask tries again
    const saved = usdaSaved(name);
    if (saved) return saved;
    throw err;
  });
  usdaFeeds[name] = { at: Date.now(), promise };
  return promise;
}
const last = list => list[list.length - 1];
// Start the USDA lookups without waiting for anything to need them
function warmUsda() {
  if (!STATION) return;
  getStation().catch(() => {});
  if (STATION.season) getSeason().catch(() => {});
}
// Run fn once, the next time the phone is back online or the page is looked at again (one wait per name)
const waitingBack = {};
function whenBack(name, fn) {
  waitingBack[name]?.();
  const run = () => { if (document.visibilityState === 'visible' && navigator.onLine !== false) { off(); fn(); } };
  const off = waitingBack[name] = () => { window.removeEventListener('online', run); document.removeEventListener('visibilitychange', run); };
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', run);
}

// ---------- Snow station ----------
// Snow measured on the ground at a nearby SNOTEL station (USDA NRCS; free, no account), to go with
// the modeled forecast. Two lookups: start-of-day values for the past week, which are the figures
// NRCS's own reports show and come with the 1991-2020 median for the date, and hourly readings for
// the latest depth and temperature. The station answers in inches and °F, on its own fixed clock.
const STATION = R.weather.station; // only resorts that have one nearby
const getStation = () => usdaFeed('station', () => {
  const now = Date.now(), DAY = 864e5;
  const clock = ms => new Date(ms + STATION.utcOffset * 3600e3).toISOString().replace('T', ' '); // the station's wall clock
  const toMs = text => Date.parse(text.replace(' ', 'T') + ':00Z') - STATION.utcOffset * 3600e3;
  const ask = params => usdaJson('https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?' + new URLSearchParams({ stationTriplets: STATION.id, returnFlags: 'false', ...params }))
    // { SNWD: [{ date, value, median? }, …], … } with the gaps (hours the sensor missed) dropped
    .then(d => Object.fromEntries(d[0].data.map(e => [e.stationElement.elementCode, e.values.filter(v => v.value != null)])));
  return Promise.all([
    ask({ elements: 'SNWD,WTEQ', duration: 'DAILY', periodRef: 'START', centralTendencyType: 'MEDIAN', beginDate: clock(now - 6 * DAY).slice(0, 10), endDate: clock(now).slice(0, 10) }),
    ask({ elements: 'SNWD,TOBS', duration: 'HOURLY', beginDate: clock(now - 1.25 * DAY).slice(0, 13) + ':00', endDate: clock(now).slice(0, 16) }).catch(() => ({})),
  ]).then(([daily, hourly]) => {
    const days = daily.SNWD || [], water = last(daily.WTEQ || []), depths = hourly.SNWD || [], temp = last(hourly.TOBS || []);
    const latest = last(depths) || last(days);
    if (!latest) throw new Error('station has no snow depth');
    // The reading a day before the latest one (or the newest one older than that, if that hour is missing)
    const before = last(depths.filter(v => toMs(v.date) <= toMs(latest.date) - DAY));
    return {
      depth: latest.value, // inches
      change: before ? latest.value - before.value : null, // inches over 24 hours
      water: water ? water.value : null, // inches of water the snowpack holds
      normal: water && water.median > 0 ? Math.round(100 * water.value / water.median) : null, // % of the median for this date
      temp: temp ? temp.value : null, // °F
      at: depths.length ? toMs(latest.date) : null, // when the latest reading was taken
      days: days.map(v => ({ date: v.date, depth: v.value })), // depth at the start of each day
    };
  });
});
function stationHtml(s) {
  const m = metric();
  const snow = inches => (m ? Math.round(inches * 2.54) + ' cm' : Math.round(inches) + '"');
  const change = s.change == null ? '' : !s.change ? 'No change in 24 hours' : `${s.change > 0 ? 'Up' : 'Down'} ${snow(Math.abs(s.change))} in 24 hours`;
  const when = s.at && new Date(s.at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: R.weather.timezone, timeZoneName: 'short' });
  const stat = (label, value, note) => `<div><span class="sn-label">${label}</span><span class="sn-val">${value}</span><span class="sub">${note}</span></div>`;
  const today = last(s.days)?.date, max = Math.max(1, ...s.days.map(d => d.depth));
  const dayName = (d, opts) => new Date(d + 'T12:00').toLocaleDateString(undefined, opts);
  const bars = s.days.map(d => `<li title="${esc(`${dayName(d.date, { weekday: 'long', month: 'short', day: 'numeric' })}: ${snow(d.depth)} at the start of the day`)}">
      <span class="sn-num">${snow(d.depth).replace(' cm', '')}</span><i style="height:${Math.round(2 + 46 * d.depth / max)}px"></i>
      <span class="sn-day">${d.date === today ? 'Today' : dayName(d.date, { weekday: 'short' })}</span></li>`).join('');
  return `<h3>Snow on the ground</h3>
    <div class="sn">
      <div class="wx-name">${esc(STATION.name)} snow station</div>
      <div class="sub">${esc(STATION.label)} · ${fmtFt(STATION.elev)} · ${esc(STATION.where)}</div>
      <div class="sn-stats">
        ${stat('Snow depth', snow(s.depth), change)}
        ${s.water == null ? '' : stat('Water content',m ? Math.round(s.water * 25.4) + ' mm' : s.water.toFixed(1) + '"', s.normal == null ? '' : `${s.normal}% of normal for today`)}
        ${s.temp == null ? '' : stat('Temperature', Math.round(m ? (s.temp - 32) / 1.8 : s.temp) + '°', 'at the station')}
      </div>
      ${s.days.length > 1 ? `<div class="sn-label">Snow depth at the start of each day${m ? ' (cm)' : ''}</div><ul class="sn-bars">${bars}</ul>` : ''}
    </div>
    <p class="source">Measured by the USDA Natural Resources Conservation Service’s <a href="${STATION.page}" target="_blank" rel="noopener">${esc(STATION.name)} SNOTEL station</a>${when ? '; latest reading ' + when : ''}. It is a snowpack gauge near the resort, not a count of what fell on the runs. Water content is the depth of water you’d have if the snowpack melted; “normal” is the 1991–2020 median for the date.</p>`;
}

// ---------- Snowpack this winter ----------
// USDA's "snow water equivalent projection" graph for the same station, drawn here from the data file
// behind it, which USDA rebuilds every day: the water in this winter's snowpack day by day, the normal
// (1991-2020 median), the range of past winters, and USDA's projections of where it could go from today.
// One row per day of the water year (Oct 1 to Sep 30), in inches.
const PROJ = [['Min', 'lean edge'], ['10%', 'lean'], ['30%', 'lean'], ['50%', 'mid'], ['70%', 'big'], ['90%', 'big'], ['Max', 'big edge']]; // USDA's projection lines, low to high
const getSeason = () => usdaFeed('season', () => usdaJson(STATION.season + '.json').then(all => {
  const year = Math.max(...Object.keys(all[0]).filter(k => /^\d{4}$/.test(k))); // the water year under way
  const july = all.findIndex(r => r.date === '07-01'); // the snow is gone by July, so the graph stops there
  const rows = all.slice(0, july < 0 ? all.length : july).filter(r => year % 4 === 0 || r.date !== '02-29').map(r => ({
    date: r.date, now: r[year], normal: r["Median ('91-'20)"], min: r.Min, lo: r['10%'], hi: r['90%'], max: r.Max,
    proj: PROJ.map(([k]) => r[k + ' Proj (POR)']),
  }));
  let today = rows.length - 1;
  while (today >= 0 && rows[today].now == null) today--; // the latest day with a reading
  if (today < 0) throw new Error('season has no readings');
  const peak = all.find(r => r['Median Peak SWE'] != null); // when a normal winter's snowpack tops out, and at what
  return { rows, today, peak: peak ? { date: peak.date, value: peak['Median Peak SWE'] } : null };
}));
const SW = { w: 320, h: 214, l: 26, r: 314, t: 8, b: 192 }; // graph size and plot area
const monthDay = d => new Date(2004, d.slice(0, 2) - 1, +d.slice(3)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); // '04-26' -> Apr 26
// What the graph and its hover readout share: units, and where a day and an amount of water land on it
function seasonScale(s) {
  const m = metric(), k = m ? 25.4 : 1, n = s.rows.length - 1;
  const top = Math.max(...s.rows.flatMap(r => [r.max, r.now, ...r.proj]).filter(v => v != null)) * k;
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500].find(st => top / st <= 7) || 1000, hi = Math.ceil(top / step) * step;
  return {
    m, step, hi, n,
    fmt: v => (m ? Math.round(v * k) + ' mm' : v.toFixed(1) + '"'),
    X: i => SW.l + i / n * (SW.r - SW.l), Y: v => SW.b - v * k / hi * (SW.b - SW.t),
  };
}
function seasonHtml(s) {
  const { m, step, hi, n, fmt, X, Y } = seasonScale(s), { rows, today } = s;
  const pts = (get, from = 0, to = n) => rows.slice(from, to + 1).map((r, j) => [from + j, get(r)]).filter(p => p[1] != null).map(([i, v]) => X(i).toFixed(1) + ',' + Y(v).toFixed(1));
  const band = (upper, lower) => `<polygon points="${[...pts(upper), ...pts(lower).reverse()].join(' ')}"/>`;
  let axes = '';
  for (let v = 0; v <= hi; v += step) axes += `<line x1="${SW.l}" x2="${SW.r}" y1="${Y(v / (m ? 25.4 : 1))}" y2="${Y(v / (m ? 25.4 : 1))}" class="grid"/><text x="${SW.l - 4}" y="${Y(v / (m ? 25.4 : 1)) + 3}" class="axis" text-anchor="end">${v}${m ? '' : '"'}</text>`;
  rows.forEach((r, i) => {
    if (!r.date.endsWith('-01')) return;
    const name = new Date(2004, r.date.slice(0, 2) - 1, 1).toLocaleDateString(undefined, { month: 'short' });
    axes += `${i ? `<line x1="${X(i)}" x2="${X(i)}" y1="${SW.t}" y2="${SW.b}" class="grid"/>` : ''}<text x="${X(Math.min(i + 15, n))}" y="${SW.b + 13}" class="axis" text-anchor="middle">${name}</text>`;
  });
  const lines = PROJ.map(([, cls], p) => `<polyline points="${pts(r => r.proj[p], today).join(' ')}" class="swe-proj ${cls.split(' ').map(c => 'swe-' + c).join(' ')}"/>`).join('');
  const now = rows[today], share = now.normal > 0 ? Math.round(100 * now.now / now.normal) : null;
  // Where each projection tops out, for readers who'd rather have the numbers than the picture
  const tops = [1, 3, 5].map(p => Math.max(...rows.slice(today + 1).map(r => r.proj[p]).filter(v => v != null)));
  const outlook = today < n && tops.every(Number.isFinite) ? ` From here, USDA’s middle projection tops out near ${fmt(tops[1])}; a lean finish would mean about ${fmt(tops[0])}, a snowy one about ${fmt(tops[2])}.` : '';
  const key = (cls, label) => `<li><span class="swe-key swe-key-${cls}"></span>${label}</li>`;
  return `<h3>Snowpack this winter</h3>
    <p class="intro">Water held in the snowpack at the ${esc(STATION.name)} station${m ? ', in mm' : ''}, with USDA’s projections for the rest of the season.</p>
    <div class="elev swe">
      <svg viewBox="0 0 ${SW.w} ${SW.h}" class="elev-chart swe-chart" role="img" aria-label="Snowpack this winter against normal, the range of past winters, and USDA’s projections">
        ${axes}<g class="swe-past">${band(r => r.max, r => r.min)}${band(r => r.hi, r => r.lo)}</g>
        <polyline points="${pts(r => r.normal).join(' ')}" class="swe-normal"/>
        ${lines}<polyline points="${pts(r => r.now, 0, today).join(' ')}" class="swe-now"/>
        <circle cx="${X(today)}" cy="${Y(now.now)}" r="3.2" class="swe-today"/>
        <g class="elev-cursor" visibility="hidden"><line y1="${SW.t}" y2="${SW.b}" class="elev-guide"/><circle r="4.5" class="elev-dot"/></g>
      </svg>
      <div class="elev-tip" hidden></div>
    </div>
    <ul class="elev-legend">${key('now', 'This winter')}${key('normal', 'Normal')}${key('past', 'Past winters')}</ul>
    <ul class="elev-legend"><li>Projected:</li>${key('lean', 'lean')}${key('mid', 'middle')}${key('big', 'snowy')}</ul>
    <p class="swe-note">As of ${monthDay(now.date)} the snowpack holds ${fmt(now.now)} of water${share == null ? '' : `, ${share}% of normal for the date`}${s.peak ? `. A normal winter peaks at ${fmt(s.peak.value)} around ${monthDay(s.peak.date)}` : ''}.${outlook}</p>
    <p class="source">Data and projections from the USDA Natural Resources Conservation Service, refreshed daily: <a href="${esc(STATION.graph)}" target="_blank" rel="noopener">USDA’s own graph</a>. The projections start from today’s snowpack and follow how past winters (the station’s record since 1979) went from this date: dashed lines mark the lowest, 10%, 30%, middle, 70%, 90% and highest of those. Shading is the range of past winters, darker for the middle 80%. Normal is the 1991–2020 median. Hover or tap for a day’s figures.</p>`;
}
// Hover/tap readout: the day under the pointer
function wireSeason(root, s) {
  const el = root.querySelector('.swe'), svg = el.querySelector('svg'), cursor = el.querySelector('.elev-cursor'), tip = el.querySelector('.elev-tip');
  const { n, fmt, X, Y } = seasonScale(s);
  const show = e => {
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const i = Math.round(Math.min(Math.max((pt.x - SW.l) / (SW.r - SW.l), 0), 1) * n), r = s.rows[i];
    const ahead = i > s.today && r.proj[3] != null, at = ahead ? r.proj[3] : r.now ?? r.normal;
    const x = X(i), y = Y(at);
    cursor.setAttribute('visibility', 'visible');
    cursor.querySelector('line').setAttribute('x1', x); cursor.querySelector('line').setAttribute('x2', x);
    cursor.querySelector('circle').setAttribute('cx', x); cursor.querySelector('circle').setAttribute('cy', y);
    tip.innerHTML = `<strong>${monthDay(r.date)}</strong>
      ${ahead ? `<span>Projected ${fmt(r.proj[3])}</span><span class="sub">Lean to snowy: ${fmt(r.proj[1])} to ${fmt(r.proj[5])}</span>` : r.now != null ? `<span>This winter ${fmt(r.now)}</span>` : ''}
      <span>Normal ${fmt(r.normal)}</span><span class="sub">Past winters: ${fmt(r.min)} to ${fmt(r.max)}</span>`;
    tip.hidden = false;
    const box = el.getBoundingClientRect(), px = x / SW.w * box.width;
    tip.style.left = (px + 12 + tip.offsetWidth > box.width ? Math.max(px - 12 - tip.offsetWidth, 0) : px + 12) + 'px';
    tip.style.top = Math.max(y / SW.h * box.height - tip.offsetHeight - 10, 0) + 'px';
  };
  const hide = () => { cursor.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  svg.addEventListener('pointermove', show);
  svg.addEventListener('pointerdown', show);
  svg.addEventListener('pointerleave', hide);
}

// ---------- My trip ----------
// One trip, set in trip.js: its dates, and the resorts whose pages show it. For those dates the panel shows
// what each of the last 30 winters was like (a small file per resort, built once by tools/build_trip.mjs,
// because history doesn't change), how this winter's snowpack is doing (the season feed above), and, once
// the days come within reach of it, the forecast. Everything follows the device's date: the countdown,
// the switch from odds to forecast, and the whole thing going away after the last day. Whether there is a
// trip to show today is worked out further up ("Is there a trip to show"), because the page is built from it.
const tripDay = (date, opts = { month: 'short', day: 'numeric' }) => new Date(date + 'T12:00').toLocaleDateString(undefined, opts);
// This site's own classes for a day. Snow is the water the station's snowpack gained that day, in inches:
// 0.2" is roughly 2 to 4" of snow, 0.4" roughly 5" or more. Sun is hours of sunshine at the summit; wind is its strongest gust, mph.
const TRIP_RULES = { dusting: 0.1, fresh: 0.2, big: 0.4, sunny: 9, grey: 6, windy: 50, reach: 15, firm: 7 }; // reach: how many days ahead the forecast goes; firm: when it is more than an early outlook
const SNOW_CLASSES = ['No new snow', 'Dusting', 'Fresh snow', 'Big day'];
const snowClass = gain => (gain == null ? -1 : gain >= TRIP_RULES.big ? 3 : gain >= TRIP_RULES.fresh ? 2 : gain >= TRIP_RULES.dusting ? 1 : 0);
const SKI = TRIP ? TRIP.days.map((d, i) => (d.kind === 'ski' ? i : -1)).filter(i => i >= 0) : []; // which of the trip's days are ski days
// Where the trip stands today, for the countdown: { big, label } read as one line ("77 days to first chair"), chip for the toolbar
function tripStatus() {
  const today = todayIso(), ski = SKI.map(i => TRIP.days[i].date), n = daysFrom(today, ski[0]);
  if (n > 0) return { big: String(n), label: n === 1 ? 'day to first chair' : 'days to first chair', chip: n === 1 ? '1 day' : n + ' days' };
  const k = ski.indexOf(today);
  if (k === 0) return { big: 'Day 1', label: `of ${ski.length}: first chair today`, chip: 'Day 1' };
  if (k > 0) return { big: 'Day ' + (k + 1), label: `of ${ski.length} on the snow`, chip: 'Day ' + (k + 1) };
  return { big: 'Heading home', label: 'today', chip: 'Home' };
}
// The saved history for every resort the trip is shown at, as { breck: file, … }: this resort's for the panel, the others' for "Same dates elsewhere"
let tripFiles = null, tripLoading = null;
const getTripData = () => (tripLoading ||= Promise.all(TRIP.resorts.map(r => fetch(BASE + TRIP.data(r.id)).then(res => res.json()).catch(() => null)))
  .then(files => {
    const all = Object.fromEntries(files.filter(Boolean).map(f => [f.resort, f]));
    if (!all[R.id]) throw new Error('no trip history for ' + R.id);
    return (tripFiles = all);
  }).catch(err => { tripLoading = null; throw err; }));
// The odds for one resort, from its file. Ski days only, except byDay, which has every day of the trip.
function tripOdds(d) {
  const W = d.winters, years = Object.keys(W).map(Number).sort((a, b) => a - b);
  const all = (key, days = SKI) => years.flatMap(y => days.map(i => W[y][key][i])).filter(v => v != null);
  const share = (list, test) => (list.length ? Math.round(100 * list.filter(test).length / list.length) : null);
  const tripsWith = (key, test) => years.filter(y => SKI.some(i => W[y][key][i] != null && test(W[y][key][i]))).length;
  const mid = (list, p = 0.5) => { // the value p of the way up the sorted list (0.5: the median)
    const s = [...list].sort((a, b) => a - b), k = (s.length - 1) * p, lo = Math.floor(k);
    return s.length ? s[lo] + (s[Math.ceil(k)] - s[lo]) * (k - lo) : null;
  };
  const gains = all('gain'), suns = all('sun'), his = all('hi'), gusts = all('gust'), depths = all('depth');
  return {
    years, trips: years.length,
    fresh: share(gains, g => g >= TRIP_RULES.fresh), big: share(gains, g => g >= TRIP_RULES.big),
    freshTrips: tripsWith('gain', g => g >= TRIP_RULES.fresh),
    dryTrips: years.filter(y => SKI.every(i => !(W[y].gain[i] >= TRIP_RULES.dusting))).length,
    sunny: share(suns, s => s >= TRIP_RULES.sunny), grey: share(suns, s => s < TRIP_RULES.grey),
    hi: mid(his), hiLow: mid(his, 0.1), hiHigh: mid(his, 0.9), baseHi: mid(all('baseHi')),
    windy: share(gusts, g => g >= TRIP_RULES.windy), windyTrips: tripsWith('gust', g => g >= TRIP_RULES.windy),
    depth: depths.length ? { mid: mid(depths), min: Math.min(...depths), max: Math.max(...depths), since: years.find(y => SKI.some(i => W[y].depth[i] != null)) } : null,
    byDay: TRIP.days.map((_, i) => ({ fresh: share(all('gain', [i]), g => g >= TRIP_RULES.fresh), hi: mid(all('hi', [i])) })),
  };
}
// The history is saved in °F, mph and inches; these show it in the units the visitor picked
const tripTemp = f => Math.round(metric() ? (f - 32) / 1.8 : f) + '°';
const tripWind = mph => (metric() ? Math.round(mph * 1.609 / 5) * 5 + ' km/h' : Math.round(mph) + ' mph');
const tripSnow = inches => (metric() ? Math.round(inches * 2.54) + ' cm' : Math.round(inches) + '"');
const tripWater = inches => (metric() ? Math.round(inches * 25.4) + ' mm' : inches.toFixed(1) + '"');
// The forecast for the trip's days, once they are within its reach: Open-Meteo goes 15 days ahead, so
// each day comes into range one at a time. Kept for 15 minutes, like the weather. Under a test date the
// real forecast is re-dated to start on the pretend day, so the switch can be seen (the numbers are today's).
let tripFxFailed = 0; // when the last try failed, so the panel doesn't ask again straight away
let tripFx = null; // { at, units, byDate: { '2027-02-17': { code, hi, lo, baseHi, snow, gust, sun } } }
const tripFxWanted = () => TRIP.days.some(d => { const n = daysFrom(todayIso(), d.date); return n >= 0 && n <= TRIP_RULES.reach; });
const tripFxNow = () => (tripFx && tripFx.units === units && Date.now() - tripFx.at < 15 * 60e3 ? tripFx : null);
async function getTripForecast() {
  if (tripFxNow()) return tripFx;
  const asked = units;
  const res = await fetch('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: WX_SPOTS.map(s => s.lat).join(','), longitude: WX_SPOTS.map(s => s.lon).join(','), elevation: WX_SPOTS.map(s => s.elev).join(','),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,wind_gusts_10m_max,sunshine_duration',
    ...(asked === 'metric' ? {} : { temperature_unit: 'fahrenheit', wind_speed_unit: 'mph', precipitation_unit: 'inch' }),
    timezone: R.weather.timezone, forecast_days: TRIP_RULES.reach + 1,
  }));
  if (!res.ok) throw new Error('trip forecast ' + res.status);
  const [base, top] = (await res.json()).map(spot => spot.daily);
  const byDate = {};
  top.time.forEach((t, i) => {
    byDate[TEST_TODAY ? addDays(TEST_TODAY, i) : t] = {
      code: top.weather_code[i], hi: top.temperature_2m_max[i], lo: top.temperature_2m_min[i], baseHi: base.temperature_2m_max[i],
      snow: top.snowfall_sum[i], gust: top.wind_gusts_10m_max[i], sun: top.sunshine_duration[i] == null ? null : top.sunshine_duration[i] / 3600,
    };
  });
  return (tripFx = { at: Date.now(), units: asked, byDate });
}

// The panel, from the saved history (`all`: every resort's file). `fx` is the forecast when it is in hand;
// `waiting` says why it isn't ('loading' or 'failed') when the trip's days are within its reach. `year` is the winter in the readout.
function tripHtml(all, fx, waiting, year) {
  const own = all[R.id], o = tripOdds(own), today = todayIso(), st = tripStatus(), m = metric();
  const me = TRIP.resorts.find(r => r.id === R.id), dest = TRIP.resorts.find(r => r.id === TRIP.destination);
  const first = TRIP.days[0].date, end = last(TRIP.days).date;
  const fm = fx?.units === 'metric', windUnit = fm ? 'km/h' : 'mph'; // the forecast comes in the units it was asked for
  const fxSnow = v => (v >= (fm ? 0.5 : 0.1) ? '❄️ ' + v.toFixed(fm ? 0 : 1) + (fm ? ' cm' : '"') : null);
  const deg0 = v => (Math.round(v) || 0) + '°';
  const days = TRIP.days.map((day, i) => {
    const n = daysFrom(today, day.date), f = n >= 0 && fx?.byDate[day.date];
    return { day, i, n, f: f && f.hi != null ? f : null, odds: o.byDay[i] };
  });
  // The strip: a day shows its odds until the forecast reaches it
  const strip = days.map(({ day, n, f, odds }) => {
    let inner;
    if (n < 0) inner = '<span class="trip-sub">Done</span>';
    else if (f) {
      const [label, icon] = wxCode(f.code);
      inner = `<span class="trip-ic" title="${label}">${icon}</span><span class="trip-main">${deg0(f.hi)}</span>
        <span class="trip-sub">${fxSnow(f.snow) || 'no snow'}</span>
        ${n > TRIP_RULES.firm ? `<span class="trip-tag">Early outlook</span><span class="trip-sub">Usually ${odds.fresh}% fresh snow</span>` : ''}`;
    } else inner = `<span class="trip-main">${odds.fresh}%</span><span class="trip-sub">fresh snow</span><span class="trip-sub">High ${tripTemp(odds.hi)}</span>`;
    return `<li class="trip-${day.kind}${n === 0 ? ' trip-today' : ''}${n < 0 ? ' trip-past' : ''}">
      <span class="trip-dow">${n === 0 ? 'Today' : tripDay(day.date, { weekday: 'short' })}</span><span class="trip-num">${+day.date.slice(8)}</span>
      <span class="trip-kind">${day.kind === 'ski' ? 'Ski' : 'Travel'}</span>${inner}</li>`;
  }).join('');
  const reached = days.filter(d => d.f), reachDate = addDays(first, -TRIP_RULES.reach);
  const stripNote = reached.length
    ? `Days with a weather symbol show the forecast for the summit: its high and new snow.${reached.some(d => d.n > TRIP_RULES.firm) ? ' More than a week ahead it is only an early outlook and will change, so the usual odds stay beside it.' : ''}`
    : `Each day shows how often it brought fresh snow, and its typical summit high, over the last ${o.trips} winters. ${waiting === 'loading' ? 'Loading the forecast…' : waiting === 'failed' ? 'Couldn’t load the forecast. Check your connection and open this again.' : `The forecast starts to reach these days on ${tripDay(reachDate)}.`}`;
  const fxList = !reached.length ? '' : `<h3>Forecast for your days</h3>
    <ul class="wx-days trip-fx">${reached.map(({ day, n, f }) => {
      const [label, icon] = wxCode(f.code);
      const more = [f.baseHi != null && `Base high ${deg0(f.baseHi)}`, f.gust != null && `gusts to ${Math.round(f.gust)} ${windUnit} up top`, f.sun != null && `${Math.round(f.sun)} h of sun`].filter(Boolean).join(' · ');
      return `<li><span class="wx-day">${n === 0 ? 'Today' : `${tripDay(day.date, { weekday: 'short' })} ${+day.date.slice(8)}`}</span><span title="${label}">${icon}</span>
        <span class="wx-hilo">${deg0(f.hi)} <span class="sub">/ ${deg0(f.lo)} up top</span></span>
        <span class="wx-snow">${fxSnow(f.snow) || '<span class="sub">no snow</span>'}</span>
        <span class="trip-fx-more sub">${n > TRIP_RULES.firm ? '<span class="trip-tag">Early outlook</span> ' : ''}${more}</span></li>`;
    }).join('')}</ul>
    ${today >= first ? '<button class="btn btn-outline btn-sm trip-live" data-view="weather">Open Weather for live readings</button>' : ''}
    <p class="source">Temperatures and snow for the summit. Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>, updated ${new Date(fx.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}. It reaches ${TRIP_RULES.reach} days ahead; the far end of it is a rough guide.</p>`;

  const tile = (label, value, note) => `<div><span class="sn-label">${label}</span><span class="sn-val">${value}</span><span class="sub">${note}</span></div>`;
  const depth = o.depth ? ` The station had ${tripSnow(o.depth.mid)} of snow on the ground on a typical one of these days (from ${tripSnow(o.depth.min)} to ${tripSnow(o.depth.max)}, measured since ${o.depth.since}).` : '';
  const others = TRIP.resorts.filter(r => all[r.id]).map(r => ({ r, o: r.id === R.id ? o : tripOdds(all[r.id]) }));
  const row = (label, get) => `<tr><th>${label}</th>${others.map(c => `<td${c.r.id === R.id ? ' class="trip-here"' : ''}>${get(c.o)}</td>`).join('')}</tr>`;
  const elsewhere = R.id !== TRIP.destination, sameStation = elsewhere && all[TRIP.destination]?.station === own.station;
  const longDay = { weekday: 'short', month: 'short', day: 'numeric' };
  return `<h2>My trip: ${esc(me.name)}</h2>
    <p class="intro">${tripDay(first, longDay)} to ${tripDay(end, { ...longDay, year: 'numeric' })} · ${SKI.length} ski days</p>
    ${elsewhere ? `<p class="trip-alt">You’re going to ${esc(dest.short)}. This is the same trip here.${sameStation ? ` ${esc(me.short)} shares ${esc(dest.short)}’s snow station, so the snow figures match.` : ''}</p>` : ''}
    ${TEST_TODAY ? `<p class="empty">Test view: acting as if today were ${tripDay(TEST_TODAY, { month: 'short', day: 'numeric', year: 'numeric' })}. Any forecast shown is today’s real one, moved onto these dates.</p>` : ''}
    <div class="trip-count"><strong>${st.big}</strong><span>${st.label}</span></div>
    <ul class="trip-days">${strip}</ul>
    <p class="trip-strip-note sub">${stripNote}</p>
    ${fxList}
    <h3>Your ${SKI.length} ski days, over the last ${o.trips} winters</h3>
    <div class="sn-stats trip-tiles">
      ${tile('Fresh snow day', o.fresh + '%', `of ski days. At least one in ${o.freshTrips} of ${o.trips} trips.`)}
      ${tile('Mostly sunny day', o.sunny + '%', `of ski days. Grey all day: ${o.grey}%.`)}
      ${tile('Typical summit high', tripTemp(o.hi) + (m ? 'C' : 'F'), `Usually ${tripTemp(o.hiLow)} to ${tripTemp(o.hiHigh)}. At the base: ${tripTemp(o.baseHi)}.`)}
      ${tile('Very windy up top', o.windy + '%', `of ski days. At least one in ${o.windyTrips} of ${o.trips} trips.`)}
    </div>
    <p class="trip-more sub">A big snow day is rarer: ${o.big}% of ski days. ${o.dryTrips} of ${o.trips} trips saw no new snow at all.${depth}</p>
    <h3>Your trip, replayed in each winter</h3>
    <p class="intro">One column per winter, ${o.years[0]} to ${last(o.years)}; one row per day of the trip. Darker means more new snow that day.</p>
    <div class="trip-grid" role="img" aria-label="New snow on each day of the trip, in each of the last ${o.trips} winters">
      <div class="trip-col trip-rows">${TRIP.days.map(d => `<span class="trip-${d.kind}">${tripDay(d.date)}</span>`).join('')}</div>
      ${o.years.map(y => `<div class="trip-col${y === year ? ' on' : ''}" data-y="${y}">${TRIP.days.map((d, i) => `<i class="snow${snowClass(own.winters[y].gain[i])} trip-${d.kind}"></i>`).join('')}</div>`).join('')}
    </div>
    <div class="trip-years" aria-hidden="true"><span class="trip-rows"></span>${o.years.map(y => `<span>${y % 5 ? '' : y}</span>`).join('')}</div>
    <ul class="elev-legend">${SNOW_CLASSES.map((c, k) => `<li><i class="trip-key snow${k}"></i>${c}</li>`).join('')}</ul>
    <div class="trip-readout">${tripReadoutHtml(own, year)}</div>
    ${STATION?.season ? '<div id="trip-season"></div>' : ''}
    <h3>Same dates elsewhere</h3>
    <div class="cmp-table-wrap"><table class="cmp-table trip-table">
      <thead><tr><th></th>${others.map(c => (c.r.id === R.id ? `<th>${esc(c.r.short)}</th>` : `<th><a href="../${c.r.id}/${esc(location.search)}#trip">${esc(c.r.short)} ›</a></th>`)).join('')}</tr></thead>
      <tbody>
        ${row('Fresh snow day', x => x.fresh + '%')}
        ${row('At least one', x => `${x.freshTrips} of ${x.trips}`)}
        ${row('Big snow day', x => x.big + '%')}
        ${row('Mostly sunny day', x => x.sunny + '%')}
        ${row('Summit high', x => tripTemp(x.hi))}
        ${row('Very windy day', x => x.windy + '%')}
      </tbody></table></div>
    <p class="sub trip-more">Shares of the ${SKI.length} ski days over the same ${o.trips} winters. “At least one” counts trips with a fresh snow day. Tap a name for that resort’s panel.</p>
    <p class="source">These are counts of what happened on these dates from ${o.years[0]} to ${last(o.years)}, not a forecast. Snow is from the USDA’s <a href="${STATION.page}" target="_blank" rel="noopener">${esc(STATION.name)} snow station</a>, ${esc(STATION.where)}: a snowpack gauge at ${fmtFt(STATION.elev)}, not a count of what fell on the runs. A day’s new snow is the water its snowpack gained by the next morning. The classes are this site’s own: a dusting is ${tripWater(TRIP_RULES.dusting)} of water or more, fresh snow ${tripWater(TRIP_RULES.fresh)} or more (roughly ${m ? '5 to 10 cm' : '2 to 4"'} of snow), a big day ${tripWater(TRIP_RULES.big)} or more (roughly ${m ? '13 cm' : '5"'} of snow or more).</p>
    <p class="source">Sun, temperature and wind are from <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>’s weather archive: a weather model’s picture of the area around the summit, not readings taken on the mountain. “Mostly sunny” is ${TRIP_RULES.sunny} hours of sunshine or more at the summit, “grey” under ${TRIP_RULES.grey}, “very windy” a gust of ${tripWind(TRIP_RULES.windy)} or more. Very windy does not mean the lifts were closed: no public record of wind holds exists. History saved ${tripDay(own.built, { month: 'short', day: 'numeric', year: 'numeric' })}.</p>`;
}
// What one winter's trip was like: shown under the grid for the column under the pointer
function tripReadoutHtml(d, year) {
  const w = d.winters[year], ski = SKI.map(i => TRIP.days[i].date);
  const depth = w.depth[SKI[0]], gusts = SKI.map(i => w.gust[i]).filter(v => v != null);
  return `<strong>${tripDay(ski[0])} to ${tripDay(last(ski))}, ${year}</strong>
    <ul>${SKI.map((i, k) => `<li><i class="trip-key snow${snowClass(w.gain[i])}"></i>${tripDay(ski[k])}: ${(SNOW_CLASSES[snowClass(w.gain[i])] || 'No reading').toLowerCase()}${w.gain[i] >= TRIP_RULES.dusting ? ` (${tripWater(w.gain[i])} of water)` : ''}</li>`).join('')}</ul>
    <span>Summit highs ${SKI.map(i => tripTemp(w.hi[i])).join(', ')}${gusts.length ? ` · top gust ${tripWind(Math.max(...gusts))}` : ''}</span>
    <span>${depth == null ? 'Snow depth wasn’t measured at the station yet' : `${tripSnow(depth)} of snow on the ground at the station`}</span>
    <span class="sub">Hover or tap a column for another winter.</span>`;
}
function wireTripGrid(root, d, view) {
  const grid = root.querySelector('.trip-grid'), out = root.querySelector('.trip-readout');
  const pick = e => {
    // A finger that slides keeps reporting the column it first touched, so ask what is under it now
    const col = document.elementFromPoint(e.clientX, e.clientY)?.closest('.trip-col[data-y]');
    if (!col || +col.dataset.y === view.year) return;
    view.year = +col.dataset.y;
    grid.querySelector('.on')?.classList.remove('on');
    col.classList.add('on');
    out.innerHTML = tripReadoutHtml(d, view.year);
  };
  grid.addEventListener('pointermove', pick);
  grid.addEventListener('pointerdown', pick);
}
// "This winter so far": the station's snowpack as a share of normal. Today's, where USDA's projections put
// it on the first ski day, and where it stood that day last winter. `s` is the season feed (getSeason).
// Last winter's figure comes from the saved history (the station's own reading for that morning): the
// season feed's columns for past winters are not readings, but each winter replayed from today's snowpack.
function tripSeasonHtml(s, d) {
  const i = SKI[0], at = s.rows.findIndex(r => r.date === d.dates[i]), row = s.rows[at], now = s.rows[s.today];
  const lastYear = last(Object.keys(d.winters)), was = d.winters[lastYear].water[i];
  const pct = (v, normal) => (v != null && normal > 0 ? 100 * v / normal : null);
  const today = pct(now.now, now.normal), prev = pct(was, d.normal[i]);
  const [lo, mid, hi] = row && at > s.today ? [1, 3, 5].map(p => pct(row.proj[p], row.normal)) : [];
  const ahead = lo != null && mid != null && hi != null;
  const top = Math.max(150, Math.ceil(Math.max(today || 0, prev || 0, ahead ? hi : 0) / 50) * 50);
  const X = v => +(8 + Math.min(v, top) / top * 304).toFixed(1), day = monthDay(d.dates[i]), r = Math.round;
  let ticks = '';
  for (let v = 0; v <= top; v += 50) ticks += `<text x="${X(v)}" y="40" class="axis" text-anchor="${v === 0 ? 'start' : v === top ? 'end' : 'middle'}">${v === 100 ? 'Normal' : v + '%'}</text>`;
  const key = (cls, text) => `<li><i class="trip-k trip-k-${cls}"></i><span>${text}</span></li>`;
  return `<h3>This winter so far</h3>
    <p class="intro">Water held in the snowpack at the ${esc(STATION.name)} station, as a share of normal for the date.</p>
    <svg viewBox="0 0 320 44" class="trip-bar" role="img" aria-label="This winter’s snowpack as a share of normal">
      <rect x="8" y="11" width="304" height="12" rx="6" class="trip-track"/>
      ${ahead ? `<rect x="${X(lo)}" y="11" width="${(X(hi) - X(lo)).toFixed(1)}" height="12" rx="3" class="trip-band"/><line x1="${X(mid)}" x2="${X(mid)}" y1="8" y2="26" class="trip-mid"/>` : ''}
      <line x1="${X(100)}" x2="${X(100)}" y1="4" y2="30" class="trip-normal"/>
      ${prev == null ? '' : `<rect x="${X(prev) - 4.5}" y="12.5" width="9" height="9" transform="rotate(45 ${X(prev)} 17)" class="trip-prev"/>`}
      ${today == null ? '' : `<circle cx="${X(today)}" cy="17" r="5.5" class="trip-now"/>`}
      ${ticks}
    </svg>
    <ul class="trip-keys">
      ${today == null ? '' : key('now', `Today: ${r(today)}% of normal for ${monthDay(now.date)} (${tripWater(now.now)} of water)`)}
      ${ahead ? key('band', `USDA’s projection for ${day}: ${r(lo)}% to ${r(hi)}% of normal, most likely about ${r(mid)}%`) : ''}
      ${prev == null ? '' : key('prev', `Last winter on ${day}: ${r(prev)}% (${tripWater(was)})`)}
    </ul>
    <p class="source">Readings and projections from the USDA Natural Resources Conservation Service, refreshed daily: <a href="${esc(STATION.graph)}" target="_blank" rel="noopener">USDA’s own graph</a>. The projection starts from today’s snowpack and follows how each past winter went from this date; the band holds the middle 80% of them. Normal is the 1991–2020 median for the date${ahead ? ` (${tripWater(row.normal)} on ${day})` : ''}. The Weather panel has the whole season’s graph.</p>`;
}

(async function main() {
  const [data, VAIL, liftData, dineData] = await Promise.all([
    fetch(BASE + R.data).then(r => r.json()),
    R.lifts ? fetch(BASE + R.lifts).then(r => r.json()).catch(() => ({ lifts: [] })) : { lifts: [] },
    // Signature Vail runs for the "Compared to Vail" section (built by tools/build_vail.mjs); optional
    fetch(BASE + 'data/vail.json').then(r => r.json()).then(d => d.runs).catch(() => ({})),
    // Restaurants (written by hand from the resort's dining pages); optional
    R.dining ? fetch(BASE + R.dining).then(r => r.json()).catch(() => ({ places: [] })) : { places: [] },
  ]).then(([d, lifts, vail, dine]) => [d, vail, lifts, dine]);
  const { labels, runs } = data;
  // Every map has its own stretch of the one Leaflet canvas (ox: how far along), far enough from the next
  // that two are never on screen together. Sizes are in the data file: per map, or one for the whole file.
  const MAPS = MAP_LIST.map((m, i) => ({ ...m, W: (data.maps?.[m.id] || data).width, H: (data.maps?.[m.id] || data).height, ox: i * 20000 }));
  const MAP_BY_ID = Object.fromEntries(MAPS.map(m => [m.id, m]));
  const mapOf = o => MAP_BY_ID[o.map] || MAPS[0]; // the map a label is printed on
  let cur = MAPS[0]; // the map on screen
  const mapHash = () => (cur === MAPS[0] ? '#map' : '#map/' + cur.id);
  const builtText = data.built ? new Date(data.built + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'earlier';

  // One entry per run name (a name can be printed in several places on the map)
  const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true }); // "9 Tuftern" before "10 Paradise"
  const RUNS = {};
  for (const l of labels) {
    RUNS[l.name] ||= { name: l.name, run: runs[l.name] || null, area: String(R.areaOf(l)), labels: [] };
    RUNS[l.name].labels.push(l);
  }
  const ALL = Object.values(RUNS).sort((a, b) => byName(a.name, b.name));
  // Sets a run's rating from its details; called again whenever fresher details arrive
  function rate(r) {
    if (EU) {
      // The color printed most often for this run on the map; OpenSkiMap's rating if the map had none
      const votes = {};
      for (const l of r.labels) if (l.official) votes[l.official] = (votes[l.official] || 0) + 1;
      const color = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] || EU_FROM_OSM[r.run?.difficulty];
      r.diff = EU_DIFFICULTY[color] || UNRATED;
    } else r.diff = diffOf(r.run);
    r.level = r.diff.level;
    r.naLevel = EU ? EU_TO_NA[r.level] : r.level; // the closest North American rating, for the Vail comparison
  }
  // Runs this browser has already looked up live are newer than the saved copy: start from those
  const LIVE_KEY = 'live:' + R.id;
  let liveSaved = {};
  try { liveSaved = JSON.parse(localStorage.getItem(LIVE_KEY)) || {}; } catch { /* private browsing */ }
  for (const r of ALL) {
    const c = liveSaved[r.name];
    if (c && c.at > Date.parse(data.built || 0)) r.run = c.run; else delete liveSaved[r.name];
    rate(r);
  }
  $('run-count').textContent = ALL.length;

  // ---------- Lifts ----------
  const ALL_LIFTS = liftData.lifts;
  const LIFTS = Object.fromEntries(ALL_LIFTS.map(l => [l.name, l]));
  const liftsBuiltText = liftData.built ? new Date(liftData.built + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'earlier';
  // What kind of lift it is, in plain words, and which little picture stands for it
  const LIFT_TYPES = {
    chair_lift: ['Chairlift', 'chair'], gondola: ['Gondola', 'gondola'], cable_car: ['Cable car', 'cabin'], mixed_lift: ['Gondola and chairlift in one', 'gondola'],
    funicular: ['Funicular', 'train'], rack_railway: ['Cog railway', 'train'], 't-bar': ['T-bar', 'drag'], platter: ['Platter lift', 'drag'],
  };
  function liftKind(l) {
    const seats = l.seats ? l.seats + '-seat ' : '';
    if (l.type === 'chair_lift') return (l.detachable ? 'High-speed ' + seats : seats) + 'chairlift';
    if (l.type === 'gondola') return seats + 'gondola';
    return (LIFT_TYPES[l.type] || ['Lift'])[0];
  }
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function liftIcon(l) {
    const cable = '<path d="M1 4.5 19 2.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/>';
    const shapes = {
      chair: cable + '<path d="M10 3.5v6M5.5 9.5h9M6 9.5v6.5h8.5M6 13h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
      gondola: cable + '<path d="M10 3.5v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="4.5" y="7.5" width="11" height="10" rx="3" fill="currentColor"/><rect x="6.5" y="9.5" width="7" height="3.5" rx="1" fill="var(--surface)"/>',
      cabin: cable + '<path d="M10 3.5v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="2.5" y="6.5" width="15" height="11" rx="2" fill="currentColor"/><rect x="4.5" y="8.5" width="11" height="4" rx="1" fill="var(--surface)"/>',
      train: '<rect x="4" y="2" width="12" height="13" rx="3" fill="currentColor"/><rect x="6" y="4.5" width="8" height="4.5" rx="1" fill="var(--surface)"/><path d="M6.5 15 4.5 18.5M13.5 15l2 3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="7" cy="12" r="1" fill="var(--surface)"/><circle cx="13" cy="12" r="1" fill="var(--surface)"/>',
      drag: cable + '<path d="M10 3.5v11M5 14.5h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
    };
    return `<svg viewBox="0 0 20 20" aria-hidden="true">${shapes[(LIFT_TYPES[l.type] || [0, 'chair'])[1]]}</svg>`;
  }
  // Lifts that drop you at the top of a run, for the run's own panel
  const liftsTo = name => ALL_LIFTS.filter(l => l.runs.top.includes(name));

  // ---------- Dining ----------
  // Restaurants on the mountain and at the bases, from R.dining (public/data/<resort>-dining.json, written by hand
  // from the resort's own dining and hours pages). Menus are the resort's PDFs; reviews open on Google Maps and Yelp.
  const PLACES = dineData.places || [];
  const PLACE = Object.fromEntries(PLACES.map(p => [p.name, p]));
  const DINE_GROUPS = dineData.groups || [];
  const MEALS = { breakfast: 'Breakfast', lunch: 'Lunch', apres: 'Après & bar', coffee: 'Coffee', dinner: 'Dinner' };
  const dineChecked = dineData.checked ? new Date(dineData.checked + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const shortName = p => p.short || p.name;
  const placeWhere = p => (p.where === 'base' ? areaName(p.area) + ' base' : areaName(p.area) + ', on the mountain');
  const dineIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v7.5M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 10.5V21M17.5 21V3c-2.2 1.2-3.5 4-3.5 7.5 0 1.7.9 2.5 2 2.5h1.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const reviewQuery = p => encodeURIComponent(`${p.name} ${R.name} CO`);

  // Read off the resort's own report about every 5 minutes through the ski day by .github/workflows/status.yml
  // (tools/fetch_status.mjs) and published with the site. Only today's report counts: yesterday's open lifts
  // say nothing about today, so before the first report of the morning nothing shows.
  const TZ = R.weather.timezone;
  const dayAt = d => d.toLocaleDateString('en-CA', { timeZone: TZ }); // 'YYYY-MM-DD' at the resort
  let status = null, statusAt = 0, statusFailed = false;
  const statusToday = () => (status && dayAt(new Date(status.updated)) === dayAt(new Date()) ? status : null);
  const LIFT_STATES = { open: 'Open', hold: 'On hold', scheduled: 'Opens later', closed: 'Closed' };
  function liftState(name) {
    const s = statusToday()?.lifts[name];
    if (!s) return null;
    // The resort's words: "Open", "Closed", "OnHold", "Scheduled"
    const kind = /hold/i.test(s.status) ? 'hold' : /open/i.test(s.status) ? 'open' : /sched/i.test(s.status) ? 'scheduled' : 'closed';
    return { ...s, kind, label: LIFT_STATES[kind] };
  }
  const runState = name => statusToday()?.runs[name] || null;
  // Times are the resort's; say so when this device's clock is somewhere else
  const clockAt = d => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: TZ });
  const clockOf = hhmm => { const [h, m] = hhmm.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  const tzNote = () => (clockAt(new Date()) !== new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) ? ` ${R.name} time` : '');
  function statusNote() {
    const s = statusToday();
    if (!s) return statusFailed && !status ? 'Couldn’t load today’s lift status.' : status ? `Today’s report from ${R.name} isn’t here yet.` : 'Loading today’s lift status…';
    const mins = Math.round((Date.now() - Date.parse(s.updated)) / 60e3);
    const ago = mins < 45 ? '' : mins < 90 ? `, ${mins} min ago` : `, ${Math.round(mins / 60)} hours ago`;
    return `As of ${clockAt(new Date(s.updated))}${tzNote()}${ago}`;
  }
  const pill = (kind, text) => `<span class="st st-${kind}">${text}</span>`;
  // Minutes in line at an open lift, where the resort's report has them: it doesn't always (Breckenridge's
  // left them out entirely in early December 2026, while Vail Mountain's had them)
  const waitOf = st => (st && st.kind === 'open' && st.wait != null ? st.wait : null);
  const waitText = st => { const w = waitOf(st); return w == null ? '' : w === 0 ? 'No wait' : `${w} min wait`; };
  const liftPill = st => pill(st.kind, st.label + (waitOf(st) != null ? ` · ${waitOf(st)} min` : ''));  const liftHours = st => (st.opens && st.closes ? `${clockOf(st.opens)}–${clockOf(st.closes)}` : st.closes ? `Until ${clockOf(st.closes)}` : '');
  function liftStatusHtml(name) {
    if (!R.status) return '';
    const st = liftState(name);
    if (!st) return `<div class="status-line"><span class="sub">${statusToday() ? 'Not in today’s report from the resort.' : statusNote()}</span></div>`;
    const wait = waitText(st);
    return `<div class="status-line">${pill(st.kind, st.label)}${wait ? `<span class="st-wait">${wait}</span>` : ''}${liftHours(st) ? `<span>${liftHours(st)}</span>` : ''}<span class="sub">${statusNote()}</span></div>`;
  }
  function runStatusHtml(name) {
    if (!R.status) return '';
    const st = runState(name);
    if (!st) return statusToday() ? '' : `<div class="status-line"><span class="sub">${statusNote()}</span></div>`;
    return `<div class="status-line">${pill(st.open ? 'open' : 'closed', st.open ? 'Open' : 'Closed')}${st.groomed ? pill('groomed', 'Groomed today') : ''}<span class="sub">${statusNote()}</span></div>`;
  }
  // A restaurant's hours today, and whether it is open right now. Only on a day the resort has posted a lift report
  // (so in season, on a day the mountain runs), and only when a lift up to it is running: restaurants open with their peak.
  function dineToday(p) {
    if (!p.open) return null;
    const now = new Date();
    const wd = new Date(now.toLocaleString('en-US', { timeZone: TZ })).getDay(); // 0 = Sunday, at the resort
    const [from, to] = p.open[2]?.[wd] || p.open;
    return { from, to, text: `${clockOf(from)}–${clockOf(to)}` };
  }
  function dineState(p) {
    const t = dineToday(p);
    if (!t || !R.status || !statusToday()) return null;
    if (p.liftTicket) {
      const lifts = (p.lifts || []).map(liftState).filter(Boolean);
      if (lifts.length && !lifts.some(st => st.kind !== 'closed')) return { kind: 'closed', label: 'Lifts to it closed today' };
    }
    const hm = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
    if (hm < t.from) return { kind: 'scheduled', label: 'Opens ' + clockOf(t.from) };
    if (hm >= t.to) return { kind: 'closed', label: 'Closed for the day' };
    return { kind: 'open', label: 'Open until ' + clockOf(t.to) };
  }

  // "Open now" on the map (see that section), switched on over the map or in the "Open today" panel; remembered in this browser
  const STATUS_MAP_KEY = 'status-map:' + R.id;
  let statusOn = false;
  try { statusOn = localStorage.getItem(STATUS_MAP_KEY) === '1'; } catch { /* private browsing */ }
  function loadStatus() {
    if (!R.status) return;
    statusAt = Date.now();
    // no-store: past the browser's cache and GitHub's 10 minutes (a new report is a new deploy, which GitHub serves at once)
    fetch(BASE + R.status, { cache: 'no-store' }).then(r => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
      .then(s => { status = s; statusFailed = false; }, () => { statusFailed = true; })
      .finally(statusChanged);
  }
  function statusChanged() {
    const s = statusToday(), chip = $('status-chip');
    if (chip) {
      const lifts = s ? Object.keys(s.lifts).map(liftState) : [];
      chip.hidden = !lifts.length;
      chip.textContent = `${lifts.filter(l => l.kind === 'open').length}/${lifts.length}`;
      chip.title = 'Lifts open';
    }
    restyleStatus();
    const view = stack[stack.length - 1];
    // Redraw the panel if it shows status, unless someone is typing or choosing in it
    const busy = document.activeElement?.closest?.('#panel') && document.activeElement.matches('input, select, textarea');
    if (view && !busy && ['status', 'lift', 'run', 'lifts', 'list', 'dining', 'dine'].includes(view.type)) keepScroll(renderTop);
  }
  // Puts every run and lift back to how it looks when not selected ("Open now", difficulty highlight, or nothing)
  function restyleStatus() {
    if (!map) return;
    drawOpenView();
    for (const r of ALL) if (r.name !== selected) setStyle(r.name, baseStyle(r.name));
    for (const l of ALL_LIFTS) if (l.name !== selectedLift) styleLift(l.name, liftBase(l.name), IDLE);
  }

  // ---------- Landing <-> map routing ----------
  // #map shows the map (#map/<id> one of several); #run/<slug> shows the map with that run open (what share links point to);
  // #trip shows the map with "My trip" open (just the map where there is no trip to show)
  const BY_SLUG = Object.fromEntries(ALL.map(r => [slugOf(r.name), r.name]));
  const LIFT_BY_SLUG = Object.fromEntries(ALL_LIFTS.map(l => [slugOf(l.name), l.name]));
  const DINE_BY_SLUG = Object.fromEntries(PLACES.map(p => [slugOf(p.name), p.name]));
  let mapReady = false;
  function route() {
    const runName = BY_SLUG[decodeURIComponent(location.hash.match(/^#run\/(.+)$/)?.[1] || '')];
    const liftName = LIFT_BY_SLUG[decodeURIComponent(location.hash.match(/^#lift\/(.+)$/)?.[1] || '')];
    const dineName = DINE_BY_SLUG[decodeURIComponent(location.hash.match(/^#dine\/(.+)$/)?.[1] || '')];
    const mapId = location.hash.match(/^#map\/(.+)$/)?.[1];
    const trip = location.hash === '#trip';
    const showMap = location.hash === '#map' || trip || !!MAP_BY_ID[mapId] || !!runName || !!liftName || !!dineName;
    $('landing').hidden = showMap;
    $('app').hidden = !showMap;
    document.body.style.overflow = showMap ? 'hidden' : '';
    if (showMap && !mapReady) { initMap(); mapReady = true; }
    else if (showMap) map.invalidateSize();
    if (MAP_BY_ID[mapId]) switchMap(mapId);
    if (runName && selected !== runName) { showView({ type: 'run', name: runName }); flyToRun(runName); }
    if (liftName && selectedLift !== liftName) { showView({ type: 'lift', name: liftName }); flyToLift(liftName); }
    if (dineName && selectedDine !== dineName) { showView({ type: 'dine', name: dineName }); flyToDine(dineName); }
    if (trip && tripOn() && stack[stack.length - 1]?.type !== 'trip') showView({ type: 'trip' });
  }
  window.addEventListener('hashchange', route);
  // Keep the address bar pointing at what's on screen, without adding history entries
  const setHash = h => { if (location.hash !== h) history.replaceState(null, '', h); };

  // ---------- Map ----------
  let map;
  const ll = (x, y, ox = 0) => [-y, x + ox]; // PDF point -> Leaflet lat/lng (CRS.Simple, y flipped); ox: the map's place on the canvas
  const hotspots = {}; // run name -> polygons
  const liftSpots = {}; // lift name -> { lines: the lift's line on the map, boxes: its name where the map prints it }
  const dineSpots = {}; // restaurant (or group) name -> its name plate on the map
  // A name plate counts a tap inside it (give or take a few pixels), not the wider allowance runs get for a finger:
  // the base plates stack restaurant names one line apart, and that allowance would reach the next line
  const Plate = L.Polygon.extend({
    _containsPoint(p) {
      const ring = this._parts[0];
      if (!ring) return false;
      const b = L.bounds(ring);
      return p.x >= b.min.x - 3 && p.x <= b.max.x + 3 && p.y >= b.min.y - 2 && p.y <= b.max.y + 2;
    },
  });
  // Restaurant plates are outlined while a dining panel is open, so they are easy to find
  const DINE_SHOW = { stroke: true, color: '#c2410c', weight: 2, opacity: 0.9, fill: true, fillColor: '#fb923c', fillOpacity: 0.18 };
  const dineBase = () => (['dining', 'dine'].includes(stack[stack.length - 1]?.type) ? DINE_SHOW : IDLE);
  const LIFT_IDLE = { stroke: true, opacity: 0, weight: 10, fill: false };
  const LIFT_HOVER = { stroke: true, color: '#0b63ce', opacity: 0.55, weight: 7, fill: false };
  const LIFT_SELECTED = { stroke: true, color: '#ffd400', opacity: 0.85, weight: 8, fill: false };

  const IDLE = { stroke: false, fill: true, fillOpacity: 0 };
  const HOVER = { stroke: true, color: '#0b63ce', weight: 1.5, opacity: 0.9, fill: true, fillColor: '#0b63ce', fillOpacity: 0.15 };
  const SELECTED = { stroke: true, color: '#e0a800', weight: 2.5, opacity: 1, fill: true, fillColor: '#ffd400', fillOpacity: 0.45 };
  const LEVEL_STYLE = {
    green: { stroke: true, color: '#138a45', weight: 2, opacity: 1, fill: true, fillColor: '#3ddc84', fillOpacity: 0.35 },
    red: { stroke: true, color: '#8f0f16', weight: 2, opacity: 1, fill: true, fillColor: '#ff8a80', fillOpacity: 0.45 },
    yellow: { stroke: true, color: '#8a6100', weight: 2, opacity: 1, fill: true, fillColor: '#ffe066', fillOpacity: 0.5 },
    blue: { stroke: true, color: '#0d47a1', weight: 2, opacity: 1, fill: true, fillColor: '#64b5f6', fillOpacity: 0.4 },
    black: { stroke: true, color: '#111', weight: 2, opacity: 1, fill: true, fillColor: '#ffffff', fillOpacity: 0.55 },
    expert: { stroke: true, color: '#111', weight: 2.5, opacity: 1, dashArray: '4 3', fill: true, fillColor: '#ffffff', fillOpacity: 0.55 },
  };
  const levelsOn = new Set();
  // Lift lines in "Open now": green when running, amber dashes on hold, thin green dashes opening later, thin gray closed
  // (the map draws every lift in red)
  const LIFT_STATUS = {
    open: { stroke: true, color: '#12a150', opacity: 1, weight: 5, fill: false },
    hold: { stroke: true, color: '#e08a00', opacity: 1, weight: 5, dashArray: '9 7', lineCap: 'butt', fill: false },
    scheduled: { stroke: true, color: '#12a150', opacity: 0.9, weight: 3, dashArray: '3 7', fill: false },
    closed: { stroke: true, color: '#7d8a98', opacity: 0.9, weight: 2.5, fill: false },
  };
  // In "Open now" a run's own shape stays blank until it is hovered or selected: its mark is drawn underneath
  function baseStyle(name) {
    return !openView() && levelsOn.has(RUNS[name].level) ? LEVEL_STYLE[RUNS[name].level] : IDLE;
  }
  function liftBase(name) {
    const st = openView() && liftState(name);
    return st ? LIFT_STATUS[st.kind] : LIFT_IDLE;
  }

  // ---------- Open now ----------
  // Today's report drawn on the map. Everything is washed out except around the names of open runs, which get an
  // outline in their difficulty color, filled in if groomed. Lifts are colored by state, with the minutes in line.
  // With difficulty buttons on, only those runs are picked out. It takes a report from today; without one the map
  // looks as it always does.
  const openView = () => statusOn && !!statusToday();
  const OPEN_MARK = { // [outline, fill if groomed]
    green: ['#138a45', '#3ddc84'], blue: ['#0d5bd1', '#5aa9ff'], black: ['#111', '#8b93a0'], expert: ['#111', '#8b93a0'],
    red: ['#b3121b', '#ff8a80'], yellow: ['#8a6100', '#ffe066'],
  };
  let openDraw = null; // { gray, haze: canvases under the tap targets; marks, badges: what is drawn now }
  function initOpenView() {
    if (!R.status) return;
    // Two washes over the trail map's picture: one takes the color out, one pales it (styles.css blends them)
    map.createPane('open-gray').style.zIndex = 420;
    map.createPane('open-haze').style.zIndex = 421;
    openDraw = {
      gray: L.canvas({ pane: 'open-gray', padding: 0.3 }), haze: L.canvas({ pane: 'open-haze', padding: 0.3 }),
      marks: L.layerGroup().addTo(map), badges: L.layerGroup().addTo(map),
    };
    map.on('zoomend', drawBadges); // they keep their size on screen, so where they fit changes
  }
  // The smallest convex shape around some points: one tidy outline for a name, curved and two-line ones included
  function hull(points) {
    const pts = [...points].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const turn = (o, a, b) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
    const half = list => {
      const h = [];
      for (const p of list) {
        while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
        h.push(p);
      }
      return h.slice(0, -1);
    };
    return [...half(pts), ...half([...pts].reverse())];
  }
  // The names to pick out: open today, and of a difficulty that is switched on (all of them when none is).
  // A run's outline follows the color printed beside that name, where the resort's settings say it differs.
  function openLabels() {
    return labels.flatMap(l => {
      const st = runState(l.name), level = R.printedAt?.(l) || RUNS[l.name].level;
      if (!st?.open || (levelsOn.size && !levelsOn.has(level))) return [];
      return [{ map: mapOf(l), level, groomed: st.groomed, ring: hull(labelShapes(l).flat()) }];
    });
  }
  function drawOpenView() {
    if (!openDraw) return; // a resort without a status report
    const { gray, haze, marks } = openDraw;
    marks.clearLayers();
    renderOpenView();
    drawBadges();
    if (!openView()) return;
    const add = layer => marks.addLayer(layer);
    const open = openLabels();
    for (const m of MAPS) { // each wash is the whole picture, with a hole for each open name
      const edge = [ll(0, 0, m.ox), ll(m.W, 0, m.ox), ll(m.W, m.H, m.ox), ll(0, m.H, m.ox)];
      const rings = [edge, ...open.filter(o => o.map === m).map(o => o.ring)];
      for (const [renderer, fillColor, fillOpacity] of [[gray, '#808080', 0.68], [haze, '#eef3f8', 0.36]]) {
        add(L.polygon(rings, { renderer, stroke: false, fillColor, fillOpacity, smoothFactor: 0, interactive: false }));
      }
    }
    for (const o of open) {
      const [color, fillColor] = OPEN_MARK[o.level] || OPEN_MARK.black;
      add(L.polygon(o.ring, { renderer: haze, color, weight: 2, opacity: 1, fillColor, fillOpacity: o.groomed ? 0.3 : 0, smoothFactor: 0, interactive: false }));
    }
    // A white edge under the lifts that are running or on hold
    for (const lift of ALL_LIFTS) {
      if (!['open', 'hold'].includes(liftState(lift.name)?.kind)) continue;
      for (const line of liftSpots[lift.name].lines) add(L.polyline(line.getLatLngs(), { renderer: haze, color: '#fff', weight: 9, opacity: 0.95, interactive: false }));
    }
  }
  // Whether two convex shapes overlap: they don't if, seen along some side of either, there is a gap between them
  function overlaps(a, b) {
    return [a, b].every(shape => shape.every((p, i) => {
      const q = shape[(i + 1) % shape.length];
      const seen = s => s.map(v => v.x * (q.y - p.y) + v.y * (p.x - q.x));
      const A = seen(a), B = seen(b);
      return Math.max(...A) >= Math.min(...B) && Math.max(...B) >= Math.min(...A);
    }));
  }
  // Minutes in line partway up each running lift, and "Hold" on one that is stopped. Zoomed right out, only waits
  // of 10 minutes or more and holds. A badge slides along its lift rather than cover an open name or another badge.
  function drawBadges() {
    openDraw.badges.clearLayers();
    if (!openView()) return;
    const zoom = map.getZoom(), far = zoom < (isMobile() ? -0.5 : -0.1);
    const flat = point => map.project(point, zoom); // to screen pixels at this zoom
    const taken = openLabels().map(o => o.ring.map(flat));
    for (const lift of ALL_LIFTS) {
      const st = liftState(lift.name), wait = waitOf(st), hold = st?.kind === 'hold';
      if (!hold && (wait == null || (far && wait < 10))) continue;
      const kind = hold ? 'hold' : wait >= 20 ? 'long' : wait >= 10 ? 'mid' : 'ok';
      const w = hold ? 46 : 27 + 7 * String(wait).length, h = 22; // the badge's size on screen, near enough
      for (const m of MAPS) {
        // The longest line this map draws for the lift, followed from its lower end
        const lines = liftSpots[lift.name].lines.filter(p => p.mapId === m.id).map(p => p.getLatLngs().map(flat));
        if (!lines.length) continue;
        const length = pts => pts.slice(1).reduce((sum, p, i) => sum + p.distanceTo(pts[i]), 0);
        const pts = lines.sort((a, b) => length(b) - length(a))[0];
        if (pts[0].y < pts[pts.length - 1].y) pts.reverse();
        const along = share => {
          let left = share * length(pts);
          for (let i = 1; i < pts.length; i++) {
            const step = pts[i].distanceTo(pts[i - 1]);
            if (left <= step && step) return pts[i - 1].add(pts[i].subtract(pts[i - 1]).multiplyBy(left / step));
            left -= step;
          }
          return pts[pts.length - 1];
        };
        const box = p => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([dx, dy]) => p.add([dx / 2, dy / 2]));
        const spots = [0.42, 0.52, 0.32, 0.62, 0.22, 0.72, 0.82, 0.12].map(along);
        const spot = spots.find(p => !taken.some(shape => overlaps(box(p), shape))) || spots[0];
        taken.push(box(spot));
        const icon = L.divIcon({ className: 'wait-pin wait-' + kind, iconSize: [0, 0], html: `<b>${hold ? 'Hold' : wait + '<small>m</small>'}</b>` });
        openDraw.badges.addLayer(L.marker(map.unproject(spot, zoom), { icon, interactive: false, keyboard: false }));
      }
    }
  }
  // The switch and key over the map. Changed in place, so a refresh never closes the key or moves the focus.
  function renderOpenView() {
    if (!$('open-view')) return;
    const s = statusToday(), on = openView();
    const [full, open] = $('open-view').querySelectorAll('.view-switch button');
    full.setAttribute('aria-pressed', !on);
    open.setAttribute('aria-pressed', on);
    open.disabled = !s;
    $('view-why').hidden = !!s;
    $('view-why').textContent = s ? '' : status ? 'No lift report for today yet' : statusFailed ? 'Couldn’t load the lift report' : 'Loading the lift report…';
    $('open-key').hidden = !on;
    if (!on) return;
    const lifts = ALL_LIFTS.map(l => liftState(l.name)).filter(Boolean);
    const runs = ALL.map(r => runState(r.name)).filter(Boolean);
    $('key-count').innerHTML = `<strong>${lifts.filter(l => l.kind === 'open').length}</strong> of ${lifts.length} lifts · <strong>${runs.filter(r => r.open).length}</strong> of ${runs.length} runs`;
    $('key-hold').hidden = !lifts.some(l => l.kind === 'hold');
    $('key-later').hidden = !lifts.some(l => l.kind === 'scheduled');
    $('key-time').textContent = statusNote();
    // A report over half an hour old, while the lifts' own hours say they are running
    const mins = Math.round((Date.now() - Date.parse(s.updated)) / 60e3);
    const now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
    const from = lifts.map(l => l.opens).filter(Boolean).sort()[0], to = lifts.map(l => l.closes).filter(Boolean).sort().pop();
    const running = from && to ? now >= from && now < to : lifts.some(l => l.kind === 'open');
    $('key-old').hidden = !(mins > 30 && running);
    $('key-old').textContent = mins < 120 ? `${mins} min old` : `${Math.round(mins / 60)} h old`;
    $('open-key').classList.toggle('is-old', !$('key-old').hidden);
  }
  function setStatusOn(on) {
    statusOn = on;
    try { localStorage.setItem(STATUS_MAP_KEY, on ? '1' : '0'); } catch { /* private browsing */ }
    restyleStatus();
    if (stack[stack.length - 1]?.type === 'status') keepScroll(renderTop); // its button says which is showing
  }
  $('open-view')?.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.view) return setStatusOn(b.dataset.view === 'open');
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', open);
    $('key-more').hidden = !open;
  });

  // A rotated box around a line of text. (x, y) is the left end of the baseline.
  // `lead` extends the box to the left to cover the difficulty symbol printed before the name.
  function textBox(x, y, w, h, rotDeg, pad = 2, lead = 0, ox = 0) {
    const r = rotDeg * Math.PI / 180;
    const d = [Math.cos(r), -Math.sin(r)], u = [-Math.sin(r), -Math.cos(r)];
    const pt = (a, b) => ll(x + a * d[0] + b * u[0], y + a * d[1] + b * u[1], ox);
    const left = -pad - lead;
    return [pt(left, -0.3 * h - pad), pt(w + pad, -0.3 * h - pad), pt(w + pad, h + pad), pt(left, h + pad)];
  }
  function labelShapes(l) {
    const ox = mapOf(l).ox;
    if (l.pts) { // curved label stored letter by letter: one small box per letter
      return l.pts.map((p, i) => {
        const q = l.pts[i + 1] || [p[0] + (p[0] - l.pts[i - 1][0]), p[1] + (p[1] - l.pts[i - 1][1])];
        const rot = -Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI;
        return textBox(p[0], p[1], Math.hypot(q[0] - p[0], q[1] - p[1]), l.h, rot, 1.5, 0, ox);
      });
    }
    // Breck prints a difficulty symbol before each name; a resort's data can say otherwise with lead/pad
    const boxes = [textBox(l.x, l.y, l.w, l.h, l.rot, l.pad ?? 2, l.lead ?? (l.lines === 1 ? l.h * 1.2 : 0), ox)];
    if (l.lines === 2) boxes.push(textBox(l.x2, l.y2, l.w2, l.h, l.rot, 2, 0, ox));
    return boxes;
  }

  function initMap() {
    map = L.map('map', {
      crs: L.CRS.Simple, minZoom: -3, maxZoom: 2.5, zoomSnap: 0.25, zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90, attributionControl: true, zoomControl: true,
      maxBounds: frame(cur, 200), maxBoundsViscosity: 0.8,
    });
    map.attributionControl.setPrefix(false).addAttribution(
      `Trail map © ${R.map.owner} (<a href="${R.map.official}" target="_blank" rel="noopener">${R.map.officialText || 'official PDF'}</a>) · ` +
      'Run data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> via <a href="https://openskimap.org" target="_blank" rel="noopener">OpenSkiMap</a>');

    enterMap();

    map.createPane('hotspots').style.zIndex = 450;
    const renderer = L.canvas({ pane: 'hotspots', tolerance: isTouch ? 10 : 3 });
    // Lifts go on first, so where a run's name sits on top of a lift line, tapping the name opens the run
    for (const lift of ALL_LIFTS) {
      const spot = liftSpots[lift.name] = { lines: [], boxes: [] };
      // A resort with several maps says where the lift is drawn on each (lift.maps)
      for (const [id, d] of (R.maps ? Object.entries(lift.maps || {}) : [[cur.id, lift]])) {
        const m = MAP_BY_ID[id];
        if (!m) continue;
        for (const pts of d.lines) spot.lines.push(Object.assign(L.polyline(pts.map(p => ll(p[0], p[1], m.ox)), { ...liftBase(lift.name), renderer, interactive: true }), { mapId: id }));
        for (const l of d.labels) spot.boxes.push(Object.assign(L.polygon(textBox(l.x, l.y, l.w, l.h, l.rot, 2, 0, m.ox), { ...IDLE, renderer, interactive: true }), { mapId: id }));
      }
      for (const layer of [...spot.lines, ...spot.boxes]) {
        layer.on('click', e => { L.DomEvent.stopPropagation(e); openLift(lift.name); });
        if (!isTouch) {
          layer.on('mouseover', () => { showLiftHover(lift.name); if (selectedLift !== lift.name) styleLift(lift.name, LIFT_HOVER, HOVER); });
          layer.on('mouseout', () => { hideHover(); if (selectedLift !== lift.name) styleLift(lift.name, liftBase(lift.name), IDLE); });
        }
        layer.addTo(map);
      }
    }
    // Restaurant name plates printed on the map: one restaurant each, or a group of them (a hotel with several)
    for (const p of [...PLACES.filter(x => x.box), ...DINE_GROUPS.map(g => ({ ...g, isGroup: true }))]) {
      const [x0, y0, x1, y1] = p.box, ox = MAPS[0].ox;
      const poly = new Plate([ll(x0, y0, ox), ll(x1, y0, ox), ll(x1, y1, ox), ll(x0, y1, ox)], { ...dineBase(), renderer, interactive: true });
      poly.mapId = MAPS[0].id;
      poly.on('click', e => {
        L.DomEvent.stopPropagation(e);
        if (p.isGroup) showView({ type: 'dining', group: p.name }); else openDine(p.name);
      });
      if (!isTouch) {
        poly.on('mouseover', () => { showDineHover(p); if (selectedDine !== p.name) poly.setStyle(HOVER); });
        poly.on('mouseout', () => { hideHover(); if (selectedDine !== p.name) poly.setStyle(dineBase()); });
      }
      poly.addTo(map);
      dineSpots[p.name] = poly;
    }
    for (const l of labels) {
      const poly = L.polygon(labelShapes(l), { ...baseStyle(l.name), renderer, interactive: true });
      poly.on('click', e => { L.DomEvent.stopPropagation(e); openRun(l.name); });
      if (!isTouch) {
        poly.on('mouseover', () => { showHover(l.name); if (selected !== l.name) setStyle(l.name, HOVER); });
        poly.on('mouseout', () => { hideHover(); if (selected !== l.name) setStyle(l.name, baseStyle(l.name)); });
      }
      poly.mapId = mapOf(l).id;
      poly.addTo(map);
      (hotspots[l.name] ||= []).push(poly);
    }
    // "See inset" boxes on one map that open another
    for (const k of data.links || []) {
      const m = MAP_BY_ID[k.map], to = MAP_BY_ID[k.to];
      if (!m || !to) continue;
      const [x0, y0, x1, y1] = k.box;
      const poly = L.polygon([ll(x0, y0, m.ox), ll(x1, y0, m.ox), ll(x1, y1, m.ox), ll(x0, y1, m.ox)], { ...IDLE, renderer, interactive: true });
      poly.on('click', e => { L.DomEvent.stopPropagation(e); poly.setStyle(IDLE); closePanel(); switchMap(k.to); });
      if (!isTouch) {
        poly.on('mouseover', () => { $('hovercard').innerHTML = `<div><div class="hc-name">${esc(to.name)}</div><div class="hc-meta">Open the close-up map</div></div>`; $('hovercard').hidden = false; poly.setStyle(HOVER); });
        poly.on('mouseout', () => { hideHover(); poly.setStyle(IDLE); });
      }
      poly.addTo(map);
    }
    map.on('click', closePanel);
    initOpenView();
    restyleStatus(); // today's report may have arrived before the map was first shown
    // The map can move out from under the cursor without a mouseout
    map.on('movestart zoomstart', hideHover);
  }
  // A map's place on the canvas, with some room around it
  function frame(m, pad = 0) { return L.latLngBounds(ll(-pad, m.H + pad, m.ox), ll(m.W + pad, -pad, m.ox)); }
  // Puts the current map on screen: its picture (fetched the first time it is shown), and a starting view
  function enterMap() {
    if (!cur.loaded) {
      cur.loaded = true;
      // Low-res map shows immediately; the sharp one swaps in once downloaded
      // (m: the map being entered now. By the time its sharp picture arrives, another map may be showing.)
      const m = cur, where = frame(m), sharp = new Image();
      L.imageOverlay(BASE + m.small, where).addTo(map);
      sharp.onload = () => L.imageOverlay(BASE + m.sharp, where).addTo(map);
      sharp.src = BASE + m.sharp;
    }
    map.options.maxBounds = frame(cur, 200);
    // Start on the mountain itself, not the header text.
    // On a phone, fill the screen height (centered on the resort's chosen spot) and let people pan sideways.
    const f = cur.focus;
    if (isMobile() && f) map.setView(ll(f.x, f.y, cur.ox), Math.round(Math.log2(map.getSize().y / f.span) * 4) / 4, { animate: false });
    else map.fitBounds(L.latLngBounds(ll(0, cur.H, cur.ox), ll(cur.W, cur.top || 0, cur.ox)), { animate: false });
    document.querySelectorAll('#map-switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.map === cur.id));
    $('official-link').href = cur.official || R.map.official;
  }
  function switchMap(id) {
    if (!MAP_BY_ID[id] || id === cur.id) return;
    cur = MAP_BY_ID[id];
    hideHover();
    enterMap();
    if (!stack.length) setHash(mapHash());
  }
  // The shapes that are on the map on screen
  const here = layers => layers.filter(p => p.mapId === cur.id);
  // Switches to a map that shows these shapes, unless the one on screen already does. True if the map changed.
  function showOn(layers) {
    if (!layers.length || here(layers).length) return false;
    switchMap(layers[0].mapId);
    return true;
  }
  const setStyle = (name, style) => hotspots[name].forEach(p => p.setStyle({ dashArray: null, ...style }));
  const boundsOf = name => L.featureGroup(here(hotspots[name])).getBounds();
  const styleLift = (name, line, box) => { liftSpots[name].lines.forEach(p => p.setStyle({ dashArray: null, lineCap: 'round', ...line })); liftSpots[name].boxes.forEach(p => p.setStyle(box)); };
  const liftBounds = name => L.featureGroup(here([...liftSpots[name].lines, ...liftSpots[name].boxes])).getBounds();

  // ---------- Hover card (desktop) ----------
  function showHover(name) {
    const r = RUNS[name], d = r.diff, st = runState(name);
    const today = st ? (st.open ? (st.groomed ? 'Groomed today · ' : '') : 'Closed today · ') : '';
    $('hovercard').innerHTML = `${signIcon(d.icon, d.color)}<div><div class="hc-name">${esc(name)}</div>
      <div class="hc-meta">${today}${d.label} · ${areaName(r.area)}${r.run?.lengthM ? ' · ' + fmtLen(r.run.lengthM) : ''}</div></div>`;
    $('hovercard').hidden = false;
  }
  function showLiftHover(name) {
    const l = LIFTS[name], st = liftState(name);
    $('hovercard').innerHTML = `<span class="lift-ic">${liftIcon(l)}</span><div><div class="hc-name">${esc(name)}</div>
      <div class="hc-meta">${st ? [st.label, waitText(st)].filter(Boolean).join(', ') + ' · ' : ''}${cap(liftKind(l))}${l.verticalM ? ' · ' + fmtFt(l.verticalM) + ' rise' : ''}</div></div>`;
    $('hovercard').hidden = false;
  }
  function showDineHover(p) {
    const meta = p.isGroup ? PLACES.filter(x => x.group === p.name).map(shortName).join(', ')
      : [dineState(p)?.label, [p.service, p.cuisine].filter(Boolean).join(' · '), placeWhere(p)].filter(Boolean).join(' · ');
    $('hovercard').innerHTML = `<span class="dine-ic">${dineIcon}</span><div><div class="hc-name">${esc(p.name)}</div><div class="hc-meta">${esc(meta)}</div></div>`;
    $('hovercard').hidden = false;
  }
  const hideHover = () => { $('hovercard').hidden = true; };

  // ---------- Selection ----------
  let selected = null;
  function highlightRun(name) {
    if (selected && selected !== name) setStyle(selected, baseStyle(selected));
    selected = name;
    if (!name) return;
    setStyle(name, SELECTED);
    hotspots[name].forEach(p => p.bringToFront());
  }
  // Nudge the map so the selected label isn't hidden behind the panel / bottom sheet
  function keepClearOfPanel(name, bounds = boundsOf(name)) {
    const size = map.getSize();
    const p = map.latLngToContainerPoint(bounds.getCenter());
    if (isMobile()) {
      const sheetTop = size.y - $('panel').offsetHeight;
      if (p.y > sheetTop - 40 || p.y < 20) map.panBy([0, p.y - sheetTop / 2]);
    } else {
      const free = size.x - $('panel').offsetWidth - 24;
      if (p.x > free - 40 || p.x < 20) map.panBy([p.x - free / 2, 0]);
    }
  }
  function flyToRun(name) {
    const jumped = showOn(hotspots[name]); // onto another map: no gliding across
    map.flyTo(boundsOf(name).getCenter(), Math.max(map.getZoom(), 0.5), jumped ? { animate: false } : { duration: 0.6 });
    if (jumped) keepClearOfPanel(name); else map.once('moveend', () => keepClearOfPanel(name));
  }

  let selectedDine = null;
  function highlightDine(name) {
    selectedDine = name;
    for (const [n, poly] of Object.entries(dineSpots)) poly.setStyle(n === name ? SELECTED : dineBase());
    dineSpots[name]?.bringToFront();
  }
  function flyToDine(name) {
    const poly = dineSpots[name] || dineSpots[PLACE[name]?.group];
    if (!poly) return;
    const jumped = showOn([poly]), c = poly.getBounds().getCenter();
    map.flyTo(c, Math.max(map.getZoom(), 1.25), jumped ? { animate: false } : { duration: 0.6 });
    const clear = () => keepClearOfPanel(name, poly.getBounds());
    if (jumped) clear(); else map.once('moveend', clear);
  }

  let selectedLift = null;
  function highlightLift(name) {
    if (selectedLift && selectedLift !== name) styleLift(selectedLift, liftBase(selectedLift), IDLE);
    selectedLift = name;
    if (name) styleLift(name, LIFT_SELECTED, SELECTED);
  }
  function flyToLift(name) {
    const shapes = [...liftSpots[name].lines, ...liftSpots[name].boxes];
    if (!shapes.length) return;
    const jumped = showOn(shapes), glide = jumped ? { animate: false } : { duration: 0.6 };
    const bounds = liftBounds(name);
    if (isMobile()) { // too little room above the bottom sheet for a whole lift: show its middle, as for a run
      map.flyTo(bounds.getCenter(), Math.max(map.getZoom(), 0.5), glide);
      return jumped ? keepClearOfPanel(name, bounds) : map.once('moveend', () => keepClearOfPanel(name, bounds));
    }
    // Show the whole lift, in the part of the map the panel doesn't cover
    map.flyToBounds(bounds, { paddingTopLeft: [40, 40], paddingBottomRight: [$('panel').offsetWidth + 50, 40], maxZoom: 1.5, ...glide });
  }

  // ---------- Live data ----------
  // The saved copy of a run goes out of date whenever the run is redrawn on OpenStreetMap. So each time a
  // run is opened it is looked up on OpenSkiMap again: by name where that works (Breckenridge, Vail),
  // otherwise by the OpenSkiMap IDs saved with it (Zermatt and Pila, whose pistes are matched by number; if those
  // IDs have changed since the data was built, the saved copy stays, labeled with its date).
  // The panel shows the saved copy at once and redraws when the answer arrives.
  const liveState = {}; // 'run:Wirepatch' -> { state: 'loading' | 'live' | 'saved' | 'offline', at }
  function refresh(kind, name) {
    const key = kind + ':' + name, was = liveState[key];
    if (was && (was.state !== 'offline' || Date.now() - was.at < 60e3)) return; // one lookup per visit; retry if it failed
    const saved = kind === 'vail' ? VAIL[name] : RUNS[name].run;
    const area = RunStats.AREAS[kind === 'vail' ? 'vail' : R.id];
    if (!area && !saved?.osmIds?.length) return;
    liveState[key] = { state: 'loading', at: Date.now() };
    // saved.find: the names OpenSkiMap has the run under, where they differ from the name on the map
    (area ? RunStats.fetchRun(saved?.find || name, area) : RunStats.fetchIds(saved.osmIds, R.joinGap)).then(run => {
      liveState[key] = { state: run ? 'live' : 'saved', at: Date.now() };
      if (!run) return; // OpenSkiMap no longer has it under this name: keep what we have
      if (kind === 'vail') {
        // Keep what the build added by hand: the blurb, and Vail's own rating where it differs
        VAIL[name] = { ...run, note: saved?.note || null, signature: !!saved?.signature,
          ...(saved?.ratingSource ? { difficulty: saved.difficulty, ratingSource: saved.ratingSource } : {}) };
      } else {
        if (saved?.find) run.find = saved.find;
        RUNS[name].run = run;
        rate(RUNS[name]);
        liveSaved[name] = { at: Date.now(), run };
        try { localStorage.setItem(LIVE_KEY, JSON.stringify(liveSaved)); } catch { /* full or private browsing */ }
      }
    }).catch(() => { liveState[key] = { state: 'offline', at: Date.now() }; }).finally(() => {
      // Redraw if that run is still on screen (but not while someone is typing in the Vail search box)
      const view = stack[stack.length - 1];
      if (view?.type !== 'run' || (kind === 'run' && view.name !== name)) return;
      if (document.activeElement?.matches?.('[data-vail-search]')) return;
      keepScroll(() => VIEWS.run(view));
    });
  }
  function liveNote(kind, name, run) {
    const s = liveState[kind + ':' + name]?.state;
    const extra = run && run.pieces > run.mainPieces ? ' OpenSkiMap draws more than one line under this name; these stats are for the main one.' : '';
    if (s === 'loading') return 'Checking OpenSkiMap for the latest…';
    if (s === 'live') return 'Up to date with OpenSkiMap as of now.' + extra;
    if (s === 'offline') return `Couldn’t reach OpenSkiMap, so this is the copy saved ${builtText}.` + extra;
    return (run ? `Saved copy from ${builtText}.` : '') + extra;
  }
  // OpenSkiMap's IDs change when a run is re-edited, so the link uses the ID from the live lookup
  // (the saved one until that arrives)
  const openSkiMapUrl = run => 'https://openskimap.org/?obj=' + encodeURIComponent(run.primaryId);

  // ---------- Panel views ----------
  // The panel shows one view at a time; views opened from another view get a Back button.
  const panel = $('panel'), body = $('panel-body');
  let stack = [];
  function showView(view, { push = false } = {}) {
    stack = push ? [...stack, view] : [view];
    renderTop();
  }
  function renderTop() {
    const view = stack[stack.length - 1];
    $('back').hidden = stack.length < 2;
    VIEWS[view.type](view);
    panel.hidden = false;
    document.body.classList.add('panel-open');
    panel.scrollTop = view.scroll || 0;
    document.querySelectorAll('.tool[data-open]').forEach(b => b.setAttribute('aria-current', b.dataset.open === view.type));
    highlightRun(view.type === 'run' ? view.name : null);
    highlightLift(view.type === 'lift' ? view.name : null);
    if (map) highlightDine(view.type === 'dine' ? view.name : null);
    setHash(view.type === 'run' ? '#run/' + slugOf(view.name) : view.type === 'lift' ? '#lift/' + slugOf(view.name) : view.type === 'dine' ? '#dine/' + slugOf(view.name) : view.type === 'trip' ? '#trip' : mapHash());
  }
  function back() {
    stack.pop();
    renderTop();
  }
  function closePanel() {
    stack = [];
    panel.hidden = true;
    document.body.classList.remove('panel-open');
    highlightRun(null);
    highlightLift(null);
    if (map) highlightDine(null);
    document.querySelectorAll('.tool[data-open]').forEach(b => b.setAttribute('aria-current', 'false'));
    setHash(mapHash());
  }
  // Remember scroll position of the view we're leaving, so Back returns to the same spot
  const saveScroll = () => { if (stack.length) stack[stack.length - 1].scroll = panel.scrollTop; };

  function openRun(name, { from } = {}) {
    if (from) { saveScroll(); showView({ type: 'run', name }, { push: true }); flyToRun(name); }
    else { showView({ type: 'run', name }); keepClearOfPanel(name); }
  }
  function openLift(name, { from } = {}) {
    if (from) { saveScroll(); showView({ type: 'lift', name }, { push: true }); flyToLift(name); }
    else showView({ type: 'lift', name });
  }

  function openDine(name, { from } = {}) {
    if (from) { saveScroll(); showView({ type: 'dine', name }, { push: true }); flyToDine(name); }
    else { showView({ type: 'dine', name }); if (dineSpots[name]) keepClearOfPanel(name, dineSpots[name].getBounds()); }
  }

  // A part of a panel that waits on the USDA (Weather's snow station and season graph, My trip's snowpack):
  // fills the element `id` of the view `type` from one of the USDA feeds (`name`), with `show` drawing the answer
  const savedAt = at => new Date(at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  function fillUsda(type, id, name, title, loading, get, show, link) {
    if (!$(id)) return;
    $(id).innerHTML = `<h3>${title}</h3><p class="intro ${id}-loading">${loading}</p>`;
    const here = () => stack[stack.length - 1]?.type === type && $(id);
    const again = () => { if (here()) fillUsda(type, id, name, title, loading, get, show, link); };
    // If the USDA is taking its time, show the copy saved in this browser while still waiting
    const slow = setTimeout(() => {
      const saved = usdaSaved(name);
      if (!saved || !here() || !$(id).querySelector('.intro')) return;
      show($(id), saved.data);
      $(id).querySelector('h3').insertAdjacentHTML('afterend', `<p class="empty wx-missed">Still waiting on the USDA. Meanwhile, this is the copy saved ${savedAt(saved.at)}.</p>`);
    }, 4000);
    // When the USDA didn't answer: say so (above the saved copy, if there is one), offer another try,
    // and try by itself once the phone is back online or the page is looked at again
    const missed = text => {
      const note = document.createElement('p');
      note.className = 'empty wx-missed';
      note.innerHTML = `${text} <button type="button">Try again</button> or <a href="${link}" target="_blank" rel="noopener">open it on their site</a>.`;
      note.querySelector('button').addEventListener('click', again);
      $(id).querySelector('h3').after(note);
      whenBack(id, again);
    };
    get().then(answer => {
      clearTimeout(slow);
      if (!here()) return;
      show($(id), answer.data);
      if (answer.saved) missed(`The USDA isn’t answering right now, so this is the copy saved ${savedAt(answer.at)}.`);
    }, () => {
      clearTimeout(slow);
      if (!here()) return;
      $(id).innerHTML = `<h3>${title}</h3>`;
      missed('Couldn’t reach the USDA for this.');
    });
  }

  const VIEWS = {
    run({ name }) {
      refresh('run', name);
      const r = RUNS[name], run = r.run, d = r.diff;
      const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(R.videoSearch(r).replace(/’/g, "'"));
      let html = `<div class="run-head"><h2>${esc(name)}</h2>
          <button class="share" data-share="${esc(name)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Share</button></div>
        <div class="diff">${signIcon(d.icon, d.color)}<span>${d.label}</span><span class="sub">· ${areaName(r.area)}</span></div>
        ${runStatusHtml(name)}
        ${onMapsHtml(name)}
        ${compareButton(name)}`;
      if (run) {
        html += `<p class="diff-note">${EU ? 'Rating is the color printed on the official piste map.' : 'Rating from OpenSkiMap. The run’s color on the trail map is the resort’s official rating.'}</p>`;
        const stats = [];
        if (run.lengthM) stats.push(['Length', fmtLen(run.lengthM)]);
        if (run.verticalM) stats.push(['Vertical drop', fmtFt(run.verticalM)]);
        if (run.topM) stats.push(['Top elevation', fmtFt(run.topM)]);
        if (run.bottomM) stats.push(['Bottom elevation', fmtFt(run.bottomM)]);
        if (run.avgGradePct) stats.push(['Average grade', run.avgGradePct + '%', deg(run.avgGradePct)]);
        if (run.maxGradePct) stats.push(['Steepest pitch', run.maxGradePct + '%', deg(run.maxGradePct)]);
        html += `<dl class="stats">${stats.map(([k, v, s]) => `<div class="stat"><dt>${k}</dt><dd>${v}${s ? `<small>${s}</small>` : ''}</dd></div>`).join('')}</dl>`;
        const tags = tagsOf(run);
        if (tags.length) html += `<ul class="tags">${tags.map(t => `<li>${t}</li>`).join('')}</ul>`;
        if (run.description) html += `<p>${esc(run.description)}</p>`;
        html += liftsToHtml(name);
        html += profileChart(run.profile);
        html += vailSection(name);
      } else {
        html += `<p class="empty">OpenSkiMap doesn’t have details for this run yet.${EU ? '' : ' Its color on the trail map shows the official difficulty.'}</p>`;
        html += liftsToHtml(name);
      }
      html += `<div class="actions">
        <a class="btn btn-yt" href="${yt}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9L15.6 12l-5.8 3.1z"/></svg>
          Watch on YouTube</a>`;
      if (run) html += `<a class="btn btn-outline" href="${openSkiMapUrl(run)}" target="_blank" rel="noopener">View on OpenSkiMap</a>`;
      html += `</div>`;
      html += `<p class="source">${liveNote('run', name, run)}${run ? ' Data © OpenStreetMap contributors, via OpenSkiMap.' : ''}</p>`;
      body.innerHTML = html;
      wireProfileCharts(body);
    },

    lift({ name }) {
      const l = LIFTS[name];
      const yt = 'https://www.youtube.com/results?search_query=' + encodeURIComponent((R.liftSearch || (x => R.name + ' ' + x.name))(l).replace(/’/g, "'"));
      let html = `<div class="run-head"><h2>${esc(name)}</h2>
          <button class="share" data-share-lift="${esc(name)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Share</button></div>
        <div class="diff lift-kind"><span class="lift-ic">${liftIcon(l)}</span><span>${cap(liftKind(l))}</span><span class="sub">· ${areaName(l.area)}</span></div>
        ${liftStatusHtml(name)}`;
      if (l.photo) html += `<figure class="lift-photo">
          <img src="${esc(l.photo.src)}" width="${l.photo.w}" height="${l.photo.h}" alt="${esc(name)}" loading="lazy" onerror="this.closest('figure').remove()">
          <figcaption>Photo: ${esc(l.photo.credit)}, ${esc(l.photo.license)}, via <a href="${esc(l.photo.page)}" target="_blank" rel="noopener">${esc(l.photo.via || 'Wikimedia Commons')}</a></figcaption></figure>`;
      html += `<p>${esc(l.blurb)}</p>`;
      if (l.note) html += `<p class="diff-note">${esc(l.note)}</p>`;
      // Seats: what one chair, cabin or train carries
      const per = { chair_lift: 'Seats per chair', gondola: 'Seats per cabin', cable_car: 'People per cabin', funicular: 'People per train', 't-bar': 'Riders per bar', platter: 'Riders per platter' }[l.type];
      const stats = [];
      if (l.seats && per) stats.push([per, l.seats]);
      if (l.capacity) stats.push(['Capacity', l.capacity.toLocaleString(), 'people an hour']);
      if (l.detachable != null && ['chair_lift', 'gondola'].includes(l.type)) stats.push(['Detachable', l.detachable ? 'Yes' : 'No', l.detachable ? 'high-speed' : 'fixed-grip']);
      if (l.rideSec) stats.push(['Ride time', 'about ' + Math.max(1, Math.round(l.rideSec / 60)) + ' min', l.rideEstimated ? 'estimate' : '']);
      if (l.verticalM) stats.push(['Vertical rise', fmtFt(l.verticalM)]);
      if (l.lengthM) stats.push(['Length', fmtLen(l.lengthM)]);
      if (l.topM) stats.push(['Top elevation', fmtFt(l.topM)]);
      if (l.bottomM) stats.push(['Bottom elevation', fmtFt(l.bottomM)]);
      html += `<dl class="stats">${stats.map(([k, v, s]) => `<div class="stat"><dt>${k}</dt><dd>${v}${s ? `<small>${s}</small>` : ''}</dd></div>`).join('')}</dl>`;
      const tags = [];
      if (l.type === 'chair_lift' && l.detachable === true) tags.push('Chairs slow down in the station');
      if (l.type === 'chair_lift' && l.detachable === false) tags.push('Chairs don’t slow down to load');
      if (l.bubble) tags.push('Weather cover (bubble)');
      if (l.heated) tags.push('Heated seats');
      if (l.sections > 1 && l.type !== 't-bar') tags.push(l.sections + ' sections');
      if (l.opened) tags.push((l.opened >= new Date().getFullYear() ? 'New in ' : 'Built ') + l.opened + (l.extended ? ', extended ' + l.extended : ''));
      if (l.maker) tags.push('By ' + l.maker);
      if (tags.length) html += `<ul class="tags">${tags.map(t => `<li>${t}</li>`).join('')}</ul>`;

      // Terrain: runs that start at the top, then runs that branch off those on the way down
      const top = l.runs.top.map(n => RUNS[n]).filter(Boolean), below = l.runs.below.map(n => RUNS[n]).filter(Boolean);
      if (top.length) {
        const mix = Object.entries(LEVELS).map(([k, v]) => [v, [...top, ...below].filter(r => r.level === k).length]).filter(([, n]) => n);
        const rows = rs => `<ul class="row-list">${rs.map(r => `<li><button class="row" data-run="${esc(r.name)}">${iconFor(r)}
          <span class="name">${esc(r.name)}</span><span class="meta">${r.diff.label}${r.run?.lengthM ? ' · ' + fmtLen(r.run.lengthM) : ''}</span></button></li>`).join('')}</ul>`;
        html += `<section class="lift-runs"><h3>Terrain it serves</h3>
          <div class="mix">${mix.map(([v, n]) => `<span title="${v.sign}">${signIcon(v.icon, v.color)}${n}</span>`).join('')}<span class="sub">${top.length + below.length} runs within reach</span></div>
          <h4>From the top</h4>${rows(top)}
          ${below.length ? `<details><summary>${below.length} more on the way down</summary>${rows(below)}</details>` : ''}
          <p class="source">Worked out from where runs start on OpenSkiMap, as a guide to what this lift is for. It doesn’t know about closures or hike-to gates.</p></section>`;
      }
      html += `<div class="actions">
        <a class="btn btn-yt" href="${yt}" target="_blank" rel="noopener">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.8 15.1V8.9L15.6 12l-5.8 3.1z"/></svg>
          Watch on YouTube</a>
        <a class="btn btn-outline" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(yt.split('search_query=')[1] ? decodeURIComponent(yt.split('search_query=')[1]) : name)}" target="_blank" rel="noopener">${l.photo ? 'More photos' : 'Find photos'}</a>
        ${l.osmId ? `<a class="btn btn-outline" href="https://openskimap.org/?obj=${encodeURIComponent(l.osmId)}" target="_blank" rel="noopener">View on OpenSkiMap</a>` : ''}</div>
        <p class="source">${R.liftSource} Saved ${liftsBuiltText}. ${R.status
          ? `Today’s status and hours are from ${esc(R.name)}’s <a href="${esc(R.statusPage)}" target="_blank" rel="noopener">lift and terrain report</a>, checked every few minutes through the day; wind holds can come and go faster than that.`
          : 'This doesn’t show whether the lift is running today: check the resort for hours and wind holds.'}</p>`;
      body.innerHTML = html;
    },

    lifts() {
      body.innerHTML = `<h2>Lifts</h2>
        <p class="intro">Tap a lift here, or its line on the map, for what it is, how long the ride takes and what it serves.</p>
        ${AREAS.map(a => {
          const mine = ALL_LIFTS.filter(l => l.area === a.id);
          return mine.length ? `<h3>${a.name}</h3><ul class="row-list">${mine.map(l => { const st = liftState(l.name); return `<li><button class="row" data-lift="${esc(l.name)}"><span class="icon lift-ic">${liftIcon(l)}</span>
            <span class="name">${esc(l.name)}<span class="sub lift-sub">${cap(liftKind(l))}</span></span><span class="meta">${st ? liftPill(st) : ''}${l.verticalM ? fmtFt(l.verticalM) + ' rise' : ''}</span></button></li>`; }).join('')}</ul>` : '';
        }).join('')}
        <p class="source">${ALL_LIFTS.length} lifts. Small beginner carpets aren’t listed.${statusToday() ? ` Lift status: ${statusNote()}.` : ''}</p>`;
    },

    status() {
      const s = statusToday();
      const head = `<h2>Open today</h2>`;
      if (!s) {
        body.innerHTML = `${head}<p class="empty">${statusNote()}${status ? ' This site checks for it about every 5 minutes from 5am to 5pm Breckenridge time.' : ''}
          Meanwhile, <a href="${esc(R.statusPage)}" target="_blank" rel="noopener">check ${esc(R.name)}’s own report</a>.</p>`;
        return;
      }
      const lifts = ALL_LIFTS.map(l => ({ l, st: liftState(l.name) })).filter(x => x.st);
      const runs = ALL.map(r => ({ r, st: runState(r.name) })).filter(x => x.st);
      const groomed = runs.filter(x => x.st.open && x.st.groomed);
      const nOpen = list => list.filter(x => (x.st.kind ? x.st.kind === 'open' : x.st.open)).length;
      const liftRow = ({ l, st }) => `<li><button class="row" data-lift="${esc(l.name)}"><span class="icon lift-ic">${liftIcon(l)}</span>
        <span class="name">${esc(l.name)}${liftHours(st) ? `<span class="sub lift-sub">${liftHours(st)}</span>` : ''}</span><span class="meta">${liftPill(st)}</span></button></li>`;
      // The longest line right now, or a word that the resort isn't saying
      const waiting = lifts.filter(x => waitOf(x.st) != null).sort((a, b) => b.st.wait - a.st.wait);
      const waitLine = !nOpen(lifts) ? ''
        : waiting.length ? `<p class="st-waits">${waiting[0].st.wait > 0 ? `Longest wait now: <strong>${waiting[0].st.wait} min</strong> at ${esc(waiting[0].l.name)}.` : 'No waits at any lift right now.'}
            ${waiting.length > 1 ? ` Typical: ${waiting.map(x => x.st.wait)[waiting.length >> 1]} min.` : ''}</p>`
        : `<p class="st-waits sub">${esc(R.name)}’s report has no lift wait times right now. They show here when it does.</p>`;
      body.innerHTML = `${head}
        <p class="intro">${statusNote()}, from ${esc(R.name)}’s <a href="${esc(R.statusPage)}" target="_blank" rel="noopener">lift and terrain report</a>.</p>
        <div class="st-sum">
          <div><strong>${nOpen(lifts)}<small>/${lifts.length}</small></strong><span>lifts open</span></div>
          <div><strong>${nOpen(runs)}<small>/${runs.length}</small></strong><span>runs open</span></div>
          <div><strong>${groomed.length}</strong><span>groomed</span></div>
        </div>
        ${waitLine}
        <button class="btn btn-outline btn-sm st-map" data-status-map aria-pressed="${statusOn}">${statusOn ? '✓ Showing on the map' : 'Show on the map'}</button>
        <h3>Lifts</h3>
        ${AREAS.map(a => {
          const mine = lifts.filter(x => x.l.area === a.id);
          return mine.length ? `<h4>${a.name}</h4><ul class="row-list">${mine.map(liftRow).join('')}</ul>` : '';
        }).join('')}
        <h3>Groomed today</h3>
        ${groomed.length ? `<ul class="row-list">${groomed.map(({ r }) => `<li><button class="row" data-run="${esc(r.name)}">${iconFor(r)}
          <span class="name">${esc(r.name)}</span><span class="meta">${areaName(r.area)}${r.run?.lengthM ? ' · ' + fmtLen(r.run.lengthM) : ''}</span></button></li>`).join('')}</ul>`
          : '<p class="empty">No runs groomed in today’s report yet.</p>'}
        <p class="source">Read off the resort’s report every few minutes from 5am to 5pm ${esc(R.name)} time, so it can lag the mountain a little; wind holds come and go faster. Unofficial: on the mountain, the resort’s signs and ski patrol have the final word.</p>`;
    },

    suggest() {
      const s = suggestState;
      let html = `<h2>Suggest a run</h2><p class="intro">Tell us how you ski and we’ll pick a few runs to try.</p>
        <h3>Your level</h3><div class="choices">${Object.entries(LEVELS).map(([k, v]) => `
          <button class="choice" data-set="level" data-val="${k}" aria-pressed="${s.level === k}">
            <span class="icon">${signIcon(v.icon, v.color)}</span><strong>${v.name}</strong><span>${v.blurb}</span></button>`).join('')}</div>
        <h3>What sounds fun?</h3><div class="chips">${Object.entries(STYLES).map(([k, v]) =>
          `<button class="chip" data-set="style" data-val="${k}" aria-pressed="${s.style === k}">${v.label}</button>`).join('')}</div>
        <h3>Where?</h3><div class="chips">${['any', ...AREAS.map(a => a.id)].map(p =>
          `<button class="chip" data-set="peak" data-val="${p}" aria-pressed="${s.peak === p}">${p === 'any' ? T.anyArea : areaName(p)}</button>`).join('')}</div>`;
      if (s.level) {
        const picks = suggestRuns(s);
        html += `<h3>Try these</h3>`;
        html += picks.length
          ? `<ul class="cards">${picks.map(p => `<li><button class="card" data-run="${esc(p.name)}">${iconFor(p)}
              <span><strong>${esc(p.name)}</strong><span class="why">${p.why}</span></span></button></li>`).join('')}</ul>
             <p><button class="btn btn-outline btn-sm" data-action="reshuffle">Show me different ones</button></p>`
          : `<p class="empty">No ${STYLES[s.style].label.toLowerCase()} runs at this level${s.peak !== 'any' ? ' (' + areaName(s.peak) + ')' : ''}. Try another style or “${T.anyArea}”.</p>`;
      } else {
        html += `<p class="empty">Pick your level to see suggestions.</p>`;
      }
      body.innerHTML = html;
    },

    list() {
      const s = listState;
      const rows = filteredRuns(s);
      body.innerHTML = `<h2>All runs</h2>
        <div class="list-controls">
          <div class="chips">${Object.entries(LEVELS).map(([k, v]) =>
            `<button class="chip" data-toggle-level="${k}" aria-pressed="${s.levels.has(k)}">${signIcon(v.icon, v.color)}${v.sign}</button>`).join('')}</div>
          ${statusToday() ? `<div class="chips">
            <button class="chip" data-toggle-list="open" aria-pressed="${s.open}">Open now</button>
            <button class="chip" data-toggle-list="groomed" aria-pressed="${s.groomed}">Groomed today</button></div>` : ''}
          <div class="line">
            <select data-set-list="peak" aria-label="${T.area}">${['any', ...AREAS.map(a => a.id)].map(p =>
              `<option value="${p}" ${s.peak === p ? 'selected' : ''}>${p === 'any' ? T.allAreas : areaName(p)}</option>`).join('')}</select>
            <select data-set-list="sort" aria-label="Sort by">${Object.entries(SORTS).map(([k, v]) =>
              `<option value="${k}" ${s.sort === k ? 'selected' : ''}>Sort: ${v.label}</option>`).join('')}</select>
          </div>
        </div>
        <p class="count">${rows.length} run${rows.length === 1 ? '' : 's'}</p>
        <ul class="row-list">${rows.map(r => { const st = runState(r.name); return `<li><button class="row${st && !st.open ? ' row-shut' : ''}" data-run="${esc(r.name)}">${iconFor(r)}
          <span class="name">${esc(r.name)}${st ? `<span class="sub lift-sub">${st.open ? (st.groomed ? 'Open · groomed today' : 'Open') : 'Closed today'}</span>` : ''}</span><span class="meta">${areaName(r.area)}${SORTS[s.sort].meta(r)}</span></button></li>`; }).join('')}</ul>`;
    },

    peaks() {
      body.innerHTML = `<h2>${T.areasTitle}</h2>
        <p class="intro">${T.areasIntro}</p>
        ${AREAS.map(p => {
          const mine = ALL.filter(r => r.area === p.id);
          const mix = Object.entries(LEVELS).map(([k, v]) => [v, mine.filter(r => r.level === k).length]).filter(([, n]) => n);
          return `<section class="peak"><h4>${p.name}</h4><p>${p.blurb}</p>
            <div class="mix">${mix.map(([v, n]) => `<span title="${v.sign}">${signIcon(v.icon, v.color)}${n}</span>`).join('')}<span class="sub">${mine.length} runs</span></div>
            <div class="btns"><button class="btn btn-outline btn-sm" data-show-peak="${p.id}">Show on map</button>
            <button class="btn btn-outline btn-sm" data-list-peak="${p.id}">List runs</button></div></section>`;
        }).join('')}
        <p class="source">${T.areasSource}</p>`;
    },

    weather() {
      const showing = () => stack[stack.length - 1]?.type === 'weather';
      // The snow station loads on its own, so a slow or failed lookup never holds up the forecast
      // and so does USDA's season graph, under the forecast
      const station = STATION ? '<div id="wx-station"></div>' : '', season = STATION?.season ? '<div id="wx-season"></div>' : '';
      const fillPart = (...part) => fillUsda('weather', ...part);
      const fillStation = () => {
        fillPart('wx-station', 'station', 'Snow on the ground', `Loading the ${esc(STATION?.name)} snow station…`, getStation, (el, s) => { el.innerHTML = stationHtml(s); }, STATION?.page);
        fillPart('wx-season', 'season', 'Snowpack this winter', 'Loading the USDA’s season graph…', getSeason, (el, s) => { el.innerHTML = seasonHtml(s); wireSeason(el, s); }, esc(STATION?.graph));
      };
      body.innerHTML = `<h2>Mountain weather</h2><p class="intro">Loading the latest forecast…</p>`;
      warmUsda(); // ask the USDA now, without waiting for the forecast
      getWeather().then(([base, top]) => {
        if (stack[stack.length - 1]?.type !== 'weather') return; // panel moved on while loading
        const m = wxCache.units === 'metric', windUnit = m ? 'km/h' : 'mph', snowUnit = m ? ' cm' : '"';
        const spot = (s, w) => {
          const [label, icon] = wxCode(w.current.weather_code, w.current.is_day);
          return `<div class="wx-spot"><div class="wx-name">${s.name}</div><div class="sub">${s.place} · ${fmtFt(s.elev)}</div>
            <div class="wx-now"><span class="wx-icon">${icon}</span><span class="wx-temp">${Math.round(w.current.temperature_2m)}°</span></div>
            <div class="wx-cond">${label}</div>
            <div class="sub">Feels like ${Math.round(w.current.apparent_temperature)}°</div>
            <div class="sub">Wind ${Math.round(w.current.wind_speed_10m)} ${windUnit}, gusts ${Math.round(w.current.wind_gusts_10m)}</div></div>`;
        };
        // Callouts a first-timer would want to know about (thresholds: 40 mph gusts, 3" of snow, 0°F)
        const alerts = [];
        if (top.current.wind_gusts_10m >= (m ? 65 : 40)) alerts.push(['💨', 'Strong winds up top', R.weather.windNote]);
        const snow24 = top.daily.snowfall_sum[0] + top.daily.snowfall_sum[1];
        if (snow24 >= (m ? 8 : 3)) alerts.push(['❄️', 'Fresh snow coming', `About ${snow24.toFixed(0)}${snowUnit} forecast up top today and tomorrow.`]);
        if (top.current.apparent_temperature <= (m ? -18 : 0)) alerts.push(['🥶', 'Bitter cold up top', 'Cover all skin; frostbite can happen fast in wind.']);
        const days = top.daily.time.map((t, i) => {
          const [label, icon] = wxCode(base.daily.weather_code[i]);
          const day = i === 0 ? 'Today' : new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' });
          const snow = top.daily.snowfall_sum[i];
          return `<li><span class="wx-day">${day}</span><span title="${label}">${icon}</span>
            <span class="wx-hilo">${Math.round(base.daily.temperature_2m_max[i])}° <span class="sub">/ ${Math.round(base.daily.temperature_2m_min[i])}°</span></span>
            <span class="wx-snow">${snow >= (m ? 0.5 : 0.1) ? '❄️ ' + snow.toFixed(m ? 0 : 1) + snowUnit : '<span class="sub">no snow</span>'}</span></li>`;
        }).join('');
        const updated = new Date(wxCache.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        body.innerHTML = `<h2>Mountain weather</h2><p class="intro">Updated ${updated}</p>
          <div class="wx-spots">${spot(WX_SPOTS[0], base)}${spot(WX_SPOTS[1], top)}</div>
          ${alerts.map(([i, t, d]) => `<div class="wx-alert"><span>${i}</span><div><strong>${t}</strong><span>${d}</span></div></div>`).join('')}
          ${station}
          <h3>Next 5 days</h3>
          <ul class="wx-days">${days}</ul>
          <p class="source">Temperatures for the base; snow for the summit. Forecast by <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>, modeled for these elevations, not live station readings. Check the resort for lift and wind holds.</p>
          ${season}`;
        fillStation();
      }).catch(() => {
        if (!showing()) return;
        body.innerHTML = `<h2>Mountain weather</h2><p class="empty">Couldn’t load the forecast. Check your connection and try again.</p>${station}${season}`;
        fillStation();
      });
    },

    trip(view) {
      const showing = () => stack[stack.length - 1]?.type === 'trip';
      if (!tripFiles) { // the saved history, loaded once
        body.innerHTML = '<h2>My trip</h2><p class="intro">Loading what these dates have been like…</p>';
        getTripData().then(() => { if (showing()) renderTop(); }, () => {
          if (showing()) body.innerHTML = '<h2>My trip</h2><p class="empty">Couldn’t load the trip’s history. Check your connection and try again.</p>';
        });
        return;
      }
      view.year ||= Math.max(...Object.keys(tripFiles[R.id].winters)); // the winter in the readout: last winter to start with
      // The forecast, once any of the days is within its reach: drawn again when it arrives
      const wanted = tripFxWanted(), fx = wanted ? tripFxNow() : null, failed = Date.now() - tripFxFailed < 60e3;
      body.innerHTML = tripHtml(tripFiles, fx, wanted && !fx ? (failed ? 'failed' : 'loading') : '', view.year);
      wireTripGrid(body, tripFiles[R.id], view);
      if (wanted && !fx && !failed) getTripForecast().catch(() => { tripFxFailed = Date.now(); }).then(() => { if (showing()) keepScroll(renderTop); });
      fillUsda('trip', 'trip-season', 'season', 'This winter so far', `Loading the ${esc(STATION?.name)} station’s snowpack…`, getSeason, (el, s) => { el.innerHTML = tripSeasonHtml(s, tripFiles[R.id]); }, esc(STATION?.graph));
    },

    compare() {
      if (compareList.length < 2) {
        body.innerHTML = `<h2>Compare runs</h2>
          <p class="intro">See up to ${MAX_COMPARE} runs side by side: stats and elevation profiles on one chart.</p>
          ${compareList.length ? `<ul class="cmp-runs">${compareList.map(cmpChip).join('')}</ul>` : ''}
          <p class="empty">Open any run (tap it on the map, or use search or All runs) and tap <strong>Add to compare</strong>. ${compareList.length ? 'Pick one more.' : 'Pick at least two.'}</p>`;
        return;
      }
      const rs = compareList.map(n => RUNS[n]);
      // Each row: label, value per run, and which way is "most" (to bold the standout)
      const rows = [
        ['Difficulty', r => r.diff.label],
        [T.area, r => areaName(r.area)],
        ['Length', r => r.run?.lengthM ? fmtLen(r.run.lengthM) : '—', r => r.run?.lengthM],
        ['Vertical drop', r => r.run?.verticalM ? fmtFt(r.run.verticalM) : '—', r => r.run?.verticalM],
        ['Top', r => r.run?.topM ? fmtFt(r.run.topM) : '—', r => r.run?.topM],
        ['Bottom', r => r.run?.bottomM ? fmtFt(r.run.bottomM) : '—'],
        ['Avg grade', r => r.run?.avgGradePct ? `${r.run.avgGradePct}% (${deg(r.run.avgGradePct)})` : '—', r => r.run?.avgGradePct],
        ['Steepest', r => r.run?.maxGradePct ? `${r.run.maxGradePct}% (${deg(r.run.maxGradePct)})` : '—', r => r.run?.maxGradePct],
        ['Surface', r => (r.run ? tagsOf(r.run).filter(t => t !== 'Snowmaking').join(', ') : '') || '—'],
      ];
      const table = rows.map(([label, val, num]) => {
        const nums = num ? rs.map(r => num(r) ?? -Infinity) : null;
        const best = nums && Math.max(...nums) > -Infinity ? Math.max(...nums) : null;
        return `<tr><th scope="row">${label}</th>${rs.map((r, i) =>
          `<td class="${best !== null && nums[i] === best && rs.length > 1 ? 'best' : ''}">${val(r)}</td>`).join('')}</tr>`;
      }).join('');
      body.innerHTML = `<h2>Compare runs</h2>
        <ul class="cmp-runs">${compareList.map(cmpChip).join('')}</ul>
        ${compareProfiles(rs)}
        <div class="cmp-table-wrap"><table class="cmp-table">
          <thead><tr><th></th>${rs.map((r, i) => `<th scope="col"><span class="swatch" style="background:${CMP_COLORS[i]}"></span>${esc(r.name)}</th>`).join('')}</tr></thead>
          <tbody>${table}</tbody></table></div>
        <p class="source">Bold = the most of that stat. Stats from OpenSkiMap.</p>`;
    },

    // Every restaurant, by peak; or just the ones in one building (a plate on the map that names a hotel)
    dining(view) {
      const s = dineState_, group = view.group;
      const shown = PLACES.filter(p => (group ? p.group === group
        : (s.where === 'all' || p.where === s.where) && (!s.meal || p.meals.includes(s.meal))));
      const row = p => { const st = dineState(p), t = dineToday(p); return `<li><button class="row" data-dine="${esc(p.name)}"><span class="icon dine-ic">${dineIcon}</span>
        <span class="name">${esc(p.name)}<span class="sub lift-sub">${esc(p.at)}</span></span>
        <span class="meta">${st ? pill(st.kind, st.label) + '<br>' : ''}${esc([p.service, p.cuisine].filter(Boolean).join(' · '))}${!st && t ? '<br>' + t.text : ''}</span></button></li>`; };
      const head = group
        ? `<h2>${esc(group)}</h2><p class="intro">${esc(areaName(PLACES.find(p => p.group === group)?.area))} base. Tap a place for its hours, menu and reviews.</p>`
        : `<h2>Dining</h2>
          <p class="intro">Where to eat on the mountain and at the bases. Tap a restaurant here, or its name plate on the trail map (outlined in orange while this is open), for hours, menus and reviews.</p>
          <div class="list-controls">
            <div class="chips">${[['all', 'Everywhere'], ['mountain', 'On the mountain'], ['base', 'At the base']].map(([k, v]) =>
              `<button class="chip" data-dine-where="${k}" aria-pressed="${s.where === k}">${v}</button>`).join('')}</div>
            <div class="chips">${Object.entries(MEALS).map(([k, v]) =>
              `<button class="chip" data-dine-meal="${k}" aria-pressed="${s.meal === k}">${v}</button>`).join('')}</div>
          </div>
          <p class="count">${shown.length} place${shown.length === 1 ? '' : 's'}</p>`;
      const byArea = AREAS.map(a => [a, shown.filter(p => p.area === a.id)]).filter(([, ps]) => ps.length);
      body.innerHTML = `${head}
        ${shown.length ? byArea.map(([a, ps]) => `<h3>${a.name}</h3><ul class="row-list">${ps.map(row).join('')}</ul>`).join('')
          : `<p class="empty">Nowhere matches. Try another meal or “Everywhere”.</p>`}
        <p class="source">From ${esc(R.name)}’s <a href="${esc(dineData.source)}" target="_blank" rel="noopener">dining pages</a> and <a href="${esc(dineData.hoursPage)}" target="_blank" rel="noopener">hours of operation</a> (${esc(dineData.season || '')}), checked ${dineChecked}.
          ${R.status ? '“Open” uses those hours and today’s lift report, so it only shows on days the mountain is running. ' : ''}Hours change with conditions: the My Epic app has the day’s own.</p>`;
    },

    dine({ name }) {
      const p = PLACE[name], st = dineState(p), t = dineToday(p);
      const lifts = (p.lifts || []).filter(n => LIFTS[n]);
      const tags = [p.service, p.cuisine, p.diet, p.liftTicket ? 'Lift ticket needed' : 'No lift ticket needed',
        p.passDiscount ? '20% off with an Epic pass' : '', p.seasons].filter(Boolean);
      body.innerHTML = `<div class="run-head"><h2>${esc(p.name)}</h2>
          <button class="share" data-share-dine="${esc(name)}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            Share</button></div>
        <div class="diff"><span class="dine-ic">${dineIcon}</span><span>${esc(placeWhere(p))}</span></div>
        ${st || t ? `<div class="status-line">${st ? pill(st.kind, st.label) : ''}${t ? `<span>Today ${t.text}${tzNote()}</span>` : ''}</div>` : ''}
        <p>${esc(p.blurb)}</p>
        <ul class="tags">${tags.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        ${p.meals.length ? `<p class="dine-meals"><strong>Good for:</strong> ${p.meals.map(m => MEALS[m]).join(', ')}</p>` : ''}
        ${p.hours.length ? `<h3>Hours <span class="sub">${esc(dineData.season || '')}</span></h3>
          <dl class="dine-hours">${p.hours.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
          : `<p class="empty">The resort doesn’t publish hours for ${esc(shortName(p))}.${p.page ? ' Its page or the My Epic app may have them.' : ''}</p>`}
        <h3>Getting there</h3>
        <p>${esc(p.at)}.</p>
        ${lifts.length ? `<ul class="row-list">${lifts.map(n => { const l = LIFTS[n], ls = liftState(n); return `<li><button class="row" data-lift="${esc(n)}"><span class="icon lift-ic">${liftIcon(l)}</span>
          <span class="name">${esc(n)}<span class="sub lift-sub">${cap(liftKind(l))}</span></span><span class="meta">${ls ? liftPill(ls) : ''}</span></button></li>`; }).join('')}</ul>` : ''}
        <div class="dine-links">
          ${p.menus.slice(1).map(([label, url]) => `<a class="btn btn-outline btn-sm" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} (PDF) ↗</a>`).join('')}
          ${p.page ? `<a class="btn btn-outline btn-sm" href="${esc(p.page)}" target="_blank" rel="noopener">More on breckenridge.com ↗</a>` : ''}
          ${dineSpots[p.name] || dineSpots[p.group] ? `<button class="btn btn-outline btn-sm" data-dine-map="${esc(p.name)}">Show on the map</button>` : ''}
        </div>
        <div class="actions">
          ${p.menus[0] ? `<a class="btn btn-primary" href="${esc(p.menus[0][1])}" target="_blank" rel="noopener">${esc(p.menus[0][0])} ↗</a>` : ''}
          <a class="btn btn-outline" href="https://www.google.com/maps/search/?api=1&query=${reviewQuery(p)}" target="_blank" rel="noopener" aria-label="Google reviews">★ Google<span class="wide-only">&nbsp;reviews ↗</span></a>
          <a class="btn btn-outline" href="https://www.yelp.com/search?find_desc=${encodeURIComponent(p.name)}&find_loc=${encodeURIComponent(R.name + ', CO')}" target="_blank" rel="noopener" aria-label="Yelp reviews">★ Yelp<span class="wide-only">&nbsp;reviews ↗</span></a>
        </div>
        <p class="source">From ${esc(R.name)}’s <a href="${esc(p.page || dineData.source)}" target="_blank" rel="noopener">own page</a> and <a href="${esc(dineData.hoursPage)}" target="_blank" rel="noopener">hours of operation</a>, checked ${dineChecked}. Menus and prices are the resort’s PDFs. Ratings and reviews open on Google Maps and Yelp: this site doesn’t copy them.
          ${p.passDiscount ? 'The Epic pass discount is on orders up to $150 a day, not on alcohol. ' : ''}Hours change with conditions: the My Epic app has the day’s own.</p>`;
    },

    tips() {
      body.innerHTML = `<h2>First-timer tips</h2>
        <ul class="tips">${R.tips.map(([t, d]) => `<li><strong>${t}</strong><span>${d}</span></li>`).join('')}</ul>
        <p class="source">General advice for planning. On the mountain, follow posted signs, closures and ski patrol.</p>`;
    },
  };

  // "Lifts to the top" on a run's panel
  // Which of the resort's maps show this run, as buttons that go there
  function onMapsHtml(name) {
    if (!R.maps) return '';
    const on = MAPS.filter(m => RUNS[name].labels.some(l => mapOf(l) === m));
    return `<div class="on-maps"><span>On the map:</span>${on.map(m => `<button class="chip" data-on-map="${m.id}" data-for="${esc(name)}" aria-pressed="${m === cur}">${m.short || m.name}</button>`).join('')}</div>`;
  }
  function liftsToHtml(name) {
    const ls = liftsTo(name);
    if (!ls.length) return '';
    return `<div class="lifts-to"><h3>Lift${ls.length > 1 ? 's' : ''} to the top</h3><div class="chips">${ls.map(l =>
      `<button class="chip" data-lift="${esc(l.name)}"><span class="lift-ic">${liftIcon(l)}</span>${esc(l.name)}</button>`).join('')}</div></div>`;
  }

  function tagsOf(run) {
    const tags = [];
    if (run.isArea) tags.push('Open area / bowl');
    if (run.grooming.some(g => g === 'classic' || g === 'skating' || g === 'classic+skating')) tags.push('Groomed');
    if (run.grooming.includes('mogul')) tags.push('Moguls');
    if (run.grooming.includes('backcountry')) tags.push('Ungroomed');
    if (run.gladed) tags.push('Gladed / trees');
    if (run.snowmaking) tags.push('Snowmaking');
    if (run.lit) tags.push('Lit at night');
    return tags;
  }
  // Elevation profile matching OpenSkiMap's: the area under the line is colored by the difficulty each
  // stretch's steepness would rate (their scale: under 5% unrated, under 25% easy, under 40% intermediate,
  // up to 100% advanced or expert, beyond that extreme), in the resort's own colors. Hovering (or tapping)
  // shows elevation and slope at that point.
  const SLOPE_BANDS = [ // max grade % for the band, color, legend label
    [5, '#b8bec7', 'Nearly flat'],
    [25, EU ? '#4a85c4' : '#4cb85c', 'Easy pitch, under 14°'],
    [40, EU ? '#d9363e' : '#4a85c4', 'Intermediate, 14–22°'],
    [100, '#3b4048', 'Steep, 22–45°'],
    [Infinity, '#e8730c', 'Extreme, 45°+'],
  ];
  const bandOf = grade => SLOPE_BANDS.findIndex(([max]) => grade < max);
  // One band per stretch of the profile. Like OpenSkiMap, long profiles are colored in at most ~50 blocks,
  // each taking its steepest stretch, so a short steep pitch still shows.
  function slopeBands(profile) {
    const raw = profile.slice(1).map(([d, e], i) => bandOf(Math.abs(e - profile[i][1]) / Math.max(d - profile[i][0], 1) * 100));
    let block = 1;
    while (raw.length / block > 50) block *= 2;
    return raw.map((_, i) => Math.max(...raw.slice(i - i % block, i - i % block + block)));
  }
  const CH = { w: 320, h: 168, l: 50, r: 312, t: 10, b: 136 }; // chart size and plot area
  function niceStep(span, target) {
    const raw = span / target, mag = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map(m => m * mag).find(st => st >= raw);
  }
  function profileChart(profile) {
    if (!profile || profile.length < 3) return '';
    const maxD = profile[profile.length - 1][0];
    const EL = metric() ? 1 : FT, elUnit = metric() ? ' m' : ' ft';
    const ftEls = profile.map(q => q[1] * EL);
    const step = niceStep(Math.max(...ftEls) - Math.min(...ftEls), 4);
    const lo = Math.floor(Math.min(...ftEls) / step) * step, hi = Math.ceil(Math.max(...ftEls) / step) * step;
    const X = d => CH.l + d / maxD * (CH.r - CH.l), Y = ft => CH.b - (ft - lo) / (hi - lo) * (CH.b - CH.t);
    // Colored bands: merge consecutive stretches of the same steepness into one shape
    const bands = slopeBands(profile);
    let shapes = '', run = null;
    const flush = () => { if (run) shapes += `<polygon fill="${SLOPE_BANDS[run.band][1]}" points="${run.pts.join(' ')} ${run.x1},${CH.b} ${run.x0},${CH.b}"/>`; };
    for (let i = 0; i < profile.length - 1; i++) {
      const [d0, e0] = profile[i], [d1, e1] = profile[i + 1];
      const band = bands[i];
      const a = `${X(d0).toFixed(1)},${Y(e0 * EL).toFixed(1)}`, b = `${X(d1).toFixed(1)},${Y(e1 * EL).toFixed(1)}`;
      if (run && run.band === band) { run.pts.push(b); run.x1 = X(d1).toFixed(1); }
      else { flush(); run = { band, pts: [a, b], x0: X(d0).toFixed(1), x1: X(d1).toFixed(1) }; }
    }
    flush();
    const line = profile.map(([d, e]) => `${X(d).toFixed(1)},${Y(e * EL).toFixed(1)}`).join(' ');
    // Axes: elevation on the left, distance along the bottom ending with the total
    let axes = '';
    for (let ft = lo; ft <= hi + 1; ft += step) {
      axes += `<line x1="${CH.l}" x2="${CH.r}" y1="${Y(ft)}" y2="${Y(ft)}" class="grid"/><text x="${CH.l - 4}" y="${Y(ft) + 3}" class="axis" text-anchor="end">${Math.round(ft).toLocaleString()}${elUnit}</text>`;
    }
    // Long runs are marked in miles or kilometers, short ones in feet or meters
    const miles = metric() ? maxD >= 1000 : maxD * FT >= 2640;
    const perM = metric() ? (miles ? 1 / 1000 : 1) : (miles ? FT / 5280 : FT);
    const toUnit = m => m * perM, bigUnit = metric() ? ' km' : ' mi';
    const xStep = niceStep(toUnit(maxD), 4);
    for (let u = 0; u < toUnit(maxD) * 0.88; u += xStep) {
      const x = X(u / perM);
      axes += `<line x1="${x}" x2="${x}" y1="${CH.t}" y2="${CH.b}" class="grid"/><text x="${x}" y="${CH.b + 14}" class="axis" text-anchor="middle">${u === 0 ? '0' : miles ? +u.toFixed(2) + bigUnit : Math.round(u).toLocaleString() + elUnit}</text>`;
    }
    axes += `<text x="${CH.r}" y="${CH.b + 14}" class="axis" text-anchor="end">${miles ? toUnit(maxD).toFixed(2) + bigUnit : fmtFt(maxD)}</text>`;
    const used = [...new Set(bands)].sort();
    return `<div class="profile"><h3>Elevation profile</h3>
      <div class="elev" data-profile='${JSON.stringify(profile)}' data-lo="${lo}" data-hi="${hi}">
        <svg viewBox="0 0 ${CH.w} ${CH.h}" class="elev-chart" role="img" aria-label="Elevation profile, colored by steepness">
          ${axes}${shapes}<polyline points="${line}" class="elev-line"/>
          <g class="elev-cursor" visibility="hidden"><line y1="${CH.t}" y2="${CH.b}" class="elev-guide"/><circle r="5" class="elev-dot"/></g>
        </svg>
        <div class="elev-tip" hidden></div>
      </div>
      <ul class="elev-legend">${used.map(i => `<li><span class="swatch" style="background:${SLOPE_BANDS[i][1]}"></span>${SLOPE_BANDS[i][2]}</li>`).join('')}</ul>
      <p class="source">Elevation data from OpenSkiMap, colored the way their chart is. Hover or tap for elevation and slope.</p></div>`;
  }
  // Hover/tap readout for every profile chart in the panel
  function wireProfileCharts(root) {
    root.querySelectorAll('.elev').forEach(el => {
      const profile = JSON.parse(el.dataset.profile), lo = +el.dataset.lo, hi = +el.dataset.hi;
      const svg = el.querySelector('svg'), cursor = el.querySelector('.elev-cursor'), tip = el.querySelector('.elev-tip');
      const maxD = profile[profile.length - 1][0];
      const show = e => {
        const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        const d = Math.min(Math.max((pt.x - CH.l) / (CH.r - CH.l), 0), 1) * maxD;
        let i = 0;
        while (i < profile.length - 1 && profile[i + 1][0] <= d) i++;
        const j = Math.min(i + 1, profile.length - 1), k = j === i ? i - 1 : i; // the stretch under the cursor
        const grade = Math.abs(profile[j][1] - profile[k][1]) / Math.max(profile[j][0] - profile[k][0], 1) * 100;
        const near = d - profile[i][0] < (profile[j][0] - d) ? i : j;
        const ft = profile[near][1] * (metric() ? 1 : FT);
        const x = CH.l + profile[near][0] / maxD * (CH.r - CH.l), y = CH.b - (ft - lo) / (hi - lo) * (CH.b - CH.t);
        cursor.setAttribute('visibility', 'visible');
        cursor.querySelector('line').setAttribute('x1', x); cursor.querySelector('line').setAttribute('x2', x);
        cursor.querySelector('circle').setAttribute('cx', x); cursor.querySelector('circle').setAttribute('cy', y);
        tip.innerHTML = `<strong>${Math.round(ft).toLocaleString()}${metric() ? ' m' : ' ft'}</strong><span>${deg(grade)} (${Math.round(grade)}%)</span><span class="sub">${fmtLen(profile[near][0])} in</span>`;
        tip.hidden = false;
        const box = el.getBoundingClientRect();
        const px = (x / CH.w) * box.width;
        tip.style.left = Math.min(Math.max(px + 12, 0), box.width - tip.offsetWidth) + 'px';
        if (px + 12 + tip.offsetWidth > box.width) tip.style.left = Math.max(px - 12 - tip.offsetWidth, 0) + 'px';
        tip.style.top = Math.max((y / CH.h) * box.height - tip.offsetHeight - 10, 0) + 'px';
      };
      const hide = () => { cursor.setAttribute('visibility', 'hidden'); tip.hidden = true; };
      svg.addEventListener('pointermove', show);
      svg.addEventListener('pointerdown', show);
      svg.addEventListener('pointerleave', hide);
    });
  }

  // ---------- Suggest a run ----------
  const suggestState = { level: null, style: 'any', peak: 'any', shuffle: 0 };
  const isGroomed = run => run.grooming.some(g => g.includes('classic') || g === 'skating');
  // Each style filters the candidates and scores them (higher = better fit)
  const STYLES = {
    any: { label: 'Surprise me', ok: () => true, score: r => (r.run.lengthM || 300) },
    cruise: { label: 'Long cruisers', ok: r => !r.run.isArea && r.run.lengthM > 500, score: r => r.run.lengthM + (isGroomed(r.run) ? 400 : 0) },
    mellow: { label: 'Easy warm-up', ok: r => !r.run.isArea && r.run.avgGradePct != null, score: r => -r.run.avgGradePct },
    steep: { label: 'Steep', ok: r => r.run.maxGradePct != null || r.run.isArea, score: r => (r.run.maxGradePct ?? 0) + (r.run.isArea ? 15 : 0) },
    bumps: { label: 'Moguls', ok: r => r.run.grooming.includes('mogul'), score: r => r.run.lengthM || 0 },
    trees: { label: 'Trees', ok: r => r.run.gladed, score: r => r.run.lengthM || 0 },
    bowls: { label: 'Bowls & open terrain', ok: r => r.run.isArea || /bowl|chute/i.test(r.name), score: r => r.run.verticalM || 0 },
  };
  function suggestRuns(s) {
    const style = STYLES[s.style];
    // Skip short connectors: they're on the map but not much of a run on their own
    const pool = ALL.filter(r => r.run && r.level === s.level && (s.peak === 'any' || r.area === s.peak) &&
      (r.run.isArea || r.run.lengthM >= 250) && style.ok(r))
      .sort((a, b) => style.score(b) - style.score(a)).slice(0, 12);
    // Rotate through the best matches, three at a time
    const start = (s.shuffle * 3) % Math.max(pool.length, 1);
    const picks = [...pool.slice(start), ...pool.slice(0, start)].slice(0, 3);
    return picks.map(r => ({ ...r, why: whyText(r) }));
  }
  function whyText(r) {
    const run = r.run, bits = [];
    if (run.lengthM) bits.push(fmtLen(run.lengthM));
    if (run.verticalM) bits.push(fmtFt(run.verticalM) + ' drop');
    if (run.avgGradePct) bits.push(`avg ${deg(run.avgGradePct)} slope`);
    const tags = tagsOf(run).filter(t => t !== 'Snowmaking');
    return [areaName(r.area), ...bits, ...tags].join(' · ');
  }

  // ---------- All runs ----------
  const listState = { levels: new Set(), peak: 'any', sort: 'az', open: false, groomed: false }; // open, groomed: by today's report
  const SORTS = {
    az: { label: 'Name', key: r => r.name, asc: true, meta: r => (r.run?.lengthM ? ' · ' + fmtLen(r.run.lengthM) : '') },
    length: { label: 'Longest', key: r => r.run?.lengthM ?? -1, meta: r => (r.run?.lengthM ? ' · ' + fmtLen(r.run.lengthM) : '') },
    vertical: { label: 'Most vertical', key: r => r.run?.verticalM ?? -1, meta: r => (r.run?.verticalM ? ' · ' + fmtFt(r.run.verticalM) : '') },
    steep: { label: 'Steepest', key: r => r.run?.maxGradePct ?? -1, meta: r => (r.run?.maxGradePct ? ' · ' + deg(r.run.maxGradePct) + ' max' : '') },
  };
  function filteredRuns(s) {
    const sort = SORTS[s.sort];
    const today = statusToday() && (s.open || s.groomed);
    return ALL.filter(r => (!s.levels.size || s.levels.has(r.level)) && (s.peak === 'any' || r.area === s.peak) &&
        (!today || (st => st && st.open && (!s.groomed || st.groomed))(runState(r.name))))
      .sort((a, b) => sort.asc ? byName(a.name, b.name) : sort.key(b) - sort.key(a) || byName(a.name, b.name));
  }

  // ---------- Compare runs ----------
  const MAX_COMPARE = 3;
  const CMP_COLORS = ['#0b63ce', '#e8590c', '#2b8a3e'];
  let compareList = [];
  function compareButton(name) {
    const on = compareList.includes(name);
    return `<button class="cmp-toggle" data-compare="${esc(name)}" aria-pressed="${on}">${on ? '✓ In compare' : '+ Add to compare'}</button>`;
  }
  function toggleCompare(name) {
    if (compareList.includes(name)) compareList = compareList.filter(n => n !== name);
    else if (compareList.length >= MAX_COMPARE) return toast(`You can compare up to ${MAX_COMPARE} runs`);
    else {
      compareList.push(name);
      if (compareList.length >= 2) toast(`${compareList.length} runs ready: tap Compare`);
    }
    $('cmp-count').textContent = compareList.length;
    $('cmp-count').hidden = !compareList.length;
  }
  const cmpChip = (n, i) => `<li><span class="swatch" style="background:${CMP_COLORS[i]}"></span>
    <button class="link" data-run="${esc(n)}">${esc(n)}</button>
    <button class="icon-btn sm" data-uncompare="${esc(n)}" aria-label="Remove ${esc(n)}">×</button></li>`;
  // Elevation profiles on one chart, in real feet, so you can see which run is longer, higher and steeper
  function compareProfiles(rs) {
    const withProfile = rs.map((r, i) => ({ r, i, p: r.run?.profile })).filter(x => x.p && x.p.length > 2);
    if (!withProfile.length) return '';
    const maxD = Math.max(...withProfile.map(x => x.p[x.p.length - 1][0]));
    const els = withProfile.flatMap(x => x.p.map(q => q[1]));
    const lo = Math.min(...els), hi = Math.max(...els), span = Math.max(hi - lo, 1);
    const X = d => 40 + d / maxD * 250, Y = e => 10 + (1 - (e - lo) / span) * 120;
    const lines = withProfile.map(x => `<polyline points="${x.p.map(([d, e]) => X(d).toFixed(1) + ',' + Y(e).toFixed(1)).join(' ')}"
      fill="none" stroke="${CMP_COLORS[x.i]}" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`).join('');
    return `<div class="profile"><h3>Elevation profiles</h3>
      <svg viewBox="0 0 300 150" class="cmp-chart" role="img" aria-label="Elevation profiles of the compared runs">
        <line x1="40" y1="10" x2="290" y2="10" class="grid"/><line x1="40" y1="130" x2="290" y2="130" class="grid"/>
        <text x="36" y="14" class="axis" text-anchor="end">${fmtFt(hi)}</text>
        <text x="36" y="133" class="axis" text-anchor="end">${fmtFt(lo)}</text>
        <text x="40" y="146" class="axis">0</text>
        <text x="290" y="146" class="axis" text-anchor="end">${fmtLen(maxD)}</text>
        ${lines}</svg>
      <p class="source">Each line is the longest continuous stretch OpenSkiMap has for that run, so it can be shorter than the run’s full length.</p></div>`;
  }

  // ---------- Compared to a run elsewhere ----------
  // Every rated run gets a trademark Vail run of the same difficulty to compare against, picked
  // automatically (closest in average slope and length, favoring the famous ones). The search box finds any
  // other: Vail's from the saved copy, and those of every other resort live from OpenSkiMap.
  // (Names here say "vail" because Vail was once the only choice.)
  const vailPick = {}; // run name here -> what the user chose: a Vail run's name, or a key in ELSEWHERE
  const ELSEWHERE = {}; // runs picked at other resorts, by key (see RunStats.searchAnywhere)
  const comparedRun = key => ELSEWHERE[key] || { ...VAIL[key], name: key, resort: 'Vail' };
  let vailSearchFor = null; // run whose search box is open
  // What is in the search box. resort: { id, name } to look only there; kept when another run is opened.
  const finder = { q: '', resort: null, state: 'idle', runs: [], resorts: [] }; // state: idle | loading | done | failed
  let finderTimer, finderTurn = 0;
  // European resorts' runs keep their own colors
  const euColor = v => (v.european ? EU_FROM_OSM[v.difficulty] || null : null);
  const signOf = v => (v.european ? EU_DIFFICULTY[euColor(v)] || UNRATED : diffOf(v));
  const vailLevel = name => diffOf(VAIL[name]).level;
  const VAIL_NAMES = Object.keys(VAIL).sort((a, b) => a.localeCompare(b));
  function defaultVail(r) {
    const run = r.run;
    const score = ([n, v]) => {
      let s = v.note ? -0.4 : 0; // a run they'll recognize beats a slightly closer match
      if (run.avgGradePct != null && v.avgGradePct != null) s += Math.abs(run.avgGradePct - v.avgGradePct) / 6;
      if (run.lengthM && v.lengthM) s += Math.abs(Math.log(run.lengthM / v.lengthM));
      else if (run.verticalM && v.verticalM) s += Math.abs(Math.log(run.verticalM / v.verticalM));
      return s;
    };
    const same = Object.entries(VAIL).filter(([n]) => vailLevel(n) === r.naLevel);
    const trademark = same.filter(([, v]) => v.signature);
    return (trademark.length ? trademark : same).sort((a, b) => score(a) - score(b))[0]?.[0] || null;
  }
  // Vail runs for the search box: with nothing typed, trademark runs (this run's level first)
  function vailMatches(name, q) {
    const level = RUNS[name].naLevel, nq = norm(q);
    if (!q.trim()) return VAIL_NAMES.filter(n => VAIL[n].signature).sort((a, b) => (vailLevel(b) === level) - (vailLevel(a) === level) || a.localeCompare(b));
    if (!nq) return []; // typed in another alphabet
    return VAIL_NAMES.filter(n => norm(n + ' Vail').includes(nq)).sort((a, b) => norm(b).startsWith(nq) - norm(a).startsWith(nq)).slice(0, 8);
  }
  function finderList(name) {
    const typed = finder.q.trim(), { resort, state } = finder;
    const group = title => `<li class="vail-group">${title}</li>`, say = text => `<li class="sub vail-none">${text}</li>`;
    const option = (key, v, where = '') => {
      const d = signOf(v);
      return `<li><button class="vail-option" data-vail-choose="${esc(key)}" data-for="${esc(name)}">${signIcon(d.icon, d.color)}
        <span class="name">${esc(v.name)}${where ? `<small>${esc(where)}</small>` : ''}</span>${v.signature ? '<span class="tm">Trademark</span>' : ''}
        <span class="meta">${v.lengthM ? fmtLen(v.lengthM) : v.isArea ? 'Bowl' : ''}</span></button></li>`;
    };
    const vail = resort ? [] : vailMatches(name, finder.q);
    const vailHtml = vail.map(n => option(n, comparedRun(n))).join('');
    if (typed.length < 2) return vailHtml || say(resort ? `Type a run’s name to find it at ${esc(resort.name)}` : 'No Vail runs match');
    // Leave out this very run, and Vail runs already listed from the saved copy
    const here = RUNS[name].run.osmIds || [], listed = new Set(VAIL_NAMES.map(norm));
    const runs = finder.runs.filter(v => !v.osmIds.some(id => here.includes(id)) && (resort || v.resort !== 'Vail' || !listed.has(norm(v.name))));
    const resorts = resort ? [] : finder.resorts.slice(0, 4);
    let html = vail.length ? group('Vail') + vailHtml : '';
    if (resorts.length) {
      html += group('Resorts') + resorts.map(x => `<li><button class="vail-option" data-finder-resort="${esc(x.id)}">
        <span class="name">${esc(x.name)}<small>${esc(x.region)}</small></span><span class="meta">Search its runs</span></button></li>`).join('');
    }
    if (runs.length) html += (resort ? '' : group('Other resorts')) + runs.map(v => option(v.key, v, resort ? '' : [v.resort, v.region].filter(Boolean).join(' · '))).join('');
    if (state === 'loading') html += say('Searching OpenSkiMap…');
    else if (state === 'failed') html += say('Couldn’t reach OpenSkiMap to search other resorts. Check your signal and type again.');
    else if (!runs.length && !resorts.length) {
      html += say(resort ? `No runs with that name at ${esc(resort.name)} on OpenSkiMap` : 'Nothing found at other resorts. Check the spelling, or type just the resort’s name to pick it first.');
    }
    return html;
  }
  function drawFinder() {
    const ul = body.querySelector('.vail-results');
    if (ul && RUNS[vailSearchFor]) ul.innerHTML = finderList(vailSearchFor);
  }
  // Runs on every keystroke; asks OpenSkiMap once typing pauses
  function find(q) {
    const turn = ++finderTurn, typed = q.trim(), ask = typed.length >= 2;
    clearTimeout(finderTimer);
    Object.assign(finder, { q, runs: [], resorts: [], state: ask ? 'loading' : 'idle' });
    drawFinder();
    if (!ask) return;
    finderTimer = setTimeout(async () => {
      const stalled = new AbortController(), limit = setTimeout(() => stalled.abort(), 10e3);
      let answer;
      try { answer = { state: 'done', ...await RunStats.searchAnywhere(typed, finder.resort, stalled.signal) }; }
      catch { answer = { state: 'failed' }; }
      clearTimeout(limit);
      if (turn !== finderTurn) return; // something else has been typed since
      Object.assign(finder, answer);
      drawFinder();
    }, 350);
  }
  function chooseCompared(name, key) {
    const found = finder.runs.find(v => v.key === key);
    vailPick[name] = key;
    vailSearchFor = null;
    find(''); // empty the box for next time
    if (!found) return;
    ELSEWHERE[key] = found;
    // Show what the search gave at once, and redraw when the rest of the run's pieces arrive
    RunStats.completeRun(found).then(full => {
      if (!full) return;
      ELSEWHERE[key] = full;
      const view = stack[stack.length - 1];
      if (view?.type !== 'run' || view.name !== name || vailPick[name] !== key) return;
      if (document.activeElement?.matches?.('[data-vail-search]')) return;
      keepScroll(() => VIEWS.run(view));
    }).catch(() => { /* no signal: keep what the search gave */ });
  }

  function vailSection(name) {
    const r = RUNS[name];
    if (!r.run || !r.level || !Object.keys(VAIL).length) return '';
    const vName = vailPick[name] || defaultVail(r);
    if (!vName) return '';
    if (!ELSEWHERE[vName]) refresh('vail', vName);
    const b = r.run, v = comparedRun(vName), vd = signOf(v), mixed = EU !== !!v.european;
    const cell = (x, f) => (x ? f(x) : '—');
    const rows = [
      ['Difficulty', r.diff.label, vd.label],
      ['Length', cell(b.lengthM, fmtLen), cell(v.lengthM, fmtLen)],
      ['Vertical drop', cell(b.verticalM, fmtFt), cell(v.verticalM, fmtFt)],
      ['Average slope', cell(b.avgGradePct, deg), cell(v.avgGradePct, deg)],
      ['Steepest pitch', cell(b.maxGradePct, deg), cell(v.maxGradePct, deg)],
      ['Top elevation', cell(b.topM, fmtFt), cell(v.topM, fmtFt)],
    ];
    const notes = vailCommentary(r, v);
    return `<section class="vail">
      <h3>Compared to ${esc(v.resort)}</h3>
      <div class="vail-pick"><span>Compare with</span>
        <button class="vail-current" data-vail-open="${esc(name)}" aria-expanded="${vailSearchFor === name}">
          ${signIcon(vd.icon, vd.color)}<span class="name">${esc(v.name)}</span><span class="change">Change</span></button></div>
      ${vailSearchFor === name ? `<div class="vail-search">
        ${finder.resort ? `<p class="vail-at">At <strong>${esc(finder.resort.name)}</strong> <button class="link" data-finder-anywhere>Any resort</button></p>` : ''}
        <input type="search" data-vail-search="${esc(name)}" value="${esc(finder.q)}" placeholder="${finder.resort ? 'Run name…' : 'Any run or resort…'}" autocomplete="off" aria-label="${finder.resort ? 'Search runs at ' + esc(finder.resort.name) : 'Search runs at any resort'}">
        ${finder.resort ? '' : '<p class="sub">Search every resort on OpenSkiMap. For a common name, add the resort: “exhibition sun valley”.</p>'}
        <ul class="vail-results">${finderList(name)}</ul></div>` : ''}
      <p class="vail-headline">${notes.headline}</p>
      ${mixed ? '<p class="sub">Ratings differ: a European blue is about a US green, a red is about a US blue, and black is black.</p>' : ''}
      <table class="cmp-table vail-table">
        <thead><tr><th></th>
          <th scope="col"><span class="swatch" style="background:${CMP_COLORS[0]}"></span>${esc(name)}</th>
          <th scope="col"><span class="swatch" style="background:${CMP_COLORS[1]}"></span>${esc(v.name)} <span class="sub">(${esc(v.resort)})</span></th></tr></thead>
        <tbody>${rows.map(([k, x, y]) => `<tr><th scope="row">${k}</th><td>${x}</td><td>${y}</td></tr>`).join('')}</tbody></table>
      <ul class="vail-notes">${notes.points.map(p => `<li>${p}</li>`).join('')}</ul>
      ${compareProfiles([{ run: b }, { run: v }])}
      ${v.pieces > v.mainPieces ? `<p class="source">OpenSkiMap draws more than one line for ${esc(v.name)}; these stats are for the main one.</p>` : ''}
    </section>`;
  }

  // Plain-English comparison, written from the stats (no hand-written text per run pair)
  function vailCommentary(r, v) {
    const b = r.run, V = esc(v.name), points = [];
    const slope = p => Math.atan(p / 100) * 180 / Math.PI;
    const dSlope = b.avgGradePct != null && v.avgGradePct != null ? slope(b.avgGradePct) - slope(v.avgGradePct) : null;
    const lenRatio = b.lengthM && v.lengthM ? b.lengthM / v.lengthM : null;
    const pct = x => Math.round(Math.abs(x - 1) * 100);

    // One-line takeaway: "a steeper, shorter Riva Ridge"
    const traits = [];
    if (dSlope !== null && dSlope >= 2.5) traits.push('steeper');
    if (dSlope !== null && dSlope <= -2.5) traits.push('gentler');
    if (lenRatio && lenRatio >= 1.15) traits.push('longer');
    if (lenRatio && lenRatio <= 0.87) traits.push('shorter');
    let headline = traits.length
      ? `Think of it as a ${traits.join(', ')} ${V}.`
      : `Skis a lot like ${V}${lenRatio ? ': similar length and pitch' : ''}.`;
    if (v.note) headline += ` <span class="sub">(${V} is ${esc(v.note)}.)</span>`;
    if (b.isArea) headline = `It’s an open bowl, not a trail, so there’s no set line to compare with ${V}: you choose how steep to ski it.` +
      (v.note ? ` <span class="sub">(${V} is ${esc(v.note)}.)</span>` : '');
    else if (v.isArea) headline = `${V} is an open bowl, not a trail, so only its height can be compared.` +
      (v.note ? ` <span class="sub">(${V} is ${esc(v.note)}.)</span>` : '');

    if (lenRatio && b.verticalM && v.verticalM) {
      const len = lenRatio < 1.15 && lenRatio > 0.87 ? `about the same length as ${V}` : lenRatio >= 3 ? `about ${Math.round(lenRatio)} times as long as ${V}` : `${pct(lenRatio)}% ${lenRatio > 1 ? 'longer' : 'shorter'} than ${V}`;
      const dv = b.verticalM - v.verticalM; // meters; "about the same" is within 100 ft
      const vert = Math.abs(dv) < 30 ? 'about the same vertical' : `${fmtFt(Math.abs(dv))} ${dv > 0 ? 'more' : 'less'} vertical`;
      points.push(`At ${fmtLen(b.lengthM)}, it’s ${len}, with ${vert}.`);
    } else if (b.verticalM && v.verticalM) {
      points.push(`It drops ${fmtFt(b.verticalM)} top to bottom, compared with ${fmtFt(v.verticalM)} on ${V}.`);
    }
    if (dSlope !== null) {
      const feel = Math.abs(dSlope) < 2.5 ? 'about the same overall pitch' : dSlope > 0 ? 'noticeably steeper overall' : 'noticeably gentler overall';
      points.push(`Average slope is ${Math.round(slope(b.avgGradePct))}° vs ${Math.round(slope(v.avgGradePct))}°: ${feel}.`);
    }
    if (b.maxGradePct && v.maxGradePct) {
      const dMax = slope(b.maxGradePct) - slope(v.maxGradePct);
      points.push(Math.abs(dMax) < 3
        ? `Its steepest pitch (${Math.round(slope(b.maxGradePct))}°) is about as steep as the steepest part of ${V}.`
        : `Its steepest pitch is ${Math.round(slope(b.maxGradePct))}° vs ${Math.round(slope(v.maxGradePct))}° on ${V}, so the hardest part is ${dMax > 0 ? 'tougher' : 'easier'}.`);
    }
    // Altitude: often the biggest difference between resorts
    if (b.topM && v.topM) {
      const dTop = b.topM - v.topM; // meters; only worth a mention beyond about 400 ft
      const round = x => fmtFt(metric() ? Math.round(x / 50) * 50 : Math.round(x * FT / 100) * 100 / FT);
      if (dTop > 120) points.push(`It starts ${round(dTop)} higher than ${V} (${fmtFt(b.topM)}). The air is thinner, so expect to tire sooner on your first days.`);
      else if (dTop < -120) points.push(`It sits ${round(-dTop)} lower than ${V}.`);
    }
    const bt = tagsOf(b), vt = tagsOf(v);
    if (bt.includes('Moguls') && !vt.includes('Moguls')) points.push(`OpenSkiMap lists it as a mogul run, unlike ${V}.`);
    if (bt.includes('Gladed / trees') && !vt.includes('Gladed / trees')) points.push('It’s gladed: expect to ski through trees.');
    if (bt.includes('Groomed') && vt.includes('Moguls')) points.push(`It’s groomed, so smoother than ${V}’s bumps.`);
    // Compared in European colors when both resorts use them, otherwise by the nearest North American rating
    const mixed = EU !== !!v.european, vd = signOf(v);
    const differs = EU && v.european ? euColor(v) !== r.level : diffOf(v).level !== r.naLevel;
    if (vd.level && differs) points.push(`Heads up: ${V} is rated ${vd.label}${v.european ? ` (${euColor(v)})` : ''}${mixed ? ` at ${esc(v.resort)}` : ''}, this run is ${r.diff.label}${EU ? ' (' + LEVELS[r.level].sign.toLowerCase() + ')' : ''}.`);
    return { headline, points };
  }

  // ---------- Sharing ----------
  // Links point at run/<slug>/, a small page with a preview card (built by tools/make-share-pages.html)
  // that forwards to #run/<slug>.
  async function shareRun(name) {
    const r = RUNS[name], d = r.diff;
    const url = SITE_URL + R.sharePath(slugOf(name));
    const text = `${name} at ${R.name}: ${d.label}, ${areaName(r.area)}`;
    if (navigator.share && isTouch) {
      try { await navigator.share({ title: name, text, url }); } catch { /* closed the share sheet */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast('Link copied: paste it anywhere'); }
    catch { prompt('Copy this link:', url); }
  }
  async function shareLift(name) {
    const url = SITE_URL + R.id + '/#lift/' + slugOf(name);
    if (navigator.share && isTouch) {
      try { await navigator.share({ title: name, text: `${name} at ${R.name}: ${liftKind(LIFTS[name])}`, url }); } catch { /* closed the share sheet */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast('Link copied: paste it anywhere'); }
    catch { prompt('Copy this link:', url); }
  }
  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  const dineState_ = { where: 'all', meal: null }; // the Dining list's filters
  async function shareDine(name) {
    const url = SITE_URL + R.id + '/#dine/' + slugOf(name);
    const p = PLACE[name];
    if (navigator.share && isTouch) {
      try { await navigator.share({ title: name, text: `${name} at ${R.name}: ${p.at}`, url }); } catch { /* closed the share sheet */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast('Link copied: paste it anywhere'); }
    catch { prompt('Copy this link:', url); }
  }

  // ---------- Panel interactions (one delegated handler) ----------
  body.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t) return;
    const view = stack[stack.length - 1];
    if (t.dataset.share) return shareRun(t.dataset.share);
    if (t.dataset.shareLift) return shareLift(t.dataset.shareLift);
    if (t.dataset.shareDine) return shareDine(t.dataset.shareDine);
    if (t.dataset.dine) return openDine(t.dataset.dine, { from: view.type });
    if (t.dataset.dineWhere) { dineState_.where = t.dataset.dineWhere; return keepScroll(renderTop); }
    if (t.dataset.dineMeal) { dineState_.meal = dineState_.meal === t.dataset.dineMeal ? null : t.dataset.dineMeal; return keepScroll(renderTop); }
    if (t.dataset.dineMap) { if (isMobile()) closePanel(); return flyToDine(t.dataset.dineMap); }
    if (t.dataset.lift) return openLift(t.dataset.lift, { from: view.type });
    if (t.dataset.view) { saveScroll(); return showView({ type: t.dataset.view }, { push: true }); } // one panel pointing at another, with a way back
    if (t.dataset.vailOpen) {
      vailSearchFor = vailSearchFor === t.dataset.vailOpen ? null : t.dataset.vailOpen;
      find('');
      keepScroll(() => VIEWS.run({ name: t.dataset.vailOpen }));
      return body.querySelector('[data-vail-search]')?.focus({ preventScroll: true });
    }
    if (t.dataset.finderResort || t.hasAttribute('data-finder-anywhere')) {
      finder.resort = finder.resorts.find(x => x.id === t.dataset.finderResort) || null;
      find('');
      keepScroll(() => VIEWS.run({ name: vailSearchFor }));
      return body.querySelector('[data-vail-search]')?.focus({ preventScroll: true });
    }
    if (t.dataset.vailChoose) {
      chooseCompared(t.dataset.for, t.dataset.vailChoose);
      return keepScroll(() => VIEWS.run({ name: t.dataset.for }));
    }
    if (t.dataset.compare) { toggleCompare(t.dataset.compare); t.outerHTML = compareButton(t.dataset.compare); return; }
    if (t.dataset.uncompare) { toggleCompare(t.dataset.uncompare); return keepScroll(() => VIEWS.compare()); }
    if (t.dataset.run) return openRun(t.dataset.run, { from: view.type });
    if (t.dataset.set) {
      suggestState[t.dataset.set] = t.dataset.val;
      suggestState.shuffle = 0;
      return keepScroll(() => VIEWS.suggest());
    }
    if (t.dataset.action === 'reshuffle') { suggestState.shuffle++; return keepScroll(() => VIEWS.suggest()); }
    if (t.dataset.toggleList) {
      listState[t.dataset.toggleList] = !listState[t.dataset.toggleList];
      return keepScroll(() => VIEWS.list());
    }
    if (t.hasAttribute('data-status-map')) return setStatusOn(!statusOn);
    if (t.dataset.toggleLevel) {
      const k = t.dataset.toggleLevel;
      listState.levels.has(k) ? listState.levels.delete(k) : listState.levels.add(k);
      return keepScroll(() => VIEWS.list());
    }
    if (t.dataset.onMap) { // show this run on another of the resort's maps
      const name = t.dataset.for;
      switchMap(t.dataset.onMap);
      map.setView(boundsOf(name).getCenter(), Math.max(map.getZoom(), 0.5), { animate: false });
      keepClearOfPanel(name);
      return keepScroll(renderTop);
    }
    if (t.dataset.showPeak) {
      const ls = ALL.filter(r => r.area === t.dataset.showPeak).flatMap(r => hotspots[r.name]);
      // On the map that shows the most of them
      const count = {};
      for (const p of ls) count[p.mapId] = (count[p.mapId] || 0) + 1;
      const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0], jumped = best !== cur.id;
      if (isMobile()) closePanel();
      switchMap(best);
      return map.flyToBounds(L.featureGroup(here(ls)).getBounds(), { padding: [30, 30], ...(jumped ? { animate: false } : { duration: 0.7 }) });
    }
    if (t.dataset.listPeak) {
      Object.assign(listState, { peak: t.dataset.listPeak, levels: new Set() });
      saveScroll();
      return showView({ type: 'list' }, { push: true });
    }
  });
  body.addEventListener('change', e => {
    const k = e.target.dataset.setList;
    if (k) { listState[k] = e.target.value; keepScroll(() => VIEWS.list()); }
  });
  body.addEventListener('input', e => {
    if (e.target.dataset.vailSearch) find(e.target.value);
  });
  const keepScroll = fn => { const y = panel.scrollTop; fn(); panel.scrollTop = y; };

  $('map-switch')?.addEventListener('click', e => {
    const b = e.target.closest('button[data-map]');
    if (!b) return;
    switchMap(b.dataset.map);
    if (stack.length) keepScroll(renderTop); // a run's panel says which map is on screen
  });
  $('back').addEventListener('click', back);
  $('close').addEventListener('click', closePanel);
  document.querySelectorAll('.tool[data-open]').forEach(b => b.addEventListener('click', () => {
    const open = stack.length && stack[stack.length - 1].type === b.dataset.open;
    open ? closePanel() : showView({ type: b.dataset.open });
  }));

  // ---------- Feet / meters ----------
  const unitsLabel = () => { $('units').textContent = metric() ? 'Units: m · km' : 'Units: ft · mi'; };
  unitsLabel();
  $('units').addEventListener('click', () => {
    units = metric() ? 'imperial' : 'metric';
    try { localStorage.setItem(UNITS_KEY, units); } catch { /* private browsing */ }
    unitsLabel();
    if (stack.length) keepScroll(renderTop);
    showWxChip();
  });

  // ---------- Level highlight toggles ----------
  document.querySelectorAll('.level').forEach(b => {
    b.addEventListener('click', () => {
      const k = b.dataset.level;
      levelsOn.has(k) ? levelsOn.delete(k) : levelsOn.add(k);
      b.setAttribute('aria-pressed', levelsOn.has(k));
      restyleStatus(); // in "Open now" these are filters, which changes more than their own runs
    });
  });

  // ---------- Search ----------
  const searchInput = $('search'), resultsList = $('results');
  let active = -1;
  function showResults() {
    const q = norm(searchInput.value);
    if (!q) return hideResults();
    // Runs and lifts together; names that start with what was typed come first
    const hits = [...ALL, ...ALL_LIFTS.map(l => ({ lift: l, name: l.name })), ...PLACES.map(p => ({ place: p, name: p.name }))].filter(r => norm(r.name).includes(q))
      .sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q)).slice(0, 8);
    active = hits.length ? 0 : -1;
    resultsList.innerHTML = hits.length
      ? hits.map((r, i) => (r.place
        ? `<li role="option" data-name="${esc(r.name)}" data-kind="dine" aria-selected="${i === 0}"><span class="icon dine-ic">${dineIcon}</span>${esc(r.name)}<span class="meta">${r.place.where === 'base' ? 'Base' : 'Restaurant'} · ${areaName(r.place.area)}</span></li>`
        : r.lift
        ? `<li role="option" data-name="${esc(r.name)}" data-kind="lift" aria-selected="${i === 0}"><span class="icon lift-ic">${liftIcon(r.lift)}</span>${esc(r.name)}<span class="meta">Lift · ${areaName(r.lift.area)}</span></li>`
        : `<li role="option" data-name="${esc(r.name)}" aria-selected="${i === 0}">${iconFor(r)}${esc(r.name)}<span class="meta">${areaName(r.area)}</span></li>`)).join('')
      : `<li aria-disabled="true">No matching runs, lifts${PLACES.length ? ' or restaurants' : ''}</li>`;
    resultsList.hidden = false;
  }
  function hideResults() { resultsList.hidden = true; active = -1; }
  function choose(name, kind) {
    hideResults(); searchInput.value = ''; searchInput.blur();
    if (kind === 'lift') { showView({ type: 'lift', name }); return flyToLift(name); }
    if (kind === 'dine') { showView({ type: 'dine', name }); return flyToDine(name); }
    showView({ type: 'run', name });
    flyToRun(name);
  }
  searchInput.addEventListener('input', showResults);
  searchInput.addEventListener('keydown', e => {
    const items = [...resultsList.querySelectorAll('li[data-name]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((li, i) => li.setAttribute('aria-selected', i === active));
    } else if (e.key === 'Enter' && items[active]) choose(items[active].dataset.name, items[active].dataset.kind);
  });
  resultsList.addEventListener('click', e => { const li = e.target.closest('li[data-name]'); if (li) choose(li.dataset.name, li.dataset.kind); });
  document.addEventListener('click', e => { if (!e.target.closest('.search')) hideResults(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closePanel(); hideResults(); } });

  // Current conditions on the toolbar button, so the weather is visible without opening anything
  function showWxChip() {
    getWeather().then(([base]) => {
      $('wx-chip').textContent = `${wxCode(base.current.weather_code, base.current.is_day)[1]} ${Math.round(base.current.temperature_2m)}°`;
    }).catch(() => {});
  }
  showWxChip();
  // The countdown on the "My trip" button and on the front page's card, which also gets one headline from
  // the history. Worked out again whenever the page is looked at again, so it is right the morning after.
  function showTripChip() {
    const tool = document.querySelector('.tool[data-open="trip"]'), card = $('trip-card');
    if (!tool) return;
    tool.hidden = card.hidden = !tripOn(); // the trip ended while the page was open
    if (!tripOn()) return;
    const st = tripStatus(), me = TRIP.resorts.find(r => r.id === R.id), dest = TRIP.resorts.find(r => r.id === TRIP.destination);
    $('trip-chip').textContent = st.chip;
    card.innerHTML = `<span class="trip-card-top">My trip · ${tripDay(TRIP.days[0].date)} to ${tripDay(last(TRIP.days).date)}</span>
      <span class="trip-card-count"><strong>${st.big}</strong> ${st.label}</span>
      <span class="trip-card-line"></span>`;
    getTripData().then(all => {
      const o = tripOdds(all[R.id]);
      card.querySelector('.trip-card-line').textContent = `${R.id === TRIP.destination ? `${me.name} on these dates` : `These dates at ${me.short} instead of ${dest.short}`}: `
        + `fresh snow on ${o.fresh}% of ski days and sun on ${o.sunny}%, over the last ${o.trips} winters.${tripFxWanted() ? ' The forecast now reaches your days.' : ''}`;
    }).catch(() => {});
  }
  showTripChip();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') showTripChip(); });
  // The USDA can take a few seconds, so ask early: the readings are usually in by the time Weather is opened
  setTimeout(warmUsda, 1500);
  // Today's lift status: now, then again every 5 minutes while the page is looked at (a new copy is published
  // about that often), and as soon as it is looked at again after a while away
  if (R.status) {
    loadStatus();
    const stale = gap => document.visibilityState === 'visible' && Date.now() - statusAt > gap;
    setInterval(() => { if (stale(5 * 60e3 - 5e3)) loadStatus(); }, 30e3);
    document.addEventListener('visibilitychange', () => { if (stale(60e3)) loadStatus(); else if (document.visibilityState === 'visible') statusChanged(); });
  }

  route();
  window.APP = { get map() { return map; }, get cur() { return cur; }, MAPS, RUNS, LIFTS, PLACE, openRun, openLift, openDine, showView, switchMap, levelsOn }; // handy for debugging in the console
})();
