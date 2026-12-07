export function createCumulativeBrakePreview(baseline) {
  const Base = baseline.constructor;
  return new class extends Base {
    update(...args) {
      this.brakePath = null;
      const preview = super.update(...args);
      this.gentleResult = null;
      if (this.brakePath === "cumulative") {
        const t = args[0];
        if (this.onsetAt !== null) this.gentleResult = "candidate";
        else if (!this.anchor || t - this.anchor.at > 3000) this.gentleResult = "anchor-unavailable";
        else {
          const speed = this.anchorComparison?.speed ?? this.anchor.speed + this.history.at(-1).dv - this.anchor.dv;
          this.gentleResult = speed < 0 ? "predicted-overshoot" : "predicted-still-moving";
        }
      }
      return preview;
    }

    hasRecentBraking(t) {
      if (super.hasRecentBraking(t)) return true;
      const end = this.history.at(-1);
      if (end.longG < -0.025) return false;
      let lastPositiveAt = -Infinity;
      // Do not treat a slowdown interrupted by a new acceleration as one brake.
      for (let i = this.history.length - 1; i >= 0; i -= 1) {
        const sample = this.history[i];
        if (t - sample.t > 2000) break;
        if (sample.longG > 0.05) {
          lastPositiveAt = sample.t;
          break;
        }
      }
      const cumulative = this.history.some(sample => sample.t > lastPositiveAt && t - sample.t >= 500
        && t - sample.t <= 2000 && sample.dv - end.dv >= 0.45);
      if (cumulative) this.brakePath = "cumulative";
      return cumulative;
    }
  }();
}
