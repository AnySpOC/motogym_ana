const G = 9.80665;
const APP_VERSION = "v53";
const LOG_SCHEMA_VERSION = 12;
const DB_NAME = "moto-gym-ana";
const DB_VERSION = 1;
const RUN_STORE = "runs";
const RAW_SAMPLE_LIMIT = 20000;
const PRESTART_BUFFER_MS = 5000;
const PRESTART_SAMPLE_LIMIT = 600;
const START_CONTEXT_RETENTION_MS = 3000;
const VARIANCE_WINDOW = 90;
const RAD_TO_DEG = 180 / Math.PI;
const DRAG_COEFF = 0;
const SPEED_PROCESS_NOISE = 1.2;
const GPS_SPEED_SIGMA_SCALE = 0.35;
const CALIBRATION_MS = 4000;
const CALIBRATION_TIMEOUT_MS = 6500;
const AXIS_LOCK_G = 0.08;
const AXIS_LOCK_HOLD_MS = 100;
const AXIS_LOCK_MAX_GAP_MS = 80;
const AXIS_LOCK_MIN_DIRECTION_DOT = 0.8;
const MOTION_LOW_PASS_TAU_SEC = 0.08;
const TIMING_LOW_PASS_TAU_SEC = 0.045;
const VIBRATION_LEVEL_TAU_SEC = 0.35;
const BANK_OBSERVATION_VARIANCE = 30;
const BANK_DYNAMICS_SCALE = 2;
const START_CONFIRM_MS = 100;
const GENTLE_START_CONFIRM_MS = 350;
const GENTLE_START_RATIO = 0.72;
const GENTLE_START_MIN_G = 0.12;
const START_TIMING_MAX_ADVANCE_MS = 150;
const START_TIMING_MIN_LEAD_MS = 50;
const PRESTART_RETENTION_MS = PRESTART_BUFFER_MS + AXIS_LOCK_HOLD_MS + START_CONFIRM_MS + 250;
const AUTO_READY_HOLD_MS = 150;
const CHECKPOINT_INTERVAL_MS = 15000;
const POST_STOP_CAPTURE_MS = 5000;
const POST_STOP_SAMPLE_LIMIT = 600;
const POST_STOP_FINALIZE_GRACE_MS = 100;
const ZERO_SPEED_HOLD_MS = 450;
const GPS_FRESH_MS = 2500;
const GPS_STOP_SPEED_MS = 0.8;
const GPS_STRICT_STOP_SPEED_MS = 0.15;
const GPS_DWELL_MEAN_SPEED_MS = 0.4;
const GPS_STOP_MAX_OBSERVATION_GAP_MS = 1600;
const GPS_READY_EVIDENCE_MS = 500;
const GPS_READY_MAX_SPEED_MS = 0.35;
const GPS_READY_MAX_OBSERVATION_GAP_MS = 2000;
const GPS_READY_MAX_DISPLACEMENT_M = 3;
const GPS_READY_POSITION_MAX_ACCURACY_M = 10;
const GPS_READY_POSITION_DWELL_MS = 1000;
const GPS_READY_POSITION_MAX_DISPLACEMENT_M = 1.5;
const GPS_READY_POSITION_DRIFT_M = 0.45;
const GPS_STRICT_STOP_HOLD_MS = 900;
const GPS_BRAKE_STOP_HOLD_MS = 650;
const GPS_DWELL_HOLD_MS = 2200;
const GPS_STOP_HISTORY_MS = 3500;
const GPS_BURST_LATEST_FIX_MAX_AGE_MS = 750;
const GPS_BURST_QUIET_HOLD_MS = 300;
const GPS_BURST_MAX_BACKDATE_MS = 3000;
const GPS_STRICT_STOP_MAX_DISPLACEMENT_M = 1.5;
const GPS_DWELL_MAX_DISPLACEMENT_M = 0.75;
const IMU_STOP_SPEED_MS = 0.35;
const RECENT_BRAKE_MS = 3500;
const BRAKE_STOP_CONTEXT_MS = 8000;
const IMU_STOP_CANDIDATE_GPS_SPEED_MS = 0.35;
const IMU_STOP_MAX_BACKDATE_MS = 3000;
const IMU_STOP_MAX_GPS_DELIVERY_MS = 300;
const STOP_PREVIEW_HOLD_MS = 200;
const IMU_FIRST_PREVIEW_HOLD_MS = 250;
const IMU_QUIET_STOP_MAX_FIRST_FIX_DELAY_MS = 1200;
const IMU_QUIET_STOP_MAX_MEAN_SPEED_MS = 0.22;
const IMU_QUIET_STOP_MIN_ADVANCE_MS = 150;
const STOP_RESUME_HOLD_MS = 180;
const STOP_RESUME_MAX_IMU_INTERVAL_SEC = 0.1;
const SENSOR_GAP_SEC = 0.5;
const GPS_MAX_ACCURACY_M = 50;
const GPS_MAX_SPEED_MS = 90;
const GPS_INNOVATION_GATE_SIGMA = 8;
const GPS_INNOVATION_FLOOR_MS = 3;
const IMU_INNOVATION_GATE_SIGMA = 6;
const CALIBRATION_MIN_HZ = 15;
const CALIBRATION_MAX_MEAN_G = 0.12;
const CALIBRATION_MAX_GRAVITY_DRIFT_DEG = 7;
const CALIBRATION_MAX_VIBRATION_G = 0.6;
const LEARNED_START_G_MIN = 0.1;
const LEARNED_START_G_MAX = 0.24;
const IMPORT_FILE_MAX_BYTES = 100 * 1024 * 1024;
const IMPORT_RUN_MAX = 1000;
const IMPORT_SAMPLE_MAX = RAW_SAMPLE_LIMIT + PRESTART_SAMPLE_LIMIT + POST_STOP_SAMPLE_LIMIT;

const sensitivityProfiles = {
  calm: { startG: 0.22, accelG: 0.32, brakeG: -0.34, turnRate: 48, bankAngle: 24, deadbandG: 0.035 },
  normal: { startG: 0.16, accelG: 0.26, brakeG: -0.3, turnRate: 40, bankAngle: 20, deadbandG: 0.025 },
  sharp: { startG: 0.12, accelG: 0.19, brakeG: -0.22, turnRate: 30, bankAngle: 15, deadbandG: 0.014 },
};

const text = {
  idle: "\u5f85\u6a5f\u4e2d",
  sensorReady: "\u30bb\u30f3\u30b5\u63a5\u7d9a",
  needPermission: "\u8a31\u53ef\u304c\u5fc5\u8981",
  armed: "\u767a\u9032\u5f85\u3061",
  autoPreparing: "\u9759\u6b62\u78ba\u8a8d\u4e2d",
  creepPreparing: "低速前進を確認中",
  running: "\u8d70\u884c\u4e2d",
  stopCandidate: "\u505c\u6b62\u5019\u88dc\u4e2d",
  stopped: "\u8a08\u6e2c\u5b8c\u4e86",
  armDetail: "\u8a08\u6e2c\u5f85\u6a5f",
  startDetail: "\u767a\u9032\u3092\u691c\u51fa",
  stopDetail: "\u505c\u6b62\u3092\u691c\u51fa",
  stopHold: "\u505c\u6b62\u4fdd\u6301\u3092\u691c\u51fa",
  accel: "\u52a0\u901f",
  brake: "\u6e1b\u901f",
  rightTurn: "\u53f3\u65cb\u56de",
  leftTurn: "\u5de6\u65cb\u56de",
  rightBank: "\u53f3\u30d0\u30f3\u30af",
  leftBank: "\u5de6\u30d0\u30f3\u30af",
  sensorGranted: "\u30bb\u30f3\u30b5\u8a31\u53ef\u6e08\u307f",
  unsupported: "\u3053\u306e\u74b0\u5883\u3067\u306f\u30bb\u30f3\u30b5API\u304c\u4f7f\u3048\u307e\u305b\u3093",
  sensorError: "iOS\u8a2d\u5b9a\u307e\u305f\u306fSafari\u306e\u30bb\u30f3\u30b5\u8a31\u53ef\u3092\u78ba\u8a8d",
  manualStop: "\u624b\u52d5\u505c\u6b62",
  manualStart: "\u624b\u52d5\u958b\u59cb",
  autoOn: "\u81ea\u52d5\u8a08\u6e2c\u3092\u5f85\u6a5f",
  autoOff: "\u81ea\u52d5\u5f85\u6a5f\u3092\u89e3\u9664",
  saved: "\u81ea\u52d5\u4fdd\u5b58\u6e08\u307f",
  storageReady: "\u81ea\u52d5\u4fdd\u5b58\u6709\u52b9",
  storageUnavailable: "\u81ea\u52d5\u4fdd\u5b58\u4e0d\u53ef",
  sensorOff: "\u30bb\u30f3\u30b5OFF",
  sensorOn: "\u30bb\u30f3\u30b5\u30fc\u5f85\u6a5f",
  sensorDisabled: "\u30bb\u30f3\u30b5\u505c\u6b62",
  calibrating: "\u9759\u6b62\u88dc\u6b63\u4e2d",
  calibrated: "\u9759\u6b62\u88dc\u6b63\u5b8c\u4e86",
  axisLocked: "\u524d\u5f8c\u8ef8\u3092\u691c\u51fa",
  gpsReady: "GPS\u53d6\u5f97",
  gpsUnavailable: "GPS\u672a\u53d6\u5f97",
  gpsStandstill: "GPS\u9759\u6b62\u5f85\u3061",
  gpsMoving: "\u505c\u8eca\u3057\u3066\u518d\u5f85\u6a5f",
  backgroundStop: "\u30ca\u30d3/\u753b\u9762\u5207\u66ff\u3067\u8a08\u6e2c\u4e2d\u65ad",
  backgroundArmCancelled: "\u30ca\u30d3/\u753b\u9762\u5207\u66ff\u3067\u767a\u9032\u5f85\u3061\u3092\u89e3\u9664",
};

const elements = {
  appVersion: document.querySelector("#appVersion"),
  preflightSummary: document.querySelector("#preflightSummary"),
  readyVersion: document.querySelector("#readyVersion"),
  readySensor: document.querySelector("#readySensor"),
  readyCalibration: document.querySelector("#readyCalibration"),
  readyGps: document.querySelector("#readyGps"),
  readyStorage: document.querySelector("#readyStorage"),
  readyTiming: document.querySelector("#readyTiming"),
  sensorStatus: document.querySelector("#sensorStatus"),
  rideState: document.querySelector("#rideState"),
  timer: document.querySelector("#timer"),
  permissionButton: document.querySelector("#permissionButton"),
  sensorOffButton: document.querySelector("#sensorOffButton"),
  calibrationButton: document.querySelector("#calibrationButton"),
  sensitivitySelect: document.querySelector("#sensitivitySelect"),
  autoOnButton: document.querySelector("#autoOnButton"),
  autoOffButton: document.querySelector("#autoOffButton"),
  manualOnButton: document.querySelector("#manualOnButton"),
  measurementFeedback: document.querySelector("#measurementFeedback"),
  manualOffButton: document.querySelector("#manualOffButton"),
  clearButton: document.querySelector("#clearButton"),
  exportButton: document.querySelector("#exportButton"),
  exportAllButton: document.querySelector("#exportAllButton"),
  selectAllRuns: document.querySelector("#selectAllRuns"),
  selectedRunCount: document.querySelector("#selectedRunCount"),
  exportSelectedJsonButton: document.querySelector("#exportSelectedJsonButton"),
  exportSelectedCsvButton: document.querySelector("#exportSelectedCsvButton"),
  deleteSelectedButton: document.querySelector("#deleteSelectedButton"),
  importJsonButton: document.querySelector("#importJsonButton"),
  importJsonInput: document.querySelector("#importJsonInput"),
  longG: document.querySelector("#longG"),
  latG: document.querySelector("#latG"),
  speed: document.querySelector("#speed"),
  bank: document.querySelector("#bank"),
  yaw: document.querySelector("#yaw"),
  confidence: document.querySelector("#confidence"),
  gVariance: document.querySelector("#gVariance"),
  vibrationG: document.querySelector("#vibrationG"),
  kalmanVariance: document.querySelector("#kalmanVariance"),
  gpsSpeed: document.querySelector("#gpsSpeed"),
  gpsStatus: document.querySelector("#gpsStatus"),
  calibrationStatus: document.querySelector("#calibrationStatus"),
  calibrationDetail: document.querySelector("#calibrationDetail"),
  eventLog: document.querySelector("#eventLog"),
  historyList: document.querySelector("#historyList"),
  storageStatus: document.querySelector("#storageStatus"),
  storageRetryButton: document.querySelector("#storageRetryButton"),
  canvas: document.querySelector("#traceCanvas"),
};

const ctx = elements.canvas.getContext("2d");

const state = {
  mode: "idle",
  startedAt: 0,
  stoppedAt: 0,
  lastSampleAt: 0,
  imuFirstStopPreview: false,
  speedMs: 0,
  bankDeg: 0,
  gravityBankDeg: 0,
  bankObservationMode: "axis-unlocked",
  yawRate: 0,
  longG: 0,
  latG: 0,
  observedBankDeg: 0,
  longBias: 0,
  latBias: 0,
  yawBias: 0,
  deviceOffsetX: 0,
  deviceOffsetY: 0,
  deviceOffsetZ: 0,
  yawOffset: 0,
  gyroOffsetVector: [0, 0, 0],
  rawGyroVector: [0, 0, 0],
  rollRate: 0,
  forwardAxis: "",
  forwardSign: 1,
  gravityVector: [0, 0, 1],
  forwardVector: null,
  lateralVector: null,
  axisCandidateVector: [0, 0, 0],
  axisCandidateStartedAt: 0,
  axisCandidateLastAt: 0,
  calibrationActive: false,
  calibrationCompleted: false,
  calibrationState: "not-run",
  calibrationQuality: null,
  calibrationFailure: "",
  calibrationStartedAt: 0,
  calibrationSamples: [],
  bikeProfile: null,
  filteredAcceleration: [0, 0, 0],
  timingAcceleration: [0, 0, 0],
  timingLongG: null,
  timingLatG: null,
  vibrationEnergy: 0,
  vibrationG: 0,
  startCandidateAt: 0,
  strongStartCandidateAt: 0,
  startCandidateLastAt: 0,
  startCandidateVelocityMs: 0,
  startDecisionLatencyMs: 0,
  stopEvidenceOnsetAt: 0,
  stopConfirmedAt: 0,
  stopDecisionLatencyMs: 0,
  stopDetectionMethod: "",
  stopImuEvidenceOnsetAt: 0,
  stopTimingAdjustmentMs: 0,
  stopBrakeContextMs: null,
  stopGpsReliability: "none",
  stopGpsSpeedKmh: null,
  stopGpsAccuracyM: null,
  autoReadyCandidateAt: 0,
  autoStartReady: false,
  autoCreepCandidateAt: 0,
  autoStopCandidate: false,
  zeroSpeedCandidateAt: 0,
  confidence: 0,
  sensorEnabled: false,
  sensorListenersAttached: false,
  gpsWatchId: null,
  gpsSpeedMs: null,
  gpsAccuracyM: null,
  gpsSource: "none",
  gpsLatitude: null,
  gpsLongitude: null,
  gpsHeadingDeg: null,
  gpsLastPosition: null,
  gpsLastAt: 0,
  gpsReceivedAt: 0,
  gpsTimestampMs: null,
  gpsAgeMs: null,
  gpsFilterTimestampMs: null,
  gpsObservationSequence: 0,
  gpsObservations: [],
  autoReadyPositions: [],
  gpsStopEvidence: false,
  gpsStopObservationCount: 0,
  gpsStopDwellMs: 0,
  gpsStopDisplacementM: null,
  gpsStopLatch: null,
  gpsBurstQuietAt: null,
  gpsInnovationClipped: false,
  imuInnovationClipped: false,
  gravityErrorG: 0,
  turnConsistencyDeg: null,
  autoMeasurementEnabled: false,
  measurementMode: "none",
  sensitivity: "normal",
  longGVariance: 0,
  latGVariance: 0,
  kalmanVariance: 0,
  samples: [],
  varianceSamples: [],
  rawSamples: [],
  preStartSamples: [],
  events: [],
  savedRuns: [],
  storageAvailable: false,
  storagePersisted: null,
  storageCheckPending: false,
  storageUsageBytes: null,
  storageQuotaBytes: null,
  selectedRunIds: new Set(),
  postStopCaptures: [],
  currentRunId: "",
  lastBrakeAt: 0,
  imuStopCandidateAt: 0,
  imuStopEstimateAt: 0,
  brakeLowDynamicsAt: 0,
  gpsResyncPending: false,
  lastSensorGapSec: 0,
  lastCheckpointAt: 0,
};

let dbPromise = null;
let timerFrameId = null;
let runSaveQueue = Promise.resolve();

function josephScalarCovariance(covariance, gains, stateIndex, measurementVariance) {
  const innovationVariance = covariance[stateIndex][stateIndex] + measurementVariance;
  return covariance.map((row, rowIndex) => row.map((value, colIndex) =>
    value
      - gains[rowIndex] * covariance[stateIndex][colIndex]
      - covariance[rowIndex][stateIndex] * gains[colIndex]
      + gains[rowIndex] * innovationVariance * gains[colIndex]));
}

class BrakeStopPreview {
  reset() {
    this.history = [];
    this.lastFixAt = -Infinity;
    this.anchor = null;
    this.brakeAt = null;
    this.lastBrakeAt = -Infinity;
    this.onsetAt = null;
    this.candidateLoss = null;
    this.supportCount = 0;
    this.nearZeroFix = false;
    this.movingFix = false;
  }

  constructor() {
    this.reset();
  }

  hasRecentBraking(t) {
    return this.brakeAt !== null && this.lastBrakeAt - this.brakeAt >= 150 && t - this.lastBrakeAt <= 900;
  }

  recordSpeedAnchor(anchor) {
    this.anchor = anchor;
  }

  predictSpeed(t, dv) {
    return this.anchor.speed + dv - this.anchor.dv;
  }

  update(t, longG, latG, yaw, profile, fix) {
    const last = this.history.at(-1);
    if (last && (t <= last.t || t - last.t > 100)) {
      const loss = this.onsetAt === null ? this.candidateLoss : "candidate-lost-imu-gap";
      this.reset();
      this.candidateLoss = loss;
    }
    if (![longG, latG, yaw].every(Number.isFinite)) {
      const loss = this.onsetAt === null ? this.candidateLoss : "candidate-lost-imu-gap";
      this.reset();
      this.candidateLoss = loss;
      return false;
    }
    const previous = this.history.at(-1);
    const dv = previous ? previous.dv + (longG + previous.longG) * 0.5 * 9.80665 * (t - previous.t) / 1000 : 0;
    this.history.push({ t, dv, longG });
    while (this.history.length > 1 && t - this.history[1].t > 3000) this.history.shift();
    if (fix && fix.at > this.lastFixAt && fix.at <= t && t - fix.at <= 450) {
      this.lastFixAt = fix.at;
      if (this.onsetAt !== null && fix.at >= this.onsetAt) {
        if (fix.speed <= IMU_STOP_CANDIDATE_GPS_SPEED_MS) {
          this.supportCount += 1;
          this.nearZeroFix ||= fix.speed <= GPS_STRICT_STOP_SPEED_MS;
        } else {
          this.movingFix = true;
        }
      }
      if (fix.speed >= 0.65) {
        const right = this.history.findIndex(sample => sample.t >= fix.at);
        if (right > 0 || (right === 0 && this.history[0].t === fix.at)) {
          const b = this.history[right];
          const a = this.history[right - 1] ?? b;
          const fraction = b.t === a.t ? 0 : (fix.at - a.t) / (b.t - a.t);
          this.recordSpeedAnchor({ ...fix, dv: a.dv + fraction * (b.dv - a.dv) });
        }
        if (this.onsetAt !== null && fix.at >= this.onsetAt) {
          this.onsetAt = this.brakeAt = null;
          this.candidateLoss = "candidate-lost-gps-motion";
        }
      }
    }
    const quiet = Math.hypot(longG, latG) <= profile.stationaryG && Math.abs(yaw) <= profile.stationaryYawRate;
    if (longG <= -Math.max(0.07, profile.stationaryG)) {
      if (t - this.lastBrakeAt > 160) this.brakeAt = t;
      this.lastBrakeAt = t;
    }
    if (!quiet && this.onsetAt !== null) {
      this.onsetAt = null;
      this.candidateLoss = "candidate-lost-imu-motion";
    }
    if (longG > profile.stationaryG) this.brakeAt = null;
    if (quiet && this.onsetAt === null && this.hasRecentBraking(t)
      && this.anchor && t - this.anchor.at <= 3000) {
      const predicted = this.predictSpeed(t, dv);
      // Too much predicted undershoot is also unreliable; do not clamp it to zero.
      if (predicted >= -0.55 && predicted <= 0.30) {
        this.onsetAt = t;
        this.supportCount = 0;
        this.nearZeroFix = false;
        this.movingFix = false;
      }
    }
    return this.onsetAt !== null && t - this.onsetAt >= 300 && t - this.onsetAt <= 3500;
  }

  assessCorrection(gpsEstimatedAt, previousEstimateAt, minAt, confirmedAt) {
    let reason = "applied";
    if (this.onsetAt === null) reason = this.candidateLoss ?? "no-active-candidate";
    else if (this.onsetAt < minAt || confirmedAt - this.onsetAt < 300) reason = "candidate-not-ready";
    else if (this.onsetAt >= previousEstimateAt) reason = "not-earlier";
    else if (gpsEstimatedAt - this.onsetAt > IMU_STOP_MAX_BACKDATE_MS
      || confirmedAt - this.onsetAt > 3500) reason = "outside-window";
    else if (this.movingFix) reason = "gps-motion";
    else if (this.supportCount < 2 || !this.nearZeroFix) reason = "gps-support-insufficient";
    return { at: reason === "applied" ? this.onsetAt : null, reason,
      supportCount: this.onsetAt === null ? 0 : this.supportCount };
  }
}

const brakeStopPreview = new BrakeStopPreview();

class ImuFirstStopPreview {
  constructor() {
    this.reset();
  }

  reset() {
    this.brakeSince = null;
    this.brakedAt = null;
    this.quietAt = null;
  }

