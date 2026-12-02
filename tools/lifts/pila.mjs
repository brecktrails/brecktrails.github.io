// Pila lifts, for tools/build_lifts.mjs. The piste map marks each lift with a letter in a yellow hexagon and
// lists it in a table under the map. What is written by hand:
//   letter the lift's letter on the map: every hexagon with it can be tapped
//   at     a point on the lift's line (PDF points). The gondolas are drawn as strokes; the chairs and the
//          cable car as long thin filled shapes.
//   osm    the lift's name on OpenSkiMap. More than one entry: the sections of one lift, added together.
//   area   the sector, as in public/resorts/pila.js
//   seats, bottomM, topM, verticalM, rideSec   as printed in the map's lift table (posti, dislivello, tempo)
//   reach, notFrom  see "Runs from the top" in the tool: a wider search around the top station, and pistes
//          that end at the top station rather than start there
//   blurb  a sentence or two for someone who hasn't skied here
//   photo  a file on Wikimedia Commons
// Years, builders and capacity that OpenSkiMap lacks come from tools/lifts/reference.mjs.
// Left out, as at the other resorts: the beginner carpets (E Baby Gorraz, F and G Baby Pila, Q Fun Park Chacard).
const inset = i => i.x > 371 && i.x < 585 && i.y > 426 && i.y < 545; // the small picture of Plan Praz
export default {
  pdf: 'pdf_download/pila_map.pdf',
  data: 'public/data/pila.json',
  runsBulk: 'pila_runs.json', // run lines saved by tools/build_pila.mjs
  box: [7.26, 7.35, 45.64, 45.75], // west, east, south, north
  isLiftLine: s => s.color === '26,23,28' && s.w > 1.3 && s.w < 1.7 && !s.dash && s.pts.length === 2,
  isLiftFill: s => s.color === '26,23,28' && s.len > 60 && s.w > 1 && s.w < 2,
  ignore: s => Math.hypot(s.pts[0][0] - s.pts[s.pts.length - 1][0], s.pts[0][1] - s.pts[s.pts.length - 1][1]) < 30, // carpets
  isLetter: i => i.font === 'f2' && i.y < 557 && !inset(i),
  // The hexagon around a letter, as the box the app makes tappable
  letterBox: l => ({ x: l.x + l.w / 2 - 5.5, y: l.y - 0.3 * l.h + 3.6, w: 11, h: 10.2, rot: 0 }),

  lifts: [
    { name: 'Aosta–Pila', letter: 'A', osm: ['Aosta / Aoste - Les Fleurs', 'Les Fleurs - Plan Praz', 'Plan Praz - Pila'], area: 'village', at: [[150, 513.5]],
      seats: 8, bottomM: 579, topM: 1801, verticalM: 1222, rideSec: 17 * 60, notFrom: ['15 Grimod'], photo: 'Télécabine Aoste-Pila 1.jpg',
      note: 'Three sections on one ride: Aosta to Les Fleurs (11 minutes), Les Fleurs to Plan Praz (2) and Plan Praz to Pila (4). The map only shows the last stretch.',
      blurb: 'The gondola up from the city of Aosta, 1,200 m below, to the foot of the slopes at Pila. Many people stay in Aosta and ride it up each morning. Red 26 skis down as far as Plan Praz, the last stop before the top, where you can get back on.' },
    { name: 'Pila–Gorraz', letter: 'B', osm: ['Pila-Gorraz'], area: 'village', at: [[296.5, 399.2]],
      seats: 10, bottomM: 1801, topM: 1874, verticalM: 73, rideSec: 130, notFrom: ['14 Pré Noir'],
      blurb: 'The first section of the ten-seat gondola up the middle of the mountain: a short hop from the village to Gorraz, where the Leissé chair and the Grand Grimod cable car start. Stay in the cabin to carry on to Couis.' },
    { name: 'Gorraz–Couis', letter: 'C', osm: ['Gorraz - Couis'], area: 'couis1', at: [[436, 271.1]],
      seats: 10, bottomM: 1874, topM: 2161, verticalM: 287, rideSec: 282, notFrom: ['9 Couis 1', 'Piste 9b', 'Raccordo La Nouva–Couis'],
      blurb: 'The middle section of the gondola, from Gorraz to Couis at 2,161 m. Couis is the junction below the upper mountain: get off for blue 7 or stay on for Platta de Grévon.' },
    { name: 'Couis–Platta de Grévon', letter: 'D', osm: ['Couis - Platta de Grévon'], area: 'couis1', at: [[547.9, 132.8]],
      seats: 10, bottomM: 2161, topM: 2723, verticalM: 562, rideSec: 265, reach: 250,
      blurb: 'The top section of the gondola, to Platta de Grévon at 2,723 m: the highest point of the ski area, with the Stella di Pila building and its viewpoint. The long red Couis 1 (9) and blacks 8 and 27 start here.' },
    { name: 'Chamolé', letter: 'H', osm: ['Chamolé'], area: 'chamole', at: [[195.6, 355.3]],
      seats: 4, bottomM: 1764, topM: 2310, verticalM: 546, rideSec: 7 * 60,
      blurb: 'A long four-seat chair from the village to Chamolé at 2,310 m, on the left of the map. Reds 1, 2 and 3 run from the top back down through the trees, and an easy connecting piste leads across to La Nouva.' },
    { name: 'La Nouva', letter: 'I', osm: ['La Nouva'], area: 'lanouva', at: [[390, 244.8]],
      seats: 6, bottomM: 1930, topM: 2234, verticalM: 304, rideSec: 251,
      blurb: 'A six-seat chair with weather covers in the middle of the area. It serves the blue La Châtelaine (5), the two race pistes (23 and 24) and reds 6 and 22. From the top, a connecting piste leads across to Couis and the gondola to the upper mountain.' },
    { name: 'Leissé', letter: 'L', osm: ['Leissé'], area: 'leisse', at: [[486, 262]],
      seats: 4, bottomM: 1871, topM: 2381, verticalM: 510, rideSec: 8 * 60,
      blurb: 'A four-seat chair from Gorraz to Leissé at 2,381 m. The long blue Grimod (15), the easiest way down from the upper mountain to the village, starts at the top.' },
    { name: 'Gorraz–Grand Grimod', letter: 'M', osm: ['Gorraz - Grand Grimod'], area: 'leisse', at: [[512.2, 270]],
      seats: 80, bottomM: 1869, topM: 2245, verticalM: 376, rideSec: 6 * 60,
      blurb: 'A cable car from Gorraz to Grand Grimod at 2,245 m, close to the line of the Leissé chair: the same part of the mountain, standing in a cabin instead of sitting on a chair. It is the oldest lift at Pila.' },
    { name: 'Grimod', letter: 'N', osm: ['Grimod'], area: 'leisse', at: [[694.9, 194.5]],
      seats: 4, bottomM: 2122, topM: 2257, verticalM: 135, rideSec: 350, notFrom: ['19a Variante Lo Goil'],
      blurb: 'A short four-seat chair in the Grimod bowl, beside the snowpark (25) and the gentle upper part of the blue Grimod (15).' },
    { name: 'Couis 2', letter: 'O', osm: ['Couis 2'], area: 'couis2', at: [[718.5, 141.8]],
      seats: 3, bottomM: 2157, topM: 2612, verticalM: 455, rideSec: 583, notFrom: ['Raccordo Platta de Grévon–Couis 2'],
      blurb: 'A three-seat chair to Couis 2 at 2,612 m, toward the right of the map. From the top: red Couis 2 (16), the way to red Lo Goil (19), and blacks Bellevue (10) and Resselin (11).' },
    { name: 'Grimondet', letter: 'P', osm: ['Grimondet'], area: 'couis2', at: [[786, 203.2]],
      seats: 2, bottomM: 1978, topM: 2348, verticalM: 370, rideSec: 526,
      blurb: 'A two-seat chair at the far right of the map, to 2,348 m. It serves reds 17 and 18, the quietest corner of the area.' },
  ],
};
