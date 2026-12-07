import assert from "node:assert/strict";
import { replayBrakeStopPrediction } from "../scripts/replay_brake_stop_prediction.mjs";

const fixes = new Map([[4000, 0.22], [5000, 0.09]]);
function samples({ gps = fixes, motionFrom = Infinity, gapAt = Infinity, brake = true } = {}) {
  const rows = [];
  for (let t = 0; t <= 8000; t += 20) {
    if (t >= gapAt && t < gapAt + 240) continue;
    rows.push({
      phase: "running", timeMs: t,
      longG: t >= motionFrom ? 0.12 : brake && t >= 2600 && t < 3500 ? -0.18 : 0.01,
      latG: 0.01, yawRateDps: 1,
      gpsFresh: gps.has(t), gpsSource: "sensor", gpsSpeedKmh: gps.get(t) * 3.6,
      gpsAccuracyM: 5, gpsFixRelativeMs: t,
    });
  }
  return rows;
}

const replay = options => replayBrakeStopPrediction(samples(options), 8000, 8000, 8000);
const stop = replay();
assert.equal(stop.reason, "corroborated");
assert.deepEqual(stop.candidate, { onsetMs: 3500, availableMs: 3800 });
assert.equal(stop.gpsSupportMs, 5000);
assert.equal(stop.boundedAdvanceMs, 3000);
assert.equal(stop.rawAdvanceMs, 4500);
assert.equal(replay({ brake: false }).reason, "no-continuous-imu-candidate");
assert.equal(replay({ motionFrom: 5700 }).reason, "no-continuous-imu-candidate");
assert.equal(replay({ gapAt: 5200 }).reason, "no-continuous-imu-candidate");
assert.equal(replay({ gps: new Map() }).reason, "gps-cannot-corroborate");
assert.equal(replay({ gps: new Map([[4000, 0.5], [5000, 0.5]]) }).reason, "gps-cannot-corroborate");
assert.equal(replay({ gps: new Map([[...fixes][0], [...fixes][1], [6000, 1]]) }).reason, "gps-cannot-corroborate");
assert.equal(replayBrakeStopPrediction(samples(), 4200, 4200, 4200).reason, "gps-cannot-corroborate");
console.log("IMU-first brake stop replay checks passed.");
