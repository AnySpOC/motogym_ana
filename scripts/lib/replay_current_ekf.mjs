import { createSimulationHarness } from "../../tests/app-simulation-harness.mjs";

const LAG_MS = 2000;
const MAX_GAP_MS = 100;
const snapshot = model => ({ x: model.x.slice(), p: model.p.map(row => row.slice()) });
function restore(model, state) {
  model.x = state.x.slice();
  model.p = state.p.map(row => row.slice());
}

// Uses the actual on-device EKF with recorded, already-filtered IMU channels.
export function replayCurrentEkf(samples, { alignFixTime = true } = {}) {
  const model = createSimulationHarness().api.createMotionEkf();
  let nodes = [], latestFix = -Infinity, updates = 0;
  function advance(node, previous) {
    const dt = Math.max(0, (node.t - previous.t) / 1000);
    if (dt > 0) model.predict(dt, node.measurement);
    model.correct(node.measurement);
    node.state = snapshot(model);
  }
  return samples.map(s => {
    const t = s.t;
    if (!Number.isFinite(t) || !Number.isFinite(s.longG) || s.motionColumnsValid === false) {
      nodes = [];
      return { ...s, replaySpeedKmh: null, fixTimeUpdates: updates };
    }
    const noiseScale = 1 + Math.min(2, (Math.max(0, s.vibrationG || 0) / 0.25) ** 2);
    const measurement = { longG: s.longG, latG: s.latG, yawRate: s.yawRateDps,
      bankDeg: s.gravityBankDeg, rollRateDps: s.rollRateDps,
      longVariance: 0.012 * noiseScale, latVariance: 0.012 * noiseScale };
    const node = { t, measurement };
    const previous = nodes.at(-1);
    if (!previous || t <= previous.t || t - previous.t > MAX_GAP_MS) {
      model.reset();
      model.setSpeed((s.appSpeedKmh || 0) / 3.6);
      node.state = snapshot(model);
      nodes = [node];
    } else {
      advance(node, previous);
      nodes.push(node);
    }
    while (nodes.length > 1 && nodes[1].t < t - LAG_MS) nodes.shift();
    const fix = s.gpsTimestamp;
    if (Number.isFinite(fix) && fix > latestFix && fix <= t && fix >= nodes[0].t && t - fix <= LAG_MS
      && s.gpsFresh && Number.isFinite(s.gpsSpeedKmh) && s.gpsSpeedKmh >= 0
      && Number.isFinite(s.gpsAccuracyM) && s.gpsAccuracyM <= 50) {
      latestFix = fix;
      const target = alignFixTime ? fix : t;
      let i = nodes.length - 1;
      while (nodes[i].t > target) i--;
      const base = nodes[i];
      restore(model, base.state);
      if (base.t < target) {
        const measurement = nodes[i + 1].measurement;
        model.predict((target - base.t) / 1000, measurement);
        nodes.splice(++i, 0, { t: target, measurement });
      }
      model.updateGpsSpeed(s.gpsSpeedKmh / 3.6, s.gpsAccuracyM, s.gpsSource === "position");
      nodes[i].state = snapshot(model);
      for (let j = i + 1; j < nodes.length; j++) advance(nodes[j], nodes[j - 1]);
      updates++;
    }
    return { ...s, replaySpeedKmh: model.value().speedMs * 3.6, fixTimeUpdates: updates };
  });
}
