import assert from "node:assert/strict";
import { createCumulativeBrakePreview } from "../scripts/cumulative_brake_preview.mjs";
import { createSimulationHarness } from "./app-simulation-harness.mjs";

const { createBrakeStopPreview } = createSimulationHarness().api;
function run(detector, { residual = 0, brakingG = 0.045, gap = false, anchored = true } = {}) {
  const profile = { stationaryG: 0.04, stationaryYawRate: 4 };
  const duration = 1900;
  const speed = brakingG * 9.80665 * duration / 1000 + residual;
  const previews = [];
  for (let t = 0; t <= 4200; t += 20) {
    if (gap && t >= 2000 && t < 2220) continue;
    const g = t >= 1000 && t < 1000 + duration ? -brakingG : 0;
    const fix = t === 1000 && anchored ? { at: t, speed }
      : t === 3200 || t === 4140 ? { at: t, speed: residual + 0.05 } : null;
    if (detector.update(t, g, 0, 0, profile, fix)) previews.push(t);
  }
  return { previews, decision: detector.assessCorrection(4000, 4000, 1500, 4200) };
}

const variant = () => createCumulativeBrakePreview(createBrakeStopPreview());
assert.deepEqual(run(createBrakeStopPreview()).previews, []);
const gentle = run(variant());
assert.equal(gentle.previews[0], 3200);
assert.equal(gentle.decision.at, 2900);
for (const options of [{ residual: 0.6 }, { gap: true }, { anchored: false }, { brakingG: 0 }]) {
  const rejected = run(variant(), options);
  assert.equal(rejected.previews.length, 0);
  assert.equal(rejected.decision.at, null);
}
assert.deepEqual(run(variant(), { brakingG: 0.12 }), run(createBrakeStopPreview(), { brakingG: 0.12 }));
console.log("Cumulative braking preview checks passed.");