  update(t, intervalSec, profile, { longG, latG, timingLongG, timingLatG, yawRate, movingFixAt, clearlyMoving }) {
    const noise = profile.timingNoiseP95G ?? 0;
    if (noise < 0.04 && Number.isFinite(timingLongG) && Number.isFinite(timingLatG)) {
      longG = timingLongG;
      latG = timingLatG;
    }
    if (intervalSec <= 0 || intervalSec > 0.1 || ![longG, latG, yawRate].every(Number.isFinite)) {
      this.reset();
      return false;
    }
    const turning = Math.abs(yawRate) >= Math.max(8, profile.stationaryYawRate)
      || Math.abs(latG) > Math.max(0.08, profile.stationaryG);
    if (turning || longG > Math.max(0.07, profile.stationaryG)
      || (Number.isFinite(timingLongG) && timingLongG > Math.max(0.075, 3 * noise))) {
      this.reset();
      return false;
    }
    if (longG <= -Math.max(0.06, Math.min(0.1, profile.stationaryG))) {
      this.brakeSince ??= t;
      if (t - this.brakeSince >= 120) this.brakedAt = t;
    } else {
      this.brakeSince = null;
    }
    if (Math.hypot(longG, latG) >= Math.min(0.055, profile.stationaryG)) this.quietAt = null;
    else if (this.quietAt === null && this.brakedAt !== null && t - this.brakedAt <= 1200) this.quietAt = t;
    if (this.quietAt !== null && Number.isFinite(movingFixAt)
      && movingFixAt >= this.quietAt + IMU_FIRST_PREVIEW_HOLD_MS) this.reset();
    return !clearlyMoving && this.quietAt !== null
      && t - this.quietAt >= IMU_FIRST_PREVIEW_HOLD_MS && t - this.quietAt <= 5000;
  }
}

const imuFirstStopPreview = new ImuFirstStopPreview();

function assessQuietStopCorrection(quietAt, previousEstimateAt, gpsEstimatedAt, minAt, confirmedAt, observations) {
  if (!Number.isFinite(quietAt) || quietAt < minAt || confirmedAt - quietAt > 3500
    || previousEstimateAt - quietAt < IMU_QUIET_STOP_MIN_ADVANCE_MS
    || gpsEstimatedAt - quietAt > IMU_STOP_MAX_BACKDATE_MS) return null;
  const fixes = observations.filter(fix => Number.isFinite(fix.measuredAt) && fix.measuredAt >= quietAt);
  if (fixes.length < 2 || fixes.at(-1) !== observations.at(-1)
    || fixes[0].measuredAt - quietAt > IMU_QUIET_STOP_MAX_FIRST_FIX_DELAY_MS) return null;
  const first = fixes[0];
  const last = fixes.at(-1);
  if (last.speedMs >= GPS_STRICT_STOP_SPEED_MS || last.measuredAt - first.measuredAt < GPS_READY_EVIDENCE_MS
    || last.measuredAt > confirmedAt || confirmedAt - last.measuredAt > GPS_BURST_LATEST_FIX_MAX_AGE_MS
    || fixes.some((fix, index) => fix.source !== "sensor" || !Number.isFinite(fix.accuracy) || fix.accuracy > 15
      || !Number.isFinite(fix.speedMs) || fix.speedMs > IMU_STOP_CANDIDATE_GPS_SPEED_MS
      || (index > 0 && (fix.measuredAt <= fixes[index - 1].measuredAt
        || fix.measuredAt - fixes[index - 1].measuredAt > GPS_STOP_MAX_OBSERVATION_GAP_MS))
      || fixes.slice(0, index).some(earlier => !(haversineMeters(
        earlier.latitude, earlier.longitude, fix.latitude, fix.longitude,
      ) <= GPS_DWELL_MAX_DISPLACEMENT_M)))
    || fixes.reduce((sum, fix) => sum + fix.speedMs, 0) / fixes.length > IMU_QUIET_STOP_MAX_MEAN_SPEED_MS) return null;
  return { at: quietAt, reason: "imu-quiet-confirmed", supportCount: fixes.length };
}

class StopResumeGuard {
  constructor() {
    this.reset();
  }

  reset() {
    this.forwardSince = null;
    this.resumeAt = null;
  }

  update(t, intervalSec, profile, { longG, latG, yawRate, forwardLocked, lowGps }) {
    if (!forwardLocked || !lowGps || ![t, intervalSec, longG, latG, yawRate].every(Number.isFinite)
      || intervalSec < 0 || intervalSec > STOP_RESUME_MAX_IMU_INTERVAL_SEC
      || longG < Math.max(0.075, profile.stationaryG + 0.02, 3 * (profile.timingNoiseP95G ?? 0))
      || Math.abs(latG) > Math.max(0.10, profile.stationaryG)
      || Math.abs(yawRate) > Math.max(10, profile.stationaryYawRate * 2)) {
      this.forwardSince = null;
      return false;
    }
    this.forwardSince ??= t;
    if (t - this.forwardSince < STOP_RESUME_HOLD_MS) return false;
    this.resumeAt = t;
    return true;
  }

  allowsFix(measuredAt) {
    return this.resumeAt === null || (Number.isFinite(measuredAt) && measuredAt > this.resumeAt);
  }
}

const stopResumeGuard = new StopResumeGuard();

class MotionEkf {
  constructor() {
    this.n = 5;
    this.x = [0, 0, 0, 0, 0];
    this.p = diag([0.04, 0.08, 0.08, 12, 12]);
    this.gpsInnovationClipped = false;
    this.imuInnovationClipped = false;
  }

  reset() {
    this.x = [0, 0, 0, 0, 0];
    this.p = diag([0.04, 0.08, 0.08, 12, 12]);
    this.gpsInnovationClipped = false;
    this.imuInnovationClipped = false;
  }

  zeroSpeed() {
    this.x[0] = 0;
    this.p[0][0] = Math.min(this.p[0][0], 0.03);
    for (let i = 1; i < this.n; i += 1) {
      this.p[0][i] = 0;
      this.p[i][0] = 0;
    }
  }

  setSpeed(speedMs) {
    this.x[0] = Math.max(0, speedMs);
    this.p[0][0] = Math.max(this.p[0][0], 0.06);
  }

  resyncSpeed(speedMs) {
    const bankDeg = this.x[4];
    const bankVariance = this.p[4][4];
    this.reset();
    this.setSpeed(speedMs);
    this.x[4] = bankDeg;
    this.p[4][4] = Math.max(25, bankVariance);
  }

  update(measurement, dt) {
    this.predict(dt, measurement);
    this.correct(measurement);
    return this.value();
  }

  predict(dt, measurement = {}) {
    const [v, longG, latG, yawRate, bankDeg] = this.x;
    const accelDecay = Math.exp(-dt / 0.7);
    const yawDecay = Math.exp(-dt / 0.5);
    const measuredLongG = measurement.longG;
    const rollRateDps = measurement.rollRateDps || 0;
    const driveLongG = Number.isFinite(measuredLongG)
      ? 0.75 * measuredLongG + 0.25 * longG
      : longG;

    const next = [
      Math.max(0, v + (driveLongG * G - DRAG_COEFF * v) * dt),
      longG * accelDecay,
      latG * accelDecay,
      yawRate * yawDecay,
      bankDeg - rollRateDps * dt,
    ];

    const f = identity(this.n);
    f[0][0] = Math.max(0, 1 - DRAG_COEFF * dt);
    f[0][1] = 0.25 * G * dt;
    f[1][1] = accelDecay;
    f[2][2] = accelDecay;
    f[3][3] = yawDecay;
    f[4][4] = 1;

    const q = diag([
      SPEED_PROCESS_NOISE * dt,
      0.09 * dt,
      0.09 * dt,
      18 * dt,
      (1 + Math.min(3, Math.abs(rollRateDps) / 45)) * dt,
    ]);

    this.x = next;
    this.p = add(mul(mul(f, this.p), transpose(f)), q);
  }

  correct(measurement) {
    const z = [measurement.longG, measurement.latG, measurement.yawRate, measurement.bankDeg];
    const variances = [
      measurement.longVariance || 0.012,
      measurement.latVariance || 0.012,
      measurement.yawVariance || 9,
      measurement.bankVariance || BANK_OBSERVATION_VARIANCE,
    ];
    this.imuInnovationClipped = false;
    z.forEach((observation, offset) => {
      if (!Number.isFinite(observation)) return;
      const stateIndex = offset + 1;
      const variance = Math.max(1e-9, variances[offset]);
      const innovationVariance = Math.max(1e-9, this.p[stateIndex][stateIndex] + variance);
      const residual = observation - this.x[stateIndex];
      const residualLimit = IMU_INNOVATION_GATE_SIGMA * Math.sqrt(innovationVariance);
      const robustResidual = clamp(residual, -residualLimit, residualLimit);
      if (robustResidual !== residual) this.imuInnovationClipped = true;
      const gains = this.p.map((row) => row[stateIndex] / innovationVariance);
      this.x = this.x.map((value, index) => value + gains[index] * robustResidual);
      this.p = josephScalarCovariance(this.p, gains, stateIndex, variance);
      this.stabilizeCovariance();
    });
    this.x[0] = Math.max(0, this.x[0]);
  }

  stabilizeCovariance() {
    for (let row = 0; row < this.n; row += 1) {
      this.p[row][row] = Math.max(1e-9, this.p[row][row]);
      for (let col = row + 1; col < this.n; col += 1) {
        const symmetric = (this.p[row][col] + this.p[col][row]) / 2;
        this.p[row][col] = symmetric;
        this.p[col][row] = symmetric;
      }
    }
  }

  updateGpsSpeed(speedMs, accuracyM, derived = false) {
    const baseSigma = derived
      ? Math.min(5, Math.max(1.2, accuracyM * 0.25))
      : Math.min(3, Math.max(0.4, accuracyM * 0.06));
    const sigma = Math.max(0.15, baseSigma * GPS_SPEED_SIGMA_SCALE);
    const innovationVariance = this.p[0][0] + sigma * sigma;
    const gains = this.p.map((row) => row[0] / innovationVariance);
    const residual = speedMs - this.x[0];
    const residualLimit = Math.max(
      GPS_INNOVATION_FLOOR_MS,
      GPS_INNOVATION_GATE_SIGMA * Math.sqrt(innovationVariance)
    );
    this.gpsInnovationClipped = Math.abs(residual) > residualLimit;
    const robustResidual = Math.max(-residualLimit, Math.min(residualLimit, residual));
    this.x = this.x.map((value, index) => value + gains[index] * robustResidual);
    this.x[0] = Math.max(0, this.x[0]);
    this.p = josephScalarCovariance(this.p, gains, 0, sigma * sigma);
    this.stabilizeCovariance();
    return this.value();
  }

  value() {
    return {
      speedMs: this.x[0],
      longG: this.x[1],
      latG: this.x[2],
      yawRate: this.x[3],
      bankDeg: this.x[4],
      longBias: 0,
      latBias: 0,
      yawBias: 0,
      covariance: (this.p[1][1] + this.p[2][2] + this.p[3][3] + this.p[4][4]) / 4,
      gpsInnovationClipped: this.gpsInnovationClipped,
      imuInnovationClipped: this.imuInnovationClipped,
    };
  }
}

const motionModel = new MotionEkf();

function setMode(mode, label) {
  state.mode = mode;
  elements.rideState.textContent = label;
  elements.sensorStatus.className = `status-dot ${mode}`;
}

function nowMs() {
  return performance.now();
}

function formatTime(ms) {
  const seconds = Math.max(0, ms) / 1000;
  return seconds.toFixed(3).padStart(6, "0");
}

function addEvent(type, detail = "") {
  const t = state.currentRunId ? nowMs() - state.startedAt : 0;
  const event = {
    timeMs: Math.round(t),
    type,
    detail,
    longG: state.longG,
    latG: state.latG,
    speedKmh: state.speedMs * 3.6,
    bankDeg: state.bankDeg,
    yawRate: state.yawRate,
    vibrationG: state.vibrationG,
  };
  state.events.unshift(event);
  renderEvents();
}

function armTimer({ confirmedStandstill = false } = {}) {
  state.startedAt = 0;
  state.stoppedAt = 0;
  resetLiveSensorValues(true);
  resetForwardAxis();
  state.samples = [];
  state.rawSamples = [];
  state.preStartSamples = [];
  state.imuFirstStopPreview = false;
  state.lastBrakeAt = 0;
  state.currentRunId = "";
  state.events = [];
  state.measurementMode = "auto";
  state.autoReadyCandidateAt = 0;
  state.autoStartReady = confirmedStandstill;
  state.autoCreepCandidateAt = 0;
  state.autoStopCandidate = false;
  state.autoReadyPositions = [];
  state.gpsObservations = [];
  state.gpsStopEvidence = false;
  state.gpsStopObservationCount = 0;
  state.gpsStopDwellMs = 0;
  state.gpsStopDisplacementM = null;
  state.gpsStopLatch = null;
  state.gpsFilterTimestampMs = null;
  state.gpsBurstQuietAt = null;
  state.stopEvidenceOnsetAt = 0;
  state.stopConfirmedAt = 0;
  state.stopDecisionLatencyMs = 0;
  state.stopDetectionMethod = "";
  state.stopImuEvidenceOnsetAt = 0;
  state.stopTimingAdjustmentMs = 0;
  state.stopBrakeContextMs = null;
  state.stopGpsReliability = "none";
  state.stopGpsSpeedKmh = null;
  state.stopGpsAccuracyM = null;
  setMode("armed", confirmedStandstill ? text.armed : text.autoPreparing);
  addEvent("ARM", text.armDetail);
  if (confirmedStandstill) addEvent("READY", "STOPの静止確認を引き継ぎ");
}

function startRun(mode = "auto", detail = text.startDetail, onsetAt = nowMs(), initialSpeedMs = 0, timingAdvanceMs = 0) {
  const detectedAt = nowMs();
  const creepLeadMs = mode === "auto" && state.autoCreepCandidateAt
    ? Math.max(0, Math.round(detectedAt - state.autoCreepCandidateAt)) : null;
  const bufferedSamples = mode === "auto"
    ? state.preStartSamples
      .filter((entry) => entry.t >= onsetAt - PRESTART_BUFFER_MS && entry.t < detectedAt)
      .map((entry) => ({ ...entry.sample, timeMs: Math.round(entry.t - onsetAt) }))
    : [];
  state.startedAt = onsetAt;
  state.stoppedAt = 0;
  state.samples = [];
  state.rawSamples = bufferedSamples;
  state.preStartSamples = [];
  state.events = state.events.filter((event) => event.type === "ARM");
  state.currentRunId = makeRunId();
  state.measurementMode = mode;
  state.startDecisionLatencyMs = mode === "auto" ? Math.max(0, Math.round(detectedAt - onsetAt)) : 0;
  state.startCandidateAt = 0;
  state.strongStartCandidateAt = 0;
  state.startCandidateLastAt = 0;
  state.startCandidateVelocityMs = 0;
  state.autoCreepCandidateAt = 0;
  state.imuStopCandidateAt = 0;
  state.imuStopEstimateAt = 0;
  state.brakeLowDynamicsAt = 0;
  brakeStopPreview.reset();
  imuFirstStopPreview.reset();
  stopResumeGuard.reset();
  state.autoStopCandidate = false;
  state.gpsObservations = [];
  state.gpsStopEvidence = false;
  state.gpsStopObservationCount = 0;
  state.gpsStopDwellMs = 0;
  state.gpsStopDisplacementM = null;
  state.gpsStopLatch = null;
  state.gpsFilterTimestampMs = null;
  state.stopEvidenceOnsetAt = 0;
  state.stopConfirmedAt = 0;
  state.stopDecisionLatencyMs = 0;
  state.stopDetectionMethod = "";
  state.stopImuEvidenceOnsetAt = 0;
  state.stopTimingAdjustmentMs = 0;
  state.stopBrakeContextMs = null;
  state.stopGpsReliability = "none";
  state.stopGpsSpeedKmh = null;
  state.stopGpsAccuracyM = null;
  state.lastCheckpointAt = onsetAt;
  state.speedMs = Math.max(0, initialSpeedMs);
  motionModel.zeroSpeed();
  motionModel.setSpeed(state.speedMs);
  setMode("running", text.running);
  addEvent("START", creepLeadMs === null ? detail : `${detail} / 低速前進候補 ${creepLeadMs} ms前`);
  Object.assign(state.events[0], {
    timeMs: 0,
    estimatedTimeMs: 0,
    confirmedTimeMs: Math.round(detectedAt - onsetAt),
    decisionLatencyMs: state.startDecisionLatencyMs,
    creepObservedBeforeConfirmationMs: creepLeadMs,
    timingAdvanceMs: mode === "auto" ? Math.round(timingAdvanceMs) : null,
    detectionMethod: mode === "auto"
      ? (detail.includes("緩発進") ? "gentle" : "strong")
      : "manual",
    gpsSpeedKmh: Number.isFinite(state.gpsSpeedMs) ? round(state.gpsSpeedMs * 3.6, 3) : null,
    gpsAccuracyM: Number.isFinite(state.gpsAccuracyM) ? round(state.gpsAccuracyM, 1) : null,
    gpsSource: state.gpsSource,
    gpsTimestampMs: Number.isFinite(state.gpsTimestampMs) ? Math.round(state.gpsTimestampMs) : null,
    gpsAgeMs: Number.isFinite(state.gpsAgeMs) ? Math.round(state.gpsAgeMs) : null,
    gpsReliability: gpsReliability(),
  });
  if (mode === "auto") state.events[0].speedKmh = 0;
  render();
  startTimerRenderLoop();
}

function stopRun(reason = text.stopDetail, stoppedAt = nowMs(), eventType = "STOP", decision = {}) {
  if (state.mode !== "running") return;
  const confirmedAt = nowMs();
  const shouldRearmAuto = eventType === "STOP"
    && reason === text.stopHold
    && state.autoMeasurementEnabled
    && state.measurementMode === "auto"
    && state.sensorEnabled;
  state.stoppedAt = Math.max(state.startedAt, Math.min(stoppedAt, confirmedAt));
  state.stopEvidenceOnsetAt = Math.max(
    state.startedAt,
    Math.min(decision.evidenceOnsetAt ?? state.stoppedAt, confirmedAt),
  );
  state.stopConfirmedAt = confirmedAt;
  state.stopDecisionLatencyMs = Math.max(0, Math.round(confirmedAt - state.stopEvidenceOnsetAt));
  state.stopDetectionMethod = decision.method || (eventType === "INTERRUPT" ? "interrupt" : "manual");
  state.stopImuEvidenceOnsetAt = Number.isFinite(decision.imuEvidenceOnsetAt)
    ? Math.max(state.startedAt, Math.min(decision.imuEvidenceOnsetAt, confirmedAt))
    : 0;
  state.stopTimingAdjustmentMs = Math.round(decision.timingAdjustmentMs || 0);
  state.stopBrakeContextMs = Number.isFinite(decision.brakeContextMs)
    ? Math.max(0, Math.round(decision.brakeContextMs))
    : null;
  state.stopGpsReliability = gpsReliability();
  state.stopGpsSpeedKmh = Number.isFinite(state.gpsSpeedMs) ? round(state.gpsSpeedMs * 3.6, 3) : null;
  state.stopGpsAccuracyM = Number.isFinite(state.gpsAccuracyM) ? round(state.gpsAccuracyM, 1) : null;
  state.autoStopCandidate = false;
  setMode("stopped", text.stopped);
  addEvent(eventType, reason);
  Object.assign(state.events[0], {
    timeMs: Math.round(state.stoppedAt - state.startedAt),
    estimatedTimeMs: Math.round(state.stoppedAt - state.startedAt),
    evidenceOnsetTimeMs: Math.round(state.stopEvidenceOnsetAt - state.startedAt),
    confirmedTimeMs: Math.round(confirmedAt - state.startedAt),
    decisionLatencyMs: state.stopDecisionLatencyMs,
    detectionMethod: state.stopDetectionMethod,
    imuEvidenceOnsetTimeMs: state.stopImuEvidenceOnsetAt
      ? Math.round(state.stopImuEvidenceOnsetAt - state.startedAt)
      : null,
    timingAdjustmentMs: state.stopTimingAdjustmentMs,
    prediction: decision.prediction ?? null,
    gpsStopBasis: decision.gpsStopBasis ?? null,
    brakeContextMs: state.stopBrakeContextMs,
    gpsSpeedKmh: state.stopGpsSpeedKmh,
    gpsAccuracyM: state.stopGpsAccuracyM,
    gpsReliability: state.stopGpsReliability,
  });
  elements.timer.textContent = formatTime(state.stoppedAt - state.startedAt);
  saveCurrentRun(shouldRearmAuto);
  if (shouldRearmAuto) {
    armTimer({ confirmedStandstill: decision.rearmReady === true });
  } else {
    state.measurementMode = "none";
  }
  render();
}

function startTimerRenderLoop() {
  if (timerFrameId !== null) return;
  const tick = () => {
    timerFrameId = null;
    if (state.mode !== "running") return;
    render();
    timerFrameId = requestAnimationFrame(tick);
  };
  timerFrameId = requestAnimationFrame(tick);
}

