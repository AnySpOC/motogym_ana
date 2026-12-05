import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

let clock = 0;
const elements = new Map();
const context2d = {
  clearRect() {},
  beginPath() {},
  moveTo() {},
  lineTo() {},
  stroke() {},
};

function makeElement(selector) {
  return {
    className: "",
    classList: { add() {}, remove() {} },
    textContent: "",
    innerHTML: "",
    value: selector === "#sensitivitySelect" ? "normal" : "",
    width: 960,
    height: 320,
    addEventListener() {},
    getContext: () => context2d,
  };
}

const sandbox = {
  console,
  document: {
    visibilityState: "visible",
    addEventListener() {},
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, makeElement(selector));
      return elements.get(selector);
    },
    createElement: () => makeElement("created"),
  },
  window: { addEventListener() {}, removeEventListener() {} },
  navigator: {
    geolocation: { watchPosition: () => 1, clearWatch() {} },
  },
  performance: { now: () => clock },
  requestAnimationFrame: () => 1,
  setTimeout,
  clearTimeout,
  Blob: class {},
  URL: { createObjectURL: () => "blob:test", revokeObjectURL() {} },
};

let source = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
source = source.replace(/\nrender\(\);\s*\nloadRuns\(\);\s*$/, "\n");
source += `\nglobalThis.testApi = {
  state, startCalibration, handleMotionSample, enableSensors,
  enableAutoMeasurement, startManualMeasurement, onGpsPosition,
  calibrateAndProjectSample, motionModel, runToCsv, runsToCsv,
  handleAppBackground, evaluateCalibration, currentProfile, deriveGravityVector,
  coordinatedTurnErrorDeg, buildRun, assessRunQuality,
  parseRunBackup, backupDocument, formatBytes, buildBankReview
};\n`;
vm.runInNewContext(source, sandbox, { filename: "app.js" });

const api = sandbox.testApi;
const bankReview = api.buildBankReview({ durationMs: 1500, samples: [
  { timeMs: -1, bankDeg: 80, forwardAxisLocked: true, phase: "prestart" },
  { timeMs: 0, bankDeg: 60, forwardAxisLocked: false },
  { timeMs: 50, bankDeg: -24, forwardAxisLocked: true },
  { timeMs: 80, bankDeg: 12, forwardAxisLocked: true },
  { timeMs: 950, bankDeg: 19, forwardAxisLocked: true },
  { timeMs: 1500, bankDeg: 90, forwardAxisLocked: true, phase: "poststop" },
] });
assert.equal(bankReview.left, 24);
assert.equal(bankReview.right, 19);
assert.equal((bankReview.path.match(/M/g) || []).length, 2, "do not bridge sensor gaps");
assert.ok(bankReview.path.includes("L"));
assert.equal(api.buildBankReview({ durationMs: 100, samples: [{ timeMs: 50, bankDeg: 0 }] }), null);
const longBankReview = api.buildBankReview({ durationMs: 250000,
  samples: Array.from({ length: 2501 }, (_, i) => ({ timeMs: i * 100, bankDeg: 5, forwardAxisLocked: true })),
});
assert.equal((longBankReview.path.match(/M/g) || []).length, 1, "plot compression is not a sensor gap");
api.motionModel.reset();
const outlierEstimate = api.motionModel.updateGpsSpeed(90, 5, false);
assert.equal(outlierEstimate.gpsInnovationClipped, true, "extreme GPS innovation must be clipped");
assert.ok(outlierEstimate.speedMs < 3, "one GPS outlier must not create an extreme speed jump");

api.state.storageAvailable = true;
api.enableSensors();
api.startCalibration();

for (let i = 0; i < 250; i += 1) {
  clock = i * (1000 / 60);
  const moved = i >= 125;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    gravityX: moved ? 0.3 : 0,
    gravityY: 0,
    gravityZ: moved ? Math.sqrt(1 - 0.3 ** 2) : 1,
    yawRate: 0,
    bankDeg: 0,
  });
}

assert.equal(api.state.calibrationState, "failed", "moving the bike during calibration must fail");
assert.equal(api.state.calibrationCompleted, false);

api.startCalibration();

for (let i = 0; i < 250; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}

