function integratedChangeAt(history, time) {
  const right = history.findIndex(point => point.t >= time);
  if (right < 0) return null;
  const b = history[right];
  if (b.t === time) return b.dv;
  if (right === 0) return null;
  const a = history[right - 1];
  const elapsed = time - a.t;
  const atG = a.longG + (b.longG - a.longG) * elapsed / (b.t - a.t);
  return a.dv + (atG + a.longG) * 0.5 * 9.80665 * elapsed / 1000;
}

export function createDelayedGpsBrakePreview(baseline, lagMs) {
  if (!Number.isFinite(lagMs) || lagMs <= 0 || lagMs > 2000) throw new RangeError("GPS lag must be in (0, 2000] ms");
  const Base = baseline.constructor;
  return new class extends Base {
    reset() {
      super.reset();
      this.delayedAnchor = null;
      this.anchorComparison = null;
    }

    update(...args) {
      this.anchorComparison = null;
      return super.update(...args);
    }

    recordSpeedAnchor(anchor) {
      super.recordSpeedAnchor(anchor);
      const at = anchor.at - lagMs;
      const dv = integratedChangeAt(this.history, at);
      this.delayedAnchor = dv === null ? null : { ...anchor, at, dv };
    }

    predictSpeed(t, dv) {
      const latest = super.predictSpeed(t, dv);
      if (!this.delayedAnchor || t - this.delayedAnchor.at > 3000) {
        this.anchorComparison = { mode: "missing-delay-history", latest, speed: latest };
        return latest;
      }
      const speed = this.delayedAnchor.speed + dv - this.delayedAnchor.dv;
      this.anchorComparison = { mode: "delayed", latest, speed };
      return speed;
    }
  }();
}
