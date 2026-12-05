import { aggregate, collectMatchedRuns, compare, interpolate } from "./evaluate_existing_runs.mjs";
import { replayFixTimeKalman } from "./lib/speed_filters.mjs";
import { replayCurrentEkf } from "./lib/replay_current_ekf.mjs";

const useCurrent = process.argv.includes("--current-ekf");
const roots = process.argv.slice(2).filter(arg => arg !== "--current-ekf");
if (!roots.length) throw new Error("Usage: node scripts/compare_fix_time_speed.mjs [--current-ekf] DATA_DIR [...]");
const replay = useCurrent ? replayCurrentEkf : replayFixTimeKalman;
const { matched } = collectMatchedRuns(roots);
const results = [];
for (const item of matched) {
  const { samples, date } = item.run;
  const arrival = replay(samples, { alignFixTime: false });
  const fixTime = replay(samples);
  const updates = fixTime.at(-1)?.fixTimeUpdates ?? 0;
  if (updates < 2) continue;
  const common = samples.flatMap((s, i) => [s.appSpeedKmh, arrival[i].replaySpeedKmh, fixTime[i].replaySpeedKmh].every(Number.isFinite)
    ? [{ ...s, arrivalSpeedKmh: arrival[i].replaySpeedKmh, fixTimeSpeedKmh: fixTime[i].replaySpeedKmh }] : []);
  const score = data => ["appSpeedKmh", "arrivalSpeedKmh", "fixTimeSpeedKmh"]
    .map(key => compare(data, item.track.points, 0, key));
  const metrics = score(common);
  const low = score(common.filter(s => {
    const reference = interpolate(item.track.points, s.t);
    return Number.isFinite(reference) && reference <= 5;
  }));
  if (metrics.every(Boolean)) results.push({ date, metrics, low });
}
function summarize(rows) {
  return { segments: rows.length, ...Object.fromEntries(["recordedApp", "arrival", "fixTime"].map((key, i) => {
    const { count, rmse } = aggregate(rows.map(r => r.metrics[i]));
    return [key, { count, rmseKmh: rmse }];
  })) };
}
const days = [...new Set(results.map(r => r.date))].sort();
console.log(JSON.stringify({
  model: useCurrent ? "on-device MotionEkf using exported IMU channels" : "two-state speed and bias model",
  note: "Recorded app has live raw inputs and state transitions not reproduced by the replay. Arrival vs fix time isolates observation scheduling; no fitted clock offset.",
  total: summarize(results),
  referenceAtMost5Kmh: summarize(results.filter(r => r.low.every(Boolean)).map(r => ({ ...r, metrics: r.low }))),
  byDay: days.map(date => ({ date, ...summarize(results.filter(r => r.date === date)) })),
}, null, 2));
