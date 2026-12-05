import assert from "node:assert/strict";
import { reviseTimestamp, sustainedSpeedAt } from "../scripts/replay_ekf_timing.mjs";

const track = (from, speed, count = 9) => Array.from({ length: count }, (_, i) => ({
  timeMs: from + i * 50, replaySpeedKmh: speed, fixTimeUpdates: 1,
}));
assert.equal(reviseTimestamp("START", 1500, 3300, track(1700, 0.8)), 1500,
  "speed confirms the onset without replacing it with the crossing time");
assert.equal(reviseTimestamp("START", 1500, 3300, track(1700, 0)), null);
assert.equal(reviseTimestamp("STOP", { quietAt: 3000, estimateMs: 3350 }, 3900, track(3000, 0.7)), 3350,
  "the IMU/GPS timing bound still applies");
assert.equal(reviseTimestamp("STOP", { quietAt: 3000, estimateMs: 3350 }, 3900, track(3000, 2.5)), null,
  "do not move the STOP when replay still indicates crawl");
assert.equal(reviseTimestamp("STOP", null, 3900, track(3000, 0)), null, "EKF alone cannot trigger STOP");
assert.equal(sustainedSpeedAt([...track(3000, 0, 3), ...track(3350, 0, 4)],
  { fromMs: 3000, toMs: 3900, maximumKmh: 1.3 }), null, "do not count a sensor gap as quiet time");
assert.equal(sustainedSpeedAt(track(3000, 0).map(s => ({ ...s, fixTimeUpdates: 0 })),
  { fromMs: 3000, toMs: 3900, maximumKmh: 1.3 }), null, "need at least one accepted speed observation");
console.log("EKF timing replay tests: OK");
