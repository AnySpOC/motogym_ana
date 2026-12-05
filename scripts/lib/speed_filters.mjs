const GRAVITY = 9.80665;

function gpsSigma(sample, scale = 1) {
  const accuracy = Number.isFinite(sample.gpsAccuracyM) ? sample.gpsAccuracyM : 50;
  const base = sample.gpsSource === "position"
    ? Math.min(5, Math.max(1.2, accuracy * 0.25))
    : Math.min(3, Math.max(0.4, accuracy * 0.06));
  return Math.max(0.15, base * scale);
}

function replayBiasEkf(samples, config = {}) {
  const qSpeed = config.qSpeed ?? 0.6;
  const qBias = config.qBias ?? 0.00002;
  const gpsSigmaScale = config.gpsSigmaScale ?? 0.7;
  let speed = Math.max(0, (samples[0]?.appSpeedKmh || 0) / 3.6);
  let biasG = 0;
  let p00 = 0.25;
  let p01 = 0;
  let p11 = 0.0025;
  let previousTime = samples[0]?.t || 0;
  let previousGpsTimestamp = null;

  return samples.map((sample) => {
    const dt = Math.min(0.12, Math.max(0.005, (sample.t - previousTime) / 1000));
    previousTime = sample.t;
    const unconstrainedSpeed = speed + (sample.longG - biasG) * GRAVITY * dt;
    const active = unconstrainedSpeed > 0 ? 1 : 0;
    speed = Math.max(0, unconstrainedSpeed);
    const f01 = -GRAVITY * dt * active;
    const nextP00 = active * p00 * active + 2 * active * p01 * f01 + f01 * p11 * f01 + qSpeed * dt;
    const nextP01 = active * p01 + f01 * p11;
    p00 = nextP00;
    p01 = nextP01;
    p11 += qBias * dt;

    if (Number.isFinite(sample.gpsSpeedKmh) && sample.gpsTimestamp !== previousGpsTimestamp) {
      previousGpsTimestamp = sample.gpsTimestamp;
      const variance = gpsSigma(sample, gpsSigmaScale) ** 2;
      const innovationVariance = Math.max(1e-9, p00 + variance);
      const speedGain = p00 / innovationVariance;
      const biasGain = p01 / innovationVariance;
      const residual = Math.max(0, sample.gpsSpeedKmh / 3.6) - speed;
      speed = Math.max(0, speed + speedGain * residual);
      biasG = Math.max(-0.08, Math.min(0.08, biasG + biasGain * residual));
      const oldP00 = p00;
      const oldP01 = p01;
      p00 -= speedGain * oldP00;
      p01 -= speedGain * oldP01;
      p11 -= biasGain * oldP01;
    }
    return { ...sample, replaySpeedKmh: speed * 3.6, estimatedBiasG: biasG };
  });
}

