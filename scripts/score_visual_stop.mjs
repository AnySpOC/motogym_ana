import fs from "node:fs";
import { pathToFileURL } from "node:url";

// A reference interval gives both a best and a worst possible absolute error.
export function errorBounds(time, lo, hi) {
  return [Math.max(lo - time, time - hi, 0), Math.max(Math.abs(time - lo), Math.abs(time - hi))];
}

// The absolute-error difference is piecewise linear, with bends only at the estimates.
export function pairedDifference(app, gps, lo, hi) {
  const at = t => Math.abs(app - t) - Math.abs(gps - t);
  const values = [lo, hi, app, gps].filter(t => t >= lo && t <= hi).map(at);
  return [Math.min(...values), Math.max(...values)];
}

export function scoreVisualStops(events, labels, {
  clockToleranceSec, minimumEffectSec = 0.1, allowProvisional = false,
} = {}) {
  if (!Number.isFinite(clockToleranceSec) || clockToleranceSec < 0) {
    throw new Error("A non-negative clockToleranceSec is required.");
  }
  if (!Number.isFinite(minimumEffectSec) || minimumEffectSec < 0) {
    throw new Error("minimumEffectSec must be non-negative.");
  }
  const byId = new Map(events.map(event => [event.id, event]));
  if (byId.size !== events.length || new Set(labels.map(label => label.id)).size !== labels.length) {
    throw new Error("Duplicate event or label ID.");
  }
  const groups = Object.fromEntries(["development", "holdout"].map(set => [set, {
    pairs: 0, appBetter: 0, gpsBetter: 0, inconclusive: 0, skipped: 0, events: [],
  }]));
  for (const label of labels) {
    const x = byId.get(label.id);
    if (!x) throw new Error("Unknown label ID: " + label.id);
    if (x.kind !== "STOP") continue;
    const group = groups[x.set];
    if (!group || label.set !== x.set || label.event !== x.kind
      || Date.parse(label.videoZeroUtc) !== x.zero) throw new Error("Label source mismatch: " + label.id);
    const provisional = label.source === "provisional-visual-review";
    if (label.status !== "labeled"
      || (label.source !== "manual-video-review" && !(allowProvisional && provisional))
      || !Number.isFinite(x.gpsSec) || !Number.isFinite(x.appSec)) {
      group.skipped++;
      continue;
    }
    const range = label.videoRangeSec;
    if (!Array.isArray(range) || range.length !== 2 || !range.every(Number.isFinite)
      || range[0] < 0 || range[0] >= range[1]) throw new Error("Invalid video range: " + label.id);
    const lo = range[0] - clockToleranceSec, hi = range[1] + clockToleranceSec;
    const difference = pairedDifference(x.appSec, x.gpsSec, lo, hi);
    const verdict = difference[1] < -minimumEffectSec ? "appBetter"
      : difference[0] > minimumEffectSec ? "gpsBetter" : "inconclusive";
    group.pairs++;
    group[verdict]++;
    group.events.push({ id: x.id, provisional, verdict, appErrorSec: errorBounds(x.appSec, lo, hi),
      gpsErrorSec: errorBounds(x.gpsSec, lo, hi), appMinusGpsErrorSec: difference });
  }
  return groups;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [manifest, labels, tolerance, flag] = process.argv.slice(2);
  if (!manifest || !labels || tolerance === undefined || (flag && flag !== "--allow-provisional")) {
    throw new Error("Usage: node scripts/score_visual_stop.mjs EVENTS.json LABELS.json CLOCK_TOLERANCE_SEC [--allow-provisional]");
  }
  const readJson = file => JSON.parse(fs.readFileSync(file, "utf8"));
  console.log(JSON.stringify(scoreVisualStops(readJson(manifest), readJson(labels), {
    clockToleranceSec: Number(tolerance), allowProvisional: flag === "--allow-provisional",
  }), null, 2));
}
