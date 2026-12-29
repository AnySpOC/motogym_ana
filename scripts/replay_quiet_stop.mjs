import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { createSimulationHarness } from "../tests/app-simulation-harness.mjs";

const [csv] = process.argv.slice(2);
if (!csv) {
  console.error("Usage: node scripts/replay_quiet_stop.mjs LOG.csv");
  process.exit(2);
}

const { createImuFirstStopPreview, assessQuietStopCorrection } = createSimulationHarness().api;
const runs = loadCsvCollection(csv).sort((a, b) => a.startMs - b.startMs);
const results = [];
for (const [index, run] of runs.entries()) {
  const stop = run.events.find(event => event.type === "STOP");
  if (!stop?.stopDetectionMethod.startsWith("gps-")
    || ![stop.confirmedTimeMs, stop.gpsEstimateMs].every(Number.isFinite)) continue;

  const detector = createImuFirstStopPreview();
  const fixes = [];
  const confirmedAt = stop.confirmedTimeMs;
  const recordedAt = stop.t - run.startMs;
  let lastSampleAt = null;
  let lastBrakeAt = -Infinity;
  let active = false;
  for (const sample of run.samples) {
    const t = sample.timeMs;
    if (!["running", "poststop"].includes(sample.phase) || t < 1500 || t > confirmedAt + 100) continue;
    const measuredAt = sample.gpsFixRelativeMs;
    // The confirming fix can first appear in the exported post-STOP sample.
    if (sample.gpsFresh && Number.isFinite(measuredAt) && Number.isFinite(sample.gpsAgeMs)
      && measuredAt + sample.gpsAgeMs <= confirmedAt && measuredAt > (fixes.at(-1)?.measuredAt ?? -Infinity)
      && [sample.gpsSpeedKmh, sample.latitude, sample.longitude].every(Number.isFinite)) {
      fixes.push({ measuredAt, speedMs: sample.gpsSpeedKmh / 3.6, source: sample.gpsSource,
        accuracy: sample.gpsAccuracyM, latitude: sample.latitude, longitude: sample.longitude });
    }
    if (sample.phase !== "running" || t > confirmedAt) continue;
    const intervalSec = lastSampleAt === null ? 0 : (t - lastSampleAt) / 1000;
    lastSampleAt = t;
    if (sample.longG < -0.05) lastBrakeAt = t;
    if (!sample.forwardAxisLocked || !sample.motionColumnsValid) {
      detector.reset();
      active = false;
      continue;
    }
    const fix = fixes.at(-1);
    active = detector.update(t, intervalSec, {
      stationaryG: sample.stationaryThresholdG,
      stationaryYawRate: sample.stationaryYawRateDps,
      timingNoiseP95G: sample.timingNoiseP95G,
    }, {
      longG: sample.longG, latG: sample.latG, timingLongG: sample.timingLongG,
      timingLatG: sample.timingLatG, yawRate: sample.yawRateDps,
      movingFixAt: sample.gpsFresh && fix?.source === "sensor" && Number.isFinite(fix.accuracy)
        && fix.accuracy <= 15 && fix.speedMs >= 0.8 ? fix.measuredAt : null,
      clearlyMoving: sample.gpsFresh && sample.gpsSpeedKmh >= 10.8 && sample.appSpeedKmh >= 9,
    });
  }

  const result = active && confirmedAt - lastSampleAt <= 100 && confirmedAt - lastBrakeAt <= 8000
    ? assessQuietStopCorrection(detector.quietAt, recordedAt, stop.gpsEstimateMs, 1500, confirmedAt, fixes)
    : null;
  results.push({ run: index + 1, recordedStopMs: recordedAt, confirmedStopMs: confirmedAt,
    proposedStopMs: result?.at ?? recordedAt, advanceMs: result ? recordedAt - result.at : 0,
    supportingFixes: result?.supportCount ?? 0 });
}
console.log(JSON.stringify({
  note: "Timestamp-only replay of exported samples at the original confirmations. It neither replays the full state machine nor measures absolute timing error.",
  results,
}, null, 2));