assert.equal(api.state.calibrationCompleted, true, "static calibration should complete");
assert.equal(api.state.calibrationState, "complete");
assert.deepEqual(Array.from(api.state.gravityVector), [0, 0, 1]);
assert.ok(api.state.bikeProfile, "calibration should learn a motorcycle-specific stationary profile");
assert.equal(api.state.bikeProfile.startGNormal, 0.1, "a quiet motorcycle should use the responsive safe floor");
assert.equal(api.currentProfile().startG, 0.1, "normal sensitivity should use the learned launch threshold");

const vibratingCalibration = Array.from({ length: 240 }, (_, index) => {
  const phase = 2 * Math.PI * 8 * index / 60;
  return {
    x: 0.18 * Math.sin(phase),
    y: 0.14 * Math.sin(phase + 0.7),
    z: 0.04 * Math.sin(phase + 1.2),
    linearAvailable: true,
    gyroX: 2 * Math.sin(phase),
    gyroY: 1.5 * Math.sin(phase + 0.4),
    gyroZ: 3 * Math.sin(phase + 0.8),
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
  };
});
const vibratingQuality = api.evaluateCalibration(vibratingCalibration, 4000);
assert.equal(vibratingQuality.passed, true, "normal idling vibration should remain calibratable");
assert.ok(vibratingQuality.bikeProfile.startGNormal > 0.1, "higher vibration should raise the learned launch threshold");
assert.ok(vibratingQuality.bikeProfile.startGNormal <= 0.24, "learned launch threshold must stay bounded");
assert.ok(vibratingQuality.bikeProfile.stationaryYawRate > 4, "gyro noise should widen only the learned stationary band");

api.state.gravityVector = [1, 0, 0];
api.state.gyroOffsetVector = [1, 2, 3];
const projectedGyro = api.calibrateAndProjectSample({
  rawX: 0,
  rawY: 0,
  rawZ: 0,
  gravityX: 1,
  gravityY: 0,
  gravityZ: 0,
  gyroVector: [11, 7, 8],
  bankDeg: 0,
}, clock, 1 / 60);
assert.equal(projectedGyro.yawRate, 10, "yaw rate must be projected onto the calibrated vehicle vertical axis");
assert.equal(projectedGyro.bankDeg, 0, "phone mounting angle must not become bank before the vehicle axis is locked");
api.state.gravityVector = [0, 0, 1];
api.state.gyroOffsetVector = [0, 0, 0];

assert.deepEqual(
  Array.from(api.deriveGravityVector(
    { x: 2, y: -1, z: 0.5 },
    { x: 2, y: -1, z: 10.30665 },
    true,
  )),
  [0, 0, 9.80665],
  "gravity must exclude linear motorcycle acceleration",
);
const coordinatedYawDps = (9.80665 * Math.tan(10 / (180 / Math.PI)) / 10) * (180 / Math.PI);
assert.ok(
  api.coordinatedTurnErrorDeg(10, coordinatedYawDps, 10, 0) < 1e-9,
  "coordinated-turn residual must vanish for a physically consistent steady turn",
);
assert.equal(
  api.coordinatedTurnErrorDeg(10, coordinatedYawDps, 10, 30),
  null,
  "fast roll transitions must be excluded from the steady-turn constraint",
);

const bankedVertical = Math.SQRT1_2;
const bankedYaw = api.calibrateAndProjectSample({
  rawX: 0,
  rawY: 0,
  rawZ: 0,
  gravityX: bankedVertical,
  gravityY: 0,
  gravityZ: bankedVertical,
  gyroVector: [10 * bankedVertical, 0, 10 * bankedVertical],
  bankDeg: 45,
}, clock, 1 / 60);
assert.ok(
  Math.abs(bankedYaw.yawRate - 10) < 1e-9,
  "yaw rate must follow the live world-vertical axis while the motorcycle is banked",
);

for (let i = 0; i < 30; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0.4,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}
assert.equal(api.state.mode, "sensor-on", "Sensor ON must remain a non-measuring standby state");
assert.equal(api.state.speedMs, 0, "Sensor ON must not integrate speed before a measurement mode starts");
assert.equal(api.state.samples.length, 0, "Sensor ON must not add graph samples");
assert.equal(api.state.rawSamples.length, 0, "Sensor ON must not add run samples");

api.onGpsPosition({
  timestamp: 9000,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 8,
    heading: 90,
  },
});
api.enableAutoMeasurement();