function handleMotionSample(sample) {
  if (!state.sensorEnabled) return;
  const t = sample.time ?? nowMs();
  const sampleIntervalSec = state.lastSampleAt ? Math.max(0, (t - state.lastSampleAt) / 1000) : 0.016;
  const dt = Math.min(0.12, Math.max(0.005, sampleIntervalSec));
  state.lastSampleAt = t;

  if (collectCalibrationSample(sample, t)) {
    render();
    return;
  }

  if (!state.calibrationCompleted || (state.mode !== "armed" && state.mode !== "running")) {
    return;
  }

  if (state.mode === "running" && sampleIntervalSec > SENSOR_GAP_SEC) {
    handleSensorGap(sampleIntervalSec);
  }

  const profile = currentProfile();
  if (sampleIntervalSec > STOP_RESUME_MAX_IMU_INTERVAL_SEC) state.timingAcceleration = [0, 0, 0];
  const calibrated = calibrateAndProjectSample(sample, t, dt);
  state.timingLongG = calibrated.timingLongG ?? null;
  state.timingLatG = calibrated.timingLatG ?? null;
  const cleanedLongG = applyDeadband(calibrated.longG, profile.deadbandG);
  const cleanedLatG = applyDeadband(calibrated.latG, profile.deadbandG);
  const vibrationVarianceScale = 1 + Math.min(2, (state.vibrationG / 0.25) ** 2);
  const gravityVarianceScale = 1 + Math.min(8, (calibrated.gravityErrorG / 0.08) ** 2);
  const calibratedYawNoise = Math.max(3, profile.yawNoiseP95Dps || 0);
  const yawVariance = calibratedYawNoise ** 2
    * (1 + Math.min(2, (state.vibrationG / 0.5) ** 2))
    * gravityVarianceScale;
  const rollPrediction = sampleIntervalSec <= STOP_RESUME_MAX_IMU_INTERVAL_SEC ? state.rollRate : 0;
  const bankObservation = selectBankObservation(calibrated, cleanedLongG, cleanedLatG, state.rollRate,
    state.vibrationG, state.bankDeg - rollPrediction * dt);
  const estimate = motionModel.update({
    longG: cleanedLongG,
    latG: cleanedLatG,
    yawRate: calibrated.yawRate,
    bankDeg: bankObservation.angle,
    rollRateDps: rollPrediction,
    vibrationG: state.vibrationG,
    longVariance: 0.012 * vibrationVarianceScale,
    latVariance: 0.012 * vibrationVarianceScale,
    yawVariance,
    bankVariance: bankObservation.variance,
  }, dt);
  state.longG = estimate.longG;
  state.latG = estimate.latG;
  state.yawRate = estimate.yawRate;
  state.bankDeg = estimate.bankDeg;
  state.gravityBankDeg = calibrated.gravityBankValid ? calibrated.bankDeg : null;
  state.bankObservationMode = bankObservation.mode;
  state.speedMs = estimate.speedMs;
  state.longBias = estimate.longBias;
  state.latBias = estimate.latBias;
  state.yawBias = estimate.yawBias;
  state.kalmanVariance = estimate.covariance;
  state.imuInnovationClipped = estimate.imuInnovationClipped;
  state.gravityErrorG = calibrated.gravityErrorG;
  state.turnConsistencyDeg = coordinatedTurnErrorDeg(
    estimate.speedMs,
    estimate.yawRate,
    estimate.bankDeg,
    state.rollRate,
  );
  if (state.mode === "armed") {
    state.speedMs = 0;
    motionModel.setSpeed(0);
  }
  if (state.longG < -0.05) state.lastBrakeAt = t;
  updateVariance(cleanedLongG, cleanedLatG);
  updateStopResumeGuard(t, sampleIntervalSec, profile);
  updateGpsBurstQuiet(t, sampleIntervalSec, profile);
  applyZeroSpeedUpdate(t);

  state.confidence = estimateConfidence({ ...sample, longG: calibrated.longG, latG: calibrated.latG, yawRate: calibrated.yawRate }, dt);

  if (state.mode === "armed" && state.autoMeasurementEnabled) {
    storePreStartSample(t, sampleIntervalSec, sample.linearAvailable !== false);
  }
  detectEvents(t, sampleIntervalSec);
  capturePostStopSamples(t, sampleIntervalSec);
  if (state.mode === "running") {
    storeSample(t);
    storeRawSample(t, sampleIntervalSec);
  }
  render();
}

function handleSensorGap(gapSec) {
  state.lastSensorGapSec = gapSec;
  state.gpsResyncPending = true;
  addEvent("GAP", `IMU欠測 ${gapSec.toFixed(1)}秒`);
  if (hasFreshGps()) resyncSpeedFromGps("欠測復帰時GPS");
}

function resyncSpeedFromGps(reason) {
  if (!Number.isFinite(state.gpsSpeedMs)) return false;
  motionModel.resyncSpeed(state.gpsSpeedMs);
  state.speedMs = state.gpsSpeedMs;
  state.gpsInnovationClipped = false;
  state.gpsResyncPending = false;
  state.gpsObservations = [];
  state.gpsStopEvidence = false;
  state.gpsStopObservationCount = 0;
  state.gpsStopDwellMs = 0;
  state.gpsStopDisplacementM = null;
  state.gpsStopLatch = null;
  addEvent("SYNC", `${reason} ${(state.gpsSpeedMs * 3.6).toFixed(1)} km/h`);
  return true;
}

function calibrateAndProjectSample(sample, t, dt) {
  const rawX = Number.isFinite(sample.rawX) ? sample.rawX : sample.latG;
  const rawY = Number.isFinite(sample.rawY) ? sample.rawY : sample.longG;
  const rawZ = Number.isFinite(sample.rawZ) ? sample.rawZ : 0;
  const rawGyro = Array.isArray(sample.gyroVector)
    ? sample.gyroVector.map((value) => Number.isFinite(value) ? value : 0)
    : [0, 0, Number.isFinite(sample.yawRate) ? sample.yawRate : 0];

  const x = rawX - state.deviceOffsetX;
  const y = rawY - state.deviceOffsetY;
  const z = rawZ - state.deviceOffsetZ;
  const gyro = rawGyro.map((value, index) => value - state.gyroOffsetVector[index]);
  const gravity = normalizeVector([
    sample.gravityX || 0,
    sample.gravityY || 0,
    sample.gravityZ || 0,
  ], state.gravityVector);
  const gravityMagnitudeG = vectorLength([
    sample.gravityX || 0,
    sample.gravityY || 0,
    sample.gravityZ || 0,
  ]);
  const gravityErrorG = Math.abs(gravityMagnitudeG - 1);
  const yawRate = dotVector(gyro, gravity);
  const rollRate = state.forwardVector ? dotVector(gyro, state.forwardVector) : 0;
  state.rawGyroVector = rawGyro;
  state.rollRate = rollRate;
  const rawAcceleration = [x, y, z];
  const acceleration = filterEngineVibration(rawAcceleration, dt);
  const timingAvailable = sample.linearAvailable !== false;
  state.timingAcceleration = timingAvailable
    ? lowPassVector(state.timingAcceleration, rawAcceleration, dt, TIMING_LOW_PASS_TAU_SEC)
    : [0, 0, 0];

  const verticalPart = dotVector(acceleration, state.gravityVector);
  const horizontalAcceleration = acceleration.map((value, index) => value - verticalPart * state.gravityVector[index]);
  maybeLockForwardAxis(horizontalAcceleration, t);

  if (state.forwardVector && state.lateralVector) {
    const bankLateral = dotVector(gravity, state.lateralVector);
    const bankVertical = dotVector(gravity, state.gravityVector);
    const bankDeg = Math.atan2(bankLateral, bankVertical) * RAD_TO_DEG;
    return {
      longG: dotVector(acceleration, state.forwardVector),
      latG: dotVector(acceleration, state.lateralVector),
      timingLongG: timingAvailable ? dotVector(state.timingAcceleration, state.forwardVector) : null,
      timingLatG: timingAvailable ? dotVector(state.timingAcceleration, state.lateralVector) : null,
      yawRate,
      bankDeg: Number.isFinite(bankDeg) ? bankDeg : sample.bankDeg,
      gravityBankValid: sample.gravityAvailable !== false && sample.linearAvailable !== false
        && gravityErrorG <= 0.15 && Math.hypot(bankLateral, bankVertical) >= 0.55,
      gravityErrorG,
    };
  }

  if (state.forwardAxis === "x") {
    return { longG: state.forwardSign * x, latG: y, yawRate, bankDeg: 0, gravityErrorG };
  }
  if (state.forwardAxis === "y") {
    return { longG: state.forwardSign * y, latG: x, yawRate, bankDeg: 0, gravityErrorG };
  }

  return { longG: vectorLength(horizontalAcceleration), latG: 0, yawRate, bankDeg: 0, gravityErrorG };
}

function selectBankObservation(calibrated, longG, latG, rollRate, vibrationG, predictedBankDeg) {
  if (!calibrated.gravityBankValid || !Number.isFinite(calibrated.bankDeg)) {
    return { angle: null, variance: null, mode: state.forwardAxis ? "gyro-only" : "axis-unlocked" };
  }
  if (Math.abs(calibrated.yawRate) > 15 && Math.abs(calibrated.bankDeg - predictedBankDeg) > 8) {
    return { angle: null, variance: null, mode: "gravity-rejected-turn" };
  }
  const accelPenalty = Math.exp(Math.min(4, BANK_DYNAMICS_SCALE * (Math.abs(longG) + Math.abs(latG) + vibrationG)));
  const turnPenalty = 1 + Math.min(64, (calibrated.yawRate / 8) ** 2 + (rollRate / 35) ** 2);
  const gravityPenalty = 1 + Math.min(8, (calibrated.gravityErrorG / 0.08) ** 2);
  const penalty = accelPenalty * turnPenalty * gravityPenalty;
  return {
    angle: calibrated.bankDeg, variance: BANK_OBSERVATION_VARIANCE * penalty,
    mode: penalty > 3 ? "gravity-downweighted" : "gravity-trusted",
  };
}

function coordinatedTurnErrorDeg(speedMs, yawRateDps, bankDeg, rollRateDps) {
  if (speedMs < 2
    || Math.abs(yawRateDps) < 4
    || Math.abs(bankDeg) < 3
    || Math.abs(rollRateDps) > 15) return null;
  const expectedBankDeg = Math.atan(
    Math.abs(speedMs * yawRateDps / RAD_TO_DEG) / G
  ) * RAD_TO_DEG;
  return Math.abs(Math.abs(bankDeg) - expectedBankDeg);
}

function collectCalibrationSample(sample, t) {
  if (!state.calibrationActive) return false;
  const rawX = Number.isFinite(sample.rawX) ? sample.rawX : sample.latG;
  const rawY = Number.isFinite(sample.rawY) ? sample.rawY : sample.longG;
  const rawZ = Number.isFinite(sample.rawZ) ? sample.rawZ : 0;
  const rawGyro = Array.isArray(sample.gyroVector)
    ? sample.gyroVector.map((value) => Number.isFinite(value) ? value : 0)
    : [0, 0, Number.isFinite(sample.yawRate) ? sample.yawRate : 0];
  state.calibrationSamples.push({
    x: rawX,
    y: rawY,
    z: rawZ,
    linearAvailable: sample.linearAvailable !== false,
    gyroX: rawGyro[0],
    gyroY: rawGyro[1],
    gyroZ: rawGyro[2],
    gravityX: sample.gravityX || 0,
    gravityY: sample.gravityY || 0,
    gravityZ: sample.gravityZ || 0,
  });
  if (t - state.calibrationStartedAt >= CALIBRATION_MS && state.calibrationSamples.length >= 10) {
    finishCalibration();
  }
  return true;
}

function resetAxisCandidate() {
  state.axisCandidateVector = [0, 0, 0];
  state.axisCandidateStartedAt = 0;
  state.axisCandidateLastAt = 0;
}

function resetForwardAxis() {
  state.forwardAxis = "";
  state.forwardSign = 1;
  state.forwardVector = null;
  state.lateralVector = null;
  resetAxisCandidate();
}

function maybeLockForwardAxis(horizontal, t) {
  if (state.forwardAxis) return;
  if (state.mode !== "armed" && state.mode !== "running") return;
  if (state.mode === "armed" && !state.autoStartReady) return;
  const magnitude = vectorLength(horizontal);
  if (magnitude < AXIS_LOCK_G) {
    if (state.axisCandidateLastAt && t - state.axisCandidateLastAt > AXIS_LOCK_MAX_GAP_MS) resetAxisCandidate();
    return;
  }

  const direction = normalizeVector(horizontal, [0, 1, 0]);
  const candidateDirection = normalizeVector(state.axisCandidateVector, direction);
  const candidateExpired = !state.axisCandidateStartedAt || t - state.axisCandidateLastAt > AXIS_LOCK_MAX_GAP_MS;
  const directionChanged = state.axisCandidateStartedAt
    && dotVector(candidateDirection, direction) < AXIS_LOCK_MIN_DIRECTION_DOT;
  if (candidateExpired || directionChanged) {
    state.axisCandidateVector = horizontal.slice();
    state.axisCandidateStartedAt = t;
  } else {
    state.axisCandidateVector = state.axisCandidateVector.map((value, index) => value + horizontal[index]);
  }
  state.axisCandidateLastAt = t;
  if (t - state.axisCandidateStartedAt < AXIS_LOCK_HOLD_MS) return;

  state.forwardVector = normalizeVector(state.axisCandidateVector, [0, 1, 0]);
  state.lateralVector = normalizeVector(crossVector(state.gravityVector, state.forwardVector), [1, 0, 0]);
  state.forwardAxis = "vector";
  state.forwardSign = 1;
  resetAxisCandidate();
  addEvent("AXIS", `${text.axisLocked} 3D`);
}

let calibrationTimeout = null;
let pendingMeasurementStart = null;
let storageRecoveryPromise = null;

function showMeasurementFeedback(message = "") {
  elements.measurementFeedback.textContent = message;
  elements.measurementFeedback.hidden = !message;
}

function cancelCalibrationTimeout() {
  if (calibrationTimeout !== null) clearTimeout(calibrationTimeout);
  calibrationTimeout = null;
}

function failCalibration(reason, quality = null) {
  cancelCalibrationTimeout();
  state.calibrationActive = false;
  state.calibrationCompleted = false;
  state.calibrationState = "failed";
  state.calibrationQuality = quality;
  state.calibrationFailure = reason;
  state.calibrationSamples = [];
  resetLiveSensorValues();
  setMode("sensor-on", text.sensorOn);
  showMeasurementFeedback(`${reason}。静止して「Retry Calibration」を押してください。`);
  addEvent("CAL", `補正失敗: ${reason}`);
  render();
}

function startCalibration() {
  if (!state.sensorEnabled) {
    addEvent("ERROR", "先にSensor ONを押してください");
    return;
  }
  if (state.mode === "running") {
    addEvent("CAL", "走行中は補正できません");
    return;
  }
  cancelCalibrationTimeout();
  pendingMeasurementStart = null;
  showMeasurementFeedback();
  resetLiveSensorValues();
  state.autoMeasurementEnabled = false;
  state.measurementMode = "none";
  state.calibrationActive = true;
  state.calibrationCompleted = false;
  state.calibrationState = "running";
  state.calibrationQuality = null;
  state.calibrationFailure = "";
  state.calibrationStartedAt = nowMs();
  state.calibrationSamples = [];
  state.preStartSamples = [];
  state.bikeProfile = null;
  state.filteredAcceleration = [0, 0, 0];
  state.vibrationEnergy = 0;
  state.vibrationG = 0;
  state.startCandidateAt = 0;
  state.strongStartCandidateAt = 0;
  state.startCandidateLastAt = 0;
  state.startCandidateVelocityMs = 0;
  state.deviceOffsetX = 0;
  state.deviceOffsetY = 0;
  state.deviceOffsetZ = 0;
  state.yawOffset = 0;
  state.gyroOffsetVector = [0, 0, 0];
  resetForwardAxis();
  setMode("calibrating", text.calibrating);
  calibrationTimeout = setTimeout(() => {
    if (state.calibrationActive) {
      failCalibration(state.calibrationSamples.length ? "センサーのサンプルが不足しています" : "動作センサーから信号が届いていません");
    }
  }, CALIBRATION_TIMEOUT_MS);
  render();
}

function finishCalibration() {
  cancelCalibrationTimeout();
  const quality = evaluateCalibration(state.calibrationSamples, nowMs() - state.calibrationStartedAt);
  if (!quality.passed) {
    failCalibration(quality.reason, quality);
    return;
  }
  showMeasurementFeedback();
  const count = state.calibrationSamples.length;
  state.deviceOffsetX = state.calibrationSamples.reduce((sum, sample) => sum + sample.x, 0) / count;
  state.deviceOffsetY = state.calibrationSamples.reduce((sum, sample) => sum + sample.y, 0) / count;
  state.deviceOffsetZ = state.calibrationSamples.reduce((sum, sample) => sum + sample.z, 0) / count;
  state.gyroOffsetVector = ["gyroX", "gyroY", "gyroZ"].map((key) =>
    state.calibrationSamples.reduce((sum, sample) => sum + sample[key], 0) / count
  );
  state.gravityVector = normalizeVector([
    state.calibrationSamples.reduce((sum, sample) => sum + sample.gravityX, 0) / count,
    state.calibrationSamples.reduce((sum, sample) => sum + sample.gravityY, 0) / count,
    state.calibrationSamples.reduce((sum, sample) => sum + sample.gravityZ, 0) / count,
  ], [0, 0, 1]);
  state.bikeProfile = quality.bikeProfile;
  state.yawOffset = dotVector(state.gyroOffsetVector, state.gravityVector);
  state.calibrationActive = false;
  state.calibrationCompleted = true;
  state.calibrationState = "complete";
  state.calibrationQuality = quality;
  state.calibrationFailure = "";
  state.calibrationSamples = [];
  resetLiveSensorValues(false);
  if (state.autoMeasurementEnabled && state.measurementMode === "auto" && !state.currentRunId) {
    setMode("armed", text.armed);
  } else {
    setMode("sensor-on", text.sensorOn);
  }
  addEvent("CAL", text.calibrated);
}

function evaluateCalibration(samples, durationMs) {
  const count = samples.length;
  const durationSec = Math.max(0.001, durationMs / 1000);
  const sampleRateHz = count / durationSec;
  if (count < 60 || sampleRateHz < CALIBRATION_MIN_HZ) {
    return { passed: false, reason: "センサー周期不足", sampleRateHz, vibrationRmsG: 0, gravityDriftDeg: 0 };
  }

  const mean = (items, key) => items.reduce((sum, sample) => sum + sample[key], 0) / items.length;
  const linearSamples = samples.map((sample) => ({
    x: sample.x - (sample.linearAvailable ? 0 : sample.gravityX),
    y: sample.y - (sample.linearAvailable ? 0 : sample.gravityY),
    z: sample.z - (sample.linearAvailable ? 0 : sample.gravityZ),
  }));
  const linearMean = [mean(linearSamples, "x"), mean(linearSamples, "y"), mean(linearSamples, "z")];
  const meanLinearG = vectorLength(linearMean);
  const vibrationRmsG = Math.sqrt(linearSamples.reduce((sum, sample) =>
    sum + (sample.x - linearMean[0]) ** 2 + (sample.y - linearMean[1]) ** 2 + (sample.z - linearMean[2]) ** 2
  , 0) / count);
  const gravityMean = (items) => [mean(items, "gravityX"), mean(items, "gravityY"), mean(items, "gravityZ")];
  const gravity = gravityMean(samples);
  const gravityMagnitudeG = vectorLength(gravity);
  const midpoint = Math.floor(count / 2);
  const gravityFirst = normalizeVector(gravityMean(samples.slice(0, midpoint)), [0, 0, 1]);
  const gravityLast = normalizeVector(gravityMean(samples.slice(midpoint)), [0, 0, 1]);
  const gravityDot = Math.max(-1, Math.min(1, dotVector(gravityFirst, gravityLast)));
  const gravityDriftDeg = Math.acos(gravityDot) * RAD_TO_DEG;
  const gravityUnit = normalizeVector(gravity, [0, 0, 1]);
  const sampleDt = 1 / Math.max(CALIBRATION_MIN_HZ, sampleRateHz);
  const horizontalNoiseP95 = tau => {
    let filtered = [0, 0, 0];
    return percentile(linearSamples.map(sample => {
      const centered = [sample.x - linearMean[0], sample.y - linearMean[1], sample.z - linearMean[2]];
      filtered = lowPassVector(filtered, centered, sampleDt, tau);
      const vertical = dotVector(filtered, gravityUnit);
      return vectorLength(filtered.map((value, index) => value - vertical * gravityUnit[index]));
    }), 0.95);
  };
  const gyroMean = ["gyroX", "gyroY", "gyroZ"].map((key) => mean(samples, key));
  const yawNoise = samples.map((sample) => Math.abs(dotVector([
    sample.gyroX - gyroMean[0],
    sample.gyroY - gyroMean[1],
    sample.gyroZ - gyroMean[2],
  ], gravityUnit)));
  const filteredNoiseP95G = horizontalNoiseP95(MOTION_LOW_PASS_TAU_SEC);
  const yawNoiseP95Dps = percentile(yawNoise, 0.95);
  const bikeProfile = {
    filteredNoiseP95G,
    timingNoiseP95G: horizontalNoiseP95(TIMING_LOW_PASS_TAU_SEC),
    yawNoiseP95Dps,
    startGNormal: clamp(Math.max(LEARNED_START_G_MIN, filteredNoiseP95G * 4), LEARNED_START_G_MIN, LEARNED_START_G_MAX),
    stationaryG: clamp(0.04 + filteredNoiseP95G * 1.5, 0.04, 0.09),
    stationaryYawRate: clamp(4 + yawNoiseP95Dps * 1.5, 4, 12),
    deadbandG: clamp(filteredNoiseP95G * 1.25, 0.008, 0.05),
  };

  let reason = "";
  if (meanLinearG > CALIBRATION_MAX_MEAN_G) reason = "発進せず静止してください";
  else if (gravityMagnitudeG < 0.75 || gravityMagnitudeG > 1.25) reason = "重力値を取得できません";
  else if (gravityDriftDeg > CALIBRATION_MAX_GRAVITY_DRIFT_DEG) reason = "補正中に車体が動きました";
  else if (vibrationRmsG > CALIBRATION_MAX_VIBRATION_G) reason = "振動が大きすぎます";

  return {
    passed: !reason,
    reason,
    sampleRateHz,
    meanLinearG,
    gravityMagnitudeG,
    gravityDriftDeg,
    vibrationRmsG,
    bikeProfile,
  };
}

function applyZeroSpeedUpdate(t) {
  const profile = currentProfile();
  const lowDynamics = Math.abs(state.longG) < profile.stationaryG
    && Math.abs(state.latG) < profile.stationaryG
    && Math.abs(state.yawRate) < profile.stationaryYawRate;
  const gpsFresh = hasFreshGps();
  const gpsStopped = gpsFresh && gpsStopEvidence(t).confirmed;
  const recentlyBraked = state.lastBrakeAt > 0 && t - state.lastBrakeAt < RECENT_BRAKE_MS;
  const imuStopped = state.measurementMode !== "auto" && !gpsFresh && state.speedMs < IMU_STOP_SPEED_MS
    && recentlyBraked && hasBrakeAfterResume();
  const stationary = lowDynamics && (state.mode !== "running" || gpsStopped || imuStopped);
  if (stationary) {
    state.zeroSpeedCandidateAt ||= t;
    if (t - state.zeroSpeedCandidateAt > ZERO_SPEED_HOLD_MS) {
      state.speedMs = 0;
      motionModel.zeroSpeed();
    }
  } else {
    state.zeroSpeedCandidateAt = 0;
  }
}

