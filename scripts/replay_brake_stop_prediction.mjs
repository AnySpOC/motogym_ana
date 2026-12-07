import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";

const QUIET_HOLD_MS = 300;
const MAX_GAP_MS = 100;

export function replayBrakeStopPrediction(samples, recordedMs, confirmedMs, evidenceMs) {
  if (![recordedMs, confirmedMs, evidenceMs].every(Number.isFinite) || confirmedMs < recordedMs) {
    return { reason: "no-existing-gps-stop" };
  }
  let previous = null, brakeMs = 0, lastBrake = -Infinity, quietAt = null, candidate = null;
  let motionAt = null, lastFix = -Infinity;
  const gps = [];
  const clear = () => {
    brakeMs = 0;
    lastBrake = -Infinity;
    quietAt = candidate = motionAt = null;
  };
  for (const s of samples) {
    const t = s.timeMs;
    if (!["running", "poststop"].includes(s.phase) || !Number.isFinite(t)
      || t < Math.max(1500, recordedMs - 15000) || t > confirmedMs) continue;
    const dt = previous === null ? 0 : t - previous;
    previous = t;
    if (dt > MAX_GAP_MS || dt < 0) clear();
    if (s.motionColumnsValid === false || ![s.longG, s.latG, s.yawRateDps].every(Number.isFinite)) {
      clear();
      continue;
    }
    const braking = s.longG <= -0.07;
    if (braking) {
      if (t - lastBrake > 200) brakeMs = 0;
      brakeMs += Math.max(0, Math.min(dt, MAX_GAP_MS));
      lastBrake = t;
    }
    const quiet = Math.abs(s.longG) <= 0.055 && Math.abs(s.latG) <= 0.08 && Math.abs(s.yawRateDps) <= 5;
    if (quiet) {
      motionAt = null;
      if (!candidate && quietAt === null && brakeMs >= 180 && t - lastBrake <= 900) quietAt = t;
      if (!candidate && quietAt !== null && t - quietAt >= QUIET_HOLD_MS) {
        candidate = { onsetMs: quietAt, availableMs: t };
      }
    } else {
      quietAt = null;
      motionAt ??= t;
      if (candidate && t - motionAt >= 120) {
        candidate = null;
        if (t - lastBrake > 200) brakeMs = 0;
      }
    }
    const fix = s.gpsFixRelativeMs;
    if (s.gpsFresh && s.gpsSource === "sensor" && Number.isFinite(s.gpsSpeedKmh) && s.gpsSpeedKmh >= 0
      && Number.isFinite(s.gpsAccuracyM) && s.gpsAccuracyM <= 15
      && Number.isFinite(fix) && fix > lastFix && fix <= t && t - fix <= 350) {
      gps.push({ fix, seen: t, speed: s.gpsSpeedKmh / 3.6 });
      lastFix = fix;
    }
  }
  if (!candidate) return { reason: "no-continuous-imu-candidate" };
  if (previous === null || confirmedMs - previous > MAX_GAP_MS) return { reason: "coverage-gap", candidate };
  const { onsetMs } = candidate;
  const lows = gps.filter(x => x.fix >= onsetMs - 200 && x.fix <= onsetMs + 3500 && x.speed <= 0.35);
  const slowAtEnd = gps.some(x => x.fix >= onsetMs && x.speed <= 0.15);
  const movingAfter = gps.some(x => x.fix >= (lows[0]?.fix ?? Infinity) && x.speed > 0.8);
  if (lows.length < 2 || !slowAtEnd || movingAfter) return { reason: "gps-cannot-corroborate", candidate };
  // This is the first supporting evidence, not a decision: later fixes can veto it.
  const gpsSupportMs = Math.max(candidate.availableMs, lows[1].seen, gps.find(
    x => x.fix >= onsetMs && x.speed <= 0.15).seen);
  const boundedMs = Math.min(recordedMs, Math.max(onsetMs, evidenceMs - 3000, 1500));
  return { reason: "corroborated", candidate, gpsSupportMs, boundedMs,
    boundedAdvanceMs: recordedMs - boundedMs, rawAdvanceMs: recordedMs - onsetMs };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [csv, auditPath] = process.argv.slice(2);
  if (!csv || !auditPath) throw new Error("Usage: node scripts/replay_brake_stop_prediction.mjs LOG.csv FIELD_AUDIT.json");
  const audit = JSON.parse(fs.readFileSync(auditPath, "utf8"));
  const byId = new Map(audit.runs.map(r => [r.id, r]));
  const rows = loadCsvCollection(csv).flatMap(run => {
    const id = run.name.split("#").at(-1);
    const record = byId.get(id);
    const stop = run.events.find(e => e.type === "STOP");
    if (!stop || !/^gps-(strict|dwell)(\+imu-brake)?$/.test(record?.stopDetectionMethod ?? "")) return [];
    const recordedMs = stop.t - run.startMs;
    const gpsEstimateMs = recordedMs - (record.stopTimingAdjustmentMs ?? 0);
    return [{ id, fieldAuditPassed: record.passed, recordedMs, confirmedMs: stop.confirmedTimeMs, gpsEstimateMs,
      ...replayBrakeStopPrediction(run.samples, recordedMs, stop.confirmedTimeMs, gpsEstimateMs) }];
  });
  console.log(JSON.stringify({ note: "Offline hypothesis; raw candidates are not adopted stop times.", rows }, null, 2));
}
