import assert from "node:assert/strict";
import { createMultiGpsBrakePreview } from "../scripts/multi_gps_brake_preview.mjs";
import { createSimulationHarness } from "./app-simulation-harness.mjs";

const { createBrakeStopPreview } = createSimulationHarness().api;
const variant = () => createMultiGpsBrakePreview(createBrakeStopPreview());
const profile = { stationaryG: 0.04, stationaryYawRate: 4 };

function simulate(detector, offsets, residual = 0, gap = false) {
  const fixes = new Map([[500, 1], [1300, 1.02], [2300, 0.71]].map(([t, speed], i) =>
    [t, offsets[i] === null ? null : speed + offsets[i] + residual]));
  fixes.set(3350, 0.05 + residual);
  fixes.set(4250, 0.06 + residual);
  let shownAt = null;
  for (let t = 0; t <= 4300; t += 10) {
    if (gap && t >= 1550 && t <= 1700) continue;
    const speed = fixes.get(t);
    const preview = detector.update(t, t >= 2000 && t < 3000 ? -0.1 : 0, 0, 0, profile,
      Number.isFinite(speed) ? { at: t, speed } : null);
    if (preview) shownAt ??= t;
  }
  return { shownAt, stopAt: detector.assessCorrection(4250, 4250, 1500, 4300).at };
}

const singleSpike = [0, 0, 1.5];
assert.deepEqual(simulate(createBrakeStopPreview(), singleSpike), { shownAt: null, stopAt: null });
assert.deepEqual(simulate(variant(), singleSpike), { shownAt: 3300, stopAt: 3000 });
for (const outcome of [
  simulate(variant(), [1.5, 1.5, 1.5]),
  simulate(variant(), [0, null, 1.5]),
  simulate(variant(), [0, 0.8, 1.5]),
  simulate(variant(), singleSpike, 0.6),
  simulate(variant(), singleSpike, 0, true),
]) assert.deepEqual(outcome, { shownAt: null, stopAt: null });
console.log("Multi-GPS brake preview checks passed.");
