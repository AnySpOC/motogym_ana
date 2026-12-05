import fs from "node:fs";
import { pathToFileURL } from "node:url";

const criteria = { minimumRuns: 20, minimumDays: 2, durationP95Sec: 0.5, durationMaxSec: 1,
  startP95Sec: 0.3, stopP95Sec: 0.5 };

function errors(estimate, [lo, hi]) {
  return [estimate - hi, estimate - lo];
}

function worstAbsolute([lo, hi]) {
  return Math.max(Math.abs(lo), Math.abs(hi));
}

function p95(values) {
  return values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1] : null;
}

export function auditVisualTiming(events, labels, {
  buildId, clockToleranceSec, durationClockToleranceSec, exploratory = false,
} = {}) {
  if ((!exploratory && (typeof buildId !== "string" || !buildId.trim()))
    || ![clockToleranceSec, durationClockToleranceSec].every(x => Number.isFinite(x) && x >= 0)) {
    throw new Error("A release build ID and measured non-negative clock tolerances are required.");
  }
  const byId = new Map(events.map(e => [e.id, e]));
  const labelById = new Map(labels.map(l => [l.id, l]));
  if (byId.size !== events.length || labelById.size !== labels.length) throw new Error("Duplicate event or label.");
  for (const label of labels) {
    const x = byId.get(label.id);
    if (!x || label.event !== x.kind || label.set !== x.set || Date.parse(label.videoZeroUtc) !== x.zero) {
      throw new Error("Label does not match its reference: " + label.id);
    }
  }
  const groups = new Map();
  for (const x of events) {
    if (x.set !== "holdout" || !["START", "STOP"].includes(x.kind)) continue;
    const suffix = "-" + x.kind;
    const runId = x.runId ?? (x.id.endsWith(suffix) ? x.id.slice(0, -suffix.length) : null);
    if (!runId || !Number.isFinite(x.zero)) throw new Error("Missing run identity or video origin: " + x.id);
    const pair = groups.get(runId) ?? {};
    if (pair[x.kind]) throw new Error("Duplicate entry for run: " + runId);
    pair[x.kind] = x;
    groups.set(runId, pair);
  }
  const rows = [], missing = [];
  const days = new Set();
  function range(x) {
    const label = labelById.get(x.id);
    if (label?.status !== "labeled"
      || (label.source !== "manual-video-review" && !(exploratory && label.source === "provisional-visual-review"))) return null;
    const r = label.videoRangeSec;
    if (!Array.isArray(r) || r.length !== 2 || !r.every(Number.isFinite) || r[0] < 0 || r[0] >= r[1]) {
      throw new Error("Invalid reference interval: " + x.id);
    }
    return r;
  }
  for (const [runId, pair] of groups) {
    const a = pair.START, b = pair.STOP;
    if (!a || !b) { missing.push({ runId, reason: "MISSING_EVENT" }); continue; }
    if (a.zero !== b.zero) { missing.push({ runId, reason: "DIFFERENT_VIDEO_ORIGIN" }); continue; }
    if (!exploratory && (a.buildId !== buildId || b.buildId !== buildId)) {
      missing.push({ runId, reason: "BUILD_NOT_VERIFIED" }); continue;
    }
    const start = range(a), stop = range(b);
    if (!start || !stop) { missing.push({ runId, reason: "PAIRED_LABEL_REQUIRED" }); continue; }
    if (![a.appSec, b.appSec].every(Number.isFinite) || b.appSec <= a.appSec) {
      missing.push({ runId, reason: "MISSING_APP_DETECTION" }); continue;
    }
    if (stop[0] <= start[1]) throw new Error("START and STOP reference ranges overlap: " + runId);
    const day = new Date(a.zero + start[0] * 1000 + 9 * 3600000).toISOString().slice(0, 10);
    days.add(day);
    const expanded = ([lo, hi], tolerance) => [lo - tolerance, hi + tolerance];
    const duration = b.appSec - a.appSec;
    const videoDurationSec = expanded([stop[0] - start[1], stop[1] - start[0]], durationClockToleranceSec);
    rows.push({ runId, durationSec: duration, videoDurationSec,
      startErrorSec: errors(a.appSec, expanded(start, clockToleranceSec)),
      stopErrorSec: errors(b.appSec, expanded(stop, clockToleranceSec)),
      durationErrorSec: errors(duration, videoDurationSec) });
  }
  const metrics = {
    startP95Sec: p95(rows.map(r => worstAbsolute(r.startErrorSec))),
    stopP95Sec: p95(rows.map(r => worstAbsolute(r.stopErrorSec))),
    durationP95Sec: p95(rows.map(r => worstAbsolute(r.durationErrorSec))),
    durationMaxSec: rows.length ? Math.max(...rows.map(r => worstAbsolute(r.durationErrorSec))) : null,
  };
  const enough = rows.length >= criteria.minimumRuns && days.size >= criteria.minimumDays && !missing.length;
  const meets = Object.entries(metrics).every(([key, value]) => value !== null && value <= criteria[key] + 1e-9);
  return { status: exploratory ? "EXPLORATORY_ONLY" : enough
      ? (meets ? "TIMING_GATE_PASSED" : "TIMING_GATE_FAILED") : "FIELD_EVIDENCE_REQUIRED",
    criteria, metrics, eligibleRuns: rows.length, holdoutRuns: groups.size, distinctDaysJst: days.size, missing, rows };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [eventsFile, labelsFile, buildId, offset, drift] = process.argv.slice(2);
  if (!eventsFile || !labelsFile || !buildId || !offset?.trim() || !drift?.trim()) {
    throw new Error("Usage: node scripts/audit_visual_timing.mjs EVENTS.json LABELS.json BUILD_ID CLOCK_TOL_SEC DURATION_CLOCK_TOL_SEC");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const result = auditVisualTiming(read(eventsFile), read(labelsFile), {
    buildId, clockToleranceSec: Number(offset), durationClockToleranceSec: Number(drift),
    exploratory: buildId === "--exploratory",
  });
  console.log(JSON.stringify(result, null, 2));
  if (buildId !== "--exploratory" && result.status !== "TIMING_GATE_PASSED") process.exitCode = 1;
}