function estimateConfidence(sample, dt) {
  const hasMotion = Number.isFinite(sample.longG) && Number.isFinite(sample.latG);
  const cadence = dt > 0.006 && dt < 0.08;
  const attitude = Number.isFinite(sample.bankDeg);
  return Math.round(((hasMotion ? 0.45 : 0) + (cadence ? 0.3 : 0) + (attitude ? 0.25 : 0)) * 100);
}

function hasBrakeAfterResume() {
  return stopResumeGuard.resumeAt === null || state.lastBrakeAt > stopResumeGuard.resumeAt;
}

function updateGpsBurstQuiet(t, intervalSec, profile) {
  const horizontalLimit = Math.min(profile.stationaryG, 0.055);
  const quiet = state.mode === "running" && state.measurementMode === "auto"
    && intervalSec <= STOP_RESUME_MAX_IMU_INTERVAL_SEC
    && Math.hypot(state.longG, state.latG) < horizontalLimit
    && Math.abs(state.yawRate) < Math.max(8, profile.stationaryYawRate);
  if (quiet) state.gpsBurstQuietAt ??= t;
  else state.gpsBurstQuietAt = null;
}

function updateStopResumeGuard(t, intervalSec, profile) {
  if (state.mode !== "running" || state.measurementMode !== "auto"
    || !state.autoMeasurementEnabled || t - state.startedAt <= 1500) return;
  const timingAvailable = Number.isFinite(state.timingLongG) && Number.isFinite(state.timingLatG);
  const resumed = stopResumeGuard.update(t, intervalSec,
    timingAvailable ? profile : { ...profile, timingNoiseP95G: 0 }, {
      longG: timingAvailable ? state.timingLongG : state.longG,
      latG: timingAvailable ? state.timingLatG : state.latG,
      yawRate: state.yawRate, forwardLocked: Boolean(state.forwardAxis),
      lowGps: hasFreshGps() && state.gpsSpeedMs < GPS_STOP_SPEED_MS,
    });
  if (!resumed) return;
  state.gpsStopLatch = null;
  state.zeroSpeedCandidateAt = 0;
  state.brakeLowDynamicsAt = 0;
  state.imuStopCandidateAt = 0;
  state.imuStopEstimateAt = 0;
  brakeStopPreview.reset();
}

function refineStartOnset(onsetAt, profile, gentleStartG) {
  if (!state.forwardVector || !state.lateralVector) return onsetAt;
  const forwardThreshold = Math.max(0.075, gentleStartG * 0.7, 3 * (profile.timingNoiseP95G ?? 0));
  let refinedAt = onsetAt;
  for (let i = state.preStartSamples.length - 1; i >= 0; i -= 1) {
    const { t, sample, timingVector } = state.preStartSamples[i];
    if (t > onsetAt) continue;
    if (onsetAt - t > START_TIMING_MAX_ADVANCE_MS) break;
    if (!timingVector || refinedAt - t > AXIS_LOCK_MAX_GAP_MS || sample.sensorIntervalMs > AXIS_LOCK_MAX_GAP_MS
      || !sample.autoStartReady || !sample.gpsFresh || !Number.isFinite(sample.gpsSpeedKmh)
      || sample.gpsSpeedKmh > GPS_READY_MAX_SPEED_MS * 3.6) break;
    const forward = dotVector(timingVector, state.forwardVector);
    const lateral = dotVector(timingVector, state.lateralVector);
    if (forward < forwardThreshold || Math.abs(lateral) > 0.6 * forward
      || Math.abs(sample.yawRate) > Math.max(10, profile.stationaryYawRate * 2)) break;
    refinedAt = t;
  }
  return onsetAt - refinedAt >= START_TIMING_MIN_LEAD_MS ? refinedAt : onsetAt;
}

function detectEvents(t, sampleIntervalSec) {
  const profile = currentProfile();
  const gentleStartG = gentleStartThreshold(profile);
  if (state.autoMeasurementEnabled && state.mode === "armed") {
    const lowDynamics = Math.abs(state.longG) < profile.stationaryG
      && Math.abs(state.latG) < profile.stationaryG
      && Math.abs(state.yawRate) < profile.stationaryYawRate;
    const gpsFresh = hasFreshGps();
    const positionStopped = !gpsFresh && gpsReadyByPosition(t);
    const gpsUsable = gpsFresh || positionStopped;
    const gpsStopped = positionStopped || (gpsFresh && gpsReadyEvidence(t).confirmed);
    if (gpsFresh && gpsCreepEvidence(t)) state.autoCreepCandidateAt ||= t;
    else state.autoCreepCandidateAt = 0;
    const waitingLabel = state.autoCreepCandidateAt ? text.creepPreparing : text.armed;
    if (!state.autoStartReady) {
      if (lowDynamics && gpsStopped) {
        state.autoReadyCandidateAt ||= t;
        if (t - state.autoReadyCandidateAt >= AUTO_READY_HOLD_MS) {
          state.autoStartReady = true;
          setMode("armed", waitingLabel);
          addEvent("READY", "\u9759\u6b62\u78ba\u8a8d\u5b8c\u4e86");
        }
      } else {
        state.autoReadyCandidateAt = 0;
        setMode("armed", !gpsUsable ? text.gpsStandstill
          : state.autoCreepCandidateAt ? text.creepPreparing : text.autoPreparing);
      }
      state.startCandidateAt = 0;
      state.strongStartCandidateAt = 0;
      state.startCandidateLastAt = 0;
      state.startCandidateVelocityMs = 0;
      return;
    }
    if (elements.rideState.textContent !== waitingLabel) setMode("armed", waitingLabel);
    if (!gpsUsable || (state.gpsSpeedMs >= GPS_STOP_SPEED_MS && !state.startCandidateAt)) {
      state.autoStartReady = false;
      state.autoReadyCandidateAt = 0;
      state.startCandidateAt = 0;
      state.strongStartCandidateAt = 0;
      state.startCandidateLastAt = 0;
      state.startCandidateVelocityMs = 0;
      resetForwardAxis();
      setMode("armed", !gpsUsable ? text.gpsStandstill : text.gpsMoving);
      return;
    }
    if (state.longG > gentleStartG) {
      if (!state.startCandidateAt) {
        state.startCandidateAt = t;
        state.startCandidateLastAt = t;
        state.startCandidateVelocityMs = 0;
      } else {
        const candidateDt = Math.min(0.12, Math.max(0, (t - state.startCandidateLastAt) / 1000));
        state.startCandidateVelocityMs += Math.max(0, state.longG * G) * candidateDt;
        state.startCandidateLastAt = t;
      }
      if (state.longG > profile.startG) {
        state.strongStartCandidateAt ||= t;
      } else {
        state.strongStartCandidateAt = 0;
      }
      const strongConfirmed = state.strongStartCandidateAt
        && t - state.strongStartCandidateAt >= START_CONFIRM_MS;
      const gentleConfirmed = t - state.startCandidateAt >= GENTLE_START_CONFIRM_MS;
      if (strongConfirmed || gentleConfirmed) {
        const detail = gentleConfirmed && !strongConfirmed
          ? `${text.startDetail}（緩発進）`
          : text.startDetail;
        const previousOnsetAt = state.startCandidateAt;
        const onsetAt = refineStartOnset(previousOnsetAt, profile, gentleStartG);
        startRun("auto", detail, onsetAt, state.startCandidateVelocityMs, previousOnsetAt - onsetAt);
      }
    } else {
      state.startCandidateAt = 0;
      state.strongStartCandidateAt = 0;
      state.startCandidateLastAt = 0;
      state.startCandidateVelocityMs = 0;
    }
  }

  if (state.mode !== "running") return;

  if (state.longG > profile.accelG) addEdgeEvent("ACCEL", text.accel);
  if (state.longG < profile.brakeG) addEdgeEvent("BRAKE", text.brake);
  if (Math.abs(state.yawRate) > profile.turnRate) addEdgeEvent("TURN", state.yawRate > 0 ? text.rightTurn : text.leftTurn);
  if (Math.abs(state.bankDeg) > profile.bankAngle) addEdgeEvent("BANK", state.bankDeg > 0 ? text.rightBank : text.leftBank);

  const lowDynamics = Math.abs(state.longG) < profile.stationaryG
    && Math.abs(state.latG) < profile.stationaryG
    && Math.abs(state.yawRate) < profile.stationaryYawRate;
  const gpsFresh = hasFreshGps();
  const recentlyBraked = state.lastBrakeAt > 0 && t - state.lastBrakeAt < RECENT_BRAKE_MS;
  const brakeContextMs = state.lastBrakeAt > 0 ? t - state.lastBrakeAt : null;
  const newBrake = hasBrakeAfterResume();
  const hasBrakeContext = newBrake && Number.isFinite(brakeContextMs) && brakeContextMs <= BRAKE_STOP_CONTEXT_MS;
  if (!lowDynamics || !hasBrakeContext || sampleIntervalSec > SENSOR_GAP_SEC) {
    state.brakeLowDynamicsAt = 0;
    state.imuStopCandidateAt = 0;
    state.imuStopEstimateAt = 0;
  }
  if (lowDynamics && hasBrakeContext) state.brakeLowDynamicsAt ||= t;
  const candidateSpeedLow = gpsFresh
    ? state.gpsSpeedMs <= IMU_STOP_CANDIDATE_GPS_SPEED_MS && hasStopFixAfterResume()
    : state.speedMs <= IMU_STOP_SPEED_MS;
  if (lowDynamics && hasBrakeContext && candidateSpeedLow) {
    if (!state.imuStopCandidateAt) {
      state.imuStopCandidateAt = t;
      const lastObservation = state.gpsObservations.at(-1);
      const directFix = gpsFresh && state.gpsSource === "sensor"
        && lastObservation?.receivedAt === state.gpsReceivedAt
        && lastObservation.timestamp === state.gpsTimestampMs;
      const gapMs = t - state.gpsReceivedAt + state.gpsAgeMs;
      // A delayed low-speed fix may date the stop only inside continuous low motion.
      state.imuStopEstimateAt = directFix && gapMs > 0 && gapMs <= IMU_STOP_MAX_GPS_DELIVERY_MS
        ? Math.min(t, Math.max(state.brakeLowDynamicsAt, t - gapMs))
        : t;
    }
  } else {
    state.imuStopCandidateAt = 0;
    state.imuStopEstimateAt = 0;
  }
  const canAutoStop = state.autoMeasurementEnabled
    && state.measurementMode === "auto"
    && nowMs() - state.startedAt > 1500;
  let gpsStop = gpsStopEvidence(t);
  if (!gpsStop.confirmed && canAutoStop && hasBrakeContext && lowDynamics) {
    gpsStop = gpsBrakeStopEvidence(t) ?? gpsStop;
  }
  const gpsStopped = gpsFresh && gpsStop.confirmed;
  const nearStopped = lowDynamics && gpsStopped;
  state.gpsStopEvidence = gpsStopped;
  state.gpsStopObservationCount = gpsStop.count;
  state.gpsStopDwellMs = gpsStop.dwellMs;
  state.gpsStopDisplacementM = gpsStop.displacementM;
  const fix = state.gpsObservations.at(-1);
  const speedAnchor = gpsFresh && fix?.source === "sensor" && fix.accuracy <= 15
    && stopResumeGuard.allowsFix(fix.measuredAt)
    && fix.timestamp === state.gpsTimestampMs && fix.receivedAt === state.gpsReceivedAt
    && Number.isFinite(state.gpsAgeMs)
    ? { at: fix.receivedAt - state.gpsAgeMs, speed: fix.speedMs }
    : null;
  const predictedStop = state.measurementMode === "auto" && brakeStopPreview.update(
    t, state.longG, state.latG, state.yawRate, profile, speedAnchor,
  );
  const movingFixAt = speedAnchor && speedAnchor.speed >= GPS_STOP_SPEED_MS ? speedAnchor.at : null;
  state.imuFirstStopPreview = canAutoStop && Boolean(state.forwardAxis) && imuFirstStopPreview.update(
    t, sampleIntervalSec, profile, {
      longG: state.longG, latG: state.latG, timingLongG: state.timingLongG, timingLatG: state.timingLatG,
      yawRate: state.yawRate, movingFixAt,
      clearlyMoving: gpsFresh && state.gpsSpeedMs >= 3 && state.speedMs >= 2.5,
    },
  );
  const showStopCandidate = canAutoStop && (state.imuFirstStopPreview || predictedStop || nearStopped || (
    gpsFresh && recentlyBraked && state.imuStopCandidateAt > 0
    && t - state.imuStopCandidateAt >= STOP_PREVIEW_HOLD_MS
  ));
  if (state.autoStopCandidate !== showStopCandidate) {
    state.autoStopCandidate = showStopCandidate;
    setMode("running", showStopCandidate ? text.stopCandidate : text.running);
  }
  if (!nearStopped || !canAutoStop) return;
  const gpsEstimatedAt = ["strict", "brake-strict"].includes(gpsStop.method) ? gpsStop.onsetAt : t;
  const imuCandidateUsable = !gpsStop.basis && state.imuStopCandidateAt > 0
    && state.imuStopCandidateAt >= state.startedAt + 1500
    && state.imuStopCandidateAt <= t
    && state.imuStopCandidateAt <= gpsEstimatedAt
    && gpsEstimatedAt - state.imuStopCandidateAt <= IMU_STOP_MAX_BACKDATE_MS;
  const previousEstimateAt = imuCandidateUsable
    ? Math.max(state.imuStopEstimateAt, state.startedAt + 1500, gpsEstimatedAt - IMU_STOP_MAX_BACKDATE_MS)
    : gpsEstimatedAt;
  const speedPrediction = gpsStop.basis
    ? { at: null, reason: gpsStop.method === "brake-strict" ? "gps-brake-selected" : "gps-burst-selected", supportCount: 0 }
    : brakeStopPreview.assessCorrection(gpsEstimatedAt, previousEstimateAt, state.startedAt + 1500, t);
  const quietCorrection = speedPrediction.at === null && state.imuFirstStopPreview && hasBrakeContext
    && stopResumeGuard.allowsFix(imuFirstStopPreview.quietAt)
    && fix?.receivedAt === state.gpsReceivedAt && fix.timestamp === state.gpsTimestampMs
    ? assessQuietStopCorrection(imuFirstStopPreview.quietAt, previousEstimateAt, gpsEstimatedAt,
      state.startedAt + 1500, t, state.gpsObservations) : null;
  const prediction = quietCorrection ?? speedPrediction;
  const predictedAt = prediction.at;
  const estimatedAt = predictedAt ?? previousEstimateAt;
  const imuMethod = prediction.reason === "imu-quiet-confirmed" ? "+imu-brake"
    : predictedAt !== null ? "+imu-prediction" : imuCandidateUsable ? "+imu-brake" : "";
  const stoppedAt = Math.max(state.startedAt + 1500, estimatedAt || t);
  stopRun(text.stopHold, stoppedAt, "STOP", {
    method: `gps-${gpsStop.method}${imuMethod}`,
    evidenceOnsetAt: gpsStop.onsetAt,
    gpsStopBasis: gpsStop.basis ?? "gps-receipt",
    rearmReady: gpsStop.method === "brake-strict" || gpsReadyEvidence(t).confirmed,
    imuEvidenceOnsetAt: imuMethod ? estimatedAt : null,
    timingAdjustmentMs: imuMethod ? estimatedAt - gpsEstimatedAt : 0,
    prediction: {
      reason: prediction.reason,
      supportCount: prediction.supportCount,
      gpsEstimateMs: Math.round(gpsEstimatedAt - state.startedAt),
    },
    brakeContextMs: hasBrakeContext ? brakeContextMs : null,
  });
}

function addEdgeEvent(type, detail) {
  const recent = state.events.find((event) => event.type === type);
  if (recent && Math.abs(recent.timeMs - (nowMs() - state.startedAt)) < 900) return;
  addEvent(type, detail);
}

function storeSample(t) {
  state.samples.push({
    t,
    elapsed: state.currentRunId ? t - state.startedAt : 0,
    longG: state.longG,
    latG: state.latG,
    speed: state.speedMs,
    variance: state.longGVariance + state.latGVariance,
  });
  if (state.samples.length > 420) state.samples.shift();
}

function buildRawSample(t, sampleIntervalSec, phase) {
  const profile = currentProfile();
  return {
    timeMs: 0,
    phase,
    sensorIntervalMs: round(sampleIntervalSec * 1000, 2),
    autoStartReady: state.autoStartReady,
    startCandidateHoldMs: state.startCandidateAt ? Math.max(0, Math.round(t - state.startCandidateAt)) : 0,
    strongStartCandidateHoldMs: state.strongStartCandidateAt
      ? Math.max(0, Math.round(t - state.strongStartCandidateAt))
      : 0,
    startThresholdG: round(profile.startG, 4),
    gentleStartThresholdG: round(gentleStartThreshold(profile), 4),
    stationaryThresholdG: round(profile.stationaryG, 4),
    stationaryYawRateDps: round(profile.stationaryYawRate, 2),
    timingLongG: state.timingLongG,
    timingLatG: state.timingLatG,
    timingNoiseP95G: profile.timingNoiseP95G ?? null,
    gpsFresh: hasFreshGps(),
    gpsReliability: gpsReliability(),
    forwardAxisLocked: Boolean(state.forwardAxis),
    longG: round(state.longG, 4),
    latG: round(state.latG, 4),
    speedKmh: round(state.speedMs * 3.6, 3),
    gpsSpeedKmh: Number.isFinite(state.gpsSpeedMs) ? round(state.gpsSpeedMs * 3.6, 3) : null,
    gpsAccuracyM: Number.isFinite(state.gpsAccuracyM) ? round(state.gpsAccuracyM, 1) : null,
    gpsSource: state.gpsSource,
    latitude: phase === "prestart" ? null : (Number.isFinite(state.gpsLatitude) ? round(state.gpsLatitude, 7) : null),
    longitude: phase === "prestart" ? null : (Number.isFinite(state.gpsLongitude) ? round(state.gpsLongitude, 7) : null),
    gpsHeadingDeg: Number.isFinite(state.gpsHeadingDeg) ? round(state.gpsHeadingDeg, 1) : null,
    gpsTimestampMs: Number.isFinite(state.gpsTimestampMs) ? Math.round(state.gpsTimestampMs) : null,
    gpsAgeMs: Number.isFinite(state.gpsAgeMs) ? Math.round(state.gpsAgeMs) : null,
    gpsObservationSequence: state.gpsObservationSequence,
    gpsInnovationClipped: state.gpsInnovationClipped,
    imuInnovationClipped: state.imuInnovationClipped,
    gravityErrorG: round(state.gravityErrorG, 5),
    turnConsistencyDeg: Number.isFinite(state.turnConsistencyDeg)
      ? round(state.turnConsistencyDeg, 2)
      : null,
    bankDeg: round(state.bankDeg, 2),
    gravityBankDeg: Number.isFinite(state.gravityBankDeg) ? round(state.gravityBankDeg, 2) : null,
    bankObservationMode: state.bankObservationMode,
    imuFirstStopPreview: state.imuFirstStopPreview,
    yawRate: round(state.yawRate, 2),
    gyroX: round(state.rawGyroVector[0], 3),
    gyroY: round(state.rawGyroVector[1], 3),
    gyroZ: round(state.rawGyroVector[2], 3),
    rollRate: round(state.rollRate, 2),
    vibrationG: round(state.vibrationG, 4),
    longGVariance: round(state.longGVariance, 6),
    latGVariance: round(state.latGVariance, 6),
    kalmanVariance: round(state.kalmanVariance, 6),
    longBias: round(state.longBias, 5),
    latBias: round(state.latBias, 5),
    yawBias: round(state.yawBias, 3),
    confidence: state.confidence,
    autoStopCandidate: state.autoStopCandidate,
    gpsStopEvidence: state.gpsStopEvidence,
    gpsStopObservationCount: state.gpsStopObservationCount,
    gpsStopDwellMs: Math.round(state.gpsStopDwellMs),
    gpsStopDisplacementM: Number.isFinite(state.gpsStopDisplacementM)
      ? round(state.gpsStopDisplacementM, 2)
      : null,
  };
}

function storePreStartSample(t, sampleIntervalSec, linearAvailable) {
  state.preStartSamples.push({
    t,
    sample: buildRawSample(t, sampleIntervalSec, "prestart"),
    timingVector: linearAvailable && state.autoStartReady ? state.timingAcceleration : null,
  });
  const oldest = t - PRESTART_RETENTION_MS;
  while (state.preStartSamples.length
    && (state.preStartSamples[0].t < oldest || state.preStartSamples.length > PRESTART_SAMPLE_LIMIT)) {
    state.preStartSamples.shift();
  }
}

function storeRawSample(t, sampleIntervalSec) {
  if (!state.currentRunId || state.stoppedAt) return;
  state.rawSamples.push({
    ...buildRawSample(t, sampleIntervalSec, "running"),
    timeMs: Math.round(t - state.startedAt),
  });
  if (state.rawSamples.length > RAW_SAMPLE_LIMIT) {
    const removableIndex = state.rawSamples.findIndex((sample) =>
      sample.phase === "running" && sample.timeMs > START_CONTEXT_RETENTION_MS);
    state.rawSamples.splice(removableIndex >= 0 ? removableIndex : 0, 1);
  }
  if (t - state.lastCheckpointAt >= CHECKPOINT_INTERVAL_MS) {
    state.lastCheckpointAt = t;
    checkpointCurrentRun();
  }
}

function postStopRun(capture, status, finalizedBy = "pending") {
  return buildRun({
    ...capture.run,
    diagnostics: {
      ...capture.run.diagnostics,
      postStopBufferMs: POST_STOP_CAPTURE_MS,
      postStopCaptureStatus: status,
      postStopSampleCount: capture.postStopSampleCount,
      postStopFinalizedBy: finalizedBy,
    },
  });
}

