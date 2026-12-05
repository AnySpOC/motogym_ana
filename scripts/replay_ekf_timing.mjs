import fs from "node:fs";
import { pathToFileURL } from "node:url";
import { loadCsvCollection } from "./evaluate_existing_runs.mjs";
import { replayCurrentEkf } from "./lib/replay_current_ekf.mjs";
import { estimateCreepStart } from "./replay_creep_start.mjs";
import { estimateQuietStop } from "./replay_paired_timing.mjs";
import { auditVisualTiming } from "./audit_visual_timing.mjs";

export function sustainedSpeedAt(samples, { fromMs, toMs, minimumKmh = 0, maximumKmh = Infinity }) {
  let first = null, previous = null;
  for (const s of samples) {
    if (s.timeMs < fromMs || s.timeMs > toMs) continue;
    const t = s.timeMs, speed = s.replaySpeedKmh;
    if (previous !== null && (t <= previous || t - previous > 100)) first = null;
    previous = t;
    if (!Number.isFinite(speed) || speed < minimumKmh || speed > maximumKmh || !(s.fixTimeUpdates > 0)) {
      first = null;
      continue;
    }
    first ??= t;
    if (t - first >= 250) return first;
  }
  return null;
}

export function reviseTimestamp(kind, candidate, recordedMs, replayed) {
  if (candidate === null || !Number.isFinite(recordedMs)) return null;
  if (kind === "START") {
    const movingAt = sustainedSpeedAt(replayed, { fromMs: candidate, toMs: recordedMs, minimumKmh: 0.6 });
    // Do not substitute threshold-crossing time for onset: speed corroborates the earlier candidate.
    return movingAt !== null && movingAt <= candidate + 1500 ? candidate : null;
  }
  if (kind !== "STOP") return null;
  const lowAt = sustainedSpeedAt(replayed, {
    fromMs: candidate.quietAt, toMs: recordedMs, maximumKmh: 1.3,
  });
  if (lowAt === null) return null;
  const estimate = Math.max(lowAt, candidate.estimateMs);
  return estimate < recordedMs ? estimate : null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [eventsFile, labelsFile, ...csvs] = process.argv.slice(2);
  if (!eventsFile || !labelsFile || !csvs.length) {
    throw new Error("Usage: node scripts/replay_ekf_timing.mjs EVENTS.json LABELS.json LOG.csv [...]");
  }
  const read = file => JSON.parse(fs.readFileSync(file, "utf8"));
  const events = read(eventsFile), labels = read(labelsFile);
  const runs = new Map(csvs.flatMap(loadCsvCollection).map(r => [r.startMs, r]));
  const opts = { exploratory: true, clockToleranceSec: 1, durationClockToleranceSec: 0.05 };
  const replayable = new Map();
  for (const e of events) {
    if (!["START", "STOP"].includes(e.kind) || !Number.isFinite(e.appSec)) continue;
    const run = runs.get(Number(e.id.match(/-(\d+)-(START|STOP)$/)?.[1]));
    const source = run?.events.find(x => x.type === e.kind);
    if (!source || Math.abs((source.t - e.zero) / 1000 - e.appSec) > 0.01) continue;
    const recordedMs = source.t - run.startMs;
    const originVideoMs = run.startMs - e.zero;
    const candidate = e.kind === "START" ? estimateCreepStart(run.samples, recordedMs)
      : estimateQuietStop(run.samples, recordedMs, Number.isFinite(e.gpsSec) ? e.gpsSec * 1000 - originVideoMs : null);
    if (candidate === null) continue;
    const samples = run.samples.filter(s => s.t <= source.t && s.t >= source.t - 8000);
    replayable.set(e.id, { candidate, recordedMs, originVideoMs, samples });
  }
  function evaluate(alignFixTime) {
    const diagnostics = [];
    const revised = events.map(e => {
      const input = replayable.get(e.id);
      if (!input) return e;
      const replayed = replayCurrentEkf(input.samples, { alignFixTime });
      const candidate = reviseTimestamp(e.kind, input.candidate, input.recordedMs, replayed);
      const appSec = candidate === null ? e.appSec : (input.originVideoMs + candidate) / 1000;
      diagnostics.push({ id: e.id, kind: e.kind, accepted: candidate !== null,
        advanceMs: Math.round((e.appSec - appSec) * 1000), gpsUpdates: replayed.at(-1)?.fixTimeUpdates ?? 0 });
      return { ...e, appSec };
    });
    return { diagnostics, score: auditVisualTiming(revised, labels, opts) };
  }
  console.log(JSON.stringify({
    note: "Saved timestamp only, existing START/STOP required. Exploratory, not a live false-detection test.",
    baseline: auditVisualTiming(events, labels, opts), arrival: evaluate(false), fixTime: evaluate(true),
  }, null, 2));
}
