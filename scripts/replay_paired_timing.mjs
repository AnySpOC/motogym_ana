import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { estimateCreepStart } from "./replay_creep_start.mjs";
import { auditVisualTiming } from "./audit_visual_timing.mjs";

export function estimateQuietStop(samples, recordedStopMs, gpsEstimateMs) {
  if (![recordedStopMs, gpsEstimateMs].every(Number.isFinite)) return null;
  let lastBrake = -Infinity, quietAt = null, previous = null, lastFix = -Infinity;
  const gps = [];
  for (const s of samples) {
    const t = s.timeMs;
    if (s.phase !== "running" || !Number.isFinite(t) || t < recordedStopMs - 6000 || t > recordedStopMs) continue;
    if (previous !== null && (t <= previous || t - previous > 100)) {
      lastBrake = -Infinity;
      quietAt = null;
    }
    previous = t;
    const usableMotion = s.motionColumnsValid !== false && [s.longG, s.latG, s.yawRateDps].every(Number.isFinite);
    if (usableMotion && s.longG <= -0.07) lastBrake = t;
    if (usableMotion && Math.abs(s.longG) <= 0.045 && Math.abs(s.latG) <= 0.08 && Math.abs(s.yawRateDps) <= 4) {
      if (quietAt === null && t - lastBrake <= 500) quietAt = t;
    } else {
      quietAt = null;
      if (!usableMotion) lastBrake = -Infinity;
    }
    const fix = s.gpsFixRelativeMs;
    if (s.gpsFresh && s.gpsSource === "sensor" && Number.isFinite(s.gpsAccuracyM) && s.gpsAccuracyM <= 15
      && Number.isFinite(s.gpsSpeedKmh) && Number.isFinite(fix) && fix > lastFix && t >= fix && t - fix <= 350) {
      gps.push({ fix, speed: s.gpsSpeedKmh / 3.6 });
      lastFix = fix;
    }
  }
  if (quietAt === null || previous === null || recordedStopMs - previous > 100
    || previous - quietAt < 500) return null;
  const relevant = gps.filter(x => x.fix >= quietAt - 200);
  // Quiet IMU alone cannot distinguish steady creep from a standstill.
  if (!relevant.some(x => x.fix <= quietAt + 900 && x.speed <= 0.15)
    || relevant.some(x => x.speed > 0.5) || relevant.length < 2) return null;
  const estimateMs = Math.max(quietAt, gpsEstimateMs - 3000, 1500);
  return estimateMs < recordedStopMs ? { estimateMs, quietAt } : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [eventsFile, labelsFile, ...csvs] = process.argv.slice(2);
  if (!eventsFile || !labelsFile || !csvs.length) {
    throw new Error("Usage: node scripts/replay_paired_timing.mjs EVENTS.json LABELS.json LOG.csv [...]");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const events = read(eventsFile), labels = read(labelsFile);
  const runs = new Map(csvs.flatMap(loadCsvCollection).map(r => [r.startMs, r]));
  const changes = [];
  const updated = events.map(e => {
    if (!["START", "STOP"].includes(e.kind) || !Number.isFinite(e.appSec)) return e;
    const run = runs.get(Number(e.id.match(/-(\d+)-(START|STOP)$/)?.[1]));
    const original = run?.events.find(x => x.type === e.kind);
    if (!original || Math.abs((original.t - e.zero) / 1000 - e.appSec) > 0.01) return e;
    const originVideoMs = run.startMs - e.zero;
    const stopCandidate = e.kind === "STOP"
      ? estimateQuietStop(run.samples, original.t - run.startMs,
        Number.isFinite(e.gpsSec) ? e.gpsSec * 1000 - originVideoMs : null) : null;
    const candidate = e.kind === "START"
      ? estimateCreepStart(run.samples, original.t - run.startMs) : (stopCandidate?.estimateMs ?? null);
    if (candidate === null) return e;
    const appSec = (originVideoMs + candidate) / 1000;
    changes.push({ id: e.id, set: e.set, kind: e.kind, advanceMs: Math.round((e.appSec - appSec) * 1000),
      ...(stopCandidate ? { quietAtMs: Math.round(stopCandidate.quietAt) } : {}) });
    return { ...e, appSec };
  });
  const opts = { exploratory: true, clockToleranceSec: 1, durationClockToleranceSec: 0.05 };
  console.log(JSON.stringify({
    changes, baseline: auditVisualTiming(events, labels, opts), candidate: auditVisualTiming(updated, labels, opts),
  }, null, 2));
}
