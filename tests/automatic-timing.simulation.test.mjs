import assert from "node:assert/strict";
import {
  armAtStandstill,
  calibrateStationary,
  createSimulationHarness,
} from "./app-simulation-harness.mjs";

const results = [];

function record(name, metrics = {}) {
  results.push({ name, passed: true, ...metrics });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  const auto = harness.elements.get("#autoOnButton");
  const readiness = harness.elements.get("#readyTiming");
  assert.equal(auto.disabled, false);
  auto.click();
  assert.equal(harness.api.state.mode, "armed");
  assert.equal(auto.disabled, true);
  assert.match(auto.textContent, /待機中/);
  assert.match(readiness.textContent, /GPS受信待ち/);
  harness.gps(2);
  harness.runFor(200);
  assert.match(readiness.textContent, /停止待ち/);
  harness.runFor(1100, () => ({}), { gpsEveryMs: 250, gpsSpeed: 0 });
  assert.match(readiness.textContent, /発進待ち完了/);
  harness.elements.get("#autoOffButton").click();
  assert.equal(auto.disabled, false);
  assert.match(readiness.textContent, /未待機/);
  record("auto-button-acknowledges-arming-and-gps-wait");
}

function launch(harness, vector = [0, 0.28, 0], gravity = [0, 0, 1]) {
  const onsetAt = harness.clock;
  let detectedAt = null;
  for (let index = 0; index < 30; index += 1) {
    harness.step({
      rawX: vector[0],
      rawY: vector[1],
      rawZ: vector[2],
      gravityX: gravity[0],
      gravityY: gravity[1],
      gravityZ: gravity[2],
    });
    if (harness.api.state.mode === "running") {
      detectedAt = harness.clock;
      break;
    }
  }
  assert.notEqual(detectedAt, null, "sustained launch acceleration must trigger START");
  return { onsetAt, detectedAt, latencyMs: detectedAt - onsetAt };
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.elements.get("#autoOnButton").click();
  for (let i = 0; i < 3; i += 1) {
    harness.gps(null);
    harness.runFor(600);
  }
  assert.equal(harness.api.state.gpsSpeedMs, null, "position evidence must not invent zero speed");
  assert.match(harness.elements.get("#readyGps").textContent, /静止位置を確認/);
  assert.match(harness.elements.get("#readyTiming").textContent, /発進待ち完了/);
  assert.match(harness.elements.get("#preflightSummary").textContent, /発進待ち完了/);
  launch(harness);
  harness.runFor(2000, () => ({}), { gpsEveryMs: 500, gpsSpeed: 2 });
  harness.runFor(750, () => ({ rawY: -0.22 }));
  for (let i = 0; i < 7; i += 1) {
    harness.gps(null);
    harness.runFor(500);
  }
  assert.equal(harness.api.state.mode, "running", "position-only READY must not confirm STOP");
  assert.equal(harness.savedRuns().length, 0);
  record("position-only-ready-starts-with-imu-but-cannot-stop");
}

for (const scenario of ["creeping", "poor-accuracy", "stale", "duplicate", "batched", "expired-after-ready"]) {
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.elements.get("#autoOnButton").click();
  const timestampMs = Date.now();
  for (let i = 0; i < 3; i += 1) {
    harness.gps(null, {
      latitude: 35 + (scenario === "creeping" ? i * 0.000003 : 0),
      accuracy: scenario === "poor-accuracy" ? 16 : 5,
      timestampMs: scenario === "duplicate" ? timestampMs : undefined,
      timestampOffsetMs: scenario === "stale" ? -3000 : scenario === "batched" ? (i - 3) * 600 : 0,
    });
    harness.runFor(scenario === "batched" ? 100 : 600);
  }
  if (scenario === "expired-after-ready") {
    assert.equal(harness.api.state.autoStartReady, true);
    harness.runFor(2700);
  }
  assert.equal(harness.api.state.autoStartReady, false, `${scenario} must not qualify as READY`);
  harness.runFor(400, () => ({ rawY: 0.28 }));
  assert.equal(harness.api.state.mode, "armed");
  record(`position-only-ready-rejects-${scenario}`);
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.gps(0.55);
  harness.api.enableAutoMeasurement();
  harness.runFor(1500, () => ({}), { gpsEveryMs: 500, gpsSpeed: 0.55 });
  assert.equal(harness.api.state.autoStartReady, false, "slow traffic must not qualify as stationary READY");
  harness.runFor(600, () => ({ rawY: 0.21 }), { gpsEveryMs: 300, gpsSpeed: 0.7 });
  assert.equal(harness.api.state.mode, "armed", "acceleration while already crawling is not a new START");
  harness.runFor(1100, () => ({}), { gpsEveryMs: 350, gpsSpeed: 0.2 });
  assert.equal(harness.api.state.autoStartReady, true, "near-zero GPS noise must still allow READY");
  launch(harness);
  record("crawl-rejected-before-ready");
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  const feed = speed => {
    harness.gps(speed);
    harness.runFor(400);
  };
  [0.2, 0.2, 0.2].forEach(feed);
  assert.equal(harness.api.state.autoCreepCandidateAt, 0, "steady low-speed GPS is not rising evidence");
  [0.2, 0.37, 0.56].forEach(feed);
  assert.ok(harness.api.state.autoCreepCandidateAt > 0);
  assert.equal(harness.elements.get("#rideState").textContent, "低速前進を確認中");
  assert.match(harness.elements.get("#readyTiming").textContent, /低速前進/);
  assert.equal(harness.api.state.mode, "armed");
  assert.equal(harness.api.state.currentRunId, "", "creep evidence alone must not start the timer");
  feed(0);
  assert.equal(harness.api.state.autoCreepCandidateAt, 0, "candidate clears at standstill");
  [0.2, 0.37, 0.56].forEach(feed);
  assert.ok(harness.api.state.autoCreepCandidateAt > 0);
  launch(harness);
  const start = harness.api.state.events.find(event => event.type === "START");
  assert.ok(start.creepObservedBeforeConfirmationMs > 0);
  assert.match(start.detail, /低速前進候補/);
  assert.equal(start.estimatedTimeMs, 0);
  record("creep-observed-without-changing-start");
}

