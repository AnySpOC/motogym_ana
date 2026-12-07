import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { errorBounds, pairedDifference } from "./score_visual_stop.mjs";

export function scoreStopRegression(cases, comparisons, { clockToleranceSec, minimumEffectSec = 0.1 } = {}) {
  if (![clockToleranceSec, minimumEffectSec].every(x => Number.isFinite(x) && x >= 0)) {
    throw new Error("Expected non-negative clock tolerance and minimum effect.");
  }
  const byId = new Map(comparisons.map(row => [row.id, row]));
  if (new Set(cases.map(row => row.id)).size !== cases.length || byId.size !== comparisons.length
      || cases.length !== comparisons.length) throw new Error("Expected one unique comparison per label.");
  const summary = { improved: 0, worse: 0, unchanged: 0, inconclusive: 0, missingStops: 0,
    baselineMovingStops: 0, candidateMovingStops: 0, blockedMovingStops: 0, uncertainMovingCases: 0 };
  const casesScored = cases.map(label => {
    const row = byId.get(label.id);
    if (!row || row.camera !== label.camera || !Number.isFinite(row.baselineStopSec)) {
      throw new Error("Missing or misaligned baseline: " + label.id);
    }
    if (row.candidateStopSec !== null && !Number.isFinite(row.candidateStopSec)) {
      throw new Error("Invalid candidate STOP: " + label.id);
    }
    const window = label.videoRangeSec;
    if (!["stop", "moving"].includes(label.kind) || !Array.isArray(window) || window.length !== 2
      || !window.every(Number.isFinite) || window[0] < 0 || window[0] >= window[1]) {
      throw new Error("Invalid visual label: " + label.id);
    }
    if (label.kind === "moving") {
      const inside = t => Number.isFinite(t) && t >= window[0] + clockToleranceSec && t <= window[1] - clockToleranceSec;
      const baselineMoving = inside(row.baselineStopSec);
      const candidateMoving = inside(row.candidateStopSec);
      const blocked = baselineMoving && row.candidateStopSec === null && row.candidateBlocked === true;
      summary.baselineMovingStops += Number(baselineMoving);
      summary.candidateMovingStops += Number(candidateMoving);
      summary.blockedMovingStops += Number(blocked);
      if (!candidateMoving && !blocked) summary.uncertainMovingCases += 1;
      return { ...label, ...row, baselineMoving, candidateMoving, blocked };
    }
    const lo = window[0] - clockToleranceSec;
    const hi = window[1] + clockToleranceSec;
    const baselineErrorSec = errorBounds(row.baselineStopSec, lo, hi);
    const missing = row.candidateStopSec === null;
    const candidateErrorSec = missing ? null : errorBounds(row.candidateStopSec, lo, hi);
    const difference = missing ? null : pairedDifference(row.candidateStopSec, row.baselineStopSec, lo, hi);
    const verdict = missing ? "missingStops" : row.baselineStopSec === row.candidateStopSec ? "unchanged"
      : difference[1] < -minimumEffectSec ? "improved" : difference[0] > minimumEffectSec ? "worse" : "inconclusive";
    summary[verdict] += 1;
    return { ...label, ...row, verdict, baselineErrorSec, candidateErrorSec, candidateMinusBaselineErrorSec: difference };
  });
  const regressionPassed = cases.length > 0 && summary.worse === 0 && summary.missingStops === 0
    && summary.candidateMovingStops === 0 && summary.uncertainMovingCases === 0
    && summary.inconclusive === 0 && summary.improved + summary.blockedMovingStops > 0;
  return { clockToleranceSec, regressionPassed, summary, cases: casesScored };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [labelsPath, comparisonsPath, tolerance] = process.argv.slice(2);
  if (!labelsPath || !comparisonsPath || tolerance === undefined) {
    throw new Error("Usage: node scripts/score_stop_regression.mjs LABELS.json COMPARISONS.json CLOCK_TOLERANCE_SEC");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const result = scoreStopRegression(read(labelsPath), read(comparisonsPath), { clockToleranceSec: Number(tolerance) });
  console.log(JSON.stringify(result, null, 2));
  if (!result.regressionPassed) process.exitCode = 1;
}
