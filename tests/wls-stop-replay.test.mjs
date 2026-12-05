import assert from "node:assert/strict";
import { fitStopWindow } from "../scripts/replay_wls_stop.mjs";

function run(floor = 0) {
  return Array.from({ length: 321 }, (_, i) => {
    const timeMs = 1500 + i * 20;
    const fix = Math.floor((timeMs - 100) / 500) * 500;
    const v = floor + 2 * Math.max(0, Math.min(1.5, (5000 - fix) / 1000));
    return { phase: "running", timeMs, longG: timeMs >= 3500 && timeMs < 5000 ? -2 / 9.80665 : 0,
      latG: 0, yawRateDps: 0, gpsFixRelativeMs: fix, gpsSpeedKmh: v * 3.6,
      gpsAccuracyM: 5, gpsFresh: true, gpsSource: "sensor" };
  });
}
const stopped = fitStopWindow(run(), 6400, 7800);
assert.equal(stopped.reason, "accepted");
assert.ok(stopped.candidateMs >= 4900 && stopped.candidateMs <= 5300);
assert.equal(fitStopWindow(run(0.35), 6400, 7800).candidateMs, undefined, "steady creep must not become a stop");
assert.equal(fitStopWindow(run(), 6400, null).reason, "no-confirmation");
assert.equal(fitStopWindow(run().filter(s => s.timeMs < 4700 || s.timeMs > 4850), 6400, 7800).reason, "imu-gap");
assert.equal(fitStopWindow(run().map(s => ({ ...s, gpsFresh: false })), 6400, 7800).reason, "insufficient-observations");
assert.equal(fitStopWindow(run(), 6400, 6420).candidateMs, undefined, "uncertain comparison without enough post-stop support");
console.log("weighted stop replay tests: OK");
