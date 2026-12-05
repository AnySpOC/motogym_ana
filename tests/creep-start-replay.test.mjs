import assert from "node:assert/strict";
import { estimateCreepStart } from "../scripts/replay_creep_start.mjs";

function timeline(speeds, { ready = true, motion = true, source = "sensor" } = {}) {
  const fixes = [-4800, -3700, -2700, -1700, -800];
  const arrivals = [-4600, -3000, -2550, -1550, -650];
  let index = -1;
  return Array.from({ length: 231 }, (_, i) => {
    const timeMs = -4600 + i * 20;
    if (timeMs >= arrivals[index + 1]) index++;
    return {
      phase: "prestart", timeMs, autoStartReady: ready && timeMs <= -4000,
      gpsObservationSequence: index + 1, gpsFresh: true, gpsSource: source, gpsAccuracyM: 7,
      gpsFixRelativeMs: fixes[index], gpsSpeedKmh: speeds[index] * 3.6,
      longG: motion && timeMs >= -3600 && timeMs <= -3200 ? 0.055 : 0, yawRateDps: 0,
    };
  });
}

const rising = [0, 0.2, 0.35, 0.49, 0.55];
assert.equal(estimateCreepStart(timeline(rising)), -3700, "use fix time despite delayed delivery");
assert.equal(estimateCreepStart(timeline([0, 0.02, 0.02, 0.02, 0.02])), null, "stationary vibration");
assert.equal(estimateCreepStart(timeline([0, 0.25, 0.25, 0.25, 0.25])), null, "no rising speed");
assert.equal(estimateCreepStart(timeline([0, 0.25, 0.48, 0, 0.6])), null, "stop before the real launch");
assert.equal(estimateCreepStart(timeline(rising, { ready: false })), null, "no verified standstill");
assert.equal(estimateCreepStart(timeline(rising, { motion: false })), null, "no IMU corroboration");
assert.equal(estimateCreepStart(timeline(rising, { source: "position" })), null, "no direct GPS speeds");
assert.equal(estimateCreepStart(timeline(rising).filter(s => s.gpsObservationSequence < 3)), null, "incomplete evidence");
assert.equal(estimateCreepStart(timeline(rising).map(s => ({ ...s, gpsObservationSequence: 1 }))), null,
  "duplicate callbacks do not count as evidence");
console.log("creep START replay tests: OK");
