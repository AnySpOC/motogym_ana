const MAX_ANCHOR_AGE_MS = 3500;
const AGREEMENT_MPS = 0.45;

export function createMultiGpsBrakePreview(baseline) {
  const Base = baseline.constructor;
  return new class extends Base {
    reset() {
      super.reset();
      this.anchors = [];
      this.anchorComparison = null;
    }

    recordSpeedAnchor(anchor) {
      super.recordSpeedAnchor(anchor);
      this.anchors.push(anchor);
      if (this.anchors.length > 3) this.anchors.shift();
    }

    update(...args) {
      this.anchorComparison = null;
      return super.update(...args);
    }

    predictSpeed(t, dv) {
      const latest = super.predictSpeed(t, dv);
      const aligned = this.anchors.filter(a => t - a.at <= MAX_ANCHOR_AGE_MS)
        .map(a => a.speed + dv - a.dv).sort((a, b) => a - b);
      const median = aligned.length === 3 ? aligned[1] : null;
      const agrees = median !== null && Math.min(median - aligned[0], aligned[2] - median) <= AGREEMENT_MPS;
      const mode = median === null ? "insufficient-fixes" : !agrees ? "disagreeing-fixes" : "median";
      const speed = agrees ? median : latest;
      this.anchorComparison = { mode, latest, speed };
      return speed;
    }
  }();
}
