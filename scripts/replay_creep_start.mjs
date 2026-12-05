import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { auditVisualTiming } from "./audit_visual_timing.mjs";

// This can revise a confirmed START timestamp, but cannot trigger START by itself.
export function estimateCreepStart(samples, confirmedOnsetMs = 0) {
  const pre = samples.filter(s => s.phase === "prestart" && s.timeMs <= confirmedOnsetMs
    && s.timeMs >= confirmedOnsetMs - 5500);
  let sequence = null, lastFix = -Infinity, readyAt = null, stoppedAt = null, rising = [];
  for (const s of pre) {
    if (s.autoStartReady) readyAt = s.timeMs;
    if (!(s.gpsObservationSequence > 0) || s.gpsObservationSequence === sequence) continue;
    sequence = s.gpsObservationSequence;
    const fix = s.gpsFixRelativeMs;
    const age = s.timeMs - fix;
    const speed = s.gpsSpeedKmh / 3.6;
    const maxAgeMs = speed <= 0.1 && s.autoStartReady ? 1500 : 1000;
    if (s.gpsSource !== "sensor" || !s.gpsFresh || !Number.isFinite(s.gpsAccuracyM) || s.gpsAccuracyM > 15
      || !Number.isFinite(fix) || fix <= lastFix || age < 0 || age > maxAgeMs
      || !Number.isFinite(s.gpsSpeedKmh)) continue;
    if (fix - lastFix > 2200) {
      rising = [];
      stoppedAt = null;
    }
    lastFix = fix;
    if (speed <= 0.1) {
      rising = [];
      stoppedAt = readyAt !== null && Math.abs(readyAt - fix) <= maxAgeMs ? fix : null;
    } else if (stoppedAt !== null && speed >= 0.15) {
      if (rising.length && speed < rising.at(-1).speed - 0.05) {
        rising = [];
        stoppedAt = null;
      } else rising.push({ fix, speed, age });
    }
  }
  if (rising.length < 3) return null;
  const first = rising[0], last = rising.at(-1);
  const advanceMs = confirmedOnsetMs - first.fix;
  if (first.fix - stoppedAt > 2200 || last.speed - first.speed < 0.25
    || confirmedOnsetMs - last.fix > 1500 || last.age > 350
    || advanceMs < 750 || advanceMs > 4500) return null;
  // The pre-axis-lock longitudinal channel is a magnitude; it only corroborates
  // activity, while successive independent GPS fixes corroborate translation.
  const motion = pre.filter(s => s.timeMs >= first.fix - 150 && s.timeMs <= first.fix + 1100
    && s.motionColumnsValid !== false && Number.isFinite(s.longG) && Number.isFinite(s.yawRateDps)
    && Math.abs(s.yawRateDps) < 8 && s.longG >= 0.035);
  if (motion.length < 5 || motion.at(-1).timeMs - motion[0].timeMs < 100) return null;
  return first.fix;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [eventsFile, labelFile, ...csvs] = process.argv.slice(2);
  if (!eventsFile || !labelFile || !csvs.length) {
    throw new Error("Usage: node scripts/replay_creep_start.mjs EVENTS.json LABELS.json LOG.csv [...]");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const events = read(eventsFile), labels = read(labelFile);
  const runs = new Map(csvs.flatMap(loadCsvCollection).map(r => [r.startMs, r]));
  const changes = [];
  const updated = events.map(e => {
    if (e.kind !== "START" || !Number.isFinite(e.appSec)) return e;
    const startMs = Number(e.id.match(/-(\d+)-START$/)?.[1]);
    const run = runs.get(startMs);
    if (!run) return e;
    const start = run.events.find(x => x.type === "START");
    if (!start || Math.abs((start.t - e.zero) / 1000 - e.appSec) > 0.01) return e;
    const candidate = estimateCreepStart(run.samples, start.t - run.startMs);
    if (candidate === null) return e;
    const appSec = (run.startMs + candidate - e.zero) / 1000;
    changes.push({ id: e.id, set: e.set, advanceMs: Math.round((e.appSec - appSec) * 1000) });
    return { ...e, appSec };
  });
  const opts = { exploratory: true, clockToleranceSec: 1, durationClockToleranceSec: 0.05 };
  console.log(JSON.stringify({
    changes, baseline: auditVisualTiming(events, labels, opts), candidate: auditVisualTiming(updated, labels, opts),
  }, null, 2));
}
