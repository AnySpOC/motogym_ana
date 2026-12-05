import assert from "node:assert/strict";
import { scoreVisualStops } from "../scripts/score_visual_stop.mjs";

const zero = Date.UTC(2020, 0, 1);
const event = { id: "stop", kind: "STOP", set: "development", zero, appSec: 11, gpsSec: 13 };
const label = { id: "stop", event: "STOP", set: "development", source: "manual-video-review",
  status: "labeled", videoZeroUtc: new Date(zero).toISOString(), videoRangeSec: [10.5, 11.5] };
const score = (e = event, l = label, clockToleranceSec = 0.1) =>
  scoreVisualStops([e], [l], { clockToleranceSec }).development;
assert.equal(score().appBetter, 1);
assert.equal(score(event, label, 0.6).inconclusive, 1);
assert.equal(score({ ...event, appSec: 13, gpsSec: 11 }).gpsBetter, 1);
assert.equal(score({ ...event, appSec: 13.014, gpsSec: 13 }).inconclusive, 1);
assert.equal(score(event, { ...label, source: "provisional-visual-review" }).skipped, 1);
assert.equal(scoreVisualStops([event], [{ ...label, source: "provisional-visual-review" }],
  { clockToleranceSec: 0, allowProvisional: true }).development.pairs, 1);
assert.equal(score({ ...event, gpsSec: undefined }).skipped, 1);
assert.throws(() => score(event, { ...label, set: "holdout" }), /mismatch/);
assert.throws(() => score(event, { ...label, videoRangeSec: [2, 1] }), /range/);
assert.throws(() => scoreVisualStops([event], [label, label], { clockToleranceSec: 0 }), /Duplicate/);
console.log("visual STOP score tests: OK");