function finalizePostStopCaptures(t = nowMs(), force = false, finalizedBy = force ? "forced" : "elapsed") {
  const completed = [];
  state.postStopCaptures = state.postStopCaptures.filter((capture) => {
    if (!force && t < capture.captureUntilAt) return true;
    if (capture.finalizeTimerId !== null) clearTimeout(capture.finalizeTimerId);
    completed.push(capture);
    return false;
  });
  return Promise.all(completed.map((capture) =>
    queueRunSave(postStopRun(capture, force ? "interrupted" : "complete", finalizedBy))))
    .then(() => completed.length ? loadRuns() : undefined)
    .catch(() => {
      state.storageAvailable = false;
      setStorageStatus(text.storageUnavailable);
      render();
    });
}

function capturePostStopSamples(t, sampleIntervalSec) {
  if (!state.postStopCaptures.length) return;
  for (const capture of state.postStopCaptures) {
    if (t > capture.captureUntilAt || capture.postStopSampleCount >= POST_STOP_SAMPLE_LIMIT) continue;
    capture.run.samples.push({
      ...buildRawSample(t, sampleIntervalSec, "poststop"),
      timeMs: Math.round(t - capture.runStartedAt),
    });
    capture.postStopSampleCount += 1;
  }
  if (state.postStopCaptures.some((capture) => t >= capture.captureUntilAt)) {
    finalizePostStopCaptures(t, false, "sensor-window");
  }
}

function deriveGravityVector(linear, accelerationIncludingGravity, linearAvailable) {
  return ["x", "y", "z"].map((axis) => {
    const combined = Number.isFinite(accelerationIncludingGravity?.[axis])
      ? accelerationIncludingGravity[axis]
      : 0;
    const motion = linearAvailable && Number.isFinite(linear?.[axis]) ? linear[axis] : 0;
    return combined - motion;
  });
}

function onDeviceMotion(event) {
  const linear = event.acceleration;
  const accelerationIncludingGravity = event.accelerationIncludingGravity || {};
  const linearAvailable = Boolean(linear && [linear.x, linear.y, linear.z].some(Number.isFinite));
  const acc = linearAvailable ? linear : accelerationIncludingGravity;
  const gravity = deriveGravityVector(linear, accelerationIncludingGravity, linearAvailable);
  const gravityAvailable = ["x", "y", "z"].every(axis =>
    Number.isFinite(linear?.[axis]) && Number.isFinite(accelerationIncludingGravity[axis]));
  const rotation = event.rotationRate || {};
  const rawX = (acc.x || 0) / G;
  const rawY = (acc.y || 0) / G;
  const rawZ = (acc.z || 0) / G;
  handleMotionSample({
    time: nowMs(),
    rawX,
    rawY,
    rawZ,
    linearAvailable,
    gravityAvailable,
    gravityX: gravity[0] / G,
    gravityY: gravity[1] / G,
    gravityZ: gravity[2] / G,
    longG: rawY,
    latG: rawX,
    gyroVector: [rotation.beta || 0, rotation.gamma || 0, rotation.alpha || 0],
    yawRate: rotation.alpha || 0,
    bankDeg: state.observedBankDeg,
  });
}

function onDeviceOrientation(event) {
  if (!state.sensorEnabled) return;
  if (Number.isFinite(event.gamma)) {
    state.observedBankDeg = event.gamma;
  }
}

async function requestSensors() {
  try {
    if (typeof DeviceMotionEvent === "undefined") {
      setMode("idle", text.needPermission);
      showMeasurementFeedback("動作センサーを利用できません。iPhoneのSafariで開き直してください。");
      addEvent("ERROR", text.unsupported);
      return;
    }
    if (typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      const motionPermission = await DeviceMotionEvent.requestPermission();
      if (motionPermission !== "granted") throw new Error("motion denied");
    }
    enableSensors();
    showMeasurementFeedback("Calibrationを押して、車体を静止させてください。");
    startGps();
    requestPersistentStorage();
    if (!state.storageAvailable) recoverStorage();
    setMode("sensor-on", text.sensorOn);
    addEvent("SENSOR", text.sensorGranted);
    render();
  } catch {
    setMode("idle", text.needPermission);
    showMeasurementFeedback("動作センサーを有効にできませんでした。Sensor ONを押し、アクセスを許可してください。");
    addEvent("ERROR", text.sensorError);
  }
}

async function requestPersistentStorage() {
  if (!navigator.storage?.persist) {
    state.storagePersisted = null;
    render();
    return;
  }
  try {
    state.storagePersisted = await navigator.storage.persist();
  } catch {
    state.storagePersisted = false;
  }
  render();
}

function enableSensors() {
  if (!state.sensorListenersAttached) {
    window.addEventListener("devicemotion", onDeviceMotion);
    window.addEventListener("deviceorientation", onDeviceOrientation);
    state.sensorListenersAttached = true;
  }
  state.sensorEnabled = true;
  elements.permissionButton.classList.add("primary");
  elements.sensorOffButton.classList.remove("primary");
}

function disableSensors() {
  cancelCalibrationTimeout();
  pendingMeasurementStart = null;
  showMeasurementFeedback();
  if (state.mode === "running") {
    stopRun(text.sensorDisabled, nowMs(), "STOP", { method: "sensor-off" });
  } else if (state.mode === "armed") {
    saveArmedDiagnostic(text.sensorDisabled);
  }
  finalizePostStopCaptures(nowMs(), true, "sensor-off");
  if (state.sensorListenersAttached) {
    window.removeEventListener("devicemotion", onDeviceMotion);
    window.removeEventListener("deviceorientation", onDeviceOrientation);
    state.sensorListenersAttached = false;
  }
  state.sensorEnabled = false;
  state.autoMeasurementEnabled = false;
  state.measurementMode = "none";
  state.calibrationActive = false;
  state.calibrationCompleted = false;
  state.calibrationState = "not-run";
  state.calibrationQuality = null;
  state.calibrationFailure = "";
  state.calibrationSamples = [];
  state.bikeProfile = null;
  state.forwardAxis = "";
  state.forwardSign = 1;
  state.forwardVector = null;
  state.lateralVector = null;
  stopGps();
  state.samples = [];
  state.rawSamples = [];
  state.preStartSamples = [];
  resetLiveSensorValues();
  elements.permissionButton.classList.remove("primary");
  elements.sensorOffButton.classList.add("primary");
  setMode("sensor-off", text.sensorOff);
  addEvent("SENSOR", text.sensorDisabled);
  render();
}

function ensureMeasurementReady(retry) {
  if (!state.sensorEnabled) {
    showMeasurementFeedback("先にSensor ONを押して、動作センサーへのアクセスを許可してください。");
    addEvent("ERROR", "先にSensor ONを押してください");
    return false;
  }
  if (!state.calibrationCompleted) {
    showMeasurementFeedback(state.calibrationActive ? "静止補正が終わるまで待ってください。"
      : state.calibrationFailure ? `${state.calibrationFailure}。Retry Calibrationでやり直してください。`
        : "Calibrationを押して、車体を静止させてください。");
    addEvent("CAL", "先にCalibrationを完了してください");
    return false;
  }
  if (!state.storageAvailable) {
    if (pendingMeasurementStart === retry) return false;
    pendingMeasurementStart = retry;
    showMeasurementFeedback("端末保存を再確認しています。");
    addEvent("STORAGE", "端末保存を再確認しています");
    recoverStorage().then((available) => {
      if (pendingMeasurementStart !== retry) return;
      pendingMeasurementStart = null;
      if (available) retry();
      else {
        showMeasurementFeedback("端末保存を利用できません。「端末保存を再確認」を試してください。");
        addEvent("ERROR", "端末保存を利用できません。保存を再確認してください");
      }
    });
    return false;
  }
  showMeasurementFeedback();
  return true;
}

function enableAutoMeasurement() {
  if (state.mode === "running" || !ensureMeasurementReady(enableAutoMeasurement)) return;
  if (state.mode === "armed" && state.autoMeasurementEnabled) return;
  state.autoMeasurementEnabled = true;
  armTimer();
  addEvent("AUTO", text.autoOn);
  render();
}

function disableAutoMeasurement() {
  if (state.mode === "armed") saveArmedDiagnostic(text.autoOff);
  state.autoMeasurementEnabled = false;
  if (state.mode === "armed") {
    state.measurementMode = "none";
    resetLiveSensorValues(true);
    state.samples = [];
    state.rawSamples = [];
    state.preStartSamples = [];
    setMode(state.sensorEnabled ? "sensor-on" : "idle", state.sensorEnabled ? text.sensorOn : text.idle);
  }
  addEvent("AUTO", text.autoOff);
  render();
}

function startManualMeasurement() {
  if (state.mode === "running" || !ensureMeasurementReady(startManualMeasurement)) return;
  state.autoMeasurementEnabled = false;
  const initialSpeedMs = hasFreshGps() ? state.gpsSpeedMs : 0;
  const detail = initialSpeedMs > 0.5
    ? `${text.manualStart} / GPS ${(initialSpeedMs * 3.6).toFixed(1)} km/h`
    : text.manualStart;
  startRun("manual", detail, nowMs(), initialSpeedMs);
}

function stopManualMeasurement() {
  stopRun(text.manualStop, nowMs(), "STOP", { method: "manual" });
}

function resetLiveSensorValues(preserveMotionFilter = false) {
  brakeStopPreview.reset();
  imuFirstStopPreview.reset();
  stopResumeGuard.reset();
  state.lastSampleAt = 0;
  state.imuFirstStopPreview = false;
  state.lastBrakeAt = 0;
  state.imuStopCandidateAt = 0;
  state.imuStopEstimateAt = 0;
  state.brakeLowDynamicsAt = 0;
  state.startCandidateAt = 0;
  state.strongStartCandidateAt = 0;
  state.startCandidateLastAt = 0;
  state.startCandidateVelocityMs = 0;
  state.startDecisionLatencyMs = 0;
  state.autoReadyCandidateAt = 0;
  state.autoStartReady = false;
  state.autoCreepCandidateAt = 0;
  state.autoStopCandidate = false;
  state.gpsResyncPending = false;
  state.gpsObservations = [];
  state.gpsStopEvidence = false;
  state.gpsStopObservationCount = 0;
  state.gpsStopDwellMs = 0;
  state.gpsStopDisplacementM = null;
  state.gpsStopLatch = null;
  state.gpsBurstQuietAt = null;
  state.lastSensorGapSec = 0;
  state.zeroSpeedCandidateAt = 0;
  state.timingLongG = null;
  state.timingLatG = null;
  state.speedMs = 0;
  state.longG = 0;
  state.latG = 0;
  state.yawRate = 0;
  state.rawGyroVector = [0, 0, 0];
  state.rollRate = 0;
  state.bankDeg = 0;
  state.gravityBankDeg = 0;
  state.bankObservationMode = "axis-unlocked";
  state.observedBankDeg = 0;
  resetAxisCandidate();
  state.longBias = 0;
  state.latBias = 0;
  state.yawBias = 0;
  state.confidence = 0;
  state.longGVariance = 0;
  state.latGVariance = 0;
  state.kalmanVariance = 0;
  state.gpsInnovationClipped = false;
  state.imuInnovationClipped = false;
  state.gravityErrorG = 0;
  state.turnConsistencyDeg = null;
  state.varianceSamples = [];
  if (!preserveMotionFilter) {
    state.filteredAcceleration = [0, 0, 0];
    state.timingAcceleration = [0, 0, 0];
    state.vibrationEnergy = 0;
    state.vibrationG = 0;
  }
  motionModel.reset();
}

function startGps() {
  if (!("geolocation" in navigator) || state.gpsWatchId !== null) return;
  state.gpsWatchId = navigator.geolocation.watchPosition(
    onGpsPosition,
    () => {
      state.gpsSpeedMs = null;
      state.gpsAccuracyM = null;
      state.gpsSource = "none";
      state.autoReadyPositions = [];
      render();
    },
    { enableHighAccuracy: true, maximumAge: 500, timeout: 12000 }
  );
}

function stopGps() {
  if (state.gpsWatchId !== null && "geolocation" in navigator) {
    navigator.geolocation.clearWatch(state.gpsWatchId);
  }
  state.gpsWatchId = null;
  state.autoReadyPositions = [];
  state.gpsSpeedMs = null;
  state.gpsAccuracyM = null;
  state.gpsSource = "none";
  state.gpsLatitude = null;
  state.gpsLongitude = null;
  state.gpsHeadingDeg = null;
  state.gpsLastPosition = null;
  state.gpsLastAt = 0;
  state.gpsReceivedAt = 0;
  state.gpsTimestampMs = null;
  state.gpsAgeMs = null;
  state.gpsFilterTimestampMs = null;
  state.gpsObservationSequence = 0;
  state.gpsObservations = [];
  state.gpsStopEvidence = false;
  state.gpsStopObservationCount = 0;
  state.gpsStopDwellMs = 0;
  state.gpsStopDisplacementM = null;
  state.gpsStopLatch = null;
  state.gpsInnovationClipped = false;
}

function hasFreshGps() {
  return Number.isFinite(state.gpsSpeedMs)
    && state.gpsReceivedAt > 0
    && nowMs() - state.gpsReceivedAt <= GPS_FRESH_MS
    && (state.gpsAgeMs === null || state.gpsAgeMs <= GPS_FRESH_MS);
}

function gpsReliability() {
  if (!hasFreshGps()) return "none";
  if (state.gpsSource === "sensor"
    && state.gpsAccuracyM <= 15
    && !state.gpsInnovationClipped) return "high";
  if (state.gpsAccuracyM <= 30 && !state.gpsInnovationClipped) return "medium";
  return "low";
}

function gpsReadyEvidence(t = nowMs()) {
  const empty = { confirmed: false, count: 0, dwellMs: 0, displacementM: null };
  if (!hasFreshGps() || state.gpsSpeedMs > GPS_READY_MAX_SPEED_MS) return empty;
  const recent = state.gpsObservations.filter((observation) =>
    t - observation.receivedAt <= GPS_STOP_HISTORY_MS);
  const lowSpeed = [];
  for (let index = recent.length - 1; index >= 0; index -= 1) {
    if (recent[index].speedMs > GPS_READY_MAX_SPEED_MS) break;
    lowSpeed.unshift(recent[index]);
  }
  if (lowSpeed.length < 2) return { ...empty, count: lowSpeed.length };
  const first = lowSpeed[0];
  const last = lowSpeed.at(-1);
  const dwellMs = Math.max(0, last.receivedAt - first.receivedAt);
  const displacementM = haversineMeters(first.latitude, first.longitude, last.latitude, last.longitude);
  const continuous = lowSpeed.every((observation, index) => index === 0
    || observation.receivedAt - lowSpeed[index - 1].receivedAt <= GPS_READY_MAX_OBSERVATION_GAP_MS);
  return {
    confirmed: dwellMs >= GPS_READY_EVIDENCE_MS
      && continuous
      && displacementM <= GPS_READY_MAX_DISPLACEMENT_M,
    count: lowSpeed.length,
    dwellMs,
    displacementM,
  };
}

function rememberAutoReadyPosition(coords, speedMs, timestamp, receivedWallMs) {
  if (state.mode !== "armed") return;
  const history = state.autoReadyPositions;
  const previous = history.at(-1);
  if (!Number.isFinite(timestamp) || (previous && timestamp <= previous.timestamp)) return;
  const ageMs = receivedWallMs - timestamp;
  if (ageMs < 0 || ageMs > GPS_FRESH_MS
    || !Number.isFinite(coords.accuracy) || coords.accuracy > GPS_READY_POSITION_MAX_ACCURACY_M
    || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)
    || (speedMs !== null && speedMs > GPS_READY_MAX_SPEED_MS)) {
    state.autoReadyPositions = [];
    return;
  }
  if (previous && (timestamp - previous.timestamp > GPS_READY_MAX_OBSERVATION_GAP_MS
    || state.gpsReceivedAt - previous.receivedAt > GPS_READY_MAX_OBSERVATION_GAP_MS)) history.length = 0;
  history.push({ timestamp, receivedAt: state.gpsReceivedAt, latitude: coords.latitude, longitude: coords.longitude });
  while (history.length && timestamp - history[0].timestamp > GPS_STOP_HISTORY_MS) history.shift();
  if (history.length > 12) history.shift();
}

function gpsReadyByPosition(t = nowMs()) {
  const positions = state.autoReadyPositions;
  const last = positions.at(-1);
  if (!last || last.timestamp !== state.gpsTimestampMs
    || t - last.receivedAt > GPS_FRESH_MS || Date.now() - last.timestamp > GPS_FRESH_MS) return false;
  const distance = (a, b) => haversineMeters(a.latitude, a.longitude, b.latitude, b.longitude);
  for (let i = positions.length - 2; i >= 0; i -= 1) {
    const fix = positions[i];
    if (positions.slice(i + 1).some((next) => distance(fix, next) > GPS_READY_POSITION_MAX_DISPLACEMENT_M)) break;
    if (positions.length - i < 3 || last.timestamp - fix.timestamp < GPS_READY_POSITION_DWELL_MS
      || last.receivedAt - fix.receivedAt < GPS_READY_POSITION_DWELL_MS) continue;
    const net = distance(fix, last);
    const path = positions.slice(i + 1).reduce((sum, p, index) => sum + distance(positions[i + index], p), 0);
    if (net >= GPS_READY_POSITION_DRIFT_M && net >= 0.85 * path) return false;
    return true;
  }
  return false;
}

function gpsCreepEvidence(t) {
  const samples = state.gpsObservations.slice(-3);
  if (samples.length < 3) return false;
  const [a, b, c] = samples;
  return samples.every(s => s.source === "sensor" && s.accuracy <= 15)
    && c.receivedAt === state.gpsReceivedAt
    && c.timestamp === state.gpsTimestampMs
    && t - c.receivedAt <= 1500
    && c.timestamp > 1_000_000_000_000
    && Date.now() - c.timestamp >= 0 && Date.now() - c.timestamp <= 1500
    && b.timestamp - a.timestamp >= 200 && b.timestamp - a.timestamp <= 1600
    && c.timestamp - b.timestamp >= 200 && c.timestamp - b.timestamp <= 1600
    && b.speedMs >= 0.15 && b.speedMs - a.speedMs >= 0.04
    && c.speedMs - b.speedMs >= 0.04 && c.speedMs - a.speedMs >= 0.25
    && c.speedMs < GPS_STOP_SPEED_MS;
}

function hasStopFixAfterResume() {
  if (stopResumeGuard.resumeAt === null) return true;
  const latest = state.gpsObservations.at(-1);
  return latest?.timestamp === state.gpsTimestampMs && latest.receivedAt === state.gpsReceivedAt
    && stopResumeGuard.allowsFix(latest.measuredAt);
}

function gpsBurstStopEvidence(t, recent) {
  const latest = recent.at(-1);
  const quietAt = state.gpsBurstQuietAt;
  if (!latest || latest.timestamp !== state.gpsTimestampMs || latest.receivedAt !== state.gpsReceivedAt
    || quietAt === null || t - quietAt < GPS_BURST_QUIET_HOLD_MS
    || state.lastBrakeAt <= state.startedAt || t - state.lastBrakeAt > BRAKE_STOP_CONTEXT_MS
    || !hasBrakeAfterResume() || !Number.isFinite(latest.measuredAt)
    || latest.measuredAt - quietAt < GPS_BURST_QUIET_HOLD_MS
    || t - latest.measuredAt > GPS_BURST_LATEST_FIX_MAX_AGE_MS) return null;

  const fixes = [];
  for (let i = recent.length - 1; i >= 0; i--) {
    const fix = recent[i];
    const next = fixes[0];
    if (fix.source !== "sensor" || fix.accuracy > 15 || fix.speedMs >= GPS_STRICT_STOP_SPEED_MS
      || !Number.isFinite(fix.measuredAt) || fix.measuredAt < state.startedAt || t - fix.measuredAt > GPS_STOP_HISTORY_MS
      || (next && (next.measuredAt <= fix.measuredAt
        || next.measuredAt - fix.measuredAt > GPS_STOP_MAX_OBSERVATION_GAP_MS))
      || haversineMeters(fix.latitude, fix.longitude, latest.latitude, latest.longitude)
        > GPS_STRICT_STOP_MAX_DISPLACEMENT_M) break;
    fixes.unshift(fix);
  }
  if (fixes.length < 3) return null;
  const first = fixes[0];
  const dwellMs = latest.measuredAt - first.measuredAt;
  if (dwellMs < GPS_STRICT_STOP_HOLD_MS || latest.receivedAt - first.receivedAt >= GPS_STRICT_STOP_HOLD_MS) return null;
  return {
    confirmed: true, method: "strict", basis: "gps-measurement-burst",
    onsetAt: Math.max(first.measuredAt, quietAt, t - GPS_BURST_MAX_BACKDATE_MS), count: fixes.length,
    dwellMs, displacementM: haversineMeters(first.latitude, first.longitude, latest.latitude, latest.longitude),
  };
}

