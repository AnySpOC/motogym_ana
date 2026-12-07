import assert from "node:assert/strict";
import { fitGpsModels, scoreGpsModel } from "../scripts/diagnose_gps_speed_lag.mjs";

const speed = t => 16 + 7 * Math.sin(t / 1300) + 3 * Math.cos(t / 700);
function makeRows(start, lagMs, biasKmh) {
  return Array.from({ length: 28 }, (_, i) => {
    const time = start + i * 510;
    const reference = Object.fromEntries(Array.from({ length: 41 }, (_, j) => {
      const lag = (j - 20) * 100;
      return [lag, speed(time - lag)];
    }));
    return { reference, phoneKmh: speed(time - lagMs) + biasKmh };
  });
}

const fitted = fitGpsModels(makeRows(0, 800, 2));
assert.deepEqual(fitted.both, { lagMs: 800, biasKmh: 2 });
const validation = makeRows(30000, 800, 2);
assert.equal(scoreGpsModel(validation, fitted.both).maeKmh, 0);
assert.ok(scoreGpsModel(validation, fitted.bias).maeKmh > 0);
assert.deepEqual(fitGpsModels(makeRows(0, 0, -2)).both, { lagMs: 0, biasKmh: -2 });
assert.equal(fitGpsModels(makeRows(0, -600, 0)).lag.lagMs, -600);
assert.throws(() => fitGpsModels([]), /three complete/);
console.log("GPS speed lag and bias checks passed.");
