import assert from "node:assert/strict";
import { diagnoseStop, integrateLongG } from "../scripts/diagnose_stop_speed_components.mjs";

const samples = Array.from({ length: 21 }, (_, i) => ({
  timeMs: i * 20, phase: "running", longG: -0.1,
  gpsFresh: true, gpsSource: "sensor", gpsAccuracyM: 5, gpsSpeedKmh: 5, gpsFixRelativeMs: 10,
}));
assert.ok(Math.abs(integrateLongG(samples, 10, 230) - (-0.1 * 0.22 * 9.80665)) < 1e-9);
assert.equal(integrateLongG(samples.filter(s => s.timeMs < 80 || s.timeMs > 220), 10, 230), null);
assert.equal(integrateLongG(samples, 10, 500), null);
const track = { points: [{ t: 10000, speedKmh: 4 }, { t: 10400, speedKmh: 4 }] };
const [snapshot] = diagnoseStop({ samples, startMs: 10000 }, track, [230, 270]);
assert.equal(snapshot.anchors.length, 1, "deduplicate reused GPS fixes");
const [anchor] = snapshot.anchors;
assert.equal(anchor.latestEligible, true);
assert.equal(anchor.phoneMinusGoproKmh, 1);
assert.ok(Math.abs(anchor.phoneEndpointKmh - anchor.goproAnchoredEndpointKmh - 1) < 1e-9);
const [missing] = diagnoseStop({ samples, startMs: 10000 },
  { points: [{ t: 10000, speedKmh: 4 }, { t: 11000, speedKmh: 4 }] }, [230, 270]);
assert.equal(missing.anchors[0].goproAtAnchorKmh, null);
console.log("Stop speed component checks passed.");
