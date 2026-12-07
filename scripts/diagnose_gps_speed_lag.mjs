import { pathToFileURL } from "node:url";
import { interpolate, loadCsvCollection, loadGpx } from "./evaluate_existing_runs.mjs";
import { integrateLongG } from "./diagnose_stop_speed_components.mjs";

const lags = Array.from({ length: 41 }, (_, i) => (i - 20) * 100);
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export function scoreGpsModel(rows, { lagMs, biasKmh }) {
  if (!rows.length) return null;
  const errors = rows.map(row => row.phoneKmh - row.reference[lagMs] - biasKmh);
  return {
    count: errors.length,
    maeKmh: errors.reduce((sum, err) => sum + Math.abs(err), 0) / errors.length,
    medianSignedKmh: median(errors),
  };
}

export function fitGpsModels(rows) {
  if (rows.length < 3) throw new Error("At least three complete GPS observations required");
  const raw = { lagMs: 0, biasKmh: 0 };
  const bias = { lagMs: 0, biasKmh: median(rows.map(row => row.phoneKmh - row.reference[0])) };
  const best = withBias => lags.map(lagMs => {
    const model = { lagMs, biasKmh: withBias ? median(rows.map(row => row.phoneKmh - row.reference[lagMs])) : 0 };
    return { model, mae: scoreGpsModel(rows, model).maeKmh };
  }).sort((a, b) => a.mae - b.mae || Math.abs(a.model.lagMs) - Math.abs(b.model.lagMs))[0].model;
  return { raw, bias, lag: best(false), both: best(true) };
}

function collectRows(run, tracks) {
  const samples = run.samples.filter(s => s.phase === "running");
  const rows = [], seen = new Set();
  for (const s of samples) {
    const at = s.gpsFixRelativeMs;
    if (!s.gpsFresh || s.gpsSource !== "sensor" || !Number.isFinite(s.gpsAccuracyM) || s.gpsAccuracyM > 15
      || !Number.isFinite(s.gpsSpeedKmh) || s.gpsSpeedKmh < 0 || !Number.isFinite(at)
      || s.timeMs - at < 0 || s.timeMs - at > 450 || seen.has(at)) continue;
    seen.add(at);
    const utc = run.startMs + at;
    const track = tracks.find(g => g.startMs < utc - 2000 && g.endMs > utc + 2000);
    if (!track) continue;
    const reference = Object.fromEntries(lags.map(lag => [lag, interpolate(track.points, utc - lag, 450)]));
    // Freeze the comparison sample set for all candidate lags, including zero.
    if (Object.values(reference).some(speed => speed === null)) continue;
    const delta = integrateLongG(samples, at - 500, at + 500);
    if (delta === null) continue;
    const motion = delta <= -0.45 ? "braking" : delta >= 0.45 ? "accelerating" : "other";
    rows.push({ run: run.name, at, motion, phoneKmh: s.gpsSpeedKmh, reference });
  }
  return rows;
}

function scoreByMotion(rows, models) {
  return Object.fromEntries(Object.entries(models).map(([name, model]) => [name, Object.fromEntries(
    ["all", "braking", "accelerating", "other"].map(motion => [motion,
      scoreGpsModel(motion === "all" ? rows : rows.filter(r => r.motion === motion), model)]),
  )]));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const groups = [];
  for (const arg of process.argv.slice(2)) {
    if (arg === "--day") groups.push([]);
    else if (groups.length) groups.at(-1).push(arg);
    else throw new Error("Start each group with --day");
  }
  if (groups.length !== 2 || groups.some(g => g.length < 2)) {
    throw new Error("Usage: node scripts/diagnose_gps_speed_lag.mjs --day LOG.csv CAMERA.gpx [...] --day LOG.csv CAMERA.gpx [...]");
  }
  const days = groups.map(([csv, ...gpx]) => {
    const tracks = gpx.map(loadGpx);
    const runs = loadCsvCollection(csv);
    const rows = runs.flatMap(run => collectRows(run, tracks));
    return { day: runs[0]?.date, rows };
  });
  if (days[0].day === days[1].day) throw new Error("Use recordings from separate days");
  const result = days.map((training, i) => {
    const validation = days[1 - i];
    const models = fitGpsModels(training.rows);
    return {
      trainDay: training.day, validationDay: validation.day, models,
      trainRuns: new Set(training.rows.map(r => r.run)).size,
      validationRuns: new Set(validation.rows.map(r => r.run)).size,
      train: scoreByMotion(training.rows, models),
      validation: scoreByMotion(validation.rows, models),
      validationRunsDetail: Object.fromEntries([...new Set(validation.rows.map(r => r.run))].map(run =>
        [run, scoreByMotion(validation.rows.filter(r => r.run === run), models)])),
    };
  });
  console.log(JSON.stringify({
    note: "Positive apparent lag means phone speed matches earlier GoPro GPX speed. It includes possible camera clock alignment and GPX filtering differences; not a GPS callback delay measurement.",
    result,
  }, null, 2));
}