function replayTimestampEkf(samples, config = {}) {
  const ageScale = config.ageScale ?? 1;
  const gateSigma = config.gateSigma ?? 6;
  const residualFloorMs = config.residualFloorMs ?? 4;
  let speed = Math.max(0, (samples[0]?.appSpeedKmh || 0) / 3.6);
  let filteredLongG = 0;
  let p00 = 0.04;
  let p01 = 0;
  let p10 = 0;
  let p11 = 0.08;
  let previousTime = samples[0]?.t || 0;
  let previousGpsTimestamp = null;

  return samples.map((sample) => {
    const dt = Math.min(0.12, Math.max(0.005, (sample.t - previousTime) / 1000));
    previousTime = sample.t;
    const accelDecay = Math.exp(-dt / 0.7);
    const speedFromLongG = 0.25 * GRAVITY * dt;
    const driveLongG = 0.75 * sample.longG + 0.25 * filteredLongG;
    speed = Math.max(0, speed + driveLongG * GRAVITY * dt);
    filteredLongG *= accelDecay;

    const m00 = p00 + speedFromLongG * p10;
    const m01 = p01 + speedFromLongG * p11;
    const m10 = accelDecay * p10;
    const m11 = accelDecay * p11;
    p00 = m00 + m01 * speedFromLongG + 1.2 * dt;
    p01 = m01 * accelDecay;
    p10 = m10 + m11 * speedFromLongG;
    p11 = m11 * accelDecay + 0.09 * dt;

    const accelerationResidual = sample.longG - filteredLongG;
    const accelerationInnovation = p11 + 0.012;
    const accelerationSpeedGain = p01 / accelerationInnovation;
    const accelerationGain = p11 / accelerationInnovation;
    filteredLongG += accelerationGain * accelerationResidual;
    speed = Math.max(0, speed + accelerationSpeedGain * accelerationResidual);
    const accelerationP10 = p10;
    const accelerationP11 = p11;
    p00 -= accelerationSpeedGain * accelerationP10;
    p01 -= accelerationSpeedGain * accelerationP11;
    p10 -= accelerationGain * accelerationP10;
    p11 -= accelerationGain * accelerationP11;

    let gpsOutlier = false;
    if (Number.isFinite(sample.gpsSpeedKmh) && sample.gpsTimestamp !== previousGpsTimestamp) {
      previousGpsTimestamp = sample.gpsTimestamp;
      const sigma = gpsSigma(sample, 0.35);
      const ageSec = Number.isFinite(sample.gpsAgeMs) ? Math.min(0.75, Math.max(0, sample.gpsAgeMs / 1000)) : 0;
      const observation = Math.max(0, sample.gpsSpeedKmh / 3.6
        + sample.longG * GRAVITY * ageSec * ageScale);
      const innovationVariance = Math.max(1e-9, p00 + sigma * sigma);
      const residual = observation - speed;
      const limit = Math.max(residualFloorMs, gateSigma * Math.sqrt(innovationVariance));
      gpsOutlier = Math.abs(residual) > limit;
      const robustResidual = Math.max(-limit, Math.min(limit, residual));
      const speedGain = p00 / innovationVariance;
      const accelerationGainFromGps = p10 / innovationVariance;
      speed = Math.max(0, speed + speedGain * robustResidual);
      filteredLongG += accelerationGainFromGps * robustResidual;
      const speedP00 = p00;
      const speedP01 = p01;
      p00 -= speedGain * speedP00;
      p01 -= speedGain * speedP01;
      p10 -= accelerationGainFromGps * speedP00;
      p11 -= accelerationGainFromGps * speedP01;
    }
    return { ...sample, replaySpeedKmh: speed * 3.6, gpsOutlier };
  });
}

function cholesky2(p00, p01, p11) {
  const l00 = Math.sqrt(Math.max(1e-12, p00));
  const l10 = p01 / l00;
  const l11 = Math.sqrt(Math.max(1e-12, p11 - l10 * l10));
  return [[l00, 0], [l10, l11]];
}