for (const scenario of ["continuous-launch", "missing-linear-signal", "already-moving"]) {
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  // Mimic a preceding shake separated from this launch by quiet samples.
  harness.runFor(45, () => ({ rawY: 0.18 }));
  harness.runFor(160);
  assert.equal(harness.api.state.mode, "armed");
  if (scenario === "already-moving") harness.gps(0.55);
  const physicalOnsetAt = harness.clock;
  for (let i = 0; i < 45 && harness.api.state.mode === "armed"; i++) {
    harness.step({ rawY: 0.16, linearAvailable: scenario !== "missing-linear-signal" });
  }
  const { state } = harness.api;
  assert.equal(state.mode, "running", "the accepted START decision is unchanged");
  const start = state.events.find(event => event.type === "START");
  assert.ok(state.startedAt >= physicalOnsetAt, "an isolated earlier shake must not move the start earlier");
  if (scenario === "continuous-launch") {
    assert.ok(start.timingAdvanceMs >= 50 && start.timingAdvanceMs <= 150,
      `expected bounded START refinement, got ${start.timingAdvanceMs} ms`);
  } else {
    assert.equal(start.timingAdvanceMs, 0, "uncertain pre-start samples cannot move the timestamp");
  }
  record(`start-timing-${scenario}`, { advanceMs: start.timingAdvanceMs });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  assert.equal(harness.api.state.calibrationCompleted, true);
  harness.gps(0);
  harness.api.enableAutoMeasurement();
  harness.runFor(5000, (_elapsed, clock) => {
    const phase = 2 * Math.PI * 24 * clock / 1000;
    const vibration = 0.22 * Math.sin(phase);
    return {
      rawX: vibration,
      rawY: -vibration,
      rawZ: vibration * 0.35,
      yawRate: vibration * 20,
    };
  }, { gpsEveryMs: 400, gpsSpeed: 0 });
  assert.equal(harness.api.state.mode, "armed", "engine vibration must not cause a false START");
  assert.equal(harness.api.state.autoStartReady, true);
  assert.equal(harness.api.state.currentRunId, "");
  record("stationary-engine-vibration", { simulatedMs: 5000, falseStarts: 0 });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.api.state.bikeProfile.startGNormal = 0.18;
  harness.api.state.bikeProfile.stationaryG = 0.05;
  armAtStandstill(harness);
  assert.equal(harness.api.state.autoStartReady, true);
  const onsetAt = harness.clock;
  let detectedAt = null;
  let movingGpsInjected = false;
  for (let index = 0; index < 50; index += 1) {
    harness.step({ rawY: 0.15, gravityZ: 1 });
    if (!movingGpsInjected && harness.api.state.startCandidateAt) {
      harness.gps(1.2);
      movingGpsInjected = true;
    }
    if (harness.api.state.mode === "running") {
      detectedAt = harness.clock;
      break;
    }
  }
  assert.equal(harness.api.state.mode, "running", "sustained gentle launch must trigger START");
  assert.equal(movingGpsInjected, true, "moving GPS must be exercised during the launch candidate");
  const startEvent = harness.api.state.events.find((event) => event.type === "START");
  assert.match(startEvent.detail, /緩発進/);
  assert.ok(detectedAt - onsetAt <= 650, "gentle START must be detected within 650 ms");
  record("gentle-launch", { latencyMs: detectedAt - onsetAt, launchG: 0.15 });
}

