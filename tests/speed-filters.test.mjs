import assert from "node:assert/strict";
import { replayCurrentEkf } from "../scripts/lib/replay_current_ekf.mjs";
import {
  replayBiasEkf,
  replayFixTimeKalman,
  replayParticleFilter,
  replayTimestampEkf,
  replayUkf,
} from "../scripts/lib/speed_filters.mjs";

function samples({ count = 240, accelerationG = 0, gpsSpeedKmh = 0 } = {}) {
  return Array.from({ length: count }, (_, index) => ({
    t: index * 50,
    longG: accelerationG,
    appSpeedKmh: 0,
    gpsSpeedKmh: index % 20 === 0 ? gpsSpeedKmh : null,
    gpsAccuracyM: 5,
    gpsSource: "coordinates",
    gpsTimestamp: index % 20 === 0 ? index : null,
  }));
}

const filters = [
  ["timestamp robust EKF", replayTimestampEkf],
  ["bias EKF", replayBiasEkf],
  ["UKF", replayUkf],
  ["particle filter", replayParticleFilter],
];

for (const [name, replay] of filters) {
  const stationary = replay(samples(), {});
  assert.ok(stationary.every((sample) => Number.isFinite(sample.replaySpeedKmh)), `${name} must stay finite`);
  assert.ok(stationary.at(-1).replaySpeedKmh < 2, `${name} boundary drift must remain bounded before ZUPT`);

  const gpsConvergence = replay(samples({ gpsSpeedKmh: 18 }), {});
  assert.ok(gpsConvergence.at(-1).replaySpeedKmh > 12, `${name} must converge toward GPS speed`);
  assert.ok(gpsConvergence.at(-1).replaySpeedKmh < 24, `${name} must not overshoot GPS excessively`);
}

const particleInput = samples({ count: 80, accelerationG: 0.03, gpsSpeedKmh: 8 });
assert.deepEqual(
  replayParticleFilter(particleInput, { seed: 42 }).map((sample) => sample.replaySpeedKmh),
  replayParticleFilter(particleInput, { seed: 42 }).map((sample) => sample.replaySpeedKmh),
  "particle replay must be deterministic for regression tests",
);

const coordinatedTurn = samples({ count: 120, gpsSpeedKmh: 36 }).map((sample) => ({
  ...sample,
  yawRateDps: 10,
  rollRateDps: 0,
  gravityBankDeg: 10,
  vibrationG: 0.1,
}));
const physicsUkf = replayUkf(coordinatedTurn, {
  qSpeed: 1.2,
  qBias: 0.000005,
  gpsSigmaScale: 0.35,
  turnBankSigmaDeg: 10,
  turnYawMinDps: 4,
  turnRollMaxDps: 10,
  turnLongGMax: 0.1,
});
assert.ok(physicsUkf.some((sample) => sample.turnObservationUsed), "physics UKF must use valid steady-turn observations");
assert.ok(physicsUkf.every((sample) => Number.isFinite(sample.replaySpeedKmh)), "physics UKF must remain finite");

const delayedFix = Array.from({ length: 31 }, (_, i) => ({
  t: i * 20, longG: 0.2, appSpeedKmh: 7.2,
  gpsTimestamp: i >= 20 ? 200 : null, gpsSpeedKmh: i >= 20 ? (2 + 0.2 * 9.80665 * 0.2) * 3.6 : null,
  gpsFresh: i >= 20, gpsSource: "sensor", gpsAccuracyM: 5,
}));
const fixed = replayFixTimeKalman(delayedFix);
const arrival = replayFixTimeKalman(delayedFix, { alignFixTime: false });
const truthKmh = (2 + 0.2 * 9.80665 * 0.6) * 3.6;
assert.ok(Math.abs(fixed.at(-1).replaySpeedKmh - truthKmh) < 1e-9);
assert.ok(Math.abs(arrival.at(-1).replaySpeedKmh - truthKmh) > 0.5);
assert.equal(fixed.at(-1).fixTimeUpdates, 1, "repeated callbacks must not update twice");
assert.deepEqual(fixed.slice(0, 20), replayFixTimeKalman(delayedFix.slice(0, 20)), "no update before arrival");
assert.equal(replayFixTimeKalman(delayedFix.filter(s => s.t <= 100 || s.t >= 400)).at(-1).fixTimeUpdates, 0,
  "never bridge an IMU gap to apply an old fix");

const currentFix = replayCurrentEkf(delayedFix);
const currentArrival = replayCurrentEkf(delayedFix, { alignFixTime: false });
assert.equal(currentFix.at(-1).fixTimeUpdates, 1);
assert.ok(currentFix.at(-1).replaySpeedKmh > currentArrival.at(-1).replaySpeedKmh,
  "an older, lower-speed fix must not erase subsequent acceleration");
assert.deepEqual(currentFix.slice(0, 20), replayCurrentEkf(delayedFix.slice(0, 20)));
assert.equal(replayCurrentEkf(delayedFix.filter(s => s.t <= 100 || s.t >= 400)).at(-1).fixTimeUpdates, 0);
const immediate = delayedFix.map(s => s.gpsFresh ? { ...s, gpsTimestamp: 400 } : s);
assert.deepEqual(replayCurrentEkf(immediate), replayCurrentEkf(immediate, { alignFixTime: false }),
  "without a delivery delay both replay modes must agree");

console.log("speed filter tests: OK");
