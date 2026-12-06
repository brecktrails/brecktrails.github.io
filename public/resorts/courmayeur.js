// Courmayeur, in the Aosta Valley (Italy): a ski area on the slopes of Mont Chétif and the Checrouit bowl,
// facing Mont Blanc across the Val Veny. Everything about it that the shared app (app.js) needs to know.
window.RESORT = {
  id: 'courmayeur',
  name: 'Courmayeur',
  title: 'Courmayeur Trail Explorer',
  eyebrow: 'Courmayeur Mont Blanc, Aosta Valley, Italy · 3 sectors',
  lead: 'Plan your days under Mont Blanc. Tap any piste number on the map to see its name, how long and steep it is, get ideas for your level, and watch videos before you go.',
  features: [
    ['Tap any piste or lift', 'Name, length, vertical drop, steepness and an elevation profile for pistes; type, ride and terrain for lifts.'],
    ['Pistes for your level', 'Tell it how you ski and get suggestions, or highlight every blue, red or black.'],
    ['See it before you ski it', 'One tap to YouTube videos of any piste.'],
  ],
  disclaimer: 'Unofficial planning tool, not affiliated with Courmayeur Mont Blanc Funivie S.p.A. or Skyway Monte Bianco. Piste map © Courmayeur Mont Blanc Funivie S.p.A. Run data © OpenStreetMap contributors via OpenSkiMap. Always check conditions, lift closing times and the official map on the mountain.',

  units: 'metric', // meters and kilometers by default; visitors can switch
  scheme: 'eu', // European ratings: blue, red and black pistes
  levels: ['blue', 'red', 'black'], // no yellow itineraries on Courmayeur's map: off-piste routes are drawn but not numbered

  data: 'data/courmayeur.json', // built by tools/build_courmayeur.mjs
  joinGap: 40, // the usual: how far apart (meters) two pieces of a piste on OpenSkiMap may be and still count as one line
  lifts: 'data/courmayeur-lifts.json', // built by tools/build_lifts.mjs
  liftSource: 'Figures are from OpenSkiMap (© OpenStreetMap contributors), with years and builders filled from skiresort.info where known.',
  liftSearch: l => 'Courmayeur ' + l.name + (l.type === 'gondola' ? ' telecabina' : l.type === 'cable_car' ? ' funivia' : l.type === 'platter' ? ' skilift' : ' seggiovia'),
  map: {
    small: 'maps/courmayeur-small.jpg', sharp: 'maps/courmayeur.jpg',
    owner: 'Courmayeur Mont Blanc Funivie',
    official: 'https://www.courmayeurmontblanc.it/wp-content/uploads/2025/10/skirama_web_1.pdf',
    top: 0,
    focus: { x: 900, y: 640, span: 720 }, // on a phone, start on the ski area, from Plan Checrouit up to Col Checrouit and across to Zerotta
  },

  // Sectors. The map has none of its own: these group the pistes by where they are (set per piste number in
  // tools/build_courmayeur.mjs).
  areas: [
    { id: 'checrouit', name: 'Plan Checrouit & Maison Vieille', blurb: 'The hub at 1,704 m where the lifts from Courmayeur and Dolonne arrive. Gentle blues (6, 15, 17) around Maison Vieille, the Stadio Slalom, the snow park, and the two long reds back down to the valley, Dolonne (25) and Pista del Cervo (29).' },
    { id: 'col', name: 'Col Checrouit & Youla', blurb: 'The upper bowl above Col Checrouit, 2,256 m, and the Youla cable car to 2,624 m. Mostly reds (11 to 14, 18 to 21) with blacks 23 and 24 down the middle. Youla (21) is the highest piste.' },
    { id: 'valveny', name: 'Val Veny side', blurb: 'The far side of Mont Chétif, facing Mont Blanc: Dzeleuna, Zerotta and Peindent, and the gondola up from Val Veny to Pré de Pascal. Long easy blues (2, 9, 22), the black Diretta (8) down to Zerotta, and the best views of the trip.' },
  ],
  areaOf: l => l.area,
  text: {
    areas: 'Sectors', area: 'Sector', anyArea: 'Anywhere', allAreas: 'All sectors',
    areasTitle: 'The three sectors',
    areasIntro: 'Courmayeur’s slopes sit on one mountainside above the town, from Plan Checrouit at 1,704 m up to Youla at 2,624 m, and wrap round onto the Val Veny side, facing Mont Blanc. You reach them by lift from Courmayeur, Dolonne or Val Veny; Skyway Monte Bianco, up to Punta Helbronner, is a separate lift on the other side of the valley.',
    areasSource: 'The official piste map has no sectors: this grouping, by where each piste is, is this site’s own.',
    search: 'Find a piste, number or lift…',
  },

  tips: [
    ['Three ways up from the valley', 'The Courmayeur cable car leaves from the town, the Dolonne gondola from across the river; both arrive at Plan Checrouit. The Val Veny gondola, near Entrèves, goes up to Pré de Pascal on the other side.'],
    ['Where beginners should start', 'Campetto Prato (4) at Pré de Pascal, and the blues around Plan Checrouit and Maison Vieille: Chiecco (17) and Maison Vieille (15).'],
    ['Skiing back to town', 'Dolonne (25) and Pista del Cervo (29) run from Plan Checrouit down to the valley. Both are red; many people ride the lift down instead.'],
    ['The Val Veny side for the view', 'Pistes 2, 9 and 22 on the Val Veny side face Mont Blanc and the Brenva glacier across the valley. Go there in the morning for the sun.'],
    ['Off-piste starts at Arp', 'The Arp cable car, above Youla, reaches 2,755 m, but no marked pistes start there: only off-piste routes, unpatrolled. Go with a guide.'],
    ['Skyway is a separate lift', 'Skyway Monte Bianco, from Entrèves, climbs to Punta Helbronner at 3,466 m. It has its own ticket and serves the Vallée Blanche and other off-piste routes, not the pistes on this map.'],
    ['Blue here is the easiest rating', 'Italian maps have no green. Blue is easy, red is intermediate, black is difficult.'],
    ['Weather changes fast', 'Sun in town can be wind and cloud at Col Checrouit. Youla, Arp and Skyway are often the first lifts to close in wind.'],
  ],

  // Forecast spots: [base, summit]. elev is in meters.
  weather: {
    timezone: 'Europe/Rome',
    spots: [
      { name: 'Plan Checrouit', place: 'Top of the lifts from Courmayeur', lat: 45.7914, lon: 6.9478, elev: 1704 },
      { name: 'Summit', place: 'Youla', lat: 45.7732, lon: 6.9110, elev: 2624 },
    ],
    windNote: 'Youla, Arp and Skyway Monte Bianco may be on wind hold.',
  },

  videoSearch: r => 'Courmayeur pista ' + r.name.replace(/^\d+[ab]? |^Piste /, ''), // what to look up on YouTube for a piste
  sharePath: slug => 'courmayeur/#run/' + slug,
};
