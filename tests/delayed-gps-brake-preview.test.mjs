import assert from "node:assert/strict";
import { createDelayedGpsBrakePreview } from "../scripts/delayed_gps_brake_preview.mjs";
import { createSimulationHarness } from "./app-simulation-harness.mjs";

const { createBrakeStopPreview } = createSimulationHarness().api;
const delayed = () => createDelayedGpsBrakePreview(createBrakeStopPreview(), 1000);
const profile = { stationaryG: 0.04, stationaryYawRate: 4 };

function simulate(detector, { residual = 0, gap = false, lateDelivery = false, corroborate = true } = {}) {
  let shownAt = null, modeAt3000 = null;
  for (let t = 0; t <= 4300; t += 10) {
    if (gap && t >= 1800 && t <= 1940) continue;
    const fix = t === (lateDelivery ? 3100 : 2750) ? { at: 2750, speed: 1 + residual }
      : corroborate && (t === 3350 || t === 4250) ? { at: t, speed: 0.05 + residual } : null;
    const preview = detector.update(t, t >= 2000 && t < 3000 ? -0.1 : 0, 0, 0, profile, fix);
    if (preview) shownAt ??= t;
    if (t === 3000) modeAt3000 = detector.anchorComparison?.mode ?? null;
  }
  return { shownAt, modeAt3000, stopAt: detector.assessCorrection(4250, 4250, 1500, 4300).at };
}

assert.equal(simulate(createBrakeStopPreview()).shownAt, null);
assert.deepEqual(simulate(delayed()), { shownAt: 3300, modeAt3000: "delayed", stopAt: 3000 });
assert.deepEqual(simulate(delayed(), { gap: true }), {
  shownAt: null, modeAt3000: "missing-delay-history", stopAt: null,
});
const rolling = simulate(delayed(), { residual: 0.6 });
assert.equal(rolling.shownAt, 3650, "fixed lag can falsely preview a crawl once a late anchor replaces the prior one");
assert.equal(rolling.stopAt, null, "a preview cannot bypass GPS corroboration");
const creeping = simulate(delayed(), { residual: 0.2 });
assert.equal(creeping.shownAt, 3300, "very slow rolling and stop remain ambiguous in preview");
assert.equal(creeping.stopAt, null, "very slow rolling without near-zero fixes must not change STOP");
assert.equal(simulate(delayed(), { corroborate: false }).stopAt, null);
assert.equal(simulate(delayed(), { lateDelivery: true }).shownAt, 3400, "the fix cannot be used before receipt");
assert.throws(() => createDelayedGpsBrakePreview(createBrakeStopPreview(), -1), RangeError);
console.log("Delayed GPS brake preview checks passed.");