function gpsStopEvidence(t = nowMs()) {
  const empty = { confirmed: false, method: "", onsetAt: 0, count: 0, dwellMs: 0, displacementM: null };
  if (!hasFreshGps() || state.gpsSpeedMs >= GPS_STOP_SPEED_MS
    || !hasStopFixAfterResume()) {
    state.gpsStopLatch = null;
    return empty;
  }

  const recent = state.gpsObservations.filter((observation) =>
    t - observation.receivedAt <= GPS_STOP_HISTORY_MS && stopResumeGuard.allowsFix(observation.measuredAt));
  const lowSpeed = [];
  for (let index = recent.length - 1; index >= 0; index -= 1) {
    if (recent[index].speedMs >= GPS_STOP_SPEED_MS) break;
    lowSpeed.unshift(recent[index]);
  }
  if (lowSpeed.length < 2) return { ...empty, count: lowSpeed.length };

  if (state.gpsStopLatch) {
    const displacementM = haversineMeters(
      state.gpsStopLatch.latitude,
      state.gpsStopLatch.longitude,
      state.gpsLatitude,
      state.gpsLongitude,
    );
    if (displacementM <= state.gpsStopLatch.maxDisplacementM) {
      return {
        confirmed: true,
        method: state.gpsStopLatch.method,
        onsetAt: state.gpsStopLatch.onsetAt,
        count: lowSpeed.length,
        dwellMs: Math.max(0, t - state.gpsStopLatch.onsetAt),
        displacementM,
      };
    }
    state.gpsStopLatch = null;
  }

  const first = lowSpeed[0];
  const last = lowSpeed.at(-1);
  const dwellMs = Math.max(0, last.receivedAt - first.receivedAt);
  const displacementM = haversineMeters(first.latitude, first.longitude, last.latitude, last.longitude);
  const continuousObservations = lowSpeed.every((observation, index) => index === 0
    || observation.receivedAt - lowSpeed[index - 1].receivedAt <= GPS_STOP_MAX_OBSERVATION_GAP_MS);
  const strictStop = dwellMs >= GPS_STRICT_STOP_HOLD_MS
    && continuousObservations
    && lowSpeed.every((observation) => observation.speedMs < GPS_STRICT_STOP_SPEED_MS)
    && displacementM <= GPS_STRICT_STOP_MAX_DISPLACEMENT_M;
  const meanSpeedMs = lowSpeed.reduce((sum, observation) => sum + observation.speedMs, 0)
    / lowSpeed.length;
  const positionDwell = dwellMs >= GPS_DWELL_HOLD_MS
    && continuousObservations
    && meanSpeedMs <= GPS_DWELL_MEAN_SPEED_MS
    && displacementM <= GPS_DWELL_MAX_DISPLACEMENT_M;
  if (!strictStop && !positionDwell) {
    const burst = gpsBurstStopEvidence(t, recent);
    if (burst) return burst;
  }
  if (strictStop || positionDwell) {
    state.gpsStopLatch = {
      onsetAt: first.receivedAt,
      latitude: first.latitude,
      longitude: first.longitude,
      maxDisplacementM: strictStop
        ? GPS_STRICT_STOP_MAX_DISPLACEMENT_M
        : GPS_DWELL_MAX_DISPLACEMENT_M,
      method: strictStop ? "strict" : "dwell",
    };
  }
  return {
    confirmed: strictStop || positionDwell,
    method: strictStop ? "strict" : (positionDwell ? "dwell" : ""),
    onsetAt: first.receivedAt,
    count: lowSpeed.length,
    dwellMs,
    displacementM,
  };
}

function gpsBrakeStopEvidence(t) {
  if (!hasFreshGps() || !state.forwardAxis || !state.brakeLowDynamicsAt || state.gpsBurstQuietAt === null
    || state.gpsSource !== "sensor" || state.gpsSpeedMs >= GPS_STRICT_STOP_SPEED_MS
    || Math.abs(state.timingLongG ?? state.longG) >= 0.055) return null;
  const quietSince = Math.max(state.brakeLowDynamicsAt, state.gpsBurstQuietAt);
  const observations = state.gpsObservations;
  const last = observations.at(-1);
  if (!last || last.timestamp !== state.gpsTimestampMs || last.receivedAt !== state.gpsReceivedAt
    || last.measuredAt === null || t - last.measuredAt > GPS_BURST_LATEST_FIX_MAX_AGE_MS) return null;
  const fits = (fix) => Number.isFinite(fix.measuredAt) && fix.measuredAt >= quietSince
    && stopResumeGuard.allowsFix(fix.measuredAt) && fix.source === "sensor"
    && fix.accuracy <= 10 && fix.speedMs < GPS_STRICT_STOP_SPEED_MS
    && haversineMeters(fix.latitude, fix.longitude, last.latitude, last.longitude) <= GPS_DWELL_MAX_DISPLACEMENT_M;
  if (!fits(last)) return null;
  for (let i = observations.length - 2; i >= 0; i -= 1) {
    const fix = observations[i];
    const elapsed = last.measuredAt - fix.measuredAt;
    if (elapsed > GPS_STOP_MAX_OBSERVATION_GAP_MS || !fits(fix)) break;
    if (elapsed < GPS_BRAKE_STOP_HOLD_MS || last.receivedAt - fix.receivedAt < GPS_BRAKE_STOP_HOLD_MS) continue;
    return { confirmed: true, method: "brake-strict", onsetAt: fix.measuredAt,
      count: observations.length - i, dwellMs: elapsed, basis: "gps-measurement",
      displacementM: haversineMeters(fix.latitude, fix.longitude, last.latitude, last.longitude) };
  }
  return null;
}

function onGpsPosition(position) {
  if (!state.sensorEnabled) return;
  const { coords, timestamp } = position;
  const accuracy = Number.isFinite(coords.accuracy) ? coords.accuracy : GPS_MAX_ACCURACY_M;
  let speedMs = Number.isFinite(coords.speed) && coords.speed >= 0 ? coords.speed : null;
  let derived = false;

  if (speedMs === null && state.gpsLastPosition && timestamp > state.gpsLastAt) {
    const dt = (timestamp - state.gpsLastAt) / 1000;
    const distance = haversineMeters(
      state.gpsLastPosition.latitude,
      state.gpsLastPosition.longitude,
      coords.latitude,
      coords.longitude
    );
    if (dt >= 0.3 && dt <= 5 && distance >= Math.max(2, accuracy * 0.5)) {
      speedMs = distance / dt;
      derived = true;
    }
  }

  state.gpsLastPosition = { latitude: coords.latitude, longitude: coords.longitude };
  state.gpsLastAt = timestamp;
  state.gpsReceivedAt = nowMs();
  state.gpsTimestampMs = Number.isFinite(timestamp) ? timestamp : null;
  const receivedWallMs = Date.now();
  state.gpsAgeMs = Number.isFinite(timestamp) && timestamp > 1_000_000_000_000
    ? Math.max(0, receivedWallMs - timestamp)
    : 0;
  state.gpsAccuracyM = accuracy;
  state.gpsLatitude = coords.latitude;
  state.gpsLongitude = coords.longitude;
  state.gpsHeadingDeg = Number.isFinite(coords.heading) ? coords.heading : null;
  rememberAutoReadyPosition(coords, speedMs, timestamp, receivedWallMs);

  if (speedMs === null || speedMs > GPS_MAX_SPEED_MS || accuracy > GPS_MAX_ACCURACY_M) {
    state.gpsSpeedMs = null;
    state.gpsSource = "none";
    render();
    return;
  }

  state.gpsSpeedMs = speedMs;
  state.gpsSource = derived ? "position" : "sensor";
  if (!Number.isFinite(state.gpsObservations.at(-1)?.timestamp)
    || timestamp > state.gpsObservations.at(-1).timestamp) {
    state.gpsObservations.push({
      receivedAt: state.gpsReceivedAt,
      measuredAt: timestamp > 1_000_000_000_000 && timestamp <= receivedWallMs
        ? state.gpsReceivedAt - state.gpsAgeMs : null,
      timestamp,
      speedMs,
      source: state.gpsSource,
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy,
    });
    state.gpsObservationSequence += 1;
  }
  state.gpsObservations = state.gpsObservations.filter((observation) =>
    state.gpsReceivedAt - observation.receivedAt <= GPS_STOP_HISTORY_MS);
  if (state.mode !== "running") {
    render();
    return;
  }
  const filterTimestamp = Number.isFinite(timestamp) ? timestamp : state.gpsReceivedAt;
  if (Number.isFinite(state.gpsFilterTimestampMs) && filterTimestamp <= state.gpsFilterTimestampMs) {
    render();
    return;
  }
  state.gpsFilterTimestampMs = filterTimestamp;
  if (state.gpsResyncPending && resyncSpeedFromGps("欠測後GPS再同期")) {
    render();
    return;
  }
  const estimate = motionModel.updateGpsSpeed(speedMs, accuracy, derived);
  state.speedMs = estimate.speedMs;
  state.kalmanVariance = estimate.covariance;
  state.gpsInnovationClipped = estimate.gpsInnovationClipped;
  render();
}

function render() {
  const runMs = state.currentRunId ? (state.stoppedAt || nowMs()) - state.startedAt : 0;
  elements.timer.textContent = formatTime(runMs);
  elements.longG.textContent = `${state.longG.toFixed(2)} g`;
  elements.latG.textContent = `${state.latG.toFixed(2)} g`;
  elements.speed.textContent = `${(state.speedMs * 3.6).toFixed(1)} km/h`;
  elements.bank.textContent = !state.sensorEnabled || !state.forwardAxis ? "—"
    : `${state.bankDeg > 0 ? "右 " : state.bankDeg < 0 ? "左 " : ""}${Math.abs(state.bankDeg).toFixed(0)}°`;
  elements.yaw.textContent = `${state.yawRate.toFixed(0)} deg/s`;
  elements.confidence.textContent = `${state.confidence}%`;
  elements.gVariance.textContent = `${state.longGVariance.toFixed(4)} / ${state.latGVariance.toFixed(4)}`;
  elements.vibrationG.textContent = `${state.vibrationG.toFixed(3)} g`;
  elements.kalmanVariance.textContent = state.kalmanVariance.toFixed(4);
  elements.gpsSpeed.textContent = state.mode === "running" && Number.isFinite(state.gpsSpeedMs)
    ? `${(state.gpsSpeedMs * 3.6).toFixed(1)} km/h`
    : "-- km/h";
  elements.gpsStatus.textContent = Number.isFinite(state.gpsAccuracyM)
    ? `精度 ${state.gpsAccuracyM.toFixed(0)} m`
    : text.gpsUnavailable;
  if (state.calibrationActive) {
    const remaining = Math.max(0, CALIBRATION_MS - (nowMs() - state.calibrationStartedAt));
    elements.calibrationStatus.textContent = `${(remaining / 1000).toFixed(1)} 秒`;
    elements.calibrationDetail.textContent = "アイドリングで車体を静止";
    elements.calibrationButton.textContent = "Calibrating";
    elements.calibrationButton.classList.add("primary");
  } else if (state.calibrationState === "complete") {
    elements.calibrationStatus.textContent = "車体学習済";
    elements.calibrationDetail.textContent = `発進 ${currentProfile().startG.toFixed(2)} g / 振動 ${state.calibrationQuality.vibrationRmsG.toFixed(3)} g`;
    elements.calibrationButton.textContent = "Recalibrate";
    elements.calibrationButton.classList.remove("primary");
  } else if (state.calibrationState === "failed") {
    elements.calibrationStatus.textContent = "失敗";
    elements.calibrationDetail.textContent = state.calibrationFailure;
    elements.calibrationButton.textContent = "Retry Calibration";
    elements.calibrationButton.classList.remove("primary");
  } else {
    elements.calibrationStatus.textContent = "未実行";
    elements.calibrationDetail.textContent = "Calibrationを押す";
    elements.calibrationButton.textContent = "Calibration";
    elements.calibrationButton.classList.remove("primary");
  }
  elements.autoOnButton.textContent = state.mode === "armed" ? "自動計測: 待機中" : "自動計測を待機";
  elements.autoOffButton.textContent = "待機解除";
  elements.manualOnButton.textContent = "手動開始";
  elements.manualOffButton.textContent = "計測停止";
  elements.calibrationButton.disabled = !state.sensorEnabled || state.mode === "running";
  elements.autoOnButton.disabled = state.mode === "running" || state.mode === "armed";
  elements.autoOffButton.disabled = state.mode !== "armed";
  elements.manualOnButton.disabled = state.mode === "running";
  elements.manualOffButton.disabled = state.mode !== "running";
  elements.clearButton.disabled = state.mode === "running";
  elements.storageRetryButton.disabled = state.storageCheckPending;
  elements.storageRetryButton.hidden = state.storageAvailable;
  elements.importJsonButton.disabled = state.mode === "running";
  renderPreflight();
  drawTrace();
}

function preflightSnapshot() {
  return {
    appVersion: APP_VERSION,
    sensorEnabled: state.sensorEnabled,
    calibrationCompleted: state.calibrationCompleted,
    gpsFresh: hasFreshGps(),
    gpsAccuracyM: Number.isFinite(state.gpsAccuracyM) ? round(state.gpsAccuracyM, 1) : null,
    gpsAgeMs: Number.isFinite(state.gpsAgeMs) ? Math.round(state.gpsAgeMs) : null,
    storageAvailable: state.storageAvailable,
    storagePersisted: state.storagePersisted,
    autoStartReady: state.autoStartReady,
  };
}

function setReadiness(element, status, label) {
  element.className = `readiness-item ${status}`;
  element.textContent = label;
}

function renderPreflight() {
  const snapshot = preflightSnapshot();
  const positionReady = state.mode === "armed" && !snapshot.gpsFresh && gpsReadyByPosition();
  setReadiness(elements.readyVersion, "ready", `アプリ: ${APP_VERSION}`);
  setReadiness(elements.readySensor, snapshot.sensorEnabled ? "ready" : "waiting",
    `センサー: ${snapshot.sensorEnabled ? "ON" : "OFF"}`);
  setReadiness(elements.readyCalibration, snapshot.calibrationCompleted ? "ready" : "waiting",
    `キャリブレーション: ${snapshot.calibrationCompleted ? "完了" : "未完了"}`);
  const gpsLabel = snapshot.gpsFresh
    ? `GPS: 有効 / 精度 ${snapshot.gpsAccuracyM?.toFixed(0) ?? "-"} m`
    : positionReady ? "GPS: 静止位置を確認（速度なし）"
      : `GPS: ${Number.isFinite(snapshot.gpsAgeMs) && snapshot.gpsAgeMs > GPS_FRESH_MS ? "時刻が古い"
        : state.autoReadyPositions.length ? "速度なし / 位置を確認中" : "待機中"}`;
  setReadiness(elements.readyGps, snapshot.gpsFresh || positionReady ? "ready" : "waiting", gpsLabel);
  const storageLabel = !snapshot.storageAvailable
    ? "端末保存: 利用不可"
    : (snapshot.storagePersisted ? "端末保存: 永続化" : "端末保存: 利用可");
  setReadiness(elements.readyStorage, snapshot.storageAvailable ? "ready" : "error", storageLabel);
  const timingReady = state.mode === "running" || (snapshot.autoStartReady && !state.autoCreepCandidateAt);
  const timingLabel = state.mode === "running"
    ? "自動計測: 計測中"
    : (state.mode === "armed"
      ? `自動計測: ${state.autoCreepCandidateAt ? text.creepPreparing
        : snapshot.autoStartReady ? "発進待ち完了" : !snapshot.gpsFresh
          ? (positionReady || state.autoReadyPositions.length ? "静止位置を確認中" : "GPS受信待ち")
          : state.gpsSpeedMs > GPS_READY_MAX_SPEED_MS ? "車体の停止待ち" : "静止GPS確認中"}`
      : "自動計測: 未待機");
  setReadiness(elements.readyTiming, timingReady ? "ready" : "waiting", timingLabel);

  const missing = [];
  if (!snapshot.sensorEnabled) missing.push("センサー");
  if (!snapshot.calibrationCompleted) missing.push("補正");
  if (!snapshot.gpsFresh && !positionReady) missing.push("GPS");
  if (!snapshot.storageAvailable) missing.push("保存");
  elements.preflightSummary.textContent = missing.length
    ? `準備待ち: ${missing.join(" / ")}`
    : (state.mode === "armed" ? timingLabel : "走行準備完了");
}

function drawTrace() {
  const { width, height } = elements.canvas;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = "#263035";
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i += 1) {
    const y = (height / 5) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  drawLine("longG", "#42d392", 0.6);
  drawLine("latG", "#69d2e7", 0.6);
  drawLine("variance", "#f0ba4a", 0.08);
}

function drawLine(key, color, scale) {
  if (state.samples.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  state.samples.forEach((sample, index) => {
    const x = (index / Math.max(1, state.samples.length - 1)) * elements.canvas.width;
    const y = elements.canvas.height / 2 - (sample[key] / scale) * (elements.canvas.height / 2 - 24);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function currentProfile() {
  const base = sensitivityProfiles[state.sensitivity] || sensitivityProfiles.normal;
  if (!state.bikeProfile) {
    return { ...base, stationaryG: 0.05, stationaryYawRate: 4 };
  }
  const sensitivityScale = base.startG / sensitivityProfiles.normal.startG;
  return {
    ...base,
    startG: clamp(state.bikeProfile.startGNormal * sensitivityScale, 0.08, 0.3),
    deadbandG: Math.max(base.deadbandG, state.bikeProfile.deadbandG),
    stationaryG: state.bikeProfile.stationaryG,
    stationaryYawRate: state.bikeProfile.stationaryYawRate,
    timingNoiseP95G: state.bikeProfile.timingNoiseP95G,
  };
}

function gentleStartThreshold(profile = currentProfile()) {
  return Math.min(profile.startG, Math.max(
    GENTLE_START_MIN_G,
    profile.stationaryG + 0.04,
    profile.startG * GENTLE_START_RATIO,
  ));
}

function applyDeadband(value, deadband) {
  if (!Number.isFinite(value)) return 0;
  return Math.abs(value) < deadband ? 0 : value;
}

function lowPassVector(previous, acceleration, dt, tau) {
  const alpha = 1 - Math.exp(-dt / tau);
  return previous.map((value, index) =>
    value + alpha * (acceleration[index] - value)
  );
}

function filterEngineVibration(acceleration, dt) {
  state.filteredAcceleration = lowPassVector(state.filteredAcceleration, acceleration, dt, MOTION_LOW_PASS_TAU_SEC);
  const residual = acceleration.map((value, index) => value - state.filteredAcceleration[index]);
  const residualEnergy = dotVector(residual, residual);
  const vibrationAlpha = 1 - Math.exp(-dt / VIBRATION_LEVEL_TAU_SEC);
  state.vibrationEnergy += vibrationAlpha * (residualEnergy - state.vibrationEnergy);
  state.vibrationG = Math.sqrt(Math.max(0, state.vibrationEnergy));
  return state.filteredAcceleration.slice();
}

function updateVariance(longG, latG) {
  state.varianceSamples.push({ longG, latG });
  if (state.varianceSamples.length > VARIANCE_WINDOW) state.varianceSamples.shift();
  state.longGVariance = rollingVariance(state.varianceSamples.map((sample) => sample.longG));
  state.latGVariance = rollingVariance(state.varianceSamples.map((sample) => sample.latG));
}

function rollingVariance(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / (values.length - 1);
}

function percentile(values, ratio) {
  if (!values.length) return 0;
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1))];
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dotVector(a, b) {
  return a.reduce((sum, value, index) => sum + value * b[index], 0);
}

function crossVector(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vectorLength(vector) {
  return Math.sqrt(dotVector(vector, vector));
}

function normalizeVector(vector, fallback) {
  const length = vectorLength(vector);
  if (!Number.isFinite(length) || length < 1e-6) return fallback.slice();
  return vector.map((value) => value / length);
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function identity(size, value = 1) {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => (row === col ? value : 0))
  );
}

function diag(values) {
  return Array.from({ length: values.length }, (_, row) =>
    Array.from({ length: values.length }, (_, col) => (row === col ? values[row] : 0))
  );
}

function transpose(matrix) {
  return matrix[0].map((_, col) => matrix.map((row) => row[col]));
}

function add(a, b) {
  return a.map((row, rowIndex) => row.map((value, colIndex) => value + b[rowIndex][colIndex]));
}

function mul(a, b) {
  return a.map((row) =>
    b[0].map((_, colIndex) =>
      row.reduce((sum, value, innerIndex) => sum + value * b[innerIndex][colIndex], 0)
    )
  );
}

function renderEvents() {
  elements.eventLog.innerHTML = state.events
    .map((event) => `<li><strong>${event.type} ${formatTime(event.timeMs)}</strong><small>${event.detail} / ${event.speedKmh.toFixed(1)} km/h / ${event.bankDeg.toFixed(0)} deg</small></li>`)
    .join("");
}

function exportCsv() {
  const run = buildCurrentRun();
  downloadText(runToCsv(run), `gym-ana-${run.id || "current"}.csv`, "text/csv;charset=utf-8");
}

function makeRunId() {
  return new Date().toISOString().replace(/[:.]/g, "-");
}

function round(value, digits) {
  const base = 10 ** digits;
  return Math.round(value * base) / base;
}

function openDb() {
  if (!("indexedDB" in window)) return Promise.reject(new Error("indexedDB unavailable"));
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(RUN_STORE)) {
        const store = db.createObjectStore(RUN_STORE, { keyPath: "id" });
        store.createIndex("startedAtIso", "startedAtIso");
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
    request.onblocked = () => {
      dbPromise = null;
      reject(new Error("indexedDB open blocked"));
    };
  });
  return dbPromise;
}

function resetDbConnection() {
  const previous = dbPromise;
  dbPromise = null;
  previous?.then((db) => db.close()).catch(() => {});
}

function runDbOperation(operation, retry = true) {
  return openDb().then(operation).catch((error) => {
    if (!retry) throw error;
    resetDbConnection();
    return openDb().then(operation);
  });
}

