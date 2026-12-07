import assert from "node:assert/strict";
import { scoreStopRegression } from "../scripts/score_stop_regression.mjs";

const stop = { id: "one", camera: "A", kind: "stop", videoRangeSec: [10, 11] };
const moving = { id: "two", camera: "B", kind: "moving", videoRangeSec: [20, 24] };
const corrected = { id: "one", camera: "A", baselineStopSec: 17, candidateStopSec: 11.2 };
const blocked = { id: "two", camera: "B", baselineStopSec: 22, candidateStopSec: null, candidateBlocked: true };
const score = (a = corrected, b = blocked) => scoreStopRegression([stop, moving], [a, b], { clockToleranceSec: 0.75 });
assert.equal(score().regressionPassed, true);
assert.equal(score().summary.improved, 1);
assert.equal(score().summary.blockedMovingStops, 1);
assert.equal(score({ ...corrected, candidateStopSec: null }).summary.missingStops, 1);
assert.equal(score({ ...corrected, candidateStopSec: 19 }).summary.worse, 1);
assert.equal(score(corrected, { ...blocked, candidateStopSec: 22 }).summary.candidateMovingStops, 1);
assert.equal(score(corrected, { ...blocked, candidateStopSec: 20.2 }).summary.uncertainMovingCases, 1);
assert.equal(score({ ...corrected, baselineStopSec: 10.5, candidateStopSec: 10.8 }).regressionPassed, false);
assert.throws(() => score({ ...corrected, camera: "B" }), /misaligned/);
assert.throws(() => scoreStopRegression([stop, stop], [corrected, blocked], { clockToleranceSec: 0 }), /unique/);
console.log("Visual STOP regression score checks passed.");
