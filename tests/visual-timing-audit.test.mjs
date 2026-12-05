import assert from "node:assert/strict";
import { auditVisualTiming } from "../scripts/audit_visual_timing.mjs";

const events = [], labels = [];
for (let i = 0; i < 20; i++) {
  const zero = Date.UTC(2026, 0, i < 10 ? 1 : 2);
  for (const [kind, appSec] of [["START", 10], ["STOP", 30]]) {
    const id = `camera-${i}-${kind}`;
    events.push({ id, kind, appSec, zero, set: "holdout", buildId: "candidate" });
    labels.push({ id, event: kind, set: "holdout", videoZeroUtc: new Date(zero).toISOString(),
      status: "labeled", source: "manual-video-review", videoRangeSec: [appSec - 0.05, appSec + 0.05] });
  }
}
const opts = { buildId: "candidate", clockToleranceSec: 0.1, durationClockToleranceSec: 0.02 };
const audit = (e = events, l = labels, o = opts) => auditVisualTiming(e, l, o);
assert.equal(audit().status, "TIMING_GATE_PASSED");
assert.equal(audit().distinctDaysJst, 2);
assert.ok(Math.abs(audit().metrics.durationP95Sec - 0.12) < 1e-9);
assert.ok(Math.abs(audit(events, labels, { ...opts, clockToleranceSec: 1 }).metrics.durationP95Sec - 0.12) < 1e-9,
  "constant camera clock offset cancels in run duration");
assert.equal(audit(events, labels, { ...opts, clockToleranceSec: 1 }).status, "TIMING_GATE_FAILED");
assert.equal(audit(events, labels.slice(1)).status, "FIELD_EVIDENCE_REQUIRED");
assert.equal(audit(events, labels, { ...opts, buildId: "new-build" }).status, "FIELD_EVIDENCE_REQUIRED");
assert.equal(audit(events, labels.map(l => ({ ...l, source: "provisional-visual-review" }))).eligibleRuns, 0);
assert.equal(audit(events, labels, { ...opts, exploratory: true }).status, "EXPLORATORY_ONLY");
const late = events.map((x, i) => i === 1 ? { ...x, appSec: 32 } : x);
assert.equal(audit(late).status, "TIMING_GATE_FAILED", "a single outlier can fail the maximum error gate");
const missed = events.map((x, i) => i === 1 ? { ...x, appSec: null } : x);
assert.equal(audit(missed).missing[0].reason, "MISSING_APP_DETECTION");
assert.throws(() => audit(events, [{ ...labels[0], event: "STOP" }, ...labels.slice(1)]), /does not match/);
console.log("visual timing audit tests: OK");
