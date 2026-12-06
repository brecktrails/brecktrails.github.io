// Courmayeur lifts, for tools/build_lifts.mjs. Courmayeur's piste map is a picture, so every lift is placed by
// hand: where each lift's line and name are on the picture is written down, with the piste discs, in
// tools/courmayeur_labels.json (see tools/build_courmayeur.mjs). What is written here:
//   osm    the lift's name on OpenSkiMap, where its type, seats, capacity and elevations come from. More than
//          one entry: the sections of one lift, added together.
//   area   the sector, as in public/resorts/courmayeur.js
//   ignoreOsm  figures OpenSkiMap has wrong for this lift, left out
//   reach, notFrom  see "Runs from the top" in the tool
//   blurb  a sentence or two for someone who hasn't skied here
// Left out, as at the other resorts: the beginner carpets (at Dolonne, Plan Checrouit and Campetto Prato) and
// the small ski lift at Pré de Pascal, which OpenSkiMap doesn't have.
// No years or builders: tools/lifts/reference.mjs has none for Courmayeur yet.
import { readFileSync } from 'node:fs';
const placed = Object.fromEntries(JSON.parse(readFileSync(new URL('../courmayeur_labels.json', import.meta.url), 'utf8')).lifts.map(l => [l.name, { line: l.line, plate: l.label }]));

export default {
  data: 'public/data/courmayeur.json',
  runsBulk: 'courmayeur_runs.json', // run lines saved by tools/build_courmayeur.mjs
  box: [6.86, 7.02, 45.76, 45.87], // west, east, south, north
  unit: 1, // the picture's pixels are the app's coordinates, as in tools/build_courmayeur.mjs
  plateH: 11, // how tall a lift's name is on the picture, in pixels, with a little room around it

  lifts: [
    { name: 'Courmayeur', osm: ['Courmayeur'], area: 'checrouit',
      blurb: 'The big cable car from the middle of Courmayeur up to Plan Checrouit, the hub of the ski area. Cabins hold well over a hundred people, so the morning queue moves quickly.' },
    { name: 'Dolonne', osm: ['Dolonne'], area: 'checrouit',
      blurb: 'A gondola from Dolonne, the village across the river from Courmayeur, to Plan Checrouit. Usually quieter than the cable car, with parking at the bottom. The red Dolonne (25) skis back down to it.' },
    { name: 'Val Veny', osm: ['Val Veny'], area: 'valveny', type: 'gondola', ignoreOsm: ['seats', 'rideSec', 'capacity'],
      blurb: 'A gondola from the floor of the Val Veny, near Entrèves, up to Pré de Pascal on the far side of the ski area. Handy if you are staying at the Entrèves end of the valley, and the way to the sunny Val Veny pistes first thing.' },
    { name: 'Checrouit', osm: ['Checrouit'], area: 'col',
      blurb: 'The gondola from Plan Checrouit up to Col Checrouit at 2,256 m, the main way to the upper bowl. Most of the reds start near the top, and the Youla cable car leaves from there.' },
    { name: 'Maison Vieille', osm: ['Maison Vieille'], area: 'checrouit',
      blurb: 'From Plan Checrouit up to Maison Vieille, at the middle of the ski area: the start of the easy blues 6 and 15, and the way across to Tzaly and the Val Veny side.' },
    { name: 'Pra Neyron', osm: ['Pra Neyron'], area: 'checrouit',
      blurb: 'A six-seat chair from Plan Checrouit to just above 2,000 m, beside Maison Vieille. The long blue Pra Neyron (6) comes back down under it, and the Dzeleuna chair to the Val Veny side is a short ski away.' },
    { name: 'Chiecco', osm: ['Chiecco'], area: 'checrouit',
      blurb: 'A short drag lift beside Plan Checrouit, for the gentle blue Chiecco (17). A good place for a first run of the day.' },
    { name: 'Le Greye', osm: ['Le Greye'], area: 'col',
      blurb: 'A drag lift on the left of the upper bowl, up to Col Checrouit. It serves the red Le Greye (11) and Lavechon (12), and is a way back up to the top without going all the way down to Plan Checrouit.' },
    { name: 'Aretù', osm: ['Aretù'], area: 'col', notFrom: ['21 Youla'],
      blurb: 'A four-seat chair up the middle of the bowl to Col Checrouit, beside the snow park. Aretù (14, renamed after Federica Brignone) and the snow park are underneath it.' },
    { name: 'Bertolini', osm: ['Bertolini'], area: 'col', notFrom: ['21 Youla'],
      blurb: 'A four-seat chair from the bottom of the Val Veny side of the bowl back up to Col Checrouit. Under it are the long red Internazionale (18) and the blacks Des Eves (23) and Rocce Bianche (24).' },
    { name: 'Tzaly', osm: ['Tizaly'], area: 'checrouit',
      blurb: 'A short drag lift above Maison Vieille, for the blue Tzaly (10).' },
    { name: 'Youla', osm: ['Youla'], area: 'col',
      blurb: 'A cable car from Col Checrouit up to Youla at 2,624 m, the top of the pistes. The red Youla (21) comes back down from here, with Mont Blanc in front of you.' },
    { name: 'Arp', osm: ['Arp'], area: 'col',
      blurb: 'A small cable car from Youla to Arp at 2,755 m. There are no marked pistes from the top: it serves off-piste routes only, which are not patrolled. Go with a guide.' },
    { name: 'Gabba', osm: ['Plan de la Gabba'], area: 'col',
      blurb: 'A four-seat chair on the right of the upper bowl, from Plan de la Gabba up to the bottom of the Youla cable car. It laps reds Comba Moretta (19) and Lazey (20).' },
    { name: 'Dzeleuna', osm: ['Dzeleuna'], area: 'valveny',
      blurb: 'A three-seat chair from below Maison Vieille up over the shoulder of Mont Chétif, the way across to the Val Veny side. The red Dzeleuna (7) runs beside it.' },
    { name: 'Zerotta', osm: ['Zerotta'], area: 'valveny',
      blurb: 'A four-seat chair from Zerotta, low on the Val Veny side at 1,525 m, back up to the top of Dzeleuna. Under it are the black Diretta (8) and the long blue Val Veny (2).' },
    { name: 'Peindent', osm: ['Peindeint'], area: 'valveny',
      blurb: 'A two-seat chair on the Val Veny side, up to the top of Gigante (1) and Chetif (3), near Pré de Pascal. Slow, but it laps the sunniest pistes of the area.' },
    { name: 'Skyway Monte Bianco', osm: ['Skyway Monte Bianco'], area: 'valveny',
      note: 'Two sections: Courmayeur (Pontal, near Entrèves) to Pavillon at 2,173 m, then Pavillon to Punta Helbronner at 3,466 m. A separate company with its own tickets.',
      blurb: 'The rotating cable car from Entrèves up the side of Mont Blanc to Punta Helbronner, on the French border. No pistes: it is for the view, and for off-piste routes such as the Vallée Blanche, with a guide.' },
  ].map(l => ({ ...l, drawn: placed[l.name] })),
};
