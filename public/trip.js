// The trip this site counts down to. The one place it is written down: every resort page loads this file
// before the shared app (app.js), and tools/build_trip.mjs reads it to know which dates to look up in past winters.
// A resort listed under `resorts` gets a "My trip" button, card and panel; the others show nothing.
// After the last day the app hides all of it by itself. For a new trip, change the dates here and
// rebuild the history (see "Where the trip odds come from" in the README).
window.TRIP = {
  destination: 'breck', // where we're actually going; the other resorts show "the same trip here"
  resorts: [ // id as in public/resorts/<id>.js, and what to call each one in the panel
    { id: 'breck', name: 'Breckenridge', short: 'Breck' },
    { id: 'copper', name: 'Copper Mountain', short: 'Copper' },
    { id: 'steamboat', name: 'Steamboat', short: 'Steamboat' },
  ],
  days: [ // in order, one per day away
    { date: '2027-02-16', kind: 'travel' },
    { date: '2027-02-17', kind: 'ski' },
    { date: '2027-02-18', kind: 'ski' },
    { date: '2027-02-19', kind: 'ski' },
    { date: '2027-02-20', kind: 'travel' },
  ],
  winters: 30, // how many past winters to look back over: the 30 before the trip (1997 to 2026)
  data: id => `data/${id}-trip.json`, // what those dates were like in each of them, built by tools/build_trip.mjs
};