function replayUkf(samples, config = {}) {
  const qSpeed = config.qSpeed ?? 0.6;
  const qBias = config.qBias ?? 0.00002;
  const gpsSigmaScale = config.gpsSigmaScale ?? 0.7;
  const alpha = config.alpha ?? 0.45;
  const beta = 2;
  const n = 2;
  const lambda = alpha * alpha * n - n;
  const scale = n + lambda;
  const wm = [lambda / scale, ...Array(2 * n).fill(1 / (2 * scale))];
  const wc = [...wm];
  wc[0] += 1 - alpha * alpha + beta;
  let x = [Math.max(0, (samples[0]?.appSpeedKmh || 0) / 3.6), 0];
  let p00 = 0.25;
  let p01 = 0;
  let p11 = 0.0025;
  let previousTime = samples[0]?.t || 0;
  let previousGpsTimestamp = null;

  return samples.map((sample) => {
    const dt = Math.min(0.12, Math.max(0.005, (sample.t - previousTime) / 1000));
    previousTime = sample.t;
    const l = cholesky2(p00 * scale, p01 * scale, p11 * scale);
    const sigma = [x];
    for (let column = 0; column < n; column += 1) {
      const delta = [l[0][column], l[1][column]];
      sigma.push([x[0] + delta[0], x[1] + delta[1]]);
      sigma.push([x[0] - delta[0], x[1] - delta[1]]);
    }
    const predicted = sigma.map(([speed, bias]) => [
      Math.max(0, speed + (sample.longG - bias) * GRAVITY * dt),
      Math.max(-0.08, Math.min(0.08, bias)),
    ]);
    x = [0, 0];
    for (let i = 0; i < predicted.length; i += 1) {
      x[0] += wm[i] * predicted[i][0];
      x[1] += wm[i] * predicted[i][1];
    }
    p00 = qSpeed * dt;
    p01 = 0;
    p11 = qBias * dt;
    for (let i = 0; i < predicted.length; i += 1) {
      const d0 = predicted[i][0] - x[0];
      const d1 = predicted[i][1] - x[1];
      p00 += wc[i] * d0 * d0;
      p01 += wc[i] * d0 * d1;
      p11 += wc[i] * d1 * d1;
    }

    if (Number.isFinite(sample.gpsSpeedKmh) && sample.gpsTimestamp !== previousGpsTimestamp) {
      previousGpsTimestamp = sample.gpsTimestamp;
      const observation = Math.max(0, sample.gpsSpeedKmh / 3.6);
      const variance = gpsSigma(sample, gpsSigmaScale) ** 2;
      const innovationVariance = Math.max(1e-9, p00 + variance);
      const speedGain = p00 / innovationVariance;
      const biasGain = p01 / innovationVariance;
      const residual = observation - x[0];
      x[0] = Math.max(0, x[0] + speedGain * residual);
      x[1] = Math.max(-0.08, Math.min(0.08, x[1] + biasGain * residual));
      const oldP00 = p00;
      const oldP01 = p01;
      p00 -= speedGain * oldP00;
      p01 -= speedGain * oldP01;
      p11 -= biasGain * oldP01;
    }

    let turnObservationUsed = false;
    const observedBankDeg = Number.isFinite(sample.gravityBankDeg) ? sample.gravityBankDeg : sample.bankDeg;
    const stableTurn = Number.isFinite(config.turnBankSigmaDeg)
      && Number.isFinite(observedBankDeg)
      && Number.isFinite(sample.yawRateDps)
      && Math.abs(sample.yawRateDps) >= (config.turnYawMinDps ?? 8)
      && Math.abs(sample.rollRateDps || 0) <= (config.turnRollMaxDps ?? 10)
      && Math.abs(sample.longG) <= (config.turnLongGMax ?? 0.15)
      && Math.abs(observedBankDeg) >= 3
      && Math.abs(observedBankDeg) <= 55
      && x[0] >= 2;
    if (stableTurn) {
      const turnL = cholesky2(p00 * scale, p01 * scale, p11 * scale);
      const turnSigma = [x];
      for (let column = 0; column < n; column += 1) {
        const delta = [turnL[0][column], turnL[1][column]];
        turnSigma.push([x[0] + delta[0], x[1] + delta[1]]);
        turnSigma.push([x[0] - delta[0], x[1] - delta[1]]);
      }
      const yawRad = Math.abs(sample.yawRateDps) / (180 / Math.PI);
      const predictedBank = turnSigma.map(([speed]) =>
        Math.atan(Math.max(0, speed) * yawRad / GRAVITY) * (180 / Math.PI));
      const bankMean = predictedBank.reduce((sum, value, index) => sum + wm[index] * value, 0);
      const vibrationScale = 1 + Math.min(2, ((sample.vibrationG || 0) / 0.25) ** 2);
      let innovationVariance = config.turnBankSigmaDeg ** 2 * vibrationScale;
      let crossSpeed = 0;
      let crossBias = 0;
      for (let index = 0; index < turnSigma.length; index += 1) {
        const dz = predictedBank[index] - bankMean;
        innovationVariance += wc[index] * dz * dz;
        crossSpeed += wc[index] * (turnSigma[index][0] - x[0]) * dz;
        crossBias += wc[index] * (turnSigma[index][1] - x[1]) * dz;
      }
      innovationVariance = Math.max(1e-9, innovationVariance);
      const residualLimit = 4 * Math.sqrt(innovationVariance);
      const residual = Math.max(-residualLimit, Math.min(
        residualLimit,
        Math.abs(observedBankDeg) - bankMean,
      ));
      const speedGain = crossSpeed / innovationVariance;
      const biasGain = crossBias / innovationVariance;
      x[0] = Math.max(0, x[0] + speedGain * residual);
      x[1] = Math.max(-0.08, Math.min(0.08, x[1] + biasGain * residual));
      p00 = Math.max(1e-9, p00 - speedGain * crossSpeed);
      p01 -= speedGain * crossBias;
      p11 = Math.max(1e-9, p11 - biasGain * crossBias);
      turnObservationUsed = true;
    }
    return {
      ...sample,
      replaySpeedKmh: x[0] * 3.6,
      estimatedBiasG: x[1],
      turnObservationUsed,
    };
  });
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function normal(random) {
  const a = Math.max(1e-12, random());
  return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * random());
}