for (let i = 0; i < 30; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0.4,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}
assert.equal(api.state.mode, "armed", "Auto must not START when enabled while GPS says the bike is moving");
assert.equal(api.state.autoStartReady, false, "Auto must wait for a confirmed standstill");

api.state.gpsReceivedAt = 0;
for (let i = 0; i < 50; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}
assert.equal(api.state.autoStartReady, false, "Auto must not become ready before a fresh GPS standstill");
assert.equal(elements.get("#rideState").textContent, "GPS\u9759\u6b62\u5f85\u3061");

api.onGpsPosition({
  timestamp: 9500,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 0,
    heading: 90,
  },
});

for (let i = 0; i < 180; i += 1) {
  clock += 1000 / 60;
  if (i > 0 && i % 60 === 0) {
    api.onGpsPosition({
      timestamp: 9500 + i * (1000 / 60),
      coords: { latitude: 35, longitude: 139, accuracy: 5, speed: 0, heading: 90 },
    });
  }
  const vibration = 0.22 * Math.sin(2 * Math.PI * 24 * clock / 1000);
  api.handleMotionSample({
    time: clock,
    rawX: vibration,
    rawY: -vibration,
    rawZ: vibration * 0.35,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: vibration * 20,
    bankDeg: 0,
  });
}

assert.equal(api.state.mode, "armed", "engine vibration must not trigger automatic START");
assert.equal(api.state.autoStartReady, true, "stationary hold must make Auto ready for launch");
assert.equal(elements.get("#rideState").textContent, "発進待ち", "Auto readiness must be visible to the rider");
assert.equal(api.state.forwardAxis, "", "engine vibration must not lock a false forward axis");
assert.equal(api.state.speedMs, 0, "Auto standby must keep displayed speed at zero before START");
assert.equal(api.state.samples.length, 0, "Auto standby must not add graph samples before START");
assert.equal(api.state.rawSamples.length, 0, "Auto standby must not save samples before START");
assert.ok(api.state.vibrationG > 0.05, "removed vibration should remain observable for field tuning");

let firstRunSpeed = null;
for (let i = 0; i < 120; i += 1) {
  clock += 1000 / 60;
  const vibration = 0.08 * Math.sin(2 * Math.PI * 24 * clock / 1000);
  api.handleMotionSample({
    time: clock,
    rawX: vibration,
    rawY: 0.3 - vibration,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
  if (api.state.mode === "running" && firstRunSpeed === null) firstRunSpeed = api.state.speedMs;
}

assert.equal(api.state.forwardAxis, "vector", "launch should lock the 3D forward axis");
assert.ok(api.state.forwardVector[1] > 0.95, "forward-axis averaging should reject transverse vibration");
assert.ok(Math.abs(api.state.forwardVector[0]) < 0.25, "forward-axis averaging should not lock to one noisy sample");
assert.ok(firstRunSpeed !== null, "automatic start should trigger");
assert.equal(api.state.events.find((event) => event.type === "START")?.timeMs, 0, "confirmed START should be backdated to its onset");
assert.equal(api.state.events.find((event) => event.type === "START")?.speedKmh, 0, "START event must represent zero speed at onset");
assert.ok(firstRunSpeed * 3.6 > 0.5, "confirmed launch should include velocity accumulated during START confirmation");
assert.ok(firstRunSpeed * 3.6 < 3, "START confirmation velocity must remain physically plausible");
assert.ok(api.state.speedMs * 3.6 > 5, "sustained acceleration should increase speed");
assert.ok(api.state.speedMs * 3.6 < 30, "speed should remain physically plausible");
const acceleratedSpeedKmh = api.state.speedMs * 3.6;

for (let i = 0; i < 90; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}
assert.equal(api.state.mode, "running", "low dynamics alone must not stop a moving run");
assert.ok(api.state.speedMs > 0, "constant-speed motion must not be mistaken for zero speed");

api.onGpsPosition({
  timestamp: 10000,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 8,
    heading: 90,
  },
});
assert.equal(api.state.gpsSpeedMs, 8);
assert.ok(api.state.speedMs > 0, "GPS observation should correct estimated speed while running");

clock += 3000;
api.handleMotionSample({
  time: clock,
  rawX: 0,
  rawY: 0,
  rawZ: 0,
  gravityX: 0,
  gravityY: 0,
  gravityZ: 1,
  yawRate: 0,
  bankDeg: 0,
});
assert.equal(api.state.gpsResyncPending, true, "a long IMU gap should wait for a fresh GPS speed");
assert.ok(api.state.events.some((event) => event.type === "GAP"), "sensor gaps must be visible in the run log");

api.onGpsPosition({
  timestamp: 10500,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 6,
    heading: 90,
  },
});
assert.equal(api.state.gpsResyncPending, false, "fresh GPS should complete gap recovery");
assert.equal(api.state.speedMs, 6, "gap recovery should hard-sync speed to fresh GPS");
assert.ok(api.state.events.some((event) => event.type === "SYNC"), "GPS resynchronization must be logged");

