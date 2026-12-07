import fs from "node:fs";
import { createSimulationHarness } from "../tests/app-simulation-harness.mjs";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { createCumulativeBrakePreview } from "./cumulative_brake_preview.mjs";
import { createMultiGpsBrakePreview } from "./multi_gps_brake_preview.mjs";
import { createDelayedGpsBrakePreview } from "./delayed_gps_brake_preview.mjs";

const args = process.argv.slice(2);
const compareCumulative = args.includes("--compare-cumulative");
const compareMultiGps = args.includes("--compare-multi-gps");
const lagArg = args.find(arg => arg.startsWith("--gps-lag-ms="));
const delayMs = lagArg ? Number(lagArg.split("=")[1]) : null;
const [csv, labelsPath] = args.filter(arg => !["--compare-cumulative", "--compare-multi-gps", lagArg].includes(arg));
if (!csv) throw new Error("Usage: node scripts/replay_calibrated_stop_preview.mjs LOG.csv [VISUAL_LABELS.json] [--compare-cumulative] [--compare-multi-gps] [--gps-lag-ms=1000]");
const labels = labelsPath ? JSON.parse(fs.readFileSync(labelsPath, "utf8")) : [];
const detector = createSimulationHarness().api.createBrakeStopPreview();
const cumulative = compareCumulative ? createCumulativeBrakePreview(detector) : null;
const multiGps = compareMultiGps ? createMultiGpsBrakePreview(detector) : null;
const combined = cumulative && multiGps ? createMultiGpsBrakePreview(cumulative) : null;
const delayed = delayMs === null ? null : createDelayedGpsBrakePreview(detector, delayMs);
const cumulativeDelayed = delayed && cumulative ? createDelayedGpsBrakePreview(cumulative, delayMs) : null;
function evaluate(run, detector) {
  const stop = run.events.find(e => e.type === "STOP");
  if (!stop) return [];
  const estimatedStopMs = stop.t - run.startMs;
  const end = stop.confirmedTimeMs ?? estimatedStopMs;
  detector.reset();
  const previews = [];
  const gentleResultsNearStop = {};
  const anchorResultsNearStop = {};
  let active = false, previousPreviewMs = null, lastSampleMs = -Infinity, estimatedYawThreshold = false;
  for (const s of run.samples) {
    if (s.phase !== "running" || s.timeMs > end) continue;
    lastSampleMs = s.timeMs;
    estimatedYawThreshold ||= s.stationaryYawThresholdDps === null;
    if (s.autoStopCandidate) previousPreviewMs ??= s.timeMs;
    const fix = s.gpsFresh && s.gpsSource === "sensor"
      && [s.gpsAccuracyM, s.gpsSpeedKmh, s.gpsFixRelativeMs].every(Number.isFinite) && s.gpsAccuracyM <= 15
      ? { at: s.gpsFixRelativeMs, speed: s.gpsSpeedKmh / 3.6 } : null;
    const preview = detector.update(s.timeMs, s.motionColumnsValid ? s.longG : NaN, s.latG, s.yawRateDps, {
      stationaryG: s.stationaryThresholdG ?? 0.05,
      stationaryYawRate: s.stationaryYawThresholdDps ?? 4,
    }, fix) && s.timeMs > 1500;
    if (detector.gentleResult && s.timeMs >= estimatedStopMs - 15000) {
      const reason = detector.gentleResult;
      gentleResultsNearStop[reason] = (gentleResultsNearStop[reason] ?? 0) + 1;
    }
    if (detector.anchorComparison && s.timeMs >= estimatedStopMs - 15000) {
      const { mode, latest, speed } = detector.anchorComparison;
      const inStopRange = v => v >= -0.55 && v <= 0.30;
      const outcome = !["median", "delayed"].includes(mode) ? mode
        : inStopRange(speed) === inStopRange(latest) ? "same-speed-gate"
        : inStopRange(speed) ? "opened-speed-gate" : "closed-speed-gate";
      anchorResultsNearStop[outcome] = (anchorResultsNearStop[outcome] ?? 0) + 1;
    }
    if (preview && !active) previews.push({ onsetMs: detector.onsetAt, shownMs: s.timeMs });
    if (active && !preview) previews.at(-1).clearedMs = s.timeMs;
    active = preview;
  }
  const visual = labels.find(l => l.event === "STOP" && l.status === "labeled"
    && (Date.parse(l.runStartUtc) === run.startMs || Number(l.id?.split("-").at(-2)) === run.startMs));
  const visualRangeMs = visual?.videoRangeSec?.map(sec => Math.round(Date.parse(visual.videoZeroUtc) + sec * 1000 - run.startMs));
  const gpsEstimateMs = stop.gpsEstimateMs ?? estimatedStopMs - (stop.stopTimingAdjustmentMs ?? 0);
  const replayEligible = /^gps-(strict|dwell)(\+imu-brake)?$/.test(stop.stopDetectionMethod)
    && stop.confirmedTimeMs !== null && end - lastSampleMs <= 100;
  const assessment = replayEligible ? detector.assessCorrection(gpsEstimateMs, estimatedStopMs, 1500, end) : null;
  const proposedStopMs = assessment?.at ?? null;
  const earlyByMs = time => visualRangeMs ? Math.max(0, visualRangeMs[0] - time) : null;
  const lateByMs = time => visualRangeMs ? Math.max(0, time - visualRangeMs[1]) : null;
  return [{ run: run.name, estimatedStopMs, previousPreviewMs, previews, visualRangeMs, replayEligible,
    estimatedYawThreshold, replayReason: assessment?.reason ?? null, replaySupportCount: assessment?.supportCount ?? null,
    gentleResultsNearStop, anchorResultsNearStop,
    recordedReason: stop.predictionReason, recordedSupportCount: stop.predictionSupportCount,
    proposedStopMs, advanceMs: proposedStopMs === null ? 0 : estimatedStopMs - proposedStopMs,
    recordedEarlyByMs: earlyByMs(estimatedStopMs), recordedLateByMs: lateByMs(estimatedStopMs),
    proposedEarlyByMs: earlyByMs(proposedStopMs ?? estimatedStopMs), proposedLateByMs: lateByMs(proposedStopMs ?? estimatedStopMs) }];
}
const runs = loadCsvCollection(csv).flatMap(run => {
  const [baseline] = evaluate(run, detector);
  if (!baseline) return [];
  const result = { ...baseline };
  for (const [name, variant] of Object.entries({ cumulative, multiGps, combined, delayed, cumulativeDelayed })) {
    if (!variant) continue;
    const [experiment] = evaluate(run, variant);
    result[name] = {
      previews: experiment.previews, replayReason: experiment.replayReason,
      gentleResultsNearStop: experiment.gentleResultsNearStop, anchorResultsNearStop: experiment.anchorResultsNearStop,
      proposedStopMs: experiment.proposedStopMs, advanceMs: experiment.advanceMs,
      proposedEarlyByMs: experiment.proposedEarlyByMs, proposedLateByMs: experiment.proposedLateByMs,
    };
  }
  return [result];
});
console.log(JSON.stringify({
  note: "Replay runs through the last running sample; the confirmation-frame fix might not be exported. Older files without a calibrated yaw threshold use 4 deg/s.",
  testedGpsLagMs: delayMs,
  runs,
}, null, 2));