{
  let watchdog;
  const harness = createSimulationHarness({ timers: {
    setTimeout: (callback, ms) => {
      assert.equal(ms, 6500);
      watchdog = callback;
      return 1;
    },
    clearTimeout: () => { watchdog = null; },
  } });
  const feedback = () => harness.elements.get("#measurementFeedback").textContent;
  harness.api.startManualMeasurement();
  assert.match(feedback(), /Sensor ON/);
  harness.api.enableSensors();
  harness.api.enableAutoMeasurement();
  assert.match(feedback(), /Calibration/);
  harness.api.startCalibration();
  harness.api.startManualMeasurement();
  assert.match(feedback(), /補正が終わるまで/);
  watchdog();
  assert.equal(harness.api.state.calibrationState, "failed");
  assert.match(feedback(), /信号が届いていません/);
  assert.equal(harness.elements.get("#calibrationButton").disabled, false);
  calibrateStationary(harness);
  assert.equal(watchdog, null);
  assert.equal(harness.api.state.calibrationCompleted, true);
  harness.api.startManualMeasurement();
  assert.equal(harness.api.state.mode, "running");
  assert.equal(feedback(), "");
  record("measurement-readiness-and-calibration-retry");
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.api.state.storageAvailable = false;
  harness.api.render();
  assert.equal(harness.elements.get("#autoOnButton").disabled, false,
    "automatic timing button must remain actionable while storage recovery is available");
  assert.equal(harness.elements.get("#manualOnButton").disabled, false,
    "manual timing button must remain actionable while storage recovery is available");
  harness.api.enableAutoMeasurement();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(harness.api.state.mode, "armed", "automatic timing must continue after storage reconnects");

  const manualHarness = createSimulationHarness();
  calibrateStationary(manualHarness);
  manualHarness.api.state.storageAvailable = false;
  const recovery = manualHarness.api.recoverStorage();
  manualHarness.api.startManualMeasurement();
  assert.match(manualHarness.elements.get("#measurementFeedback").textContent, /再確認/);
  await recovery;
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(manualHarness.api.state.mode, "running", "manual timing must continue after storage reconnects");
  record("storage-recovery", { autoRecovered: true, manualRecovered: true });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.gps(0, { timestampOffsetMs: -10_000 });
  harness.api.enableAutoMeasurement();
  harness.runFor(1000);
  assert.equal(harness.api.state.autoStartReady, false, "an old GPS observation must not arm START detection");
  assert.equal(harness.api.state.mode, "armed");
  harness.gps(0);
  harness.runFor(800, () => ({}), { gpsEveryMs: 300, gpsSpeed: 0 });
  assert.equal(harness.api.state.autoStartReady, true, "fresh stopped GPS must recover readiness");
  record("stale-gps-observation-guard", { staleAgeMs: 10_000, recovered: true });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.api.startManualMeasurement();
  const timestampMs = Date.parse("2026-10-18T00:00:00.000Z") + harness.clock;
  harness.gps(8, { timestampMs });
  const firstFilteredSpeed = harness.api.state.speedMs;
  const firstSequence = harness.api.state.gpsObservationSequence;
  assert.ok(firstFilteredSpeed > 0, "a new GPS observation must update the speed filter");

  for (let index = 0; index < 10; index += 1) harness.gps(0, { timestampMs });
  harness.gps(0, { timestampMs: timestampMs - 1000 });
  assert.equal(harness.api.state.speedMs, firstFilteredSpeed,
    "duplicate and out-of-order GPS timestamps must not be fused repeatedly");
  assert.equal(harness.api.state.gpsObservationSequence, firstSequence,
    "duplicate and out-of-order GPS timestamps must not advance the observation sequence");

  harness.gps(0, { timestampMs: timestampMs + 1000 });
  assert.ok(harness.api.state.speedMs < firstFilteredSpeed, "a genuinely new GPS timestamp must update the filter");
  assert.equal(harness.api.state.gpsObservationSequence, firstSequence + 1);
  record("gps-observation-deduplication", { duplicateCallbacks: 10, outOfOrderCallbacks: 1 });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1800, () => ({}), { gpsEveryMs: 500, gpsSpeed: 5 });

  const stoppedAt = harness.clock;
  const gpsIntervalsMs = [0, 1010, 2030, 3040, 4060];
  let gpsIndex = 0;
  let detectedAt = null;
  while (harness.clock - stoppedAt < 5000 && harness.api.state.mode === "running") {
    const elapsedMs = harness.clock - stoppedAt;
    if (gpsIndex < gpsIntervalsMs.length && elapsedMs >= gpsIntervalsMs[gpsIndex]) {
      harness.gps(0.3);
      gpsIndex += 1;
    }
    harness.step();
    if (harness.api.state.mode === "armed") detectedAt = harness.clock;
  }

  assert.notEqual(detectedAt, null,
    "1 Hz GPS stop evidence must remain confirmed between position callbacks");
  const latencyMs = detectedAt - stoppedAt;
  assert.ok(latencyMs >= 2900 && latencyMs <= 3300,
    `1 Hz GPS STOP latency ${latencyMs} ms must not wait for another evidence cycle`);
  record("one-hertz-gps-stop-evidence", {
    gpsIntervalsMs,
    stopLatencyMs: Math.round(latencyMs),
  });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1400, () => ({}), { gpsEveryMs: 400, gpsSpeed: 2 });
  harness.runFor(500, () => ({ rawY: -0.18 }));
  harness.gps(0.27);
  harness.runFor(1000);
  harness.gps(0.25);
  harness.runFor(600);
  let timingThresholdAt = null, estimateThresholdAt = null;
  harness.runFor(550, () => {
    const { state } = harness.api;
    if (state.timingLongG >= 0.075) timingThresholdAt ??= harness.clock;
    if (state.longG >= 0.075) estimateThresholdAt ??= harness.clock;
    return { rawY: 0.14 };
  });
  assert.ok(timingThresholdAt !== null && estimateThresholdAt !== null);
  assert.ok(estimateThresholdAt - timingThresholdAt >= 20, "the timing signal must lead the speed-model signal");
  harness.gps(0.24);
  harness.runFor(150, () => ({ rawY: 0.14 }));
  harness.runFor(260);
  const { state } = harness.api;
  const startedAt = state.startedAt;
  assert.equal(state.mode, "running", "re-acceleration invalidates already collected dwell fixes");
  assert.equal(state.gpsStopObservationCount, 0);
  harness.gps(0.04, { timestampOffsetMs: -300 });
  harness.step();
  assert.equal(state.gpsStopObservationCount, 0, "a late pre-resume fix cannot seed the next dwell");
  const newStationaryFixAt = harness.clock;
  harness.gps(0.03);
  harness.runFor(1000);
  assert.equal(state.mode, "running", "one new stationary fix is not sufficient");
  harness.gps(0.02);
  harness.step();
  assert.equal(state.mode, "armed", "fresh stationary fixes re-enable normal STOP");
  await harness.flushStorage();
  const stop = harness.savedRuns()[0].events.find(event => event.type === "STOP");
  assert.ok(Math.abs(startedAt + stop.estimatedTimeMs - newStationaryFixAt) < 2,
    "the saved STOP must not backdate across re-acceleration");
  const savedRun = harness.savedRuns()[0];
  assert.ok(savedRun.samples.some(s => s.timingLongG > 0.08 && Number.isFinite(s.timingNoiseP95G)));
  assert.match(harness.api.runToCsv(savedRun), /timing_long_g,timing_lat_g,timing_noise_p95_g/);
  record("stop-vetoes-stale-gps-after-resume", { timingSignalLeadMs: Math.round(estimateThresholdAt - timingThresholdAt) });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1400, () => ({}), { gpsEveryMs: 400, gpsSpeed: 2 });
  harness.runFor(500, () => ({ rawY: -0.18 }));
  const firstFixAt = harness.clock;
  const startedAt = harness.api.state.startedAt;
  harness.gps(0.04);
  harness.runFor(300);
  harness.runFor(80, () => ({ rawY: 0.17 }));
  harness.runFor(700);
  harness.gps(0.03);
  harness.step();
  assert.equal(harness.api.state.mode, "armed", "a short shake must not invalidate STOP fixes");
  await harness.flushStorage();
  const stop = harness.savedRuns()[0].events.find(event => event.type === "STOP");
  assert.ok(startedAt + stop.estimatedTimeMs <= firstFixAt + 2);
  record("stop-stationary-shake-keeps-gps-evidence");
}