api.onGpsPosition({
  timestamp: 11000,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 0,
    heading: 90,
  },
});

const stopAttemptAt = clock;
let rearmedAt = null;
for (let i = 0; i < 180; i += 1) {
  if (i > 0 && i % 30 === 0) {
    api.onGpsPosition({
      timestamp: 11000 + i,
      coords: {
        latitude: 35,
        longitude: 139,
        accuracy: 5,
        speed: 0,
        heading: 90,
      },
    });
  }
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
  if (api.state.autoStopCandidate) {
    assert.equal(elements.get("#rideState").textContent, "停止候補中");
  }
  if (api.state.mode === "armed" && rearmedAt === null) rearmedAt = clock;
}
assert.notEqual(rearmedAt, null, "confirmed GPS stop must complete and rearm");
assert.ok(rearmedAt - stopAttemptAt <= 1500, "strict zero-speed GPS must not add a redundant stop hold");
assert.equal(api.state.speedMs, 0, "fresh zero GPS speed should clamp speed to zero");
assert.equal(api.state.mode, "armed", "automatic timing must rearm after a completed run");
assert.equal(api.state.measurementMode, "auto", "automatic timing mode must remain enabled between runs");
assert.equal(api.state.currentRunId, "", "the completed run must be detached before the next start");
assert.ok(api.state.events.some((event) => event.type === "ARM"), "automatic rearm must create a fresh ARM event");

api.onGpsPosition({
  timestamp: 11500,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 0,
    heading: 90,
  },
});
for (let i = 0; i < 45; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}
assert.equal(api.state.autoStartReady, true, "automatic rearm must confirm standstill again");

for (let i = 0; i < 12; i += 1) {
  clock += 1000 / 60;
  api.handleMotionSample({
    time: clock,
    rawX: 0,
    rawY: 0.28,
    rawZ: 0,
    gravityX: 0,
    gravityY: 0,
    gravityZ: 1,
    yawRate: 0,
    bankDeg: 0,
  });
}
assert.equal(api.state.mode, "running", "a second launch must start without pressing Auto again");
assert.ok(api.state.currentRunId, "the second automatic run must receive a run id");

api.onGpsPosition({
  timestamp: 12000,
  coords: {
    latitude: 35,
    longitude: 139,
    accuracy: 5,
    speed: 8,
    heading: 90,
  },
});
assert.equal(api.state.gpsSpeedMs, 8, "GPS must keep updating during the next automatic run");

sandbox.document.visibilityState = "hidden";
api.handleAppBackground();
assert.equal(api.state.mode, "stopped", "backgrounding must interrupt an active measurement without rearming");
assert.equal(api.state.events.find((event) => event.type === "INTERRUPT")?.detail, "\u30ca\u30d3/\u753b\u9762\u5207\u66ff\u3067\u8a08\u6e2c\u4e2d\u65ad");

sandbox.document.visibilityState = "visible";
api.startManualMeasurement();
assert.equal(api.state.mode, "running");
assert.equal(api.state.speedMs, 8, "manual timing should initialize from fresh GPS when already moving");
assert.equal(api.state.events.find((event) => event.type === "START")?.speedKmh, 28.8);

const csv = api.runToCsv({ events: api.state.events.slice(0, 1), samples: api.state.rawSamples.slice(0, 1) });
const csvLines = csv.trim().split("\n");
const headerColumns = csvLines[0].split(",").length;
assert.match(csvLines[0], /gyro_x_dps,gyro_y_dps,gyro_z_dps,roll_rate_dps/);
assert.match(csvLines[0], /gps_timestamp_ms,gps_age_ms/);
assert.match(csvLines[0], /gps_source,gps_reliability,latitude/);
assert.match(csvLines[0], /bank_deg,gravity_bank_deg,yaw_rate/);
assert.match(csvLines[0], /auto_stop_candidate/);
assert.match(csvLines[0], /app_version,schema_version,phase,sensor_interval_ms/);
assert.match(csvLines[0],
  /auto_start_ready,start_candidate_hold_ms,strong_start_candidate_hold_ms,start_threshold_g,gentle_start_threshold_g/);
