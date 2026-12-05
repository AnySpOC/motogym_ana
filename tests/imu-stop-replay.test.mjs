import assert from "node:assert/strict";
import { proposeStopTimestamp, replayImuStop } from "../scripts/replay_imu_stop.mjs";

function samples({ crawl = false, noBrake = false, resume = false, gap = false } = {}) {
  return Array.from({ length: 151 }, (_, i) => {
    const timeMs = 2000 + i * 10;
    const afterFix = timeMs >= 2250;
    const braking = !noBrake && timeMs >= 2150 && timeMs < 2800;
    return {
      timeMs, longG: braking ? (crawl ? -0.13 : -0.26) : (resume && timeMs >= 3150 ? 0.2 : 0),
      latG: 0, yawRateDps: 0,
      gpsObservationSequence: afterFix ? 1 : 0, gpsFixRelativeMs: 2150,
      gpsSpeedKmh: 6.12, gpsFresh: afterFix, gpsSource: "sensor", gpsAccuracyM: 5,
    };
  }).filter(s => !gap || s.timeMs <= 2650 || s.timeMs >= 2800);
}

const candidate = replayImuStop(samples());
assert.ok(candidate && candidate.atMs >= 2800 && candidate.atMs <= 2820);
assert.equal(candidate.anchorAtMs, 2150, "use acquisition time, not the delivery sample");
assert.equal(replayImuStop(samples({ crawl: true })), null);
assert.equal(replayImuStop(samples({ noBrake: true })), null);
assert.equal(replayImuStop(samples({ resume: true })), null);
assert.equal(replayImuStop(samples({ gap: true })), null);
assert.equal(proposeStopTimestamp({ zero: 0, appSec: 4, gpsSec: 6 }, candidate, 0), 3);
assert.equal(proposeStopTimestamp({ zero: 0, appSec: 2, gpsSec: 4 }, candidate, 0), 2);
assert.equal(proposeStopTimestamp({ zero: 0, appSec: 4 }, candidate, 0), 4);
console.log("IMU-first STOP replay tests: OK");
