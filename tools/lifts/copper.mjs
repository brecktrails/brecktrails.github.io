// Copper Mountain lifts, for tools/build_lifts.mjs. Copper has three maps (the main one, and close-ups of
// Copper Bowl and of Spaulding Bowl), and a lift can be drawn on more than one. Its maps draw lift lines and
// the red name plates on them as shapes with no text a program can read, so every lift is placed by hand:
//   drawn  for each map the lift is on: `line`, the lift's line from the bottom station to the top, and
//          `plate`, the middle line of its red name plate from one end to the other. Both in PDF points of
//          that map's PDF, read off tools/out/copper_check_<map>.jpg (written by tools/build_copper.mjs).
//          A lift that only shows its name plate at the edge of a map has no line there.
//   osm    the lift's name on OpenSkiMap, where its type, seats, capacity, ride time and elevations come from
//   area   the sector, as in public/resorts/copper.js
//   detachable  true for the high-speed lifts (OpenSkiMap records it for only one of them)
//   reach, notFrom  see "Runs from the top" in the tool
//   blurb  a sentence or two for someone who hasn't skied here
// Left out, as at the other resorts: the beginner carpets and the short Gem surface lift.
// No years or builders: tools/lifts/reference.mjs has none for Copper yet.
export default {
  data: 'public/data/copper.json',
  runsBulk: 'copper_runs.json', // run lines saved by tools/build_copper.mjs
  box: [-106.21, -106.125, 39.44, 39.515], // west, east, south, north
  // unit: PDF points to the app's coordinates (as in tools/build_copper.mjs). plateH: the width of a name plate.
  maps: { front: { unit: 1, plateH: 7.7 }, bowl: { unit: 1 / 3, plateH: 33 }, spaulding: { unit: 1, plateH: 11.5 } },

  lifts: [
    { name: 'American Eagle', osm: ['American Eagle'], area: 'center', detachable: true,
      drawn: { front: { line: [[530.8, 853.2], [501.5, 543.8]], plate: [[509.0, 651.2], [520.1, 708.4]] } },
      blurb: 'The main lift out of Center Village: chairs and gondola cabins on the same cable, so you can ride up with your skis on or step into a cabin. It tops out mid-mountain, where Excelerator carries on to the top.' },
    { name: 'American Flyer', osm: ['American Flyer'], area: 'west', detachable: true,
      drawn: { front: { line: [[565.0, 853.4], [712.6, 425.1]], plate: [[603.2, 734.9], [626.9, 681.7]] } },
      blurb: 'A long high-speed chair with weather covers, from Center Village up and across to the intermediate terrain on the west side of the mountain. From the top, Rendezvous goes on to Union Peak.' },
    { name: 'Super Bee', osm: ['Super Bee'], area: 'east', detachable: true,
      drawn: { front: { line: [[334.3, 842.4], [385.7, 427.5]], plate: [[355.9, 690.8], [354.8, 653.6]] }, spaulding: { plate: [[310.1, 111.6], [364.8, 118.1]] } },
      blurb: 'The fast way up from East Village: one long ride to the top of the front side, with the steeper, mostly advanced runs of the east side below it.' },
    { name: 'Excelerator', osm: ['Excelerator'], area: 'center', detachable: true,
      drawn: { front: { line: [[476.9, 548.0], [403.3, 426.2]], plate: [[424.6, 456.1], [444.4, 499.5]] }, spaulding: { plate: [[227.5, 89.9], [297.3, 96.9]] } },
      blurb: 'A high-speed chair on the upper mountain, from the top of American Eagle to the top of the front side. Laps here stay high, and it leads to the Storm King T-bar.' },
    { name: 'Storm King', osm: ['Storm King'], area: 'spaulding',
      drawn: { front: { line: [[489.2, 449.3], [483.9, 334.9]], plate: [[488.4, 371.4], [484.7, 412.8]] }, spaulding: { plate: [[19.4, 52.3], [79.6, 45.7]] } },
      blurb: 'A T-bar above treeline to the top of Copper Peak. It opens the rim of Spaulding Bowl on one side and the way into Copper Bowl on the other. Expect it to close in high wind.' },
    { name: 'Resolution', osm: ['Resolution'], area: 'spaulding', detachable: false,
      drawn: { front: { line: [[124.0, 598.5], [367.9, 437.0]], plate: [[186.6, 549.2], [223.9, 528.1]] }, spaulding: { line: [[533.7, 475.1], [311.6, 147.7]], plate: [[406.1, 280.2], [436.8, 340.2]] } },
      blurb: 'A slow chair on the far east side that brings you back up from Spaulding Bowl and Resolution Bowl. Everything under it is advanced: bumps, glades and steep pitches.' },
    { name: 'Alpine', osm: ['Alpine'], area: 'east', detachable: false,
      drawn: { front: { line: [[201.6, 767.4], [346.1, 539.2]], plate: [[294.7, 626.4], [302.9, 601.6]] } },
      blurb: 'An old, slow two-seat chair out of East Village, serving the black runs on the far east edge of the front side. Quiet, and a long ride.' },
    { name: 'Pitchfork', osm: ['Pitchfork'], area: 'center', detachable: false,
      drawn: { front: { line: [[418.6, 860.7], [432.1, 819.7]], plate: [[422.4, 842.9], [433.5, 819.7]] } },
      blurb: 'A very short two-seat chair beside Center Village, for first turns on a gentle slope.' },
    { name: 'Timberline Express', osm: ['Timberline Express'], area: 'west', detachable: true,
      drawn: { front: { line: [[847.6, 668.3], [775.5, 444.0]], plate: [[805.8, 547.3], [832.7, 612.3]] } },
      blurb: 'A high-speed chair on the west side, lapping wide intermediate cruisers. A good base for a morning of blues.' },
    { name: 'Woodward Express', osm: ['Woodward Express'], area: 'west', detachable: true,
      drawn: { front: { line: [[694.8, 858.8], [706.2, 596.5]], plate: [[702.1, 753.5], [699.8, 680.3]] } },
      blurb: 'The high-speed chair out of West Village. It serves easy green runs and the terrain parks, and connects to Timberline Express and the rest of the west side.' },
    { name: 'Kokomo Express', osm: ['Kokomo Express'], area: 'west', detachable: true,
      drawn: { front: { line: [[723.8, 858.5], [900.4, 787.1]], plate: [[738.1, 854.6], [792.4, 827.5]] } },
      blurb: 'A high-speed chair from West Village to the beginner area on the lower west side: the place to start after the carpets.' },
    { name: 'Lumberjack', osm: ['Lumberjack'], area: 'west', detachable: false,
      drawn: { front: { line: [[933.0, 812.9], [1002.4, 610.9]], plate: [[956.0, 754.6], [965.8, 709.9]] } },
      blurb: 'A slow chair on the far west edge with long, gentle green runs through the trees. Usually the quietest beginner terrain at Copper.' },
    { name: 'Rendezvous', osm: ['Rendezvous'], area: 'union', detachable: false,
      drawn: { front: { line: [[631.4, 466.2], [608.7, 337.7]], plate: [[617.3, 371.2], [620.0, 416.6]] }, bowl: { line: [[1803.9, 1129.4], [2078.1, 1261.7]], plate: [[1863.3, 1167.3], [2040.1, 1234.1]] } },
      blurb: 'From the top of American Flyer to Union Peak, above treeline. Open, gentle-to-intermediate slopes on the way back down, and the usual way over to Copper Bowl.' },
    { name: 'Sierra', osm: ['Sierra'], area: 'union', detachable: false,
      drawn: { front: { line: [[646.5, 460.5], [752.9, 308.6]], plate: [[700.1, 389.6], [709.6, 365.2]] }, bowl: { line: [[1821.3, 569.5], [2101.2, 680.5]], plate: [[1933.0, 605.9], [2026.7, 660.2]] } },
      blurb: 'A chair up the west shoulder of Union Peak, for the advanced open slopes and glades of Union Bowl. From the top you can drop into Copper Bowl.' },
    { name: 'Celebrity Ridge', osm: ['Celebrity Ridge'], area: 'union',
      drawn: { front: { line: [[781.7, 279.1], [798.4, 308.7]], plate: [[788.3, 285.7], [839.4, 281.5]] }, bowl: { line: [[1762.1, 514.2], [1993.7, 575.6]], plate: [[[1882.9, 477.4], [2030.6, 491.5]], [[1882.9, 489.9], [1972.3, 514.5]]] } },
      blurb: 'A short platter lift along the ridge at the top of Sierra. It saves the walk to the far end of Union Bowl and the western entrances to Copper Bowl.' },
    { name: 'Mountain Chief', osm: ['Mountain Chief'], area: 'bowl', detachable: false,
      drawn: { front: { line: [[763.0, 276.0], [776.9, 272.5]], plate: [[721.0, 265.4], [773.7, 261.1]] }, bowl: { line: [[1210.8, 976.9], [1747.6, 570.2]], plate: [[1382.9, 831.8], [1607.0, 690.1]] } },
      blurb: 'One of the two chairs out of Copper Bowl, on the back of the mountain. It brings you up to the Union Peak side, at the top of Sierra.' },
    { name: 'Blackjack', osm: ['Blackjack'], area: 'bowl', detachable: false,
      drawn: { front: { plate: [[589.4, 323.0], [628.3, 318.0]] }, bowl: { line: [[876.3, 1546.6], [1751.2, 1084.7]], plate: [[1338.2, 1309.1], [1489.5, 1209.7]] } },
      blurb: 'One of the two chairs out of Copper Bowl. It comes up near the top of Rendezvous, on the saddle between Union Peak and Copper Peak, so you can lap the bowl or head back to the front side.' },
    { name: 'Three Bears', osm: ['Three Bears'], area: 'bowl', detachable: false,
      drawn: { front: { line: [[500.3, 314.0], [607.6, 208.2]], plate: [[553.7, 258.6], [590.8, 229.5]] }, bowl: { line: [[837.5, 1596.4], [547.0, 551.9]], plate: [[689.4, 1029.1], [729.0, 1237.4]] } },
      blurb: 'A chair from the floor of Copper Bowl up Tucker Mountain, the high peak across from the back of the resort. Everything off it is steep, above-treeline expert terrain.' },
  ],
};