function replayParticleFilter(samples, config = {}) {
  const count = config.particles ?? 160;
  const qSpeed = config.qSpeed ?? 0.25;
  const qBias = config.qBias ?? 0.00002;
  const gpsSigmaScale = config.gpsSigmaScale ?? 0.7;
  const random = seededRandom(config.seed ?? 20261019);
  const initialSpeed = Math.max(0, (samples[0]?.appSpeedKmh || 0) / 3.6);
  let particles = Array.from({ length: count }, () => ({ speed: initialSpeed, bias: normal(random) * 0.01, weight: 1 / count }));
  let previousTime = samples[0]?.t || 0;
  let previousGpsTimestamp = null;

  return samples.map((sample) => {
    const dt = Math.min(0.12, Math.max(0.005, (sample.t - previousTime) / 1000));
    previousTime = sample.t;
    const speedNoise = Math.sqrt(qSpeed * dt);
    const biasNoise = Math.sqrt(qBias * dt);
    for (const particle of particles) {
      particle.bias = Math.max(-0.08, Math.min(0.08, particle.bias + normal(random) * biasNoise));
      particle.speed = Math.max(0, particle.speed + (sample.longG - particle.bias) * GRAVITY * dt
        + normal(random) * speedNoise);
    }

    if (Number.isFinite(sample.gpsSpeedKmh) && sample.gpsTimestamp !== previousGpsTimestamp) {
      previousGpsTimestamp = sample.gpsTimestamp;
      const observation = Math.max(0, sample.gpsSpeedKmh / 3.6);
      const sigma = gpsSigma(sample, gpsSigmaScale);
      let total = 0;
      for (const particle of particles) {
        const residual = (observation - particle.speed) / sigma;
        particle.weight *= Math.exp(-0.5 * residual * residual);
        total += particle.weight;
      }
      if (!(total > 1e-30)) {
        for (const particle of particles) particle.weight = 1 / count;
      } else {
        for (const particle of particles) particle.weight /= total;
      }
      const ess = 1 / particles.reduce((sum, particle) => sum + particle.weight ** 2, 0);
      if (ess < count * 0.55) {
        const next = [];
        const step = 1 / count;
        let target = random() * step;
        let cumulative = particles[0].weight;
        let index = 0;
        for (let i = 0; i < count; i += 1, target += step) {
          while (target > cumulative && index < count - 1) cumulative += particles[++index].weight;
          next.push({ speed: particles[index].speed, bias: particles[index].bias, weight: step });
        }
        particles = next;
      }
    }
    const speed = particles.reduce((sum, particle) => sum + particle.speed * particle.weight, 0);
    const bias = particles.reduce((sum, particle) => sum + particle.bias * particle.weight, 0);
    return { ...sample, replaySpeedKmh: speed * 3.6, estimatedBiasG: bias };
  });
}

