// Mt. Rose, Nevada: everything about this resort that the shared app (app.js) needs to know.
// Mt. Rose publishes two trail maps: the Main Lodge side, and Slide Bowl above Winters Creek Lodge. The app
// shows both (`maps`), and search, lists and suggestions cover them both.
window.RESORT = {
  id: 'rose',
  name: 'Mt. Rose',
  title: 'Mt. Rose Trail Explorer',
  eyebrow: 'Mt. Rose Ski Tahoe, Nevada · 2 maps',
  lead: 'Plan your days on the mountain. Pick a map, then tap any run to see how long and steep it is, get run ideas for your level, and watch videos before you go.',
  features: [
    ['Tap any run or lift', 'Length, vertical drop, steepness and an elevation profile for runs; type, ride and terrain for lifts.'],
    ['One search across both maps', 'Find a run from any map and it opens on the map that shows it.'],
    ['See it before you ski it', 'One tap to YouTube videos of any run.'],
  ],
  disclaimer: 'Unofficial planning tool, not affiliated with Mt. Rose Ski Tahoe. Trail maps © Mt. Rose Ski Tahoe. Run data © OpenStreetMap contributors via OpenSkiMap. Always check conditions and the official map on the mountain.',

  units: 'imperial', // feet and miles by default; visitors can switch
  scheme: 'na', // North American ratings: green circle, blue square, black diamonds

  data: 'data/rose.json', // built by tools/build_rose.mjs
  lifts: 'data/rose-lifts.json', // built by tools/build_lifts.mjs
  liftSource: 'Figures are from OpenSkiMap (© OpenStreetMap contributors).',
  // The two maps, in the order of the buttons. small and sharp: the picture, quick and full size.
  // focus: on a phone, start centered here with this much height showing (in the map's own coordinates).
  maps: [
    { id: 'front', name: 'Main Lodge side', short: 'Main Lodge', blurb: 'The front of the mountain: the Main Lodge, the beginner area and the Chutes',
      small: 'maps/rose-front-small.jpg', sharp: 'maps/rose-front.jpg',
      official: 'https://skirose.com/wp-content/uploads/2025/08/MtROSE-frontside-1.jpg',
      focus: { x: 650, y: 260, span: 400 } },
    { id: 'slide', name: 'Slide Bowl', short: 'Slide Bowl', blurb: 'The Winters Creek Lodge side, and the Chutes seen from across',
      small: 'maps/rose-slide-small.jpg', sharp: 'maps/rose-slide.jpg',
      official: 'https://skirose.com/wp-content/uploads/2025/06/Slide2019.jpg',
      focus: { x: 420, y: 210, span: 380 } },
  ],
  map: {
    owner: 'Mt. Rose Ski Tahoe',
    official: 'https://skirose.com/trail-maps/', officialText: 'official maps',
  },

  // Areas of the mountain. The maps name only the Chutes and Slide Bowl: the rest of the grouping is this
  // site's own, and each run's area is written with its place on the map (tools/rose_labels.json).
  areas: [
    { id: 'beginner', name: 'Beginner area', blurb: 'Beside and above the Main Lodge, off the Wizard and Galena chairs. Nearly all green, with Ponderosa as a first blue.' },
    { id: 'lakeview', name: 'Lakeview', blurb: 'The right side of the front map, off Lakeview Express. Wide blues such as Ramsey’s and Kit Carson Bowl, short blacks between them, and the long green runs round the edge.' },
    { id: 'northwest', name: 'Northwest', blurb: 'The middle of the front map, under Northwest Express. Mostly black runs back to the Main Lodge, with blue ways down from the top.' },
    { id: 'chutes', name: 'The Chutes', blurb: 'The steep north face between the two lodges: black and double black, entered through gates that open only when conditions allow. Chuter brings you out at the bottom.' },
    { id: 'slide', name: 'Slide Bowl', blurb: 'The Winters Creek Lodge side, off Zephyr Express. Long blues, open blacks and glades, with no beginner terrain.' },
  ],
  areaOf: l => l.area,
  text: {
    areas: 'Areas', area: 'Area', anyArea: 'Anywhere', allAreas: 'All areas',
    areasTitle: 'The mountain, area by area',
    areasIntro: 'Mt. Rose has two sides that meet at the top: the Main Lodge side in front, and Slide Bowl above Winters Creek Lodge. The Chutes drop between them.',
    areasSource: 'The official maps name only the Chutes and Slide Bowl as areas: the rest of this grouping is this site’s own and is approximate.',
    search: 'Find a run or lift…',
  },

  tips: [
    ['Two lodges, two sides', 'The Main Lodge has rentals, lessons and all the beginner terrain. Winters Creek Lodge, on the Slide Bowl side, has none of those: start there only if you have your gear and ski blue runs or harder.'],
    ['Where beginners should start', 'At the Main Lodge: the Magic carpet first, then the Wizard chair, then Galena.'],
    ['The Chutes have gates', 'You can only enter the Chutes through a gate that is open. If there is a chain and a “CLOSED” sign across it, keep out. Signs at the bottom of the two summit lifts show which gates are open.'],
    ['The Chutes are expert terrain', 'The resort gives pitches of up to 55 degrees. Look at them from the lift first, and don’t ski them alone.'],
    ['Coming out of the Chutes', 'The runs end at the Chuter chair, which comes up on the Winters Creek Lodge side. Take Zephyr Express from there to get back to the top.'],
    ['Getting from side to side', 'Both summit lifts end near the same ridge. Main Lodge Return leads from the top of Zephyr Express to the front; Silver Dollar and Mine Train lead into Slide Bowl.'],
    ['The Slide Bowl map is older', 'It dates from 2019 and prints earlier lift names: Blazing Zephyr 6 is now Zephyr Express, and Northwest Magnum 6 is Northwest Express.'],
    ['It starts high', 'The Main Lodge is at about 8,260 ft, so expect to get winded faster than usual. Drink lots of water, and bring a layer for the wind on the ridge.'],
  ],

  // Forecast spots: [base, summit]. elev is in meters.
  weather: {
    timezone: 'America/Los_Angeles',
    spots: [
      { name: 'Base', place: 'Main Lodge', lat: 39.3267, lon: -119.8851, elev: 2507 },
      { name: 'Summit', place: 'Top of Zephyr Express', lat: 39.3140, lon: -119.8830, elev: 2916 },
    ],
    windNote: 'The lifts to the ridge, Northwest Express, Zephyr Express and Lakeview Express, may be on wind hold.',
    // Snow measured on the ground at the nearest SNOTEL station (USDA NRCS, wcc.nrcs.usda.gov).
    // utcOffset is the clock the station reports in (Pacific Standard all year). elev is in meters.
    station: {
      id: '652:NV:SNTL', name: 'Mt Rose Ski Area', label: 'SNOTEL 652', elev: 2685.3, utcOffset: -8,
      where: 'on the resort’s own slopes, near the top of the Galena chair',
      page: 'https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=652',
      season: 'https://nwcc-apps.sc.egov.usda.gov/awdb/site-plots/Proj/WTEQ/NV/Mt%20Rose%20Ski%20Area',
      graph: 'https://www.wcc.nrcs.usda.gov/ftpref/support/states/NV/products/#state=nv&element=wteq&stationBasin=652:NV:SNTL',
    },
  },

  videoSearch: r => 'mt rose ski tahoe ' + r.name, // what to look up on YouTube for a run
  sharePath: slug => 'rose/#run/' + slug,
};
