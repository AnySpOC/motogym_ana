import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { scoreVisualStops } from "./score_visual_stop.mjs";

const G = 9.80665;
const MAX_FIX_AGE_MS = 2000;
const MAX_SAMPLE_GAP_MS = 100;
const MAX_BACKDATE_SEC = 3;

export function replayImuStop(samples, trace = {}) {
  let anchor = null, previous = null, candidate = null, pending = null, lastSequence = null;
  let deltaV = 0, braking = 0, lastBrakeAt = -Infinity;
  const history = [];
  for (const s of samples) {
    if (s.phase === "prestart" || !Number.isFinite(s.timeMs)) continue;
    if (!Number.isFinite(s.longG) || !Number.isFinite(s.latG) || !Number.isFinite(s.yawRateDps)) {
      anchor = previous = candidate = pending = null;
      history.length = 0;
      continue;
    }
    const dt = previous ? s.timeMs - previous.timeMs : 0;
    if (dt < 0 || dt > MAX_SAMPLE_GAP_MS) {
      anchor = candidate = pending = null;
      history.length = 0;
    } else if (anchor && dt > 0) {
      deltaV += G * (previous.longG + s.longG) / 2 * dt / 1000;
      braking += G * Math.max(0, -(previous.longG + s.longG) / 2 - 0.03) * dt / 1000;
    }
    history.push(s);
    while (history.length > 1 && history[1].timeMs < s.timeMs - MAX_FIX_AGE_MS) history.shift();
    if (s.gpsObservationSequence > 0 && s.gpsObservationSequence !== lastSequence) {
      lastSequence = s.gpsObservationSequence;
      const fix = s.gpsFixRelativeMs;
      const age = s.timeMs - fix;
      const speedMs = s.gpsSpeedKmh / 3.6;
      const usable = s.gpsFresh && s.gpsSource === "sensor"
        && Number.isFinite(s.gpsSpeedKmh) && Number.isFinite(s.gpsAccuracyM) && s.gpsAccuracyM <= 15
        && Number.isFinite(fix) && age >= 0 && age <= 300;
      if (usable && speedMs >= 0.8 && (candidate ? fix >= candidate.atMs : true)) {
        anchor = candidate = pending = null;
        if (speedMs >= 0.9 && fix >= history[0].timeMs) {
          anchor = { atMs: fix, speedMs };
          trace.anchors = (trace.anchors ?? 0) + 1;
          deltaV = braking = 0;
          lastBrakeAt = -Infinity;
          for (let i = 1; i < history.length; i++) {
            const a = history[i - 1], b = history[i];
            if (b.timeMs <= fix || b.timeMs <= a.timeMs) continue;
            const span = b.timeMs - Math.max(fix, a.timeMs);
            const left = b.longG + (a.longG - b.longG) * span / (b.timeMs - a.timeMs);
            const mean = (left + b.longG) / 2;
            deltaV += G * mean * span / 1000;
            braking += G * Math.max(0, -mean - 0.03) * span / 1000;
            if (mean < -0.05) lastBrakeAt = b.timeMs;
          }
        }
      }
    }
    previous = s;
    if (!anchor) continue;
    if (s.longG < -0.05) lastBrakeAt = s.timeMs;
    const quiet = Math.abs(s.longG) < 0.05 && Math.abs(s.latG) < 0.08 && Math.abs(s.yawRateDps) < 4;
    if (!quiet) {
      candidate = pending = null;
      continue;
    }
    if (candidate) continue;
    const elapsed = s.timeMs - anchor.atMs;
    const speedMs = anchor.speedMs + deltaV;
    // Conservative starting bounds for a replay hypothesis, not calibrated sensor uncertainties.
    const margin = 0.15 + 0.12 * elapsed / 1000;
    const brakeSupported = elapsed <= MAX_FIX_AGE_MS && s.timeMs - lastBrakeAt <= 1200 && braking >= 0.35;
    if (brakeSupported && (!Number.isFinite(trace.nearestQuietSpeedMs)
      || Math.abs(speedMs) < Math.abs(trace.nearestQuietSpeedMs))) trace.nearestQuietSpeedMs = speedMs;
    if (brakeSupported && speedMs >= -0.45 && speedMs <= 0.16 && speedMs + margin <= 0.5) {
      pending ??= { atMs: s.timeMs, speedMs, anchorAtMs: anchor.atMs };
      if (s.timeMs - pending.atMs >= 150) candidate = pending;
    } else {
      pending = null;
    }
  }
  return candidate;
}

export function proposeStopTimestamp(event, candidate, appStartMs) {
  if (!candidate || !Number.isFinite(event.gpsSec) || candidate.atMs < 1500) return event.appSec;
  const candidateSec = (appStartMs - event.zero + candidate.atMs) / 1000;
  return Math.min(event.appSec, Math.max(event.gpsSec - MAX_BACKDATE_SEC, candidateSec));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [manifest, labelFile, ...csvs] = process.argv.slice(2);
  if (!manifest || !labelFile || !csvs.length) {
    throw new Error("Usage: node scripts/replay_imu_stop.mjs EVENTS.json LABELS.json LOG.csv [...]");
  }
  const events = JSON.parse(fs.readFileSync(manifest, "utf8"));
  const labels = JSON.parse(fs.readFileSync(labelFile, "utf8"));
  const runs = new Map(csvs.flatMap(loadCsvCollection).map(r => [r.startMs, r]));
  const diagnostics = [];
  const paired = events.map(event => {
    if (event.kind !== "STOP") return event;
    const startMs = Number(event.id.match(/-(\d+)-STOP$/)?.[1]);
    const run = runs.get(startMs);
    if (!run) return { ...event, gpsSec: null };
    const stop = run.events.find(e => e.type === "STOP");
    if (!stop) return { ...event, gpsSec: null };
    if (Math.abs((stop.t - event.zero) / 1000 - event.appSec) > 0.01) {
      throw new Error("Recorded STOP differs from manifest: " + event.id);
    }
    const trace = {};
    const candidate = replayImuStop(run.samples.filter(s => s.t <= stop.t && s.t >= stop.t - 6500), trace);
    const adjusted = proposeStopTimestamp(event, candidate, startMs);
    diagnostics.push({ id: event.id, set: event.set, candidate: Boolean(candidate),
      rawAdvanceMs: candidate ? Math.round(stop.t - startMs - candidate.atMs) : null,
      retainedAdvanceMs: Math.round((event.appSec - adjusted) * 1000),
      anchors: trace.anchors ?? 0, nearestQuietSpeedMs: trace.nearestQuietSpeedMs ?? null });
    return { ...event, gpsSec: Number.isFinite(event.gpsSec) ? event.appSec : null, appSec: adjusted };
  });
  const scores = scoreVisualStops(paired, labels, { clockToleranceSec: 1, allowProvisional: true });
  console.log(JSON.stringify({ comparison: "candidate vs saved STOP; gpsBetter means saved STOP wins; replay bounded by recorded STOP",
    scores, diagnostics }, null, 2));
}