for (const scenario of ["batch", "parked-wobble", "stale", "measurement-gap", "movement"]) {
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1600, () => ({}), { gpsEveryMs: 400, gpsSpeed: 3 });
  harness.runFor(500, () => ({ rawY: -0.18 }));
  harness.gps(1.3);
  harness.runFor(2200, elapsed => ({
    yawRate: scenario === "parked-wobble" && elapsed > 1200 && elapsed < 1450 ? 6 : 0,
  }));
  assert.equal(harness.api.state.mode, "running");
  const arrivedAt = harness.clock;
  const startedAt = harness.api.state.startedAt;
  const offsets = scenario === "stale" ? [-2100, -1500, -900]
    : scenario === "measurement-gap" ? [-2150, -450, -100] : [-2100, -1150, -150];
  for (let i = 0; i < offsets.length; i++) {
    harness.gps(0.07, { timestampOffsetMs: offsets[i], ...(scenario === "movement" && i === 1 ? { latitude: 35.00005 } : {}) });
  }
  harness.step();
  if (scenario === "batch" || scenario === "parked-wobble") {
    assert.equal(harness.api.state.mode, "armed", "valid measurement dwell does not need another callback");
    await harness.flushStorage();
    const run = harness.savedRuns()[0];
    const stop = run.events.find(event => event.type === "STOP");
    assert.equal(stop.gpsStopBasis, "gps-measurement-burst");
    assert.ok(startedAt + stop.estimatedTimeMs < arrivedAt - 500);
    assert.ok(startedAt + stop.confirmedTimeMs >= arrivedAt);
    assert.ok(stop.confirmedTimeMs - stop.estimatedTimeMs <= 3000);
    record(`stop-confirms-on-gps-${scenario}`, { priorEvidenceMs: Math.round(stop.confirmedTimeMs - stop.estimatedTimeMs) });
  } else {
    assert.equal(harness.api.state.mode, "running", `invalid burst: ${scenario}`);
    record(`stop-gps-batch-rejects-${scenario}`);
  }
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1600, () => ({}), { gpsEveryMs: 400, gpsSpeed: 2 });
  harness.runFor(750, () => ({ rawY: -0.22 }));
  harness.gps(null);
  harness.runFor(650);
  const { state } = harness.api;
  assert.equal(state.imuFirstStopPreview, true, "IMU should display a candidate without low GPS");
  harness.runFor(1300);
  assert.equal(state.mode, "running", "IMU alone must not save an automatic STOP");
  assert.equal(harness.savedRuns().length, 0);
  harness.runFor(350, () => ({ rawY: 0.15 }));
  assert.equal(state.imuFirstStopPreview, false, "re-acceleration must clear the IMU preview even without GPS");
  harness.runFor(500);
  harness.gps(0.04);
  harness.runFor(1000);
  assert.equal(state.mode, "running");
  harness.gps(0.04);
  harness.step();
  assert.equal(state.mode, "armed", "fresh GPS stationary fixes confirm STOP");
  await harness.flushStorage();
  assert.equal(harness.savedRuns().length, 1);
  record("imu-first-stop-preview-waits-for-gps");
}

{
  const { createImuFirstStopPreview } = createSimulationHarness().api;
  const detector = createImuFirstStopPreview();
  const profile = { stationaryG: 0.05, stationaryYawRate: 4 };
  for (let t = 0; t <= 800; t += 20) {
    const longG = t < 200 ? -0.12 : 0;
    assert.equal(detector.update(t, 0.02, profile, {
      longG, latG: 0, yawRate: 0, clearlyMoving: true, movingFixAt: null,
    }), false, "well-established motion must suppress a false preview");
  }
  record("imu-first-preview-suppressed-while-clearly-moving");
}

