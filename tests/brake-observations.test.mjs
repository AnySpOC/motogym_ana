import assert from "node:assert/strict";
import { compareBrakeIntervals, integrateLongG, stationaryResidual } from "../scripts/analyze_brake_observations.mjs";

const bias = 0.025;
const trueLongG = -0.2;
const gpsDelta = trueLongG * 9.80665;
const data = Array.from({ length: 131 }, (_, i) => {
  const timeMs = i * 20;
  const fixMs = timeMs >= 1240 ? 1100 : 100;
  const second = fixMs === 1100;
  return { timeMs, longG: bias + (timeMs <= 1100 ? trueLongG : 0), latG: 0, yawRateDps: 0,
    gpsObservationSequence: timeMs >= 260 ? second ? 2 : 1 : 0,
    gpsFixRelativeMs: fixMs, gpsSpeedKmh: (4 + (second ? gpsDelta : 0)) * 3.6,
    gpsSource: "sensor", gpsFresh: true, gpsAccuracyM: 5 };
});
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, String(a) + " vs " + b);
const stationary = stationaryResidual(data, [1600, 2400]);
near(stationary.medianG, bias);
near(stationary.madG, 0);
const [pair] = compareBrakeIntervals(data, { endMs: 1500, residualG: stationary.medianG });
assert.deepEqual([pair.fromMs, pair.toMs], [100, 1100]);
near(pair.differenceMps, bias * 9.80665);
near(pair.correctedDifferenceMps, 0);
near(integrateLongG(data, 105, 595), (bias + trueLongG) * 9.80665 * 0.49);
const gap = data.filter(s => s.timeMs <= 500 || s.timeMs >= 680);
assert.equal(integrateLongG(gap, 100, 1100), null);
assert.equal(compareBrakeIntervals(gap, { endMs: 1500 }).length, 0);
assert.equal(stationaryResidual(data.filter(s => s.timeMs < 1760 || s.timeMs > 1900), [1600, 2400]), null);
assert.equal(stationaryResidual(data.map(s => s.timeMs === 2000 ? { ...s, yawRateDps: 8 } : s), [1600, 2400]), null);
assert.equal(compareBrakeIntervals(data.map(s => ({ ...s, gpsSource: "position" })), { endMs: 1500 }).length, 0);
assert.equal(integrateLongG(data.map(s => s.timeMs === 500 ? { ...s, motionColumnsValid: false } : s), 100, 1100), null);
console.log("brake observation tests: OK");
