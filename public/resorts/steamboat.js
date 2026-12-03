// Steamboat, Colorado: everything about this resort that the shared app (app.js) needs to know.
window.RESORT = {
  id: 'steamboat',
  name: 'Steamboat',
  title: 'Steamboat Trail Explorer',
  eyebrow: 'Steamboat Springs, Colorado · 6 areas',
  lead: 'Plan your days on the mountain. Tap any run on the trail map to see how long and steep it is, get run ideas for your level, and watch videos before you go.',
  features: [
    ['Tap any run or lift', 'Length, vertical drop, steepness and an elevation profile for runs; type, ride and terrain for lifts.'],
    ['Runs for your level', 'Tell it how you ski and get suggestions, or highlight every green, blue or black.'],
    ['See it before you ski it', 'One tap to YouTube videos of any run.'],
  ],
  disclaimer: 'Unofficial planning tool, not affiliated with Steamboat Ski & Resort. Trail map © Steamboat Ski & Resort. Run data © OpenStreetMap contributors via OpenSkiMap. Always check conditions and the official map on the mountain.',

  units: 'imperial', // feet and miles by default; visitors can switch
  scheme: 'na', // North American ratings: green circle, blue square, black diamonds

  data: 'data/steamboat.json', // built by tools/build_steamboat.mjs
  lifts: 'data/steamboat-lifts.json', // built by tools/build_lifts.mjs
  liftSource: 'Figures are from OpenSkiMap (© OpenStreetMap contributors).',
  map: {
    small: 'maps/steamboat-small.jpg', sharp: 'maps/steamboat.jpg',
    owner: 'Steamboat Ski & Resort',
    official: 'https://www.steamboat.com/-/media/steamboat/maps/winter-26-27/winter-trail-map-final-2026-2027.jpg?rev=d80d7c6177a1402285dc75637d45fa12', officialText: 'official map',
    top: 0,
    focus: { x: 640, y: 400, span: 520 }, // on a phone, start on the middle of the mountain: Thunderhead up to Storm Peak
  },

  // Areas of the mountain. The map has none of its own: these go by where a run's name is printed
  // (tools/build_steamboat.mjs), so a run near a boundary can land on the wrong side of it.
  areas: [
    { id: 'base', name: 'Base & Christie Peak', blurb: 'The lower mountain above the base: green and blue runs off the Christie Peak Express, the terrain parks in Bashor Bowl, and the Greenhorn Ranch learning area.' },
    { id: 'thunderhead', name: 'Thunderhead', blurb: 'The middle of the mountain, at the top of the Steamboat Gondola. Blue and black runs down its front, and Why Not, the long green road back to the base.' },
    { id: 'storm', name: 'Storm Peak', blurb: 'The high ground in the middle of the map, off Storm Peak Express, Four Points, Bar-UE and Burgess Creek. Long blue cruisers, steep bump runs and tree skiing, with the chutes of Mount Werner above.' },
    { id: 'sunshine', name: 'Sunshine Peak & Priest Creek', blurb: 'The right side of the map, off the Sunshine, Sundown and Elkhead chairs and the top of the Wild Blue Gondola. Wide, easy runs on Sunshine Peak, and the aspen glades between the Priest Creek runs.' },
    { id: 'pioneer', name: 'Pioneer Ridge & Mahogany Ridge', blurb: 'The left side of the map, off Pony Express and Mahogany Ridge Express. Advanced and expert terrain, much of it in the trees, and usually the quietest part of the mountain.' },
    { id: 'morningside', name: 'Morningside Park', blurb: 'The back of the mountain, drawn in the small picture at the top left of the map. Short open runs off the Morningside chair, which also brings you back to the top of Storm Peak.' },
  ],
  areaOf: l => l.area,
  text: {
    areas: 'Areas', area: 'Area', anyArea: 'Anywhere', allAreas: 'All areas',
    areasTitle: 'The mountain, area by area',
    areasIntro: 'Steamboat is one long mountain rising from the base to Thunderhead, then on to Storm Peak and Sunshine Peak, with Pioneer Ridge to the left of the map and Morningside Park over the back.',
    areasSource: 'The official map has no named areas: this grouping, by where each run’s name is printed, is this site’s own and is approximate.',
    search: 'Find a run or lift…',
  },

  tips: [
    ['Two gondolas leave the base', 'The Steamboat Gondola goes to Thunderhead, the mid-mountain hub. The Wild Blue Gondola goes to the top of Sunshine Peak, with a stop at Greenhorn Ranch.'],
    ['Where beginners should start', 'Greenhorn Ranch, the learning area at the first stop of the Wild Blue Gondola, has its own chair and carpets. The next step is the green runs off the Christie Peak Express.'],
    ['The easy way down', 'Why Not is a green road that winds from the top of the Steamboat Gondola all the way to the base. It is long and flat in places, so keep your speed up.'],
    ['Come for the trees', 'Steamboat is known for skiing among widely spaced aspens. Shadows and Closets, off the Sundown Express, are the famous ones. Don’t ski the trees alone.'],
    ['Blue squares with a black diamond', 'The map marks its harder blue runs with a black diamond inside the blue square. This site rates runs as OpenSkiMap does, where most of those are plain blue: expect them to be a step up.'],
    ['Morningside Park has one way out', 'The runs on the back of Storm Peak all end at the Morningside chair. It is the only lift back, so head over well before the lifts close.'],
    ['Take it easy on the altitude', 'The base is at about 6,900 ft and the top above 10,500 ft. That is lower than most Colorado resorts, but still high: drink lots of water on day one.'],
    ['Weather changes fast', 'Sun at the base can be wind and flat light up top. Bring goggles for low light and an extra layer for the high lifts.'],
  ],

  // Forecast spots: [base, summit]. elev is in meters.
  weather: {
    timezone: 'America/Denver',
    spots: [
      { name: 'Base', place: 'Bottom of the gondola', lat: 40.4571, lon: -106.8034, elev: 2105 },
      { name: 'Summit', place: 'Top of Storm Peak', lat: 40.4523, lon: -106.7498, elev: 3163 },
    ],
    windNote: 'Upper lifts like Storm Peak Express, Morningside and the top of the Wild Blue Gondola may be on wind hold.',
    // Snow measured on the ground at the nearest SNOTEL station at a similar height (USDA NRCS, wcc.nrcs.usda.gov).
    // utcOffset is the clock the station reports in (Pacific Standard all year). elev is in meters.
    station: {
      id: '709:CO:SNTL', name: 'Rabbit Ears', label: 'SNOTEL 709', elev: 2862.1, utcOffset: -8,
      where: 'on Rabbit Ears Pass, about 6 miles south of the ski area', // about the height of Thunderhead
      page: 'https://wcc.sc.egov.usda.gov/nwcc/site?sitenum=709',
      season: 'https://nwcc-apps.sc.egov.usda.gov/awdb/site-plots/Proj/WTEQ/CO/Rabbit%20Ears',
      graph: 'https://www.wcc.nrcs.usda.gov/ftpref/support/states/CO/products/#state=co&element=wteq&stationBasin=709:CO:SNTL',
    },
  },

  videoSearch: r => 'steamboat ski resort ' + r.name, // what to look up on YouTube for a run
  sharePath: slug => 'steamboat/#run/' + slug,
};