// State: longitudinal speed [m/s] and residual accelerometer bias [m/s²].
function replayFixTimeKalman(samples, { alignFixTime = true, maxDelayMs = 2000 } = {}) {
  let nodes = [], lastFix = -Infinity, count = 0;
  const initial = speed => ({ v: Math.max(0, speed), b: 0, p: 1, c: 0, q: 0.25 });
  const predict = (x, a, dt) => ({
    v: x.v + (a - x.b) * dt,
    b: x.b,
    p: x.p - 2 * dt * x.c + dt ** 2 * x.q + 0.6 * dt + 0.002 * dt ** 3 / 3,
    c: x.c - dt * x.q - 0.002 * dt ** 2 / 2,
    q: x.q + 0.002 * dt,
  });
  function correct(x, sample) {
    const sigma = sample.gpsSource === "position" ? 1.5 : 0.5;
    const s = x.p + sigma ** 2;
    const residual = sample.gpsSpeedKmh / 3.6 - x.v;
    if (Math.abs(residual) > 5 * Math.sqrt(s)) return null;
    return { v: x.v + x.p / s * residual, b: x.b + x.c / s * residual,
      p: x.p * sigma ** 2 / s, c: x.c * sigma ** 2 / s, q: Math.max(1e-9, x.q - x.c ** 2 / s) };
  }
  return samples.map(sample => {
    const t = sample.t, a = sample.longG * GRAVITY;
    const previous = nodes.at(-1);
    if (!Number.isFinite(t) || !Number.isFinite(a) || sample.motionColumnsValid === false) {
      nodes = [];
      return { ...sample, replaySpeedKmh: null, fixTimeUpdates: count };
    }
    const dt = previous ? (t - previous.t) / 1000 : 0;
    if (!previous || dt <= 0 || dt > 0.1) nodes = [{ t, a, x: initial((sample.appSpeedKmh || 0) / 3.6) }];
    else nodes.push({ t, a, x: predict(previous.x, a, dt) });
    while (nodes.length > 1 && nodes[1].t < t - maxDelayMs) nodes.shift();
    const fix = sample.gpsTimestamp;
    if (Number.isFinite(fix) && fix > lastFix && Number.isFinite(sample.gpsSpeedKmh)
      && sample.gpsSpeedKmh >= 0 && sample.gpsFresh && sample.gpsAccuracyM <= 30
      && Number.isFinite(sample.gpsAccuracyM) && t - fix >= 0 && t - fix <= maxDelayMs
      && fix >= nodes[0].t) {
      lastFix = fix;
      const target = alignFixTime ? fix : t;
      let i = nodes.length - 1;
      while (nodes[i].t > target) i--;
      const before = nodes[i];
      const exact = before.t === target;
      const accel = exact ? before.a : nodes[i + 1].a;
      const atFix = exact ? before.x : predict(before.x, accel, (target - before.t) / 1000);
      const revised = correct(atFix, sample);
      if (revised) {
        count++;
        if (exact) before.x = revised;
        else nodes.splice(++i, 0, { t: target, a: accel, x: revised });
        for (let j = i + 1; j < nodes.length; j++) {
          const prev = nodes[j - 1], next = nodes[j];
          next.x = predict(prev.x, next.a, (next.t - prev.t) / 1000);
        }
      }
    }
    const x = nodes.at(-1).x;
    return { ...sample, replaySpeedKmh: Math.max(0, x.v) * 3.6,
      estimatedBiasMps2: x.b, fixTimeUpdates: count };
  });
}

export { replayBiasEkf, replayFixTimeKalman, replayParticleFilter, replayTimestampEkf, replayUkf };
