// Steamboat lifts, for tools/build_lifts.mjs. Steamboat's trail map is a picture, so every lift is placed by
// hand: where each lift's line and name are on the picture is written down, with the run names, in
// tools/steamboat_labels.json (see tools/build_steamboat.mjs). What is written here:
//   osm    the lift's name on OpenSkiMap, where its type, seats, ride time and elevations come from.
//          More than one entry: the sections of one lift, added together.
//   area   the sector, as in public/resorts/steamboat.js
//   detachable  true for the gondolas and the high-speed "Express" chairs
//   reach, notFrom  see "Runs from the top" in the tool
//   blurb  a sentence or two for someone who hasn't skied here
// Left out, as at the other resorts: the beginner carpets. The Wildhorse Gondola, from the Wildhorse Meadows
// lodging to the base, isn't drawn on the trail map.
// No years or builders: tools/lifts/reference.mjs has none for Steamboat yet.
import { readFileSync } from 'node:fs';
const placed = Object.fromEntries(JSON.parse(readFileSync(new URL('../steamboat_labels.json', import.meta.url), 'utf8')).lifts.map(l => [l.name, { line: l.line, plate: l.label }]));

export default {
  data: 'public/data/steamboat.json',
  runsBulk: 'steamboat_runs.json', // run lines saved by tools/build_steamboat.mjs
  box: [-106.815, -106.70, 40.41, 40.50], // west, east, south, north
  unit: 0.5, // the picture's pixels to the app's coordinates, as in tools/build_steamboat.mjs
  plateH: 12, // how tall a lift's name is on the picture, in pixels, with a little room around it

  lifts: [
    { name: 'Steamboat Gondola', osm: ['Steamboat Gondola'], area: 'thunderhead', detachable: true,
      blurb: 'The original way up: eight-seat cabins from the base to Thunderhead, the mid-mountain hub with its lodge and restaurants. Most of the mountain is a short ski from the top.' },
    { name: 'Wild Blue Gondola', osm: ['Wild Blue Gondola I', 'Wild Blue Gondola II'], area: 'sunshine', detachable: true,
      note: 'Two sections on one ride: the base to Greenhorn Ranch, then Greenhorn Ranch to the top of Sunshine Peak.',
      blurb: 'Ten-seat cabins from the base all the way to the top of Sunshine Peak, with a stop at the Greenhorn Ranch learning area on the way. It gets you to the top of the mountain in one ride.' },
    { name: 'Christie Peak Express', osm: ['Christie Peak Express'], area: 'base', detachable: true,
      blurb: 'A six-seat high-speed chair from the base to Christie Peak, on the lower mountain. It serves green and blue runs back to the base, and is the lift for night skiing.' },
    { name: 'Greenhorn Ranch Express', osm: ['Greenhorn Ranch Express'], area: 'base', detachable: true,
      blurb: 'The chair at Greenhorn Ranch, the learning area part-way up the Wild Blue Gondola: short, wide and gentle, away from the traffic of the main mountain.' },
    { name: 'Bashor', osm: ['Bashor'], area: 'base', detachable: false,
      blurb: 'A slow two-seat chair in Bashor Bowl, just above the base. It serves the terrain parks and a couple of easy runs.' },
    { name: 'Thunderhead Express', osm: ['Thunderhead Express'], area: 'thunderhead', detachable: true,
      blurb: 'A high-speed chair to Thunderhead from the bottom of Burgess Creek. It laps the blue and black runs on the front of Thunderhead and is a way up when the gondola line is long.' },
    { name: 'Burgess Creek', osm: ['Burgess Creek'], area: 'storm', detachable: false,
      blurb: 'A slow chair up the Burgess Creek drainage, from the bottom of Thunderhead Express toward the lifts for Storm Peak.' },
    { name: 'Four Points', osm: ['Four Points'], area: 'storm', detachable: false,
      blurb: 'A chair to Four Points, the hut on the shoulder of Storm Peak. Steep bump runs and trees underneath it, and an easy way across to the Storm Peak lifts.' },
    { name: 'Storm Peak Express', osm: ['Storm Peak Express'], area: 'storm', detachable: true,
      blurb: 'A high-speed chair to the top of Storm Peak. Wide blue cruisers such as Buddy’s Run start here, along with the tree skiing Steamboat is known for, and the way over to Morningside Park.' },
    { name: 'Bar-UE', osm: ['Bar UE'], area: 'storm', detachable: false,
      blurb: 'An old two-seat chair beside Storm Peak Express, to a point just below the top. Slow, but a way up Storm Peak when the express is busy or on hold.' },
    { name: 'Pony Express', osm: ['Pony Express'], area: 'pioneer', detachable: true,
      blurb: 'A high-speed chair on Pioneer Ridge, on the left of the map. Long advanced runs and glades, and far fewer people than the middle of the mountain.' },
    { name: 'Mahogany Ridge Express', osm: ['Mahogany Ridge Express'], area: 'pioneer', detachable: true,
      blurb: 'The chair for Mahogany Ridge and Fish Creek Canyon, on the far left of the map: expert terrain in the trees, opened to lift riders in 2023.' },
    { name: 'Morningside', osm: ['Morningside Lift'], area: 'morningside', detachable: false,
      blurb: 'The chair on the back of the mountain. It brings you up from Morningside Park to the top of Storm Peak, and it is where the walk to the chutes on Mount Werner starts.' },
    { name: 'Sundown Express', osm: ['Sundown Express'], area: 'sunshine', detachable: true,
      blurb: 'A high-speed chair up the near side of Sunshine Peak, from the bottom of Priest Creek. Blue cruisers on one side, and the well-known tree runs Shadows and Closets on the other.' },
    { name: 'Sunshine Express', osm: ['Sunshine Express'], area: 'sunshine', detachable: true,
      blurb: 'A long high-speed chair on the far right of the map, to the top of Sunshine Peak. Under it are Steamboat’s gentlest long runs: wide greens and easy blues with views across the valley.' },
    { name: 'Elkhead Express', osm: ['Elkhead Express'], area: 'sunshine', detachable: true,
      blurb: 'A short high-speed chair out of the Priest Creek area, back up to the Thunderhead side. It is the usual way home from Sunshine Peak at the end of the day.' },
    { name: 'South Peak', osm: ['South Peak'], area: 'sunshine', detachable: false,
      blurb: 'A slow chair low on the far right of the map, for a few quiet green and blue runs below the Sunshine Express.' },
  ].map(l => ({ ...l, drawn: placed[l.name] })),
};