assert.match(csvLines[0], /gravity_error_g,turn_consistency_deg,imu_innovation_clipped/);
for (const line of csvLines.slice(1)) {
  assert.equal(line.split(",").length, headerColumns, "CSV rows must match the header width");
}
const csvHeaders = csvLines[0].split(",");
const eventCells = csvLines[1].split(",");
const eventValue = (name) => eventCells[csvHeaders.indexOf(name)];
assert.equal(eventValue("gps_speed_kmh"), "28.800", "START GPS speed must be in the GPS column");
assert.equal(eventValue("gps_accuracy_m"), "5.0");
assert.equal(eventValue("gps_source"), "sensor");
assert.equal(eventValue("bank_deg"), Number(api.state.events[0].bankDeg).toFixed(1));
assert.equal(eventValue("yaw_rate"), Number(api.state.events[0].yawRate).toFixed(1));
assert.equal(eventValue("gyro_x_dps"), "", "event bank must not shift into the gyro columns");

const currentRun = {
  id: "run-current",
  startedAtIso: "2026-09-23T01:00:00.000Z",
  events: api.state.events.slice(0, 1),
  samples: api.state.rawSamples.slice(0, 1),
};
const previousRun = {
  id: "run-previous",
  startedAtIso: "2026-09-22T01:00:00.000Z",
  events: api.state.events.slice(0, 1),
  samples: api.state.rawSamples.slice(0, 1),
};
const selectedCsvLines = api.runsToCsv([currentRun, previousRun]).trim().split("\n");
const selectedHeaderColumns = selectedCsvLines[0].split(",").length;
assert.match(selectedCsvLines[0], /^run_id,started_at_iso,section,/);
assert.ok(selectedCsvLines.some((line) => line.startsWith("run-current,")));
assert.ok(selectedCsvLines.some((line) => line.startsWith("run-previous,")));
for (const line of selectedCsvLines.slice(1)) {
  assert.equal(line.split(",").length, selectedHeaderColumns, "selected CSV rows must match the header width");
}

const qualitySamples = Array.from({ length: 120 }, (_, index) => ({
  phase: "running",
  timeMs: index * 16.67,
  sensorIntervalMs: 16.67,
  gpsFresh: true,
  gpsSpeedKmh: 10,
  gpsAccuracyM: 5,
  gpsObservationSequence: Math.floor(index / 30) + 1,
  gpsInnovationClipped: false,
  imuInnovationClipped: false,
}));
const goodRun = api.buildRun({
  id: "quality-good",
  startedAtIso: "2026-11-03T00:00:00.000Z",
  endedAtIso: "2026-11-03T00:00:02.000Z",
  durationMs: 2000,
  appVersion: "v37",
  schemaVersion: 8,
  calibration: { quality: { passed: true } },
  events: [{ type: "START" }, { type: "STOP" }],
  samples: qualitySamples,
});
assert.equal(goodRun.quality.status, "good");
assert.equal(goodRun.quality.score, 100);
assert.equal(goodRun.quality.metrics.gpsObservationCount, 4);

const lateAutoStartRun = api.buildRun({
  ...goodRun,
  id: "quality-late-auto-start",
  events: [{ type: "START", detail: "発進を検出" }, { type: "STOP" }],
  samples: qualitySamples.map((sample) => ({ ...sample, gpsSpeedKmh: 3 })),
});
assert.equal(lateAutoStartRun.quality.status, "review");
assert.ok(lateAutoStartRun.quality.reasons.includes("AUTO_START_GPS_MOVING"));
assert.equal(lateAutoStartRun.quality.metrics.startGpsSpeedKmh, 3);

