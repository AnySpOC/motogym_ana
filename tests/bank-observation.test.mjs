import assert from "node:assert/strict";
import { calibrateStationary, createSimulationHarness } from "./app-simulation-harness.mjs";

const basis = [
  { up: [0, 0, 1], forward: [0, 1, 0], sign: 1 },
  { up: [0.5, -0.5, Math.SQRT1_2], forward: [Math.SQRT1_2, Math.SQRT1_2, 0], sign: -1 },
];
const results = [];
for (const { up, forward, sign } of basis) {
  const harness = createSimulationHarness();
  calibrateStationary(harness, up);
  harness.api.startManualMeasurement();
  const { state } = harness.api;
  assert.equal(state.mode, "running");
  const lateral = up.map((_, i) => up[(i + 1) % 3] * forward[(i + 2) % 3] - up[(i + 2) % 3] * forward[(i + 1) % 3]);
  Object.assign(state, { forwardAxis: "vector", forwardVector: forward, lateralVector: lateral });
  const baseline = harness.api.createMotionEkf();
  const dt = harness.dtMs / 1000;
  function step(angleDeg, rollRate, yawRate = 0, overrides = {}) {
    const angle = angleDeg * Math.PI / 180;
    const gravity = up.map((value, i) => Math.cos(angle) * value + Math.sin(angle) * lateral[i]);
    const gyroVector = gravity.map((value, i) => value * yawRate + forward[i] * rollRate);
    harness.step({ gravityX: gravity[0], gravityY: gravity[1], gravityZ: gravity[2], gyroVector, ...overrides });
    baseline.update({ longG: 0, latG: 0, bankDeg: angleDeg, rollRateDps: rollRate, yawRate, bankVariance: 30 }, dt);
  }
  for (let i = 1; i <= 60; i++) step(sign * i * 0.5, -sign * 30);
  assert.ok(Math.abs(state.bankDeg - sign * 30) < 1, "known roll angle must agree on both mounts");
  for (let i = 0; i < 240; i++) step(sign * 12, 0, sign * 45);
  assert.equal(state.bankObservationMode, "gravity-rejected-turn");
  const turnError = Math.abs(state.bankDeg - sign * 30);
  const legacyError = Math.abs(baseline.value().bankDeg - sign * 30);
  assert.ok(turnError < legacyError / 3, `biased gravity during turn: ${legacyError} -> ${turnError} deg`);
  for (let i = 0; i < 60; i++) step(sign * 30, 0, 0, { gravityAvailable: false });
  assert.equal(state.bankObservationMode, "gyro-only");
  assert.equal(state.gravityBankDeg, null);
  const bankBeforeGap = state.bankDeg;
  harness.gps(2);
  step(0, 180, 0, { gravityAvailable: false, time: harness.clock + 700 });
  assert.ok(Math.abs(state.bankDeg - bankBeforeGap) < 0.01, "GPS resync and IMU gaps must not reset or jump the bank");
  results.push({ side: sign, legacyErrorDeg: Number(legacyError.toFixed(2)), errorDeg: Number(turnError.toFixed(2)) });
}

const stationary = createSimulationHarness();
calibrateStationary(stationary);
stationary.api.startManualMeasurement();
Object.assign(stationary.api.state, { forwardAxis: "vector", forwardVector: [0, 1, 0], lateralVector: [-1, 0, 0] });
const lean = 15 * Math.PI / 180;
stationary.runFor(1800, () => ({ gravityX: -Math.sin(lean), gravityZ: Math.cos(lean) }));
assert.equal(stationary.api.state.bankObservationMode, "gravity-trusted");
assert.ok(Math.abs(stationary.api.state.bankDeg - 15) < 1.5, "calibrated gravity should recover a real static lean");
console.log(JSON.stringify({ results }));
