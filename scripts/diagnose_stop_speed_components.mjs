import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { interpolate, loadCsvCollection, loadGpx } from "./evaluate_existing_runs.mjs";

const G = 9.80665;

export function integrateLongG(samples, startMs, endMs) {
  if (endMs < startMs) return null;
  let covered = startMs, deltaSpeedMs = 0;
  for (let i = 1; i < samples.length && covered < endMs; i++) {
    const a = samples[i - 1], b = samples[i];
    if (b.timeMs <= covered) continue;
    const span = b.timeMs - a.timeMs;
    if (a.timeMs > covered || span > 100 || span <= 0 || a.motionColumnsValid === false
      || b.motionColumnsValid === false || !Number.isFinite(a.longG) || !Number.isFinite(b.longG)) return null;
    const right = Math.min(b.timeMs, endMs);
    const leftG = a.longG + (b.longG - a.longG) * (covered - a.timeMs) / span;
    const rightG = a.longG + (b.longG - a.longG) * (right - a.timeMs) / span;
    deltaSpeedMs += (leftG + rightG) / 2 * (right - covered) / 1000 * G;
    covered = right;
  }
  return covered === endMs ? deltaSpeedMs : null;
}

export function diagnoseStop(run, track, rangeMs) {
  const [left, right] = rangeMs;
  const samples = run.samples.filter(s => s.phase === "running");
  const seen = new Set();
  const fixes = [];
  for (const s of samples) {
    const at = s.gpsFixRelativeMs;
    if (s.timeMs > right) break;
    if (!s.gpsFresh || s.gpsSource !== "sensor" || !Number.isFinite(s.gpsAccuracyM) || s.gpsAccuracyM > 15
      || !Number.isFinite(s.gpsSpeedKmh) || s.gpsSpeedKmh < 0 || !Number.isFinite(at) || at > s.timeMs
      || s.timeMs - at > 450 || at < left - 6000 || seen.has(at)) continue;
    seen.add(at);
    fixes.push({ at, seenAt: s.timeMs, speedKmh: s.gpsSpeedKmh });
  }
  return [left, (left + right) / 2, right].map(endpointMs => {
    const anchors = fixes.filter(f => f.seenAt <= endpointMs && f.at < endpointMs);
    const latestEligible = anchors.filter(f => f.speedKmh >= 0.65 * 3.6 && endpointMs - f.at <= 3000).at(-1);
    return { endpointMs, goproAtEndpointKmh: interpolate(track.points, run.startMs + endpointMs, 450), anchors: anchors.map(f => {
      const delta = integrateLongG(samples, f.at, endpointMs);
      const reference = interpolate(track.points, run.startMs + f.at, 450);
      const imuDeltaKmh = delta === null ? null : delta * 3.6;
      return {
        ...f, latestEligible: f === latestEligible,
        goproAtAnchorKmh: reference,
        phoneMinusGoproKmh: reference === null ? null : f.speedKmh - reference,
        imuDeltaKmh,
        phoneEndpointKmh: imuDeltaKmh === null ? null : f.speedKmh + imuDeltaKmh,
        goproAnchoredEndpointKmh: reference === null || imuDeltaKmh === null ? null : reference + imuDeltaKmh,
      };
    }) };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [csv, gpx, labelsOrId, start, end] = process.argv.slice(2);
  if (!csv || !gpx || !labelsOrId) throw new Error("Usage: node scripts/diagnose_stop_speed_components.mjs LOG.csv CAMERA.gpx LABELS.json | LOG.csv CAMERA.gpx RUN_ID START_MS END_MS");
  const manual = start !== undefined || end !== undefined;
  if (manual && (start === undefined || end === undefined || ![+start, +end].every(Number.isFinite) || +start >= +end)) {
    throw new Error("Pass an increasing START_MS END_MS interval relative to app START");
  }
  const labels = manual ? [] : JSON.parse(fs.readFileSync(labelsOrId, "utf8"));
  const track = loadGpx(gpx);
  const results = loadCsvCollection(csv).flatMap(run => {
    const label = labels.find(l => l.event === "STOP" && l.status === "labeled"
      && (Date.parse(l.runStartUtc) === run.startMs || Number(l.id?.split("-").at(-2)) === run.startMs));
    const range = manual && run.name.split("#").at(-1) === labelsOrId ? [+start, +end]
      : label?.videoRangeSec?.map(s => Math.round(Date.parse(label.videoZeroUtc) + s * 1000 - run.startMs));
    if (!range) return [];
    return [{ run: run.name, evaluationWindowMs: range, windowSource: manual ? "manual" : "visual-label",
      estimates: diagnoseStop(run, track, range) }];
  });
  if (!results.length) throw new Error("No matching runs with stop windows");
  console.log(JSON.stringify({
    note: "Exploratory, no clock-offset fit. GoPro GPX speed is smoothed position-derived speed, not ground truth. Signed endpoint speeds retain overshoot. The latest eligible anchor is a CSV approximation.",
    results,
  }, null, 2));
}
