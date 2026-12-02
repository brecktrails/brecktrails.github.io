// Pila, in the Aosta Valley (Italy): a ski area on the slopes above the city of Aosta, reached from it by
// gondola. Everything about it that the shared app (app.js) needs to know.
window.RESORT = {
  id: 'pila',
  name: 'Pila',
  title: 'Pila Trail Explorer',
  eyebrow: 'Pila, Aosta Valley, Italy · 6 sectors',
  lead: 'Plan your days above Aosta. Tap any piste number on the map to see its name, how long and steep it is, get ideas for your level, and watch videos before you go.',
  features: [
    ['Tap any piste or lift', 'Name, length, vertical drop, steepness and an elevation profile for pistes; type, ride and terrain for lifts.'],
    ['Pistes for your level', 'Tell it how you ski and get suggestions, or highlight every blue, red or black.'],
    ['See it before you ski it', 'One tap to YouTube videos of any piste.'],
  ],
  disclaimer: 'Unofficial planning tool, not affiliated with Pila S.p.A. Piste map © Pila S.p.A. Run data © OpenStreetMap contributors via OpenSkiMap. Always check conditions, lift closing times and the official map on the mountain.',

  units: 'metric', // meters and kilometers by default; visitors can switch
  scheme: 'eu', // European ratings: blue, red and black pistes
  levels: ['blue', 'red', 'black'], // no yellow itineraries on Pila's map

  data: 'data/pila.json', // built by tools/build_pila.mjs
  // How far apart (meters) two pieces of a piste on OpenSkiMap may be and still count as one line. The usual
  // 40 would cut Couis 1 in half: its two pieces stop 45 m apart at the top of the Leissé chair.
  joinGap: 60,
  lifts: 'data/pila-lifts.json', // built by tools/build_lifts.mjs
  liftSource: 'Seats, elevations and ride times are from the lift table on the official piste map. Other figures are from OpenSkiMap (© OpenStreetMap contributors), with years, builders and gaps filled from skiresort.info.',
  liftSearch: l => 'Pila Aosta ' + l.name + (l.type === 'gondola' ? ' telecabina' : l.type === 'cable_car' ? ' funivia' : ' seggiovia'),
  map: {
    small: 'maps/pila-small.jpg', sharp: 'maps/pila.jpg',
    owner: 'Pila S.p.A.',
    official: 'https://pila.it/p12021l4/wp-content/uploads/2017/08/skirama_web.pdf',
    top: 0,
    focus: { x: 470, y: 285, span: 470 }, // on a phone, start on the middle of the mountain, from the village up to Platta de Grévon
  },

  // Sectors, roughly left to right on the map. The map has none of its own: these group the pistes by the
  // lift that serves them (set per piste number in tools/build_pila.mjs).
  areas: [
    { id: 'village', name: 'Pila village & Plan Praz', blurb: 'The foot of the slopes at 1,800 m, where the gondola from Aosta arrives. The beginner area (Baby Pila, 20) is here, and red 26 carries on below the village to the Plan Praz gondola station.' },
    { id: 'chamole', name: 'Chamolé', blurb: 'The left side of the map, off the Chamolé chair: long red runs through the trees back to the village (1, 2 and 3), with connecting pistes between them.' },
    { id: 'lanouva', name: 'La Nouva', blurb: 'The middle of the mountain, off the La Nouva chair: the blue La Châtelaine (5), the two race pistes, and short reds. A good place to find your feet after the beginner area.' },
    { id: 'couis1', name: 'Couis 1 & Platta de Grévon', blurb: 'The top of the ski area, reached by the gondola: Platta de Grévon at 2,723 m. The long red Couis 1 (9) comes down from here, along with the steepest pistes at Pila, blacks 8 and 27.' },
    { id: 'leisse', name: 'Leissé & Grimod', blurb: 'Above Gorraz, off the Leissé chair and the Grand Grimod cable car: reds 12, 13 and 14, the snowpark, and Grimod (15), the long blue that winds all the way down to the village.' },
    { id: 'couis2', name: 'Couis 2 & Grimondet', blurb: 'The right side of the map, off two older, slower chairs: reds 16 to 19 and blacks 10 and 11. Usually the quietest part of the area.' },
  ],
  areaOf: l => l.area,
  text: {
    areas: 'Sectors', area: 'Sector', anyArea: 'Anywhere', allAreas: 'All sectors',
    areasTitle: 'The six sectors',
    areasIntro: 'Pila is one connected ski area on a single mountainside above Aosta, from the village at 1,800 m up to Platta de Grévon at 2,723 m. A gondola runs up the middle; chairlifts fan out to either side.',
    areasSource: 'The official piste map has no sectors: this grouping, by the lift that serves each piste, is this site’s own.',
    search: 'Find a piste, number or lift…',
  },

  tips: [
    ['You can stay down in Aosta', 'The gondola from Aosta (lift A) takes about 17 minutes to Pila and arrives right at the slopes. Check its last ride down before you plan your afternoon.'],
    ['Where beginners should start', 'The Baby Pila area (20) by the village has its own carpet lifts. The next step up is the blue La Châtelaine (5) off the La Nouva chair.'],
    ['The easy way down from high up', 'Grimod (15) is a blue that runs from the top of the Leissé chair all the way to the village, almost 600 m lower. It is long, and narrow in places.'],
    ['R means a connecting piste', 'Discs marked R on the map are raccordi: short links from one piste to another. They are listed here as “Raccordo”, named after the pistes they join.'],
    ['Blue here is the easiest rating', 'Italian maps have no green. Blue is easy, red is intermediate, black is difficult.'],
    ['Go up for the view', 'Platta de Grévon, at the top of the gondola, looks out over the Aosta Valley to Mont Blanc, the Grand Combin and the Matterhorn. Non-skiers can ride up too.'],
    ['Skiing down below the village', 'Red 26 drops from the village to Plan Praz, where you get back on the gondola. There is no piste all the way down to Aosta.'],
    ['Weather changes fast', 'Sun in the village can be flat light and wind up top. Bring goggles and an extra layer for the high lifts.'],
  ],

  // Forecast spots: [base, summit]. elev is in meters.
  weather: {
    timezone: 'Europe/Rome',
    spots: [
      { name: 'Village', place: 'Pila', lat: 45.6884, lon: 7.3110, elev: 1800 },
      { name: 'Summit', place: 'Platta de Grévon', lat: 45.6538, lon: 7.3118, elev: 2723 },
    ],
    windNote: 'The top section of the gondola and the higher chairs may be on wind hold.',
  },

  videoSearch: r => 'Pila Aosta ' + (r.name.startsWith('Raccordo') ? 'piste' : 'pista ' + r.name.replace(/^\d+[ab]? |^Piste /, '')), // what to look up on YouTube for a piste
  sharePath: slug => 'pila/#run/' + slug,
};
