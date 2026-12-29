// How long .github/workflows/status.yml should wait before starting its next run.
// Prints the number of seconds, or "stop" when the chain should end (June to October in Breckenridge).
//   node tools/status_wait.mjs                          (as of now)
//   node tools/status_wait.mjs 2026-12-29T19:00:00Z     (as of then)
const TZ = 'America/Denver';
const DAY_START = 5, DAY_END = 17; // checking hours in Breckenridge: 5am up to 5pm
const DAY_WAIT = 240; // a run takes about 40 seconds, so this gives about one every 5 minutes
const MIN_WAIT = 60, MAX_WAIT = 5 * 3600; // GitHub ends a job after 6 hours

const clock = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, hourCycle: 'h23',
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
});
// What a clock in Breckenridge reads at that moment
const wall = ms => Object.fromEntries(clock.formatToParts(ms).map(p => [p.type, Number(p.value)]));
// How far that clock is from UTC at that moment, in milliseconds (negative: behind)
function offset(ms) {
  const w = wall(ms);
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - Math.floor(ms / 1000) * 1000;
}

function secondsToWait(now) {
  const w = wall(now);
  if (w.month >= 6 && w.month <= 10) return 'stop';
  if (w.hour >= DAY_START && w.hour < DAY_END) return DAY_WAIT;
  // The next 5am there, as if its clock were UTC, then corrected. Twice, because the first correction
  // can land on the other side of a daylight saving change.
  const asUtc = Date.UTC(w.year, w.month - 1, w.day + (w.hour >= DAY_END ? 1 : 0), DAY_START);
  const next = asUtc - offset(asUtc - offset(asUtc));
  return Math.min(MAX_WAIT, Math.max(MIN_WAIT, Math.ceil((next - now) / 1000)));
}

const now = process.argv[2] ? Date.parse(process.argv[2]) : Date.now();
if (Number.isNaN(now)) {
  console.error(`Not a time: ${process.argv[2]}`);
  process.exit(1);
}
console.log(secondsToWait(now));