for (const scenario of ["backdate", "cancel", "crawl"]) {
  const residualSpeed = scenario === "crawl" ? 0.6 : 0;
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1400, () => ({}), { gpsEveryMs: 400, gpsSpeed: 2 });
  const brakeG = 0.18;
  harness.gps(brakeG * 9.80665 * 0.6 + residualSpeed);
  harness.runFor(600, () => ({ rawY: -brakeG }));
  harness.runFor(800);
  const { state } = harness.api;
  if (!residualSpeed) assert.equal(state.autoStopCandidate, true, "IMU prediction should preview a stop");
  assert.equal(state.mode, "running");
  assert.equal(state.events.some(event => event.type === "STOP"), false);
  if (scenario === "backdate") {
    const firstLowAt = harness.clock;
    const startedAt = state.startedAt;
    harness.gps(0.07);
    harness.runFor(1000);
    assert.equal(state.mode, "running", "one GPS fix must not confirm or save STOP");
    harness.gps(0.08);
    harness.step();
    assert.equal(state.mode, "armed");
    await harness.flushStorage();
    const run = harness.savedRuns()[0];
    const stop = run.events.find(event => event.type === "STOP");
    assert.equal(stop?.detectionMethod, "gps-strict+imu-prediction");
    assert.ok(startedAt + stop.estimatedTimeMs < firstLowAt - 300);
    assert.ok(stop.confirmedTimeMs > stop.estimatedTimeMs);
    assert.ok(stop.timingAdjustmentMs >= -3000);
    assert.equal(stop.prediction.reason, "applied");
    assert.equal(stop.prediction.supportCount, 2);
    const csv = harness.api.runToCsv(run);
    assert.match(csv, /stationary_yaw_threshold_dps,stop_prediction_reason,stop_prediction_gps_support_count,stop_gps_estimate_time_ms/);
    const lines = csv.split("\n");
    const columns = lines[0].split(",");
    const stopValues = lines.find(line => /^event,\d+,STOP,/.test(line)).split(",");
    assert.equal(stopValues.length, columns.length);
    assert.equal(stopValues[columns.indexOf("stop_prediction_reason")], "applied");
    assert.equal(stopValues[columns.indexOf("stop_prediction_gps_support_count")], "2");
    assert.ok(run.samples.some(s => s.phase === "running" && s.stationaryYawRateDps >= 4));
  } else if (scenario === "cancel") {
    harness.gps(1.1);
    harness.step();
    assert.equal(state.autoStopCandidate, false, "contradictory GPS must cancel an IMU prediction");
  }
  record(`imu-prediction-${scenario}`);
}