const invalidRun = api.buildRun({
  ...goodRun,
  id: "quality-invalid",
  events: [{ type: "START" }, { type: "GAP" }, { type: "STOP" }],
  samples: qualitySamples.map((sample) => ({
    ...sample,
    sensorIntervalMs: 80,
    gpsFresh: false,
    gpsSpeedKmh: null,
    gpsAccuracyM: null,
    gpsObservationSequence: null,
  })),
});
assert.equal(invalidRun.quality.status, "invalid");
assert.ok(invalidRun.quality.reasons.includes("SAMPLE_RATE_CRITICAL"));
assert.ok(invalidRun.quality.reasons.includes("GPS_COVERAGE_CRITICAL"));
assert.match(api.runToCsv(goodRun).split("\n")[0],
  /stop_detection_method,stop_imu_evidence_onset_time_ms,stop_timing_adjustment_ms,stop_brake_context_ms,stop_gps_reliability/);

const backup = api.backupDocument([goodRun, goodRun]);
assert.equal(backup.backupVersion, 1);
assert.equal(backup.appVersion, "v47");
assert.equal(backup.schemaVersion, 12);
const parsedBackup = api.parseRunBackup(JSON.stringify(backup));
assert.equal(parsedBackup.runs.length, 1, "duplicate IDs inside one backup must not overwrite twice");
assert.equal(parsedBackup.skipped, 1);
const existingBackup = api.parseRunBackup(JSON.stringify(api.backupDocument([goodRun])), new Set([goodRun.id]));
assert.equal(existingBackup.runs.length, 0, "existing run IDs must be preserved");
assert.equal(existingBackup.skipped, 1);
assert.throws(() => api.parseRunBackup("not-json"), /JSON/);
assert.throws(() => api.parseRunBackup(JSON.stringify({
  runs: [{ ...goodRun, id: "future", schemaVersion: 999 }],
})), /schema版/);
assert.throws(() => api.parseRunBackup(JSON.stringify({
  backupVersion: 2,
  runs: [],
})), /バックアップ形式/);
assert.throws(() => api.parseRunBackup(JSON.stringify({
  runs: [{ ...goodRun, id: "string-schema", schemaVersion: "8" }],
})), /schema版/);
assert.equal(api.formatBytes(1536), "1.5 KB");
assert.equal(api.formatBytes(5 * 1024 * 1024), "5.0 MB");

api.motionModel.reset();
api.motionModel.setSpeed(10);
for (let index = 0; index < 600; index += 1) {
  api.motionModel.update({ longG: 0, latG: 0, yawRate: 0, bankDeg: 0 }, 1 / 60);
}
assert.ok(
  Math.abs(api.motionModel.value().speedMs - 10) < 0.01,
  "constant-speed motion must not decay without measured braking",
);

api.motionModel.reset();
api.motionModel.update({
  longG: 0,
  latG: 0,
  yawRate: 10000,
  bankDeg: 0,
  rollRateDps: 0,
  vibrationG: 0,
}, 1 / 60);
assert.equal(api.motionModel.value().imuInnovationClipped, true, "extreme IMU innovations must be clipped");
assert.ok(Math.abs(api.motionModel.value().yawRate) < 100, "one gyro outlier must remain bounded");
assert.ok(Number.isFinite(api.motionModel.value().covariance), "adaptive covariance must remain finite");

api.motionModel.reset();
for (let index = 0; index < 60; index += 1) {
  api.motionModel.update({
    longG: 0,
    latG: 0,
    yawRate: 0,
    bankDeg: 0,
    rollRateDps: -30,
    bankVariance: 1e9,
  }, 1 / 60);
}
assert.ok(
  api.motionModel.value().bankDeg > 29,
  "bank prediction must integrate roll rate with the calibrated sign",
);
for (let index = 0; index < 240; index += 1) {
  api.motionModel.update({
    longG: 0,
    latG: 0,
    yawRate: 0,
    bankDeg: 0,
    rollRateDps: 0,
    bankVariance: 30,
  }, 1 / 60);
}
assert.ok(
  Math.abs(api.motionModel.value().bankDeg) < 3,
  "trusted gravity observations must remove integrated bank drift",
);

console.log(JSON.stringify({
  firstRunSpeedKmh: Number((firstRunSpeed * 3.6).toFixed(3)),
  acceleratedSpeedKmh: Number(acceleratedSpeedKmh.toFixed(3)),
  manualStartSpeedKmh: Number((api.state.speedMs * 3.6).toFixed(3)),
  calibrationCompleted: api.state.calibrationCompleted,
}));
