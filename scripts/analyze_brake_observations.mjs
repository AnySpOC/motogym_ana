import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";

const G = 9.80665;
const MAX_GAP_MS = 100;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function integrateLongG(samples, from, to) {
  let covered = from, area = 0;
  for (let i = 1; i < samples.length && covered < to; i++) {
    const a = samples[i - 1], b = samples[i];
    const left = Math.max(a.timeMs, from), right = Math.min(b.timeMs, to);
    if (left >= right) continue;
    const dt = b.timeMs - a.timeMs;
    if (dt > MAX_GAP_MS || left !== covered || a.motionColumnsValid === false
      || b.motionColumnsValid === false || !Number.isFinite(a.longG)
      || !Number.isFinite(b.longG)) return null;
    const accel = t => a.longG + (b.longG - a.longG) * (t - a.timeMs) / dt;
    area += (accel(left) + accel(right)) / 2 * (right - left);
    covered = right;
  }
  return covered === to && to > from ? area * G / 1000 : null;
}

export function stationaryResidual(samples, [from, to]) {
  const window = samples.filter(s => s.timeMs >= from && s.timeMs <= to);
  if (window.length < 15 || to - from < 500
    || window[0].timeMs - from > MAX_GAP_MS || to - window.at(-1).timeMs > MAX_GAP_MS) return null;
  const clean = window.filter((s, i) => s.motionColumnsValid !== false
    && Number.isFinite(s.longG) && Number.isFinite(s.latG)
    && Number.isFinite(s.yawRateDps) && Math.abs(s.latG) <= 0.08 && Math.abs(s.yawRateDps) <= 4
    && (!i || (s.timeMs > window[i - 1].timeMs && s.timeMs - window[i - 1].timeMs <= MAX_GAP_MS)));
  if (clean.length !== window.length) return null;
  const values = clean.map(s => s.longG);
  const center = median(values);
  return { samples: values.length, medianG: center,
    madG: median(values.map(g => Math.abs(g - center))) };
}

function directFixes(samples) {
  let sequence = null;
  const fixes = [];
  for (const s of samples) {
    if (!(s.gpsObservationSequence > 0) || s.gpsObservationSequence === sequence) continue;
    sequence = s.gpsObservationSequence;
    const at = s.gpsFixRelativeMs, age = s.timeMs - at;
    if (s.gpsFresh && s.gpsSource === "sensor" && Number.isFinite(at) && age >= 0 && age <= 300
      && Number.isFinite(s.gpsSpeedKmh) && Number.isFinite(s.gpsAccuracyM) && s.gpsAccuracyM <= 15
      && (!fixes.length || at > fixes.at(-1).at)) fixes.push({ at, speedMs: s.gpsSpeedKmh / 3.6 });
  }
  return fixes;
}

export function compareBrakeIntervals(samples, { endMs, residualG = null }) {
  const fixes = directFixes(samples);
  const rows = [];
  for (let i = 1; i < fixes.length; i++) {
    const a = fixes[i - 1], b = fixes[i];
    const dtSec = (b.at - a.at) / 1000;
    if (a.at < endMs - 4000 || b.at > endMs || dtSec < 0.3 || dtSec > 2) continue;
    const gpsDeltaMps = b.speedMs - a.speedMs;
    if (gpsDeltaMps > -0.5) continue;
    const imuDeltaMps = integrateLongG(samples, a.at, b.at);
    if (imuDeltaMps === null) continue;
    const differenceMps = imuDeltaMps - gpsDeltaMps;
    rows.push({ fromMs: a.at, toMs: b.at, gpsDeltaMps, imuDeltaMps, differenceMps,
      correctedDifferenceMps: Number.isFinite(residualG) ? differenceMps - G * residualG * dtSec : null });
  }
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [manifest, review, ...csvs] = process.argv.slice(2);
  if (!manifest || !review || !csvs.length) {
    throw new Error("Usage: node scripts/analyze_brake_observations.mjs EVENTS.json STATIONARY_WINDOWS.json LOG.csv [...]");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const events = new Map(read(manifest).map(x => [x.id, x]));
  const runs = new Map(csvs.flatMap(loadCsvCollection).map(r => [r.startMs, r]));
  const records = read(review).map(({ id, videoRangeSec }) => {
    const x = events.get(id);
    const run = runs.get(Number(id.match(/-(\d+)-STOP$/)?.[1]));
    if (x?.kind !== "STOP" || !run || !Array.isArray(videoRangeSec)
      || videoRangeSec.length !== 2 || !videoRangeSec.every(Number.isFinite)
      || videoRangeSec[1] - videoRangeSec[0] < 0.5) throw new Error("Invalid stationary review: " + id);
    const toRunMs = t => x.zero + t * 1000 - run.startMs;
    const sensitivities = [-0.5, 0, 0.5].map(shiftSec => ({
      shiftSec, stationary: stationaryResidual(run.samples, videoRangeSec.map(t => toRunMs(t + shiftSec))),
    }));
    const residualG = sensitivities[1].stationary?.medianG ?? null;
    const intervals = compareBrakeIntervals(run.samples, { endMs: toRunMs(videoRangeSec[0]), residualG });
    return { id, set: x.set, sensitivities, intervals };
  });
  console.log(JSON.stringify({ note: "Post-stop residual is diagnostic only; GPS delta is a reference, not ground truth.", records }, null, 2));
}