function dbPut(storeName, value) {
  return runDbOperation((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function dbPutMany(storeName, values) {
  if (!values.length) return Promise.resolve();
  return runDbOperation((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    values.forEach((value) => store.put(value));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("import transaction aborted"));
  }));
}

function dbGetAll(storeName) {
  return runDbOperation((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

function dbDeleteMany(storeName, ids) {
  return runDbOperation((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    ids.forEach((id) => store.delete(id));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

function buildCurrentRun() {
  const currentAt = nowMs();
  const endedAt = state.currentRunId ? (state.stoppedAt || currentAt) : currentAt;
  const durationMs = Math.round(state.currentRunId ? endedAt - state.startedAt : 0);
  const endedAtEpochMs = Date.now() - Math.max(0, currentAt - endedAt);
  return buildRun({
    id: state.currentRunId || makeRunId(),
    startedAtIso: state.currentRunId ? new Date(endedAtEpochMs - durationMs).toISOString() : new Date().toISOString(),
    endedAtIso: new Date(endedAtEpochMs).toISOString(),
    durationMs,
    calibration: {
      deviceOffsetX: round(state.deviceOffsetX, 5),
      deviceOffsetY: round(state.deviceOffsetY, 5),
      deviceOffsetZ: round(state.deviceOffsetZ, 5),
      yawOffset: round(state.yawOffset, 3),
      gyroOffsetVector: state.gyroOffsetVector.map((value) => round(value, 4)),
      forwardAxis: state.forwardAxis || "auto",
      forwardSign: state.forwardSign,
      gravityVector: state.gravityVector.map((value) => round(value, 5)),
      forwardVector: state.forwardVector?.map((value) => round(value, 5)) || null,
      lateralVector: state.lateralVector?.map((value) => round(value, 5)) || null,
      quality: state.calibrationQuality,
      bikeProfile: state.bikeProfile,
    },
    appVersion: APP_VERSION,
    schemaVersion: LOG_SCHEMA_VERSION,
    diagnostics: {
      preStartBufferMs: PRESTART_BUFFER_MS,
      sensitivity: state.sensitivity,
      startThresholdG: round(currentProfile().startG, 4),
      gentleStartThresholdG: round(gentleStartThreshold(), 4),
      startDecisionLatencyMs: state.startDecisionLatencyMs,
      stopEvidenceOnsetTimeMs: state.stopEvidenceOnsetAt
        ? Math.round(state.stopEvidenceOnsetAt - state.startedAt)
        : null,
      stopConfirmedTimeMs: state.stopConfirmedAt
        ? Math.round(state.stopConfirmedAt - state.startedAt)
        : null,
      stopDecisionLatencyMs: state.stopDecisionLatencyMs,
      stopDetectionMethod: state.stopDetectionMethod,
      stopImuEvidenceOnsetTimeMs: state.stopImuEvidenceOnsetAt
        ? Math.round(state.stopImuEvidenceOnsetAt - state.startedAt)
        : null,
      stopTimingAdjustmentMs: state.stopTimingAdjustmentMs,
      stopBrakeContextMs: state.stopBrakeContextMs,
      stopGpsReliability: state.stopGpsReliability,
      stopGpsSpeedKmh: state.stopGpsSpeedKmh,
      stopGpsAccuracyM: state.stopGpsAccuracyM,
      stationaryThresholdG: round(currentProfile().stationaryG, 4),
      stationaryYawRateDps: round(currentProfile().stationaryYawRate, 2),
      preflight: preflightSnapshot(),
    },
    events: state.events.slice().reverse(),
    samples: state.rawSamples.slice(),
  });
}

function assessRunQuality(run) {
  const samples = run.samples || [];
  const events = run.events || [];
  const startEvent = events.find((event) => event.type === "START");
  const autoStart = String(startEvent?.detail || "").includes(text.startDetail);
  const manualStart = String(startEvent?.detail || "").includes(text.manualStart);
  const startGpsSample = samples.reduce((nearest, sample) => {
    if (!Number.isFinite(sample.timeMs) || !Number.isFinite(sample.gpsSpeedKmh)) return nearest;
    return !nearest || Math.abs(sample.timeMs) < Math.abs(nearest.timeMs) ? sample : nearest;
  }, null);
  const inferredDecisionLatencyMs = samples
    .filter((sample) => sample.phase === "prestart" && Number.isFinite(sample.timeMs) && sample.timeMs >= 0)
    .reduce((maximum, sample) => Math.max(maximum, sample.timeMs), 0);
  const measurementSamples = samples.filter((sample) =>
    sample.phase === "running" || (!sample.phase && Number(sample.timeMs) >= 0));
  const intervals = measurementSamples
    .map((sample) => sample.sensorIntervalMs)
    .filter((value) => Number.isFinite(value) && value > 0 && value < 1000);
  const gpsSamples = measurementSamples.filter((sample) =>
    sample.gpsFresh === true || (sample.gpsFresh === undefined && Number.isFinite(sample.gpsSpeedKmh)));
  const gpsAccuracy = measurementSamples
    .map((sample) => sample.gpsAccuracyM)
    .filter((value) => Number.isFinite(value) && value >= 0);
  const gpsObservationKeys = new Set(measurementSamples.map((sample) => {
    if (Number.isFinite(sample.gpsObservationSequence) && sample.gpsObservationSequence > 0) {
      return `s:${sample.gpsObservationSequence}`;
    }
    return Number.isFinite(sample.gpsTimestampMs) ? `t:${sample.gpsTimestampMs}` : null;
  }).filter(Boolean));
  const ratio = (count) => measurementSamples.length ? count / measurementSamples.length : 0;
  const metrics = {
    sampleCount: measurementSamples.length,
    observedSampleRateHz: intervals.length ? round(1000 / percentile(intervals, 0.5), 1) : null,
    sensorIntervalP95Ms: intervals.length ? round(percentile(intervals, 0.95), 1) : null,
    sensorGapCount: events.filter((event) => event.type === "GAP").length,
    gpsFreshRatio: round(ratio(gpsSamples.length), 3),
    gpsObservationCount: gpsObservationKeys.size,
    gpsAccuracyP95M: gpsAccuracy.length ? round(percentile(gpsAccuracy, 0.95), 1) : null,
    gpsInnovationClippedRatio: round(ratio(measurementSamples
      .filter((sample) => sample.gpsInnovationClipped).length), 3),
    imuInnovationClippedRatio: round(ratio(measurementSamples
      .filter((sample) => sample.imuInnovationClipped).length), 3),
    startGpsSpeedKmh: Number.isFinite(startEvent?.gpsSpeedKmh)
      ? round(startEvent.gpsSpeedKmh, 3)
      : (startGpsSample ? round(startGpsSample.gpsSpeedKmh, 3) : null),
    startDetectionMode: autoStart
      ? (String(startEvent.detail).includes("緩発進") ? "gentle" : "strong")
      : (manualStart ? "manual" : null),
    startDecisionLatencyMs: Number.isFinite(run.diagnostics?.startDecisionLatencyMs)
      ? run.diagnostics.startDecisionLatencyMs
      : inferredDecisionLatencyMs,
    stopEvidenceOnsetTimeMs: run.diagnostics?.stopEvidenceOnsetTimeMs ?? null,
    stopConfirmedTimeMs: run.diagnostics?.stopConfirmedTimeMs ?? null,
    stopDecisionLatencyMs: run.diagnostics?.stopDecisionLatencyMs ?? null,
    stopDetectionMethod: run.diagnostics?.stopDetectionMethod || null,
    stopImuEvidenceOnsetTimeMs: run.diagnostics?.stopImuEvidenceOnsetTimeMs ?? null,
    stopTimingAdjustmentMs: run.diagnostics?.stopTimingAdjustmentMs ?? null,
    stopBrakeContextMs: run.diagnostics?.stopBrakeContextMs ?? null,
    stopGpsReliability: run.diagnostics?.stopGpsReliability || null,
    stopGpsSpeedKmh: run.diagnostics?.stopGpsSpeedKmh ?? null,
    stopGpsAccuracyM: run.diagnostics?.stopGpsAccuracyM ?? null,
    postStopCaptureStatus: run.diagnostics?.postStopCaptureStatus || null,
    postStopFinalizedBy: run.diagnostics?.postStopFinalizedBy || null,
  };

  if (run.diagnostics?.noStartAttempt) {
    return { status: "diagnostic", score: null, reasons: ["NO_START_DIAGNOSTIC"], metrics };
  }

  let score = 100;
  let invalid = false;
  const reasons = [];
  const penalize = (reason, points, fatal = false) => {
    if (!reasons.includes(reason)) reasons.push(reason);
    score -= points;
    invalid ||= fatal;
  };

  if (measurementSamples.length < 30) penalize("TOO_FEW_SAMPLES", 60, true);
  if (!Number.isFinite(run.durationMs) || run.durationMs < 500) penalize("RUN_TOO_SHORT", 50, true);
  if (run.calibration?.quality?.passed === false) penalize("CALIBRATION_FAILED", 60, true);
  else if (run.calibration?.quality?.passed !== true) penalize("CALIBRATION_UNKNOWN", 10);
  if (events.some((event) => event.type === "INTERRUPT")) penalize("RUN_INTERRUPTED", 30);
  if (events.some((event) => event.type === "START")
    && !events.some((event) => event.type === "STOP" || event.type === "INTERRUPT")) {
    penalize("RUN_NOT_FINALIZED", 30);
  }
  if (!Number.isFinite(metrics.observedSampleRateHz)) penalize("SAMPLE_RATE_UNKNOWN", 25);
  else if (metrics.observedSampleRateHz < 15) penalize("SAMPLE_RATE_CRITICAL", 50, true);
  else if (metrics.observedSampleRateHz < 30) penalize("SAMPLE_RATE_LOW", 20);
  if (metrics.sensorIntervalP95Ms > 100) penalize("SENSOR_INTERVAL_UNSTABLE", 30);
  else if (metrics.sensorIntervalP95Ms > 50) penalize("SENSOR_INTERVAL_SLOW", 15);
  if (metrics.sensorGapCount > 0) penalize("SENSOR_GAP", Math.min(40, 20 * metrics.sensorGapCount));
  if (metrics.gpsFreshRatio < 0.2) penalize("GPS_COVERAGE_CRITICAL", 40);
  else if (metrics.gpsFreshRatio < 0.5) penalize("GPS_COVERAGE_LOW", 20);
  if (metrics.gpsObservationCount < 3) penalize("GPS_OBSERVATIONS_LOW", 15);
  if (!Number.isFinite(metrics.gpsAccuracyP95M)) penalize("GPS_ACCURACY_UNKNOWN", 10);
  else if (metrics.gpsAccuracyP95M > 50) penalize("GPS_ACCURACY_CRITICAL", 30);
  else if (metrics.gpsAccuracyP95M > 30) penalize("GPS_ACCURACY_LOW", 15);
  if (metrics.imuInnovationClippedRatio > 0.3) penalize("IMU_OUTLIERS_HIGH", 25);
  else if (metrics.imuInnovationClippedRatio > 0.1) penalize("IMU_OUTLIERS", 10);
  if (metrics.gpsInnovationClippedRatio > 0.3) penalize("GPS_OUTLIERS_HIGH", 20);
  else if (metrics.gpsInnovationClippedRatio > 0.1) penalize("GPS_OUTLIERS", 10);
  if (autoStart && metrics.startGpsSpeedKmh > 2) penalize("AUTO_START_GPS_MOVING", 25);

  score = clamp(Math.round(score), 0, 100);
  const status = invalid || score < 50 ? "invalid" : (score < 80 ? "review" : "good");
  return { status, score, reasons, metrics };
}

function buildRun(run) {
  const samples = run.samples || [];
  const rideSamples = samples.filter((sample) => sample.phase !== "poststop");
  const events = run.events || [];
  const sampleIntervals = rideSamples
    .map((sample) => sample.sensorIntervalMs)
    .filter((value) => Number.isFinite(value) && value > 0 && value < 1000);
  const medianIntervalMs = sampleIntervals.length ? percentile(sampleIntervals, 0.5) : null;
  const maxByAbs = (key) => rideSamples.reduce((max, sample) => Math.max(max, Math.abs(sample[key] || 0)), 0);
  const normalizedRun = {
    id: run.id,
    startedAtIso: run.startedAtIso,
    endedAtIso: run.endedAtIso,
    durationMs: run.durationMs,
    appVersion: run.appVersion || "legacy",
    schemaVersion: run.schemaVersion || 1,
    calibration: run.calibration || null,
    diagnostics: {
      ...(run.diagnostics || {}),
      preStartSampleCount: samples.filter((sample) => sample.phase === "prestart").length,
      observedSampleRateHz: medianIntervalMs ? round(1000 / medianIntervalMs, 1) : null,
    },
    summary: {
      status: run.diagnostics?.noStartAttempt
        ? "no-start"
        : (events.some((event) => event.type === "INTERRUPT") ? "interrupted" : "complete"),
      maxSpeedKmh: round(rideSamples.reduce((max, sample) => Math.max(max, sample.speedKmh || 0), 0), 2),
      maxGpsSpeedKmh: round(rideSamples.reduce((max, sample) => Math.max(max, sample.gpsSpeedKmh || 0), 0), 2),
      gpsSampleCount: rideSamples.filter((sample) => Number.isFinite(sample.gpsSpeedKmh)).length,
      maxLongG: round(rideSamples.reduce((max, sample) => Math.max(max, sample.longG || 0), 0), 3),
      minLongG: round(rideSamples.reduce((min, sample) => Math.min(min, sample.longG || 0), 0), 3),
      maxLatGAbs: round(maxByAbs("latG"), 3),
      maxBankDegAbs: round(maxByAbs("bankDeg"), 1),
      maxYawRateAbs: round(maxByAbs("yawRate"), 1),
      maxVibrationG: round(rideSamples.reduce((max, sample) => Math.max(max, sample.vibrationG || 0), 0), 4),
      imuInnovationClippedCount: rideSamples.filter((sample) => sample.imuInnovationClipped).length,
      coordinatedTurnSampleCount: rideSamples.filter((sample) => Number.isFinite(sample.turnConsistencyDeg)).length,
      coordinatedTurnErrorP95Deg: round(percentile(rideSamples
        .map((sample) => sample.turnConsistencyDeg)
        .filter(Number.isFinite), 0.95), 2),
      sensorGapCount: events.filter((event) => event.type === "GAP").length,
      sampleCount: rideSamples.length,
      postStopSampleCount: samples.length - rideSamples.length,
      totalSampleCount: samples.length,
      eventCount: events.length,
    },
    events,
    samples,
  };
  const quality = assessRunQuality(normalizedRun);
  normalizedRun.quality = quality;
  normalizedRun.summary.dataQualityStatus = quality.status;
  normalizedRun.summary.dataQualityScore = quality.score;
  return normalizedRun;
}

function queueRunSave(run) {
  runSaveQueue = runSaveQueue
    .catch(() => {})
    .then(() => dbPut(RUN_STORE, run));
  return runSaveQueue;
}

function checkpointCurrentRun() {
  if (state.mode !== "running" || !state.currentRunId || !state.rawSamples.length) return Promise.resolve();
  return queueRunSave(buildCurrentRun()).catch(() => {
    state.storageAvailable = false;
    setStorageStatus(text.storageUnavailable);
    render();
  });
}

function saveCurrentRun(capturePostStop = false) {
  addEvent("SAVE", text.saved);
  let run = buildCurrentRun();
  if (!run.samples.length && !run.events.length) return;
  if (capturePostStop) {
    const capture = {
      run,
      runStartedAt: state.startedAt,
      captureUntilAt: nowMs() + POST_STOP_CAPTURE_MS,
      postStopSampleCount: 0,
      finalizeTimerId: null,
    };
    capture.finalizeTimerId = setTimeout(
      () => finalizePostStopCaptures(nowMs(), false, "timer"),
      POST_STOP_CAPTURE_MS + POST_STOP_FINALIZE_GRACE_MS,
    );
    capture.finalizeTimerId?.unref?.();
    state.postStopCaptures.push(capture);
    run = postStopRun(capture, "pending", "pending");
  }
  queueRunSave(run)
    .then(() => {
      return loadRuns();
    })
    .catch(() => {
      state.storageAvailable = false;
      addEvent("SAVE", text.storageUnavailable);
      setStorageStatus(text.storageUnavailable);
      render();
    });
}

function saveArmedDiagnostic(reason) {
  if (!state.preStartSamples.length) return;
  const endedAt = nowMs();
  const entries = state.preStartSamples.filter((entry) => entry.t >= endedAt - PRESTART_BUFFER_MS);
  const buffered = entries.map((entry) => ({ ...entry.sample, timeMs: Math.round(entry.t - endedAt) }));
  if (buffered.length < 30) return;
  const profile = currentProfile();
  const run = buildRun({
    id: makeRunId(),
    startedAtIso: new Date(Date.now() - (endedAt - entries[0].t)).toISOString(),
    endedAtIso: new Date().toISOString(),
    durationMs: 0,
    appVersion: APP_VERSION,
    schemaVersion: LOG_SCHEMA_VERSION,
    calibration: {
      gravityVector: state.gravityVector.map((value) => round(value, 5)),
      bikeProfile: state.bikeProfile,
    },
    diagnostics: {
      noStartAttempt: true,
      reason,
      preStartBufferMs: PRESTART_BUFFER_MS,
      sensitivity: state.sensitivity,
      startThresholdG: round(profile.startG, 4),
      gentleStartThresholdG: round(gentleStartThreshold(profile), 4),
      stationaryThresholdG: round(profile.stationaryG, 4),
      stationaryYawRateDps: round(profile.stationaryYawRate, 2),
      preflight: preflightSnapshot(),
    },
    events: [{
      timeMs: 0,
      type: "NO_START",
      detail: reason,
      longG: round(state.longG, 3),
      latG: round(state.latG, 3),
      speedKmh: 0,
      bankDeg: round(state.bankDeg, 1),
      yawRate: round(state.yawRate, 1),
      vibrationG: round(state.vibrationG, 4),
    }],
    samples: buffered,
  });
  queueRunSave(run).then(loadRuns).catch(() => {
    state.storageAvailable = false;
    setStorageStatus(text.storageUnavailable);
    render();
  });
}

function handleAppBackground(event) {
  if (event?.type !== "pagehide" && document.visibilityState && document.visibilityState !== "hidden") return;
  pendingMeasurementStart = null;
  if (state.calibrationActive) {
    failCalibration("画面切替で補正を中断しました");
  }
  finalizePostStopCaptures(nowMs(), true, event?.type === "pagehide" ? "pagehide" : "background");
  if (state.mode === "running") {
    stopRun(text.backgroundStop, nowMs(), "INTERRUPT", { method: "background" });
    return;
  }
  if (state.mode === "armed") {
    saveArmedDiagnostic(text.backgroundArmCancelled);
    state.autoMeasurementEnabled = false;
    state.measurementMode = "none";
    state.autoStartReady = false;
    state.autoReadyCandidateAt = 0;
    state.startCandidateAt = 0;
    state.strongStartCandidateAt = 0;
    state.preStartSamples = [];
    setMode(state.sensorEnabled ? "sensor-on" : "idle", text.backgroundArmCancelled);
    addEvent("AUTO", text.backgroundArmCancelled);
    render();
  }
}

function loadRuns() {
  return dbGetAll(RUN_STORE)
    .then((runs) => {
      state.storageAvailable = true;
      state.savedRuns = runs.map(buildRun).sort((a, b) => b.startedAtIso.localeCompare(a.startedAtIso));
      const existingIds = new Set(state.savedRuns.map((run) => run.id));
      state.selectedRunIds = new Set([...state.selectedRunIds].filter((id) => existingIds.has(id)));
      setStorageStatus(`${text.storageReady} / ${state.savedRuns.length} runs`);
      refreshStorageEstimate();
      renderHistory();
      render();
    })
    .catch(() => {
      state.storageAvailable = false;
      setStorageStatus(text.storageUnavailable);
      renderHistory();
      render();
    });
}

function recoverStorage() {
  if (storageRecoveryPromise) return storageRecoveryPromise;
  state.storageCheckPending = true;
  resetDbConnection();
  setStorageStatus("端末保存を再確認中");
  render();
  storageRecoveryPromise = loadRuns()
    .then(() => state.storageAvailable)
    .finally(() => {
      storageRecoveryPromise = null;
      state.storageCheckPending = false;
      render();
    });
  return storageRecoveryPromise;
}

function setStorageStatus(message) {
  const capacity = Number.isFinite(state.storageUsageBytes) && Number.isFinite(state.storageQuotaBytes)
    ? ` / ${formatBytes(state.storageUsageBytes)} / ${formatBytes(state.storageQuotaBytes)}`
    : "";
  elements.storageStatus.textContent = `${message}${capacity}`;
}

async function refreshStorageEstimate() {
  if (!navigator.storage?.estimate) return;
  try {
    const estimate = await navigator.storage.estimate();
    state.storageUsageBytes = Number.isFinite(estimate.usage) ? estimate.usage : null;
    state.storageQuotaBytes = Number.isFinite(estimate.quota) ? estimate.quota : null;
    if (state.storageAvailable) {
      setStorageStatus(`${text.storageReady} / ${state.savedRuns.length} runs`);
    }
  } catch {
    state.storageUsageBytes = null;
    state.storageQuotaBytes = null;
  }
}

function renderHistory() {
  if (!state.savedRuns.length) {
    elements.historyList.innerHTML = `<div class="history-card"><small>No saved runs yet</small></div>`;
    syncHistorySelectionControls();
    return;
  }
  elements.historyList.innerHTML = state.savedRuns
    .map((run) => {
      const date = new Date(run.startedAtIso).toLocaleString();
      const runStatus = run.summary?.status === "interrupted"
        ? "中断"
        : (run.summary?.status === "no-start" ? "未発進診断" : "完了");
      const quality = run.quality || assessRunQuality(run);
      const qualityLabel = quality.status === "good"
        ? "品質良好"
        : (quality.status === "review"
          ? "要確認"
          : (quality.status === "invalid" ? "解析不可" : "診断"));
      const qualityScore = Number.isFinite(quality.score) ? ` ${quality.score}点` : "";
      const startModeLabel = quality.metrics?.startDetectionMode === "gentle"
        ? "緩発進"
        : (quality.metrics?.startDetectionMode === "strong"
          ? "強発進"
          : (quality.metrics?.startDetectionMode === "manual" ? "手動" : ""));
      const startAudit = startModeLabel
        ? ` / START ${startModeLabel}${Number.isFinite(quality.metrics?.startDecisionLatencyMs)
          ? ` ${Math.round(quality.metrics.startDecisionLatencyMs)} ms`
          : ""}${Number.isFinite(quality.metrics?.startGpsSpeedKmh)
          ? ` GPS ${quality.metrics.startGpsSpeedKmh.toFixed(1)} km/h`
          : ""}`
        : "";
      const stopMethodLabels = {
        "gps-strict": "GPS厳格",
        "gps-dwell": "GPS滞留",
        "gps-strict+imu-brake": "GPS厳格+減速IMU",
        "gps-dwell+imu-brake": "GPS滞留+減速IMU",
        "gps-strict+imu-prediction": "GPS厳格+IMU停止予測",
        "gps-dwell+imu-prediction": "GPS滞留+IMU停止予測",
        "imu-fallback": "IMU",
        manual: "手動",
        "sensor-off": "Sensor OFF",
        background: "画面中断",
      };
      const gpsReliabilityLabels = { high: "高", medium: "中", low: "低", none: "なし" };
      const stopMethodLabel = stopMethodLabels[quality.metrics?.stopDetectionMethod] || "";
      const stopAudit = stopMethodLabel
        ? ` / STOP ${stopMethodLabel}${Number.isFinite(quality.metrics?.stopDecisionLatencyMs)
          ? ` ${Math.round(quality.metrics.stopDecisionLatencyMs)} ms`
          : ""}${Number.isFinite(quality.metrics?.stopTimingAdjustmentMs)
            && quality.metrics.stopTimingAdjustmentMs !== 0
          ? ` 補正 ${Math.round(quality.metrics.stopTimingAdjustmentMs)} ms`
          : ""}${quality.metrics?.stopGpsReliability
          ? ` GPS信頼 ${gpsReliabilityLabels[quality.metrics.stopGpsReliability] || quality.metrics.stopGpsReliability}`
          : ""}`
        : "";
      return `<article class="history-card">
        <label class="run-selector" aria-label="${escapeHtml(date)} を選択">
          <input type="checkbox" data-select-run="${escapeHtml(run.id)}"${state.selectedRunIds.has(run.id) ? " checked" : ""}>
        </label>
        <div>
          <strong>${formatTime(run.durationMs)} <span class="data-quality ${quality.status}" title="${escapeHtml(quality.reasons.join(", "))}">${qualityLabel}${qualityScore}</span></strong>
          <small>${escapeHtml(date)} / ${runStatus}${startAudit}${stopAudit} / max ${run.summary.maxSpeedKmh.toFixed(1)} km/h / ${run.summary.sampleCount} samples</small>
        </div>
        <div class="history-actions">
          <button type="button" data-action="csv" data-run="${escapeHtml(run.id)}">CSV</button>
          <button type="button" data-action="json" data-run="${escapeHtml(run.id)}">JSON</button>
        </div>
        ${run.summary?.status === "no-start" ? "" : `<details class="bank-review" data-bank-run="${escapeHtml(run.id)}">
          <summary>推定バンク角</summary>
          <div class="bank-review-body"></div>
        </details>`}
      </article>`;
    })
    .join("");
  syncHistorySelectionControls();
}

function buildBankReview(run) {
  const duration = run.durationMs;
  if (!Number.isFinite(duration) || duration <= 0) return null;
  let left = 0, right = 0, segment = 0, previous = null;
  const buckets = new Map();
  for (const sample of run.samples || []) {
    const { timeMs, bankDeg, phase } = sample;
    if (phase === "prestart" || phase === "poststop" || !Number.isFinite(timeMs)
      || timeMs < 0 || timeMs > duration) continue;
    if (sample.forwardAxisLocked !== true || !Number.isFinite(bankDeg)) {
      previous = null;
      continue;
    }
    if (previous === null || timeMs <= previous || timeMs - previous > SENSOR_GAP_SEC * 1000) segment++;
    previous = timeMs;
    left = Math.max(left, -bankDeg);
    right = Math.max(right, bankDeg);
    const bin = Math.floor(timeMs / duration * 240);
    const point = { timeMs, bankDeg, segment };
    const bucket = buckets.get(bin);
    if (!bucket) buckets.set(bin, { min: point, max: point });
    else {
      if (bankDeg < bucket.min.bankDeg) bucket.min = point;
      if (bankDeg > bucket.max.bankDeg) bucket.max = point;
    }
  }
  if (!buckets.size) return null;
  const scale = Math.max(10, Math.ceil(Math.max(left, right) / 10) * 10);
  const points = [...buckets.values()].flatMap(({ min, max }) => min === max ? [min] : [min, max])
    .sort((a, b) => a.timeMs - b.timeMs);
  let last = null;
  const path = points.map(point => {
    const x = 39 + point.timeMs / duration * 442;
    const y = 78 - point.bankDeg / scale * 58;
    const join = last?.segment === point.segment;
    last = point;
    // An isolated sample is drawn as a short dash; missing data is never connected.
    return `${join ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}${join ? "" : "h0.5"}`;
  }).join(" ");
  return { left, right, scale, path };
}

function renderBankReview(run) {
  const review = buildBankReview(run);
  if (!review) return "<p>推定バンク角を表示できる記録がありません。</p>";
  const { left, right, scale, path } = review;
  return `<div class="bank-extrema"><span>左最大 <strong>${left.toFixed(1)}°</strong></span>
    <span>右最大 <strong>${right.toFixed(1)}°</strong></span></div>
    <svg class="bank-chart" viewBox="0 0 500 165" role="img" aria-label="推定バンク角の推移。上が右、下が左">
      <path class="bank-grid" d="M39 20H481 M39 78H481 M39 136H481"/>
      <text x="34" y="24" text-anchor="end">右${scale}°</text>
      <text x="34" y="82" text-anchor="end">0°</text>
      <text x="34" y="140" text-anchor="end">左${scale}°</text>
      <text x="39" y="157">0 s</text>
      <text x="481" y="157" text-anchor="end">${(run.durationMs / 1000).toFixed(1)} s</text>
      <path class="bank-series" d="${path}"/>
    </svg>`;
}

function selectedRuns() {
  return state.savedRuns.filter((run) => state.selectedRunIds.has(run.id));
}

function syncHistorySelectionControls() {
  const selectedCount = state.selectedRunIds.size;
  const totalCount = state.savedRuns.length;
  elements.selectedRunCount.textContent = `${selectedCount}件選択`;
  elements.selectAllRuns.checked = totalCount > 0 && selectedCount === totalCount;
  elements.selectAllRuns.indeterminate = selectedCount > 0 && selectedCount < totalCount;
  elements.selectAllRuns.disabled = totalCount === 0;
  elements.exportSelectedJsonButton.disabled = selectedCount === 0;
  elements.exportSelectedCsvButton.disabled = selectedCount === 0;
  elements.deleteSelectedButton.disabled = selectedCount === 0;
  elements.exportAllButton.disabled = totalCount === 0;
}

function runToCsv(run, includeRunMetadata = false) {
  const quality = run.quality || assessRunQuality(run);
  const qualityColumns = [
    quality.status,
    quality.score,
    quality.reasons.join("|"),
    quality.metrics?.startDetectionMode,
    quality.metrics?.startGpsSpeedKmh,
    quality.metrics?.startDecisionLatencyMs,
    quality.metrics?.stopEvidenceOnsetTimeMs,
    quality.metrics?.stopConfirmedTimeMs,
    quality.metrics?.stopDecisionLatencyMs,
    quality.metrics?.stopDetectionMethod,
    quality.metrics?.stopImuEvidenceOnsetTimeMs,
    quality.metrics?.stopTimingAdjustmentMs,
    quality.metrics?.stopBrakeContextMs,
    quality.metrics?.stopGpsReliability,
    quality.metrics?.stopGpsSpeedKmh,
    quality.metrics?.stopGpsAccuracyM,
    quality.metrics?.postStopCaptureStatus,
    quality.metrics?.postStopFinalizedBy,
  ];
  const metadataHeader = includeRunMetadata ? "run_id,started_at_iso," : "";
  const metadata = includeRunMetadata ? [run.id, run.startedAtIso] : [];
  const eventHeader = `${metadataHeader}section,time_ms,type,detail,long_g,lat_g,speed_kmh,gps_speed_kmh,gps_accuracy_m,gps_source,gps_reliability,latitude,longitude,gps_heading_deg,gps_timestamp_ms,gps_age_ms,bank_deg,gravity_bank_deg,yaw_rate,gyro_x_dps,gyro_y_dps,gyro_z_dps,roll_rate_dps,vibration_g,long_g_variance,lat_g_variance,kalman_variance,long_bias,lat_bias,yaw_bias,confidence,auto_stop_candidate,app_version,schema_version,phase,sensor_interval_ms,auto_start_ready,start_candidate_hold_ms,strong_start_candidate_hold_ms,start_threshold_g,gentle_start_threshold_g,stationary_threshold_g,gps_fresh,forward_axis_locked,gps_innovation_clipped,gravity_error_g,turn_consistency_deg,imu_innovation_clipped,gps_stop_evidence,gps_stop_observation_count,gps_stop_dwell_ms,gps_stop_displacement_m,gps_observation_sequence,data_quality_status,data_quality_score,data_quality_reasons,start_detection_mode,start_gps_speed_kmh,start_decision_latency_ms,stop_evidence_onset_time_ms,stop_confirmed_time_ms,stop_decision_latency_ms,stop_detection_method,stop_imu_evidence_onset_time_ms,stop_timing_adjustment_ms,stop_brake_context_ms,stop_gps_reliability,stop_gps_speed_kmh,stop_gps_accuracy_m,post_stop_capture_status,post_stop_finalized_by,stationary_yaw_threshold_dps,stop_prediction_reason,stop_prediction_gps_support_count,stop_gps_estimate_time_ms\n`;
  const eventRows = run.events.map((event) => [
    ...metadata,
    "event",
    event.timeMs,
    event.type,
    event.detail,
    fixed(event.longG, 3),
    fixed(event.latG, 3),
    fixed(event.speedKmh, 2),
    fixed(event.gpsSpeedKmh, 3),
    fixed(event.gpsAccuracyM, 1),
    event.gpsSource || "",
    event.gpsReliability || "",
    "",
    "",
    "",
    Number.isFinite(event.gpsTimestampMs) ? Math.round(event.gpsTimestampMs) : "",
    Number.isFinite(event.gpsAgeMs) ? Math.round(event.gpsAgeMs) : "",
    fixed(event.bankDeg, 1),
    "",
    fixed(event.yawRate, 1),
    "",
    "",
    "",
    "",
    fixed(event.vibrationG, 4),
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    run.appVersion || "legacy",
    run.schemaVersion || 1,
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    ...qualityColumns,
    "",
    event.prediction?.reason ?? "",
    fixed(event.prediction?.supportCount, 0),
    fixed(event.prediction?.gpsEstimateMs, 0),
    "",
    "",
    "",
    event.type === "START" ? fixed(event.timingAdvanceMs, 0) : "",
    event.type === "STOP" ? event.gpsStopBasis ?? "" : "",
    "",
    "",
  ].map(csvCell).join(","));
  const sampleRows = run.samples.map((sample) => [
    ...metadata,
    "sample",
    sample.timeMs,
    "",
    "",
    fixed(sample.longG, 4),
    fixed(sample.latG, 4),
    fixed(sample.speedKmh, 3),
    fixed(sample.gpsSpeedKmh, 3),
    fixed(sample.gpsAccuracyM, 1),
    sample.gpsSource || "",
    sample.gpsReliability || "none",
    fixed(sample.latitude, 7),
    fixed(sample.longitude, 7),
    fixed(sample.gpsHeadingDeg, 1),
    fixed(sample.gpsTimestampMs, 0),
    fixed(sample.gpsAgeMs, 0),
    fixed(sample.bankDeg, 2),
    fixed(sample.gravityBankDeg, 2),
    fixed(sample.yawRate, 2),
    fixed(sample.gyroX, 3),
    fixed(sample.gyroY, 3),
    fixed(sample.gyroZ, 3),
    fixed(sample.rollRate, 2),
    fixed(sample.vibrationG, 4),
    fixed(sample.longGVariance, 6),
    fixed(sample.latGVariance, 6),
    fixed(sample.kalmanVariance, 6),
    fixed(sample.longBias, 5),
    fixed(sample.latBias, 5),
    fixed(sample.yawBias, 3),
    sample.confidence,
    sample.autoStopCandidate ? 1 : 0,
    run.appVersion || "legacy",
    run.schemaVersion || 1,
    sample.phase || "running",
    fixed(sample.sensorIntervalMs, 2),
    sample.autoStartReady ? 1 : 0,
    fixed(sample.startCandidateHoldMs, 0),
    fixed(sample.strongStartCandidateHoldMs, 0),
    fixed(sample.startThresholdG, 4),
    fixed(sample.gentleStartThresholdG, 4),
    fixed(sample.stationaryThresholdG, 4),
    sample.gpsFresh ? 1 : 0,
    sample.forwardAxisLocked ? 1 : 0,
    sample.gpsInnovationClipped ? 1 : 0,
    fixed(sample.gravityErrorG, 5),
    fixed(sample.turnConsistencyDeg, 2),
    sample.imuInnovationClipped ? 1 : 0,
    sample.gpsStopEvidence ? 1 : 0,
    fixed(sample.gpsStopObservationCount, 0),
    fixed(sample.gpsStopDwellMs, 0),
    fixed(sample.gpsStopDisplacementM, 2),
    fixed(sample.gpsObservationSequence, 0),
    ...qualityColumns,
    fixed(sample.stationaryYawRateDps, 2),
    "",
    "",
    "",
    fixed(sample.timingLongG, 4),
    fixed(sample.timingLatG, 4),
    fixed(sample.timingNoiseP95G, 4),
    "",
    "",
    sample.bankObservationMode ?? "",
    sample.imuFirstStopPreview ? 1 : 0,
  ].map(csvCell).join(","));
  const header = eventHeader.trimEnd() + ",timing_long_g,timing_lat_g,timing_noise_p95_g,start_timing_advance_ms,stop_gps_time_basis,bank_observation_mode,imu_first_stop_preview\n";
  return header + eventRows.concat(sampleRows).join("\n");
}

function runsToCsv(runs) {
  const documents = runs.map((run) => runToCsv(run, true).trimEnd().split("\n"));
  if (!documents.length) return "";
  return `${documents[0][0]}\n${documents.flatMap((lines) => lines.slice(1)).join("\n")}`;
}

function fixed(value, digits) {
  return Number.isFinite(value) ? value.toFixed(digits) : "";
}

function formatBytes(value) {
  if (!Number.isFinite(value) || value < 0) return "--";
  if (value < 1024) return `${Math.round(value)} B`;
  if (value < 1024 ** 2) return `${(value / 1024).toFixed(1)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  return `${(value / 1024 ** 3).toFixed(1)} GB`;
}

function csvCell(value) {
  const textValue = String(value ?? "");
  return /[",\n]/.test(textValue) ? `"${textValue.replaceAll("\"", "\"\"")}"` : textValue;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;");
}

function downloadText(content, filename, type) {
  const blob = new Blob([content], { type });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

function parseRunBackup(content, existingIds = new Set()) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("JSONを読み取れません");
  }
  const sourceRuns = Array.isArray(parsed?.runs)
    ? parsed.runs
    : (parsed && typeof parsed === "object" && parsed.id ? [parsed] : null);
  if (!sourceRuns) throw new Error("Gym Anaの走行JSONではありません");
  if (parsed.backupVersion !== undefined
    && (!Number.isInteger(parsed.backupVersion) || parsed.backupVersion < 1 || parsed.backupVersion > 1)) {
    throw new Error("未対応のバックアップ形式です");
  }
  if (sourceRuns.length > IMPORT_RUN_MAX) throw new Error(`一度に復元できるのは${IMPORT_RUN_MAX}走までです`);

  const knownIds = new Set(existingIds);
  const runs = [];
  let skipped = 0;
  sourceRuns.forEach((run, index) => {
    if (!run || typeof run !== "object" || Array.isArray(run)) {
      throw new Error(`${index + 1}件目の走行形式が不正です`);
    }
    if (typeof run.id !== "string" || !run.id.trim() || run.id.length > 200) {
      throw new Error(`${index + 1}件目の走行IDが不正です`);
    }
    if (knownIds.has(run.id)) {
      skipped += 1;
      return;
    }
    if (!run.startedAtIso || !Number.isFinite(Date.parse(run.startedAtIso))) {
      throw new Error(`${index + 1}件目の開始日時が不正です`);
    }
    if (run.endedAtIso && !Number.isFinite(Date.parse(run.endedAtIso))) {
      throw new Error(`${index + 1}件目の終了日時が不正です`);
    }
    if (!Number.isFinite(run.durationMs) || run.durationMs < 0 || run.durationMs > 24 * 60 * 60 * 1000) {
      throw new Error(`${index + 1}件目の計測時間が不正です`);
    }
    if (!Array.isArray(run.samples) || !Array.isArray(run.events)) {
      throw new Error(`${index + 1}件目のサンプルまたはイベントが不正です`);
    }
    if (run.samples.length > IMPORT_SAMPLE_MAX) {
      throw new Error(`${index + 1}件目のサンプル数が上限を超えています`);
    }
    if (!run.samples.every((sample) => sample && typeof sample === "object" && !Array.isArray(sample))
      || !run.events.every((event) => event && typeof event === "object" && !Array.isArray(event))) {
      throw new Error(`${index + 1}件目の記録内容が不正です`);
    }
    if (run.schemaVersion !== undefined
      && (!Number.isInteger(run.schemaVersion) || run.schemaVersion < 1 || run.schemaVersion > LOG_SCHEMA_VERSION)) {
      throw new Error(`${index + 1}件目のschema版に対応していません`);
    }
    knownIds.add(run.id);
    runs.push(buildRun(run));
  });
  return { runs, skipped, total: sourceRuns.length };
}

async function importRunBackup(file) {
  if (!file) return;
  if (file.size > IMPORT_FILE_MAX_BYTES) {
    setStorageStatus("JSONが100 MBを超えています");
    return;
  }
  elements.importJsonButton.disabled = true;
  setStorageStatus("JSONを確認中");
  try {
    const existingIds = new Set(state.savedRuns.map((run) => run.id));
    const result = parseRunBackup(await file.text(), existingIds);
    if (result.runs.length) {
      await dbPutMany(RUN_STORE, result.runs);
      await loadRuns();
    }
    setStorageStatus(`復元 ${result.runs.length}件 / 重複 ${result.skipped}件`);
    refreshStorageEstimate();
  } catch (error) {
    setStorageStatus(`復元できません: ${error.message}`);
  } finally {
    elements.importJsonButton.disabled = state.mode === "running";
    elements.importJsonInput.value = "";
  }
}

function backupDocument(runs) {
  return {
    backupVersion: 1,
    appVersion: APP_VERSION,
    schemaVersion: LOG_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    runs,
  };
}

function exportAllJson() {
  downloadText(JSON.stringify(backupDocument(state.savedRuns), null, 2), `gym-ana-all-${makeRunId()}.json`, "application/json;charset=utf-8");
}

function exportSelectedJson() {
  const runs = selectedRuns();
  if (!runs.length) return;
  downloadText(JSON.stringify(backupDocument(runs), null, 2), `gym-ana-selected-${makeRunId()}.json`, "application/json;charset=utf-8");
}

function exportSelectedCsv() {
  const runs = selectedRuns();
  if (!runs.length) return;
  downloadText(runsToCsv(runs), `gym-ana-selected-${makeRunId()}.csv`, "text/csv;charset=utf-8");
}

function deleteSelectedRuns() {
  const ids = [...state.selectedRunIds];
  if (!ids.length) return;
  if (!window.confirm(`選択した${ids.length}件の走行データを端末から削除します。元には戻せません。`)) return;
  setStorageStatus("削除中");
  dbDeleteMany(RUN_STORE, ids)
    .then(() => {
      state.selectedRunIds.clear();
      return loadRuns();
    })
    .catch(() => setStorageStatus("削除できませんでした"));
}

function exportStoredRun(runId, format) {
  const run = state.savedRuns.find((item) => item.id === runId);
  if (!run) return;
  if (format === "csv") {
    downloadText(runToCsv(run), `gym-ana-${run.id}.csv`, "text/csv;charset=utf-8");
  } else {
    downloadText(JSON.stringify(run, null, 2), `gym-ana-${run.id}.json`, "application/json;charset=utf-8");
  }
}

elements.permissionButton.addEventListener("click", requestSensors);
elements.sensorOffButton.addEventListener("click", disableSensors);
elements.calibrationButton.addEventListener("click", startCalibration);
elements.sensitivitySelect.addEventListener("change", () => {
  state.sensitivity = elements.sensitivitySelect.value;
  if (state.mode !== "running") resetLiveSensorValues();
  addEvent("SENSE", elements.sensitivitySelect.value);
  render();
});
elements.autoOnButton.addEventListener("click", enableAutoMeasurement);
elements.autoOffButton.addEventListener("click", disableAutoMeasurement);
elements.manualOnButton.addEventListener("click", startManualMeasurement);
elements.manualOffButton.addEventListener("click", stopManualMeasurement);
elements.storageRetryButton.addEventListener("click", recoverStorage);
elements.clearButton.addEventListener("click", () => {
  if (state.mode === "running") return;
  state.samples = [];
  state.rawSamples = [];
  state.preStartSamples = [];
  state.events = [];
  state.speedMs = 0;
  state.startedAt = 0;
  state.stoppedAt = 0;
  state.currentRunId = "";
  state.autoMeasurementEnabled = false;
  state.measurementMode = "none";
  resetLiveSensorValues();
  setMode(state.sensorEnabled ? "sensor-on" : "idle", state.sensorEnabled ? text.sensorOn : text.idle);
  renderEvents();
  render();
});
elements.exportButton.addEventListener("click", exportCsv);
elements.exportAllButton.addEventListener("click", exportAllJson);
elements.exportSelectedJsonButton.addEventListener("click", exportSelectedJson);
elements.exportSelectedCsvButton.addEventListener("click", exportSelectedCsv);
elements.deleteSelectedButton.addEventListener("click", deleteSelectedRuns);
elements.importJsonButton.addEventListener("click", () => elements.importJsonInput.click());
elements.importJsonInput.addEventListener("change", () => importRunBackup(elements.importJsonInput.files?.[0]));
elements.selectAllRuns.addEventListener("change", () => {
  state.selectedRunIds = elements.selectAllRuns.checked
    ? new Set(state.savedRuns.map((run) => run.id))
    : new Set();
  renderHistory();
});
elements.historyList.addEventListener("change", (event) => {
  const checkbox = event.target.closest("input[data-select-run]");
  if (!checkbox) return;
  if (checkbox.checked) state.selectedRunIds.add(checkbox.dataset.selectRun);
  else state.selectedRunIds.delete(checkbox.dataset.selectRun);
  syncHistorySelectionControls();
});
elements.historyList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action][data-run]");
  if (!button) return;
  exportStoredRun(button.dataset.run, button.dataset.action);
});
elements.historyList.addEventListener("toggle", (event) => {
  const detail = event.target;
  if (!detail.open || !detail.dataset.bankRun) return;
  const body = detail.querySelector(".bank-review-body");
  const run = state.savedRuns.find((item) => item.id === detail.dataset.bankRun);
  if (run && body && !body.firstChild) body.innerHTML = renderBankReview(run);
}, true);

document.addEventListener("visibilitychange", handleAppBackground);
window.addEventListener("pagehide", handleAppBackground);

if ("serviceWorker" in navigator) {
  let serviceWorkerReloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (serviceWorkerReloading) return;
    serviceWorkerReloading = true;
    window.location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then((registration) => registration.update())
      .catch(() => {
        addEvent("CACHE", "Offline cache unavailable");
      });
  });
}

elements.appVersion.textContent = APP_VERSION;
render();
loadRuns();
