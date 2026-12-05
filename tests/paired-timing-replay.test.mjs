import assert from "node:assert/strict";
import { estimateQuietStop } from "../scripts/replay_paired_timing.mjs";

const samples = Array.from({ length: 251 }, (_, i) => {
  const timeMs = 2000 + i * 20;
  const fixMs = 2000 + Math.max(0, Math.floor((timeMs - 2100) / 1000)) * 1000;
  return { timeMs, phase: "running", longG: timeMs < 3000 ? -0.12 : 0, latG: 0, yawRateDps: 0,
    gpsSource: "sensor", gpsFresh: true, gpsAccuracyM: 5, gpsFixRelativeMs: fixMs,
    gpsSpeedKmh: fixMs < 3000 ? 7.2 : 0.36 };
});
assert.deepEqual(estimateQuietStop(samples, 7000, 6800), { estimateMs: 3800, quietAt: 3000 });
assert.equal(estimateQuietStop(samples, 7000, null), null, "recorded GPS stop evidence required");
assert.equal(estimateQuietStop(samples.map(s => ({ ...s, longG: 0 })), 7000, 7000), null, "no braking");
assert.equal(estimateQuietStop(samples.map(s => ({ ...s, gpsSpeedKmh: 2.2 })), 7000, 7000), null, "steady crawl");
assert.equal(estimateQuietStop(samples.map(s => s.timeMs >= 5000 && s.timeMs <= 5200
  ? { ...s, longG: 0.2 } : s), 7000, 7000), null, "reacceleration");
assert.equal(estimateQuietStop(samples.filter(s => s.timeMs < 5000 || s.timeMs > 5200), 7000, 7000), null,
  "sensor gap after the candidate");
assert.equal(estimateQuietStop(samples.map(s => ({ ...s, gpsSource: "position" })), 7000, 7000), null,
  "no direct GPS observations");
assert.equal(estimateQuietStop(samples.map(s => s.timeMs >= 5000
  ? { ...s, gpsSpeedKmh: 2.2 } : s), 7000, 7000), null, "renewed motion after low-speed GPS");
console.log("paired timing replay tests: OK");