for (const gpsDeliveryMs of [0, 150, 350]) {
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1200, () => ({}), { gpsEveryMs: 400, gpsSpeed: 5 });
  harness.runFor(500, () => ({ rawY: -0.18, gravityZ: 1 }), {
    gpsEveryMs: 250,
    gpsSpeed: 1.5,
  });
  harness.runFor(700);
  harness.gps(0.3, { timestampOffsetMs: -gpsDeliveryMs });
  harness.step();
  const imuCandidateAt = harness.api.state.imuStopCandidateAt;
  const startedAt = harness.api.state.startedAt;
  assert.ok(imuCandidateAt > 0, "low dynamics after braking must create an IMU STOP candidate");
  const expectedAdvance = gpsDeliveryMs === 150 ? 150 + harness.dtMs : gpsDeliveryMs === 0 ? harness.dtMs : 0;
  assert.ok(Math.abs(imuCandidateAt - harness.api.state.imuStopEstimateAt - expectedAdvance) < 1,
    `GPS delivery ${gpsDeliveryMs}: expected ${expectedAdvance}, got ${imuCandidateAt - harness.api.state.imuStopEstimateAt}`);
  assert.equal(harness.api.state.mode, "running", "a single low-speed fix must not confirm STOP");
  let previewAt = null;
  while (harness.api.state.mode === "running" && harness.clock - imuCandidateAt < 3500) {
    if (Math.round(harness.clock - imuCandidateAt) % 300 < harness.dtMs) harness.gps(0.3);
    harness.step();
    if (previewAt === null && harness.api.state.autoStopCandidate) {
      previewAt = harness.clock;
      assert.equal(harness.api.state.mode, "running");
      assert.equal(harness.elements.get("#rideState").textContent, "\u505c\u6b62\u5019\u88dc\u4e2d");
      assert.equal(harness.savedRuns().length, 0);
    }
  }
  assert.ok(previewAt !== null && previewAt - imuCandidateAt <= 220);
  assert.equal(harness.api.state.mode, "armed", "GPS must confirm the brake-aware STOP candidate");
  await harness.flushStorage();
  const run = harness.savedRuns()[0];
  const stopEvent = run.events.find((event) => event.type === "STOP");
  assert.equal(run.diagnostics.stopDetectionMethod, "gps-dwell+imu-brake");
  assert.ok(Number.isFinite(run.diagnostics.stopImuEvidenceOnsetTimeMs));
  assert.ok(run.diagnostics.stopTimingAdjustmentMs <= 0);
  assert.ok(run.diagnostics.stopTimingAdjustmentMs >= -3000);
  assert.ok(run.diagnostics.stopBrakeContextMs <= 8000);
  assert.equal(stopEvent.estimatedTimeMs, run.diagnostics.stopImuEvidenceOnsetTimeMs);
  assert.ok(Math.abs(stopEvent.estimatedTimeMs - (imuCandidateAt - expectedAdvance - startedAt)) < 2);
  assert.ok(stopEvent.confirmedTimeMs - stopEvent.estimatedTimeMs >= 1800,
    "GPS confirmation must preserve the earlier IMU timing estimate");
  record(gpsDeliveryMs ? `brake-aware-stop-gps-delivery-${gpsDeliveryMs}` : "brake-aware-stop-timing", {
    confirmationDelayMs: stopEvent.confirmedTimeMs - stopEvent.estimatedTimeMs,
    fixTimeAdvanceMs: Math.round(expectedAdvance),
    previewLeadMs: Math.round(startedAt + stopEvent.confirmedTimeMs - previewAt),
  });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1200, () => ({}), { gpsEveryMs: 400, gpsSpeed: 5 });
  harness.runFor(500, () => ({ rawY: -0.18 }), { gpsEveryMs: 250, gpsSpeed: 1.5 });
  harness.runFor(400);
  harness.gps(0.3);
  harness.runFor(100);
  assert.equal(harness.api.state.mode, "running", "one low GPS fix must not confirm STOP");
  harness.runFor(200);
  assert.equal(harness.api.state.autoStopCandidate, true);
  const previewTimer = Number(harness.elements.get("#timer").textContent);
  harness.runFor(100);
  assert.ok(Number(harness.elements.get("#timer").textContent) > previewTimer, "the timer keeps running");
  harness.gps(2);
  harness.step();
  assert.equal(harness.api.state.autoStopCandidate, false);
  assert.equal(harness.elements.get("#rideState").textContent, "\u8d70\u884c\u4e2d");
  assert.equal(harness.api.state.mode, "running");
  await harness.flushStorage();
  assert.equal(harness.savedRuns().length, 0);
  record("stop-preview-cancels-without-saving");
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1200, () => ({}), { gpsEveryMs: 400, gpsSpeed: 5 });
  harness.runFor(500, () => ({ rawY: -0.18, gravityZ: 1 }), {
    gpsEveryMs: 250,
    gpsSpeed: 1.5,
  });
  harness.gps(0.1);
  harness.runFor(200);
  const imuCandidateAt = harness.api.state.imuStopCandidateAt;
  const imuCandidateTimeMs = imuCandidateAt - harness.api.state.startedAt;
  while (harness.api.state.mode === "running" && harness.clock - imuCandidateAt < 1800) {
    if (Math.round(harness.clock - imuCandidateAt) % 300 < harness.dtMs) harness.gps(0.1);
    harness.step();
  }
  await harness.flushStorage();
  const run = harness.savedRuns()[0];
  const stopEvent = run.events.find((event) => event.type === "STOP");
  assert.equal(run.diagnostics.stopDetectionMethod, "gps-strict",
    "an IMU candidate later than strict GPS onset must not delay STOP");
  assert.equal(run.diagnostics.stopTimingAdjustmentMs, 0);
  assert.ok(stopEvent.estimatedTimeMs < imuCandidateTimeMs);
  record("strict-stop-no-imu-postdate", {
    imuPostdateRejectedMs: Math.round(imuCandidateTimeMs - stopEvent.estimatedTimeMs),
  });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.gps(6);
  harness.api.enableAutoMeasurement();
  harness.runFor(2500, () => ({ rawY: 0.3 }), { gpsEveryMs: 400, gpsSpeed: 6 });
  assert.equal(harness.api.state.mode, "armed", "Auto enabled while moving must not START");
  assert.equal(harness.api.state.autoStartReady, false);

  harness.runFor(900, () => ({}), { gpsEveryMs: 300, gpsSpeed: 0 });
  assert.equal(harness.api.state.autoStartReady, true, "a later standstill must arm START detection");
  const timing = launch(harness);
  assert.ok(timing.latencyMs <= 300, `START latency ${timing.latencyMs} ms exceeds 300 ms`);
  record("moving-auto-enable-guard", { startLatencyMs: Math.round(timing.latencyMs) });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.gps(0, { latitude: 35, longitude: 139 });
  harness.api.enableAutoMeasurement();
  for (let index = 0; index < 180; index += 1) {
    if (index % 24 === 0) {
      harness.gps(0, { latitude: 35 + index / 24 * 0.00005, longitude: 139 });
    }
    harness.step({ rawY: 0.3, gravityZ: 1 });
  }
  assert.equal(harness.api.state.mode, "armed",
    "moving GPS positions must block START even when the reported GPS speed is stuck at zero");
  assert.equal(harness.api.state.autoStartReady, false);
  record("zero-speed-position-drift-guard", { falseStarts: 0 });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  harness.api.enableAutoMeasurement();
  harness.runFor(3200);
  assert.equal(harness.api.state.autoStartReady, false, "missing GPS must keep automatic timing unarmed");
  assert.equal(harness.api.state.mode, "armed");
  harness.api.disableAutoMeasurement();
  await harness.flushStorage();
  const diagnosticRuns = harness.savedRuns();
  assert.equal(diagnosticRuns.length, 1, "cancelling an undetected START must preserve diagnostics");
  assert.equal(diagnosticRuns[0].summary.status, "no-start");
  assert.equal(diagnosticRuns[0].events[0].type, "NO_START");
  assert.ok(diagnosticRuns[0].samples.every((sample) => sample.timeMs <= 0));
  assert.ok(diagnosticRuns[0].samples.every((sample) => sample.latitude === null && sample.longitude === null));
  record("missing-gps-guard", { simulatedMs: 3200, falseStarts: 0 });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  const startEvent = harness.api.state.events.find((event) => event.type === "START");
  assert.equal(startEvent.gpsSpeedKmh, 0, "START must snapshot its own GPS speed");
  assert.equal(startEvent.gpsReliability, "high");
  harness.runFor(340_000);
  assert.equal(harness.api.state.rawSamples.length, 20_000);
  assert.ok(harness.api.state.rawSamples.filter((sample) => sample.phase === "prestart").length >= 40,
    "long runs must retain the pre-START evidence");
  assert.ok(harness.api.state.rawSamples.some((sample) =>
    sample.phase === "running" && sample.timeMs <= 3000),
    "long runs must retain the first three seconds");
  assert.ok(harness.api.state.rawSamples.at(-1).timeMs > 300_000,
    "long runs must also retain the latest samples");
  record("long-run-start-context-retention", { retainedSamples: harness.api.state.rawSamples.length });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  assert.equal(harness.api.state.autoStartReady, true);
  harness.runFor(4500, () => ({}), { gpsEveryMs: 500, gpsSpeed: 0 });
  const firstStart = launch(harness);
  assert.ok(firstStart.latencyMs <= 300, `START latency ${firstStart.latencyMs} ms exceeds 300 ms`);

  harness.runFor(2000, () => ({}), { gpsEveryMs: 300, gpsSpeed: 5 });
  harness.runFor(500, () => ({}), { gpsEveryMs: 200, gpsSpeed: 0 });
  assert.equal(harness.api.state.mode, "running", "a 500 ms pause must not end the run");
  assert.equal(harness.savedRuns().length, 0, "a short pause must not save a false run");
  harness.runFor(500, () => ({ rawY: 0.04 }), { gpsEveryMs: 200, gpsSpeed: 5 });
  assert.equal(harness.api.state.autoStopCandidate, false, "movement must cancel the STOP candidate");

  const stopEvidenceAt = harness.clock;
  let stopDetectedAt = null;
  for (let index = 0; index < 240; index += 1) {
    if (index % 12 === 0) harness.gps(0);
    harness.step();
    if (harness.api.state.mode === "armed") {
      stopDetectedAt = harness.clock;
      break;
    }
  }
  assert.notEqual(stopDetectedAt, null, "sustained stop evidence must trigger STOP");
  assert.equal(harness.api.state.mode, "armed", "confirmed STOP must rearm automatic timing");
  assert.equal(harness.api.state.measurementMode, "auto");
  assert.ok(harness.api.state.postStopCaptures[0]?.finalizeTimerId,
    "post-STOP persistence must have an independent finalization timer");
  await harness.flushStorage();

  const saved = harness.savedRuns();
  assert.equal(saved.length, 1, "the completed first run must be persisted");
  const firstRun = saved[0];
  const preStartSamples = firstRun.samples.filter((sample) => sample.phase === "prestart");
  assert.ok(preStartSamples.length >= 250, "the saved run must include about five seconds before START");
  assert.ok(Math.min(...preStartSamples.map((sample) => sample.timeMs)) <= -4900);
  assert.ok(Math.min(...preStartSamples.map((sample) => sample.timeMs)) >= -5050);
  assert.equal(firstRun.appVersion, "v53");
  assert.equal(firstRun.schemaVersion, 12);
  assert.ok(firstRun.quality.metrics.startDecisionLatencyMs > 0);
  assert.ok(["good", "review"].includes(firstRun.quality.status));
  assert.ok(Number.isFinite(firstRun.quality.metrics.observedSampleRateHz));
  assert.equal(firstRun.diagnostics.preflight.storageAvailable, true);
  assert.equal(firstRun.diagnostics.preflight.calibrationCompleted, true);
  assert.equal(firstRun.diagnostics.preStartSampleCount, preStartSamples.length);
  assert.ok(firstRun.diagnostics.observedSampleRateHz >= 59);
  assert.ok(preStartSamples.every((sample) => Number.isFinite(sample.startThresholdG)));
  assert.ok(preStartSamples.every((sample) => Number.isFinite(sample.gentleStartThresholdG)));
  assert.ok(preStartSamples.every((sample) => Number.isFinite(sample.strongStartCandidateHoldMs)));
  const stopEvent = firstRun.events.find((event) => event.type === "STOP");
  assert.ok(stopEvent, "the persisted run must contain STOP");
  assert.equal(firstRun.durationMs, stopEvent.timeMs, "run duration must use the backdated STOP onset");
  assert.equal(firstRun.diagnostics.stopDetectionMethod, "gps-strict");
  assert.equal(firstRun.diagnostics.stopGpsReliability, "high");
  assert.ok(firstRun.diagnostics.stopDecisionLatencyMs >= 900);
  assert.equal(stopEvent.decisionLatencyMs, firstRun.diagnostics.stopDecisionLatencyMs);
  assert.ok(stopEvent.confirmedTimeMs >= stopEvent.estimatedTimeMs);
  const stopConfirmationMs = stopDetectedAt - stopEvidenceAt;
  assert.ok(stopConfirmationMs >= 900 && stopConfirmationMs <= 1400,
    `STOP confirmation ${stopConfirmationMs} ms must include multi-observation GPS evidence`);

  assert.equal(harness.api.state.autoStartReady, true, "confirmed standstill must immediately prepare the next START");
  const secondStart = launch(harness);
  assert.ok(secondStart.latencyMs <= 300);
  assert.equal(harness.api.state.mode, "running", "the second run must start without another button press");
  assert.notEqual(harness.api.state.currentRunId, firstRun.id);
  record("two-run-auto-cycle", {
    firstStartLatencyMs: Math.round(firstStart.latencyMs),
    stopConfirmationMs: Math.round(stopConfirmationMs),
    secondStartLatencyMs: Math.round(secondStart.latencyMs),
    savedRuns: saved.length,
    preStartSamples: preStartSamples.length,
  });
}

