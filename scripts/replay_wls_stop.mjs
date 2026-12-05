import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { estimateCreepStart } from "./replay_creep_start.mjs";
import { estimateQuietStop } from "./replay_paired_timing.mjs";
import { auditVisualTiming } from "./audit_visual_timing.mjs";

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));
const G = 9.80665;

export function fitStopWindow(samples, recordedMs, confirmedMs) {
  if (![recordedMs, confirmedMs].every(Number.isFinite) || confirmedMs < recordedMs) return { reason: "no-confirmation" };
  const from = recordedMs - 4500, to = Math.min(confirmedMs, recordedMs + 1400);
  const gps = [], imu = [];
  let prior = null, lastFix = -Infinity;
  const bins = new Map();
  for (const s of samples) {
    const t = s.timeMs;
    if (!Number.isFinite(t) || t < from || t > to || !["running", "poststop"].includes(s.phase)) continue;
    if (prior !== null && (t <= prior || t - prior > 100)) return { reason: "imu-gap" };
    prior = t;
    if (s.motionColumnsValid === false || ![s.longG, s.latG, s.yawRateDps].every(Number.isFinite)) {
      return { reason: "imu-invalid" };
    }
    const key = Math.floor((t - from) / 200);
    const bin = bins.get(key) ?? { time: 0, accel: 0, count: 0, sigma: 0 };
    bin.time += t;
    bin.accel += s.longG * G;
    bin.sigma += 0.5 + Math.abs(s.latG) * 2 + Math.abs(s.yawRateDps) * 0.025 + (s.vibrationG || 0);
    bin.count++;
    bins.set(key, bin);
    const fix = s.gpsFixRelativeMs;
    if (s.gpsFresh && s.gpsSource === "sensor" && Number.isFinite(s.gpsAccuracyM) && s.gpsAccuracyM <= 15
      && Number.isFinite(s.gpsSpeedKmh) && s.gpsSpeedKmh >= 0
      && Number.isFinite(fix) && fix > lastFix && fix >= from && fix <= t && t - fix <= 350) {
      gps.push({ t: fix, y: s.gpsSpeedKmh / 3.6, w: 1 / 0.4 ** 2 });
      lastFix = fix;
    }
  }
  for (const b of bins.values()) {
    if (b.count >= 3) imu.push({ t: b.time / b.count, y: b.accel / b.count, w: 1 / (b.sigma / b.count) ** 2 });
  }
  if (imu.length < 12 || gps.length < 4) return { reason: "insufficient-observations" };

  let stop = null, crawl = null;
  const stopScores = [];
  // v(t) = floor + d * clamp((t_stop - t) / 1000, 0, brakeDuration).
  // At fixed t_stop, brakeDuration and floor, the weighted fit in d is linear.
  for (let at = recordedMs - 2500; at <= recordedMs + 400; at += 100) {
    if (!gps.some(x => x.t < at && x.y >= 0.8) || !gps.some(x => x.t >= at && x.y <= 0.25)) continue;
    const tail = imu.filter(s => s.t >= at && s.t <= at + 650);
    if (tail.length < 3 || tail.some(s => Math.abs(s.y) > 0.65)) continue;
    for (const span of [0.6, 1.0, 1.5, 2.0, 2.8, 3.4]) {
      const rows = gps.map(s => ({ ...s, x: clamp((at - s.t) / 1000, 0, span), gps: true }))
        .concat(imu.map(s => ({ ...s, x: s.t < at && s.t >= at - span * 1000 ? -1 : 0, gps: false })));
      for (const floor of [0, 0.2, 0.35, 0.5, 0.8, 1.2]) {
        let xy = 0, xx = 0;
        for (const r of rows) {
          xy += r.w * r.x * (r.y - (r.gps ? floor : 0));
          xx += r.w * r.x * r.x;
        }
        if (!xx) continue;
        const d = clamp(xy / xx, 0, 6);
        if (d < 0.35) continue;
        const score = rows.reduce((sum, r) => sum + r.w * (r.y - (r.gps ? floor : 0) - d * r.x) ** 2, 0);
        const fit = { at, span, d, floor, score };
        if (floor === 0) {
          stopScores.push(fit);
          if (!stop || score < stop.score) stop = fit;
        } else if (!crawl || score < crawl.score) crawl = fit;
      }
    }
  }
  if (!stop || !crawl) return { reason: "no-supported-transition" };
  const near = stopScores.filter(x => x.score <= stop.score + 2).map(x => x.at);
  const interval = [Math.min(...near), Math.max(...near)];
  const details = { stop, crawl, fitIntervalMs: interval };
  if (crawl.score - stop.score < 1) return { reason: "crawl-not-ruled-out", ...details };
  if (interval[1] - interval[0] > 700) return { reason: "ambiguous-time", ...details };
  if (interval[1] >= recordedMs) return { reason: "no-clear-advance", ...details };
  return { reason: "accepted", candidateMs: interval[1], ...details };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [eventsFile, labelsFile, ...csvs] = process.argv.slice(2);
  if (!eventsFile || !labelsFile || !csvs.length) {
    throw new Error("Usage: node scripts/replay_wls_stop.mjs EVENTS.json LABELS.json LOG.csv [...]");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const events = read(eventsFile), labels = read(labelsFile);
  const runs = new Map(csvs.flatMap(loadCsvCollection).map(r => [r.startMs, r]));
  const diagnostics = [];
  const paired = new Map();
  const candidate = events.map(e => {
    if (!["START", "STOP"].includes(e.kind) || !Number.isFinite(e.appSec)) return e;
    const run = runs.get(Number(e.id.match(/-(\d+)-(START|STOP)$/)?.[1]));
    const saved = run?.events.find(x => x.type === e.kind);
    if (!saved || Math.abs((saved.t - e.zero) / 1000 - e.appSec) > 0.01) return e;
    const recordedMs = saved.t - run.startMs;
    const fit = e.kind === "STOP" && Number.isFinite(e.gpsSec)
      ? fitStopWindow(run.samples, recordedMs, saved.confirmedTimeMs) : null;
    if (fit) diagnostics.push({ id: e.id, ...fit });
    const start = e.kind === "START" ? estimateCreepStart(run.samples, recordedMs) : null;
    const quiet = fit ? estimateQuietStop(run.samples, recordedMs, e.gpsSec * 1000 - (run.startMs - e.zero)) : null;
    const pairedTime = start ?? quiet?.estimateMs;
    if (Number.isFinite(pairedTime)) paired.set(e.id, (run.startMs - e.zero + pairedTime) / 1000);
    const time = start ?? fit?.candidateMs;
    return Number.isFinite(time) ? { ...e, appSec: (run.startMs - e.zero + time) / 1000 } : e;
  });
  const opts = { exploratory: true, clockToleranceSec: 1, durationClockToleranceSec: 0.05 };
  const scorePaired = events.map(e => paired.has(e.id) ? { ...e, appSec: paired.get(e.id) } : e);
  const scoreWlsOnly = events.map((e, i) => e.kind === "STOP" ? candidate[i] : e);
  console.log(JSON.stringify({ diagnostics, baseline: auditVisualTiming(events, labels, opts),
    pairedHeuristic: auditVisualTiming(scorePaired, labels, opts),
    wlsStopOnly: auditVisualTiming(scoreWlsOnly, labels, opts),
    creepStartPlusWlsStop: auditVisualTiming(candidate, labels, opts) }, null, 2));
}
