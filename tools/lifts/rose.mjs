// Mt. Rose lifts, for tools/build_lifts.mjs. Mt. Rose's two trail maps are pictures, so every lift is placed
// by hand: where each lift's line and name are on each picture is written down, with the run names, in
// tools/rose_labels.json (see tools/build_rose.mjs). What is written here:
//   osm    the lift's name on OpenSkiMap, where its type, seats, ride time and elevations come from
//   area   the sector, as in public/resorts/rose.js
//   detachable  true for the high-speed "Express" chairs
//   reach, notFrom  see "Runs from the top" in the tool
//   blurb  a sentence or two for someone who hasn't skied here
// Left out, as at the other resorts: the Magic and Little Mule beginner carpets.
// No years or builders: tools/lifts/reference.mjs has none for Mt. Rose.
import { readFileSync } from 'node:fs';
const { maps } = JSON.parse(readFileSync(new URL('../rose_labels.json', import.meta.url), 'utf8'));
// for each map the lift is printed on, its line and its name there
const drawn = name => Object.fromEntries(Object.entries(maps).flatMap(([id, m]) => {
  const l = m.lifts.find(x => x.name === name);
  return l ? [[id, { line: l.line, plate: l.label }]] : [];
}));

export default {
  data: 'public/data/rose.json',
  runsBulk: 'rose_runs.json', // run lines saved by tools/build_rose.mjs
  box: [-119.905, -119.86, 39.30, 39.330], // west, east, south, north
  // the pictures' pixels to the app's coordinates, as in tools/build_rose.mjs, and how tall a lift's name is
  // on each picture, in pixels, with a little room around it
  maps: { front: { unit: 0.6, plateH: 11 }, slide: { unit: 0.6, plateH: 11 } },

  lifts: [
    { name: 'Northwest Express', osm: ['Northwest Express'], area: 'northwest', detachable: true,
      note: 'The Slide Bowl map calls it by an older name, Northwest Magnum 6.',
      blurb: 'A six-seat high-speed chair from the Main Lodge to the top of the mountain. It is the main way up: from here you can ski the front, drop into the Chutes when their gates are open, or cross to Slide Bowl.' },
    { name: 'Lakeview Express', osm: ['Lakeview Express'], area: 'lakeview', detachable: true,
      reach: 260, // its runs start a short way along the ridge
      blurb: 'A four-seat high-speed chair from the Main Lodge to the ridge with the Tahoe View Deck. Blue runs such as Ramsey’s and Kit Carson Bowl start here, along with the long green way round, Around the World.' },
    { name: 'Zephyr Express', osm: ['Zephyr Express'], area: 'slide', detachable: true,
      blurb: 'A six-seat high-speed chair from Winters Creek Lodge to the top of Slide Bowl. Long blue and black runs come straight back to it, and you can cross to the Main Lodge side from the top. Older maps call it Blazing Zephyr 6.' },
    { name: 'Chuter', osm: ['Chuter'], area: 'chutes', detachable: false,
      blurb: 'A four-seat chair at the bottom of the Chutes. It lifts you out to the Winters Creek Lodge side, where Zephyr Express takes you back to the top.' },
    { name: 'Wizard', osm: ['Wizard'], area: 'beginner', detachable: false,
      blurb: 'A slow four-seat chair beside the Main Lodge, for a first day after the carpets: short, gentle green runs that all lead back to the lodge.' },
    { name: 'Galena', osm: ['Galena'], area: 'beginner', detachable: false,
      blurb: 'A three-seat chair above the Wizard runs. The next step for beginners: longer green runs, still away from the steep side of the mountain.' },
  ].map(l => ({ ...l, drawn: drawn(l.name) })),
};