for (const scenario of ["quick-stop", "resume-before-evidence"]) {
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.runFor(1900, () => ({}), { gpsEveryMs: 400, gpsSpeed: 4 });
  harness.runFor(650, () => ({ rawY: -0.22 }));
  harness.runFor(350);
  harness.gps(0.04);
  harness.runFor(500);
  assert.equal(harness.api.state.mode, "running", "one fix and 500 ms of evidence must not stop the run");
  if (scenario === "resume-before-evidence") {
    harness.runFor(180, () => ({ rawY: 0.23 }));
    harness.gps(0.04, { timestampOffsetMs: -30 });
    harness.runFor(250, () => ({ rawY: 0.23 }));
    assert.equal(harness.api.state.mode, "running", "acceleration before a second fix must keep the run open");
    assert.equal(harness.savedRuns().length, 0);
  } else {
    harness.runFor(180);
    harness.gps(0.04);
    harness.step();
    assert.equal(harness.api.state.mode, "armed", "quiet braking plus two stopped fixes can confirm before 900 ms");
    assert.equal(harness.api.state.autoStartReady, true);
    assert.match(harness.elements.get("#readyTiming").textContent, /発進待ち完了/);
    const secondStart = launch(harness);
    assert.ok(secondStart.latencyMs <= 300);
    await harness.flushStorage();
    const firstRun = harness.savedRuns()[0];
    assert.equal(firstRun.diagnostics.stopDetectionMethod, "gps-brake-strict+imu-brake");
    const stop = firstRun.events.find(event => event.type === "STOP");
    assert.equal(stop.prediction.reason, "imu-quiet-confirmed");
    assert.ok(stop.timingAdjustmentMs <= -150);
    assert.ok(firstRun.diagnostics.stopDecisionLatencyMs < 900);
    assert.notEqual(harness.api.state.currentRunId, firstRun.id);
  }
  record(`short-turnaround-${scenario}`);
}

