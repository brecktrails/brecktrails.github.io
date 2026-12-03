// Copper Mountain, Colorado: everything about this resort that the shared app (app.js) needs to know.
// Copper publishes three trail maps: the main one, and close-ups of the two bowls behind and beside the
// front of the mountain. The app shows all three (`maps`), and search, lists and suggestions cover them all.
window.RESORT = {
  id: 'copper',
  name: 'Copper Mountain',
  title: 'Copper Trail Explorer',
  eyebrow: 'Copper Mountain, Colorado · 3 maps',
  lead: 'Plan your days on the mountain. Pick a map, then tap any run to see how long and steep it is, get run ideas for your level, and watch videos before you go.',
  features: [
    ['Tap any run or lift', 'Length, vertical drop, steepness and an elevation profile for runs; type, ride and terrain for lifts.'],
    ['One search across all three maps', 'Find a run from any map and it opens on the map that shows it.'],
    ['See it before you ski it', 'One tap to YouTube videos of any run.'],
  ],
  disclaimer: 'Unofficial planning tool, not affiliated with Copper Mountain Resort. Trail maps © Copper Mountain Resort. Run data © OpenStreetMap contributors via OpenSkiMap. Always check conditions and the official map on the mountain.',

  units: 'imperial', // feet and miles by default; visitors can switch
  scheme: 'na', // North American ratings: green circle, blue square, black diamonds

  data: 'data/copper.json', // built by tools/build_copper.mjs
  lifts: 'data/copper-lifts.json', // built by tools/build_lifts.mjs
  liftSource: 'Figures are from OpenSkiMap (© OpenStreetMap contributors).',
  // The three maps, in the order of the buttons. small and sharp: the picture, quick and full size.
  // focus: on a phone, start centered here with this much height showing (in the map's own coordinates).
  maps: [
    { id: 'front', name: 'Frontside', short: 'Frontside', blurb: 'The main map: the three villages and everything above them',
      small: 'maps/copper-front-small.jpg', sharp: 'maps/copper-front.jpg',
      official: 'https://cms.coppercolorado.com/sites/default/files/2026-11/FY27_Maps_Web_MainTrailMap.pdf',
      focus: { x: 560, y: 600, span: 620 } },
    { id: 'bowl', name: 'Copper Bowl', short: 'Copper Bowl', blurb: 'The back of the mountain, and Tucker Mountain across from it',
      small: 'maps/copper-bowl-small.jpg', sharp: 'maps/copper-bowl.jpg',
      official: 'https://cms.coppercolorado.com/sites/default/files/2024-10/FY25_Copper_Bowl.pdf',
      focus: { x: 343, y: 320, span: 520 } },
    { id: 'spaulding', name: 'Spaulding Bowl', short: 'Spaulding', blurb: 'The steep bowl on the east side, above the Resolution lift',
      small: 'maps/copper-spaulding-small.jpg', sharp: 'maps/copper-spaulding.jpg',
      official: 'https://cms.coppercolorado.com/sites/default/files/2024-10/FY25_Spaulding.pdf',
      focus: { x: 290, y: 260, span: 460 } },
  ],
  map: {
    owner: 'Copper Mountain Resort',
    official: 'https://www.coppercolorado.com/the-mountain/trail-area-maps/winter-trail-map/', officialText: 'official maps',
  },

  // Areas of the mountain. The map has none of its own: the front side is split by where a run's name sits
  // on the main map, and a run printed on one of the close-up maps belongs to that bowl (tools/build_copper.mjs).
  areas: [
    { id: 'east', name: 'East side', blurb: 'Above East Village, off Super Bee and Alpine. The steepest part of the front side: long black runs and bumps, with a few blues.' },
    { id: 'center', name: 'Center', blurb: 'Above Center Village, off American Eagle and Excelerator. Mostly blue cruisers, with greens lower down and black runs up high.' },
    { id: 'west', name: 'West side', blurb: 'Above West Village, off American Flyer, Timberline Express, Woodward Express, Kokomo Express and Lumberjack. The gentlest part of the mountain: long greens and easy blues.' },
    { id: 'union', name: 'Union Peak', blurb: 'The high ground on the west of the upper mountain, off Rendezvous, Sierra and the Celebrity Ridge platter. Open slopes above treeline and the glades of Union Bowl.' },
    { id: 'spaulding', name: 'Spaulding & Resolution Bowls', blurb: 'The steep bowls on the east of the upper mountain, shown on the Spaulding Bowl map. Chutes and cornices from the Storm King T-bar, with the Resolution lift at the bottom to bring you back.' },
    { id: 'bowl', name: 'Copper Bowl & Tucker Mountain', blurb: 'The back of the mountain, shown on the Copper Bowl map. Open advanced and expert terrain off the Blackjack and Mountain Chief lifts, and the steeps of Tucker Mountain off Three Bears.' },
  ],
  areaOf: l => l.area,
  text: {
    areas: 'Areas', area: 'Area', anyArea: 'Anywhere', allAreas: 'All areas',
    areasTitle: 'The mountain, area by area',
    areasIntro: 'Copper’s front side gets steeper from west to east: beginners above West Village, intermediates above Center Village, experts above East Village. Above treeline are three bowls, two of them with a close-up map of their own.',
    areasSource: 'The official maps have no named areas: this grouping, by where each run is printed, is this site’s own and is approximate.',
    search: 'Find a run or lift…',
  },

  tips: [
    ['Take it easy on the altitude', 'The villages are at about 9,700 ft and the lifts go above 12,000 ft. Drink lots of water, go easy on day one, and expect to get winded faster than usual.'],
    ['The mountain sorts itself by difficulty', 'Easier terrain is to the west, harder to the east. Start from West Village for greens, Center Village for blues, and East Village for black runs.'],
    ['Where beginners should start', 'West Village. The Kokomo Express and Lumberjack lifts serve long, gentle green runs away from faster traffic.'],
    ['Three maps, one mountain', 'Copper Bowl and Spaulding Bowl are only sketched on the main map, where a box says “see inset”. Tap that box, or use the buttons at the top of the map, to open the close-up.'],
    ['Getting into Copper Bowl and back', 'Copper Bowl is the far side of the ridge at the top of the Rendezvous, Sierra and Storm King lifts. The Blackjack and Mountain Chief chairs bring you back up to the front side. Leave time for the ride out.'],
    ['The bowls are serious terrain', 'Spaulding Bowl, Copper Bowl and Tucker Mountain are advanced and expert only, above treeline, and often windy. They open late in the season and close for weather, so check what’s open.'],
    ['Respect slow zones', 'Areas near the villages and where runs merge are marked slow zones. Patrol enforces them.'],
    ['Weather changes fast', 'Sun in the village can be a whiteout up top. Bring goggles for low light and an extra layer for the high lifts.'],
  ],

  // Forecast spots: [base, summit]. elev is in meters.
  weather: {
    timezone: 'America/Denver',
    spots: [
      { name: 'Base', place: 'Center Village', lat: 39.4996, lon: -106.1558, elev: 2973 },
      { name: 'Summit', place: 'Top of Storm King', lat: 39.4718, lon: -106.1569, elev: 3753 },
    ],
    windNote: 'Upper lifts like Storm King, Rendezvous and Three Bears may be on wind hold.',
    // Snow measured on the ground at the nearest SNOTEL station (USDA NRCS, wcc.nrcs.usda.gov).
    // utcOffset is the clock the station reports in (Pacific Standard all year). elev is in meters.
    station: {
      id: '415:CO:SNTL', name: 'Copper Mountain', label: 'SNOTEL 415', elev: 3200.4, utcOffset: -8,
      where: 'on the west side of Copper’s own slopes', // about a mile from Center Village
      page: 'https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=415',
      season: 'https://nwcc-apps.sc.egov.usda.gov/awdb/site-plots/Proj/WTEQ/CO/Copper%20Mountain',
      graph: 'https://www.wcc.nrcs.usda.gov/ftpref/support/states/CO/products/#state=co&element=wteq&stationBasin=415:CO:SNTL',
    },
  },

  videoSearch: r => 'copper mountain ' + r.name, // what to look up on YouTube for a run
  sharePath: slug => 'copper/#run/' + slug,
};