{
  const { assessQuietStopCorrection } = createSimulationHarness().api;
  const fix = (measuredAt, speedMs, overrides = {}) => ({ measuredAt, speedMs,
    source: "sensor", accuracy: 8, latitude: 35, longitude: 139, ...overrides });
  const assess = (...fixes) => assessQuietStopCorrection(3000, 4100, 4100, 1500, 5100, fixes);
  assert.equal(assess(fix(3500, 0.23), fix(4100, 0.14), fix(5000, 0.13))?.at, 3000);
  assert.equal(assess(fix(3500, 0.65), fix(4100, 0.14), fix(5000, 0.13)), null, "GPS motion vetoes early dating");
  assert.equal(assess(fix(3500, 0.22), fix(4100, 0.22), fix(5000, 0.16)), null, "crawl never reaches near zero");
  assert.equal(assess(fix(3500, 0.18), fix(4100, 0.14, { latitude: 35.000004 }),
    fix(5000, 0.13, { latitude: 34.999996 })), null, "near-zero speed cannot override movement between fixes");
  assert.equal(assess(fix(3500, 0.18), fix(4100, 0.14, { measuredAt: null }),
    fix(5000, 0.13, { source: 'position' })), null, "inferred speed or a fix with no clock cannot corroborate");
  assert.equal(assess(fix(3500, 0.23), fix(4100, 0.14), fix(5000, 0.13, { latitude: 35.00002 })), null);
  assert.equal(assess(fix(3500, 0.23), fix(4100, 0.14)), null, "stale GPS cannot justify correction");
  record("quiet-stop-correction-requires-consistent-gps");
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);

  let longitude = 139;
  const crawlSpeedMs = 0.7;
  const longitudeMetersPerDegree = 111_320 * Math.cos(35 * Math.PI / 180);
  for (let elapsedMs = 0; elapsedMs < 6000; elapsedMs += 500) {
    longitude += crawlSpeedMs * 0.5 / longitudeMetersPerDegree;
    harness.gps(crawlSpeedMs, { longitude });
    harness.runFor(500);
  }
  assert.equal(harness.api.state.mode, "running",
    "continuous 2.5 km/h position movement must not be classified as STOP");
  assert.equal(harness.api.state.autoStopCandidate, false);

  for (let elapsedMs = 0; elapsedMs < 3200; elapsedMs += 500) {
    harness.gps(0, { longitude });
    harness.runFor(500);
  }
  assert.equal(harness.api.state.mode, "armed",
    "repeated zero-speed observations at one position must confirm STOP");
  harness.runFor(5200, () => ({}), { gpsEveryMs: 500, gpsSpeed: 0 });
  await harness.flushStorage();
  const savedRun = harness.savedRuns()[0];
  const postStopSamples = savedRun.samples.filter((sample) => sample.phase === "poststop");
  assert.ok(postStopSamples.length >= 290, "about five seconds of post-STOP IMU data must be persisted");
  assert.ok(postStopSamples.at(-1).timeMs - postStopSamples[0].timeMs >= 4900);
  assert.equal(savedRun.diagnostics.postStopCaptureStatus, "complete");
  assert.ok(["sensor-window", "timer"].includes(savedRun.diagnostics.postStopFinalizedBy));
  assert.equal(savedRun.diagnostics.postStopSampleCount, postStopSamples.length);
  assert.equal(savedRun.summary.postStopSampleCount, postStopSamples.length);
  assert.equal(savedRun.summary.sampleCount + savedRun.summary.postStopSampleCount,
    savedRun.summary.totalSampleCount);
  record("low-speed-crawl-stop-guard", {
    crawlSpeedKmh: crawlSpeedMs * 3.6,
    crawlDurationMs: 6000,
    postStopSamples: postStopSamples.length,
  });
}

{
  const harness = createSimulationHarness();
  calibrateStationary(harness);
  armAtStandstill(harness);
  launch(harness);
  harness.api.disableSensors();
  assert.equal(harness.api.state.mode, "sensor-off");
  assert.equal(harness.api.state.sensorEnabled, false);
  assert.equal(harness.api.state.autoMeasurementEnabled, false,
    "Sensor OFF must cancel Auto instead of rearming it");
  assert.equal(harness.api.state.measurementMode, "none");
  await harness.flushStorage();
  assert.equal(harness.savedRuns().length, 1, "Sensor OFF must preserve the interrupted run");
  record("sensor-off-cancels-auto", { savedRuns: harness.savedRuns().length });
}

for (const mounting of [
  { name: "screen-up", gravity: [0, 0, 1], forward: [0, 0.28, 0] },
  { name: "right-edge-down", gravity: [1, 0, 0], forward: [0, 0.28, 0] },
  { name: "top-edge-down", gravity: [0, 1, 0], forward: [0.28, 0, 0] },
]) {
  const harness = createSimulationHarness();
  calibrateStationary(harness, mounting.gravity);
  assert.equal(harness.api.state.calibrationCompleted, true, `${mounting.name} calibration must complete`);
  armAtStandstill(harness, mounting.gravity);
  const timing = launch(harness, mounting.forward, mounting.gravity);
  assert.ok(timing.latencyMs <= 300);
  assert.equal(harness.api.state.forwardAxis, "vector");
  record(`mounting-${mounting.name}`, { startLatencyMs: Math.round(timing.latencyMs) });
}

console.log(JSON.stringify({
  passed: results.length,
  failed: 0,
  scenarios: results,
}, null, 2));
