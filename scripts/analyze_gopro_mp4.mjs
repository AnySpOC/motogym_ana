#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const gpmfExtract = require("gpmf-extract");
const goproTelemetry = require("gopro-telemetry");
const DEFAULT_STREAMS = ["ACCL", "GYRO", "GRAV", "CORI", "GPS5", "GPS9"];
const CHUNK_SIZE = 2 * 1024 * 1024;
const EARTH_RADIUS_M = 6371000;

function parseArgs(argv) {
  const args = { streams: DEFAULT_STREAMS };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--mp4") args.mp4 = argv[++index];
    else if (arg === "--out") args.out = argv[++index];
    else if (arg === "--csv") args.csv = argv[++index];
    else if (arg === "--run-id") args.runId = argv[++index];
    else if (arg === "--gpx") args.gpx = argv[++index];
    else if (arg === "--gpx-out") args.gpxOut = argv[++index];
    else if (arg === "--streams") args.streams = argv[++index].split(",").map((item) => item.trim()).filter(Boolean);
    else if (arg === "--help" || arg === "-h") args.help = true;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return args;
}

function usage() {
  return [
    "Usage:",
    "  node scripts/analyze_gopro_mp4.mjs --mp4 <video.mp4> [--out <summary.json>]",
    "  [--csv <gym-ana.csv>] [--run-id <selected-run-id>] [--gpx <video.gpx>] [--gpx-out <extracted.gpx>]",
    "  [--streams ACCL,GYRO,GRAV,CORI,GPS5,GPS9]",
    "",
    "The JSON summary never includes GPS coordinates or full sensor samples.",
  ].join("\n");
}

function parseCsvLine(line) {
  const cells = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      cells.push(value);
      value = "";
    } else {
      value += char;
    }
  }
  cells.push(value);
  return cells;
}

function parseRunStart(filePath, lines = null) {
  if (lines?.length) {
    const headers = parseCsvLine(lines[0]);
    const startedAtIndex = headers.indexOf("started_at_iso");
    if (startedAtIndex >= 0) {
      const starts = new Set();
      for (const line of lines.slice(1)) {
        const value = parseCsvLine(line)[startedAtIndex];
        if (value && Number.isFinite(Date.parse(value))) starts.add(value);
      }
      if (starts.size === 1) return Date.parse([...starts][0]);
      if (starts.size > 1) throw new Error("Selected CSV contains multiple runs; export or analyze one run at a time.");
    }
  }
  const match = path.basename(filePath).match(/(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z/);
  if (!match) throw new Error(`Run start is not encoded in ${path.basename(filePath)}`);
  return Date.parse(`${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`);
}

function firstGpxTime(gpxPath) {
  const gpxText = fs.readFileSync(gpxPath, "utf8");
  const trackPointPattern = /<trkpt\b[^>]*\blat="([^"]+)"[^>]*\blon="([^"]+)"[^>]*>[\s\S]*?<time>([^<]+)<\/time>[\s\S]*?<\/trkpt>/gi;
  for (const match of gpxText.matchAll(trackPointPattern)) {
    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    const timestamp = Date.parse(match[3]);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)
      && (Math.abs(latitude) > 1e-6 || Math.abs(longitude) > 1e-6)
      && Number.isFinite(timestamp)) {
      return timestamp;
    }
  }
  throw new Error(`No valid GPX track point time found in ${gpxPath}`);
}

function embeddedGpsVideoStart(telemetryStreams) {
  const gps = telemetryStreams.find(({ key }) => key === "GPS9" || key === "GPS5")?.stream?.samples || [];
  const sample = gps.find((item) => {
    const value = numericVector(item.value);
    const fix = value[8];
    return Number.isFinite(item.cts)
      && item.date
      && value.length >= 2
      && (Math.abs(value[0]) > 1e-6 || Math.abs(value[1]) > 1e-6)
      && (!Number.isFinite(fix) || fix >= 2);
  });
  if (!sample) return null;
  const sampleEpochMs = new Date(sample.date).getTime();
  return Number.isFinite(sampleEpochMs) ? sampleEpochMs - sample.cts : null;
}

function writeGpx(filePath, telemetryStreams) {
  const gps = telemetryStreams.find(({ key }) => key === "GPS9" || key === "GPS5")?.stream?.samples || [];
  const videoStartMs = embeddedGpsVideoStart(telemetryStreams);
  if (!Number.isFinite(videoStartMs) || !gps.length) throw new Error("No dated GPS telemetry available for GPX export.");
  const points = [];
  for (const sample of gps) {
    const value = numericVector(sample.value);
    if (value.length < 2 || !Number.isFinite(sample.cts)) continue;
    const [latitude, longitude, elevation] = value;
    const pdop = value[7];
    const fix = value[8];
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
      || (Math.abs(latitude) < 1e-6 && Math.abs(longitude) < 1e-6)
      || (Number.isFinite(fix) && fix < 2)) continue;
    const optional = [
      Number.isFinite(elevation) ? `        <ele>${elevation}</ele>` : null,
      Number.isFinite(pdop) ? `        <pdop>${pdop}</pdop>` : null,
    ].filter(Boolean);
    points.push([
      `      <trkpt lat="${latitude}" lon="${longitude}">`,
      ...optional,
      `        <time>${new Date(videoStartMs + sample.cts).toISOString()}</time>`,
      "      </trkpt>",
    ].join("\n"));
  }
  const xml = [
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
    "<gpx version=\"1.1\" creator=\"motogym_ana\" xmlns=\"http://www.topografix.com/GPX/1/1\">",
    "  <trk><name>GoPro embedded GPS</name><trkseg>",
    ...points,
    "  </trkseg></trk>",
    "</gpx>",
    "",
  ].join("\n");
  fs.writeFileSync(path.resolve(filePath), xml, "utf8");
  return { path: path.resolve(filePath), pointCount: points.length };
}

function loadPhoneSamples(csvPath, videoStartMs, timingSource, runId = null) {
  let lines = fs.readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  if (runId) {
    const allHeaders = parseCsvLine(lines[0]);
    const runIdIndex = allHeaders.indexOf("run_id");
    if (runIdIndex < 0) throw new Error("--run-id requires a selected multi-run CSV with a run_id column.");
    const selectedLines = lines.slice(1).filter((line) => parseCsvLine(line)[runIdIndex] === runId);
    if (!selectedLines.length) throw new Error(`Run ID not found in CSV: ${runId}`);
    lines = [lines[0], ...selectedLines];
  }
  const csvStartMs = parseRunStart(csvPath, lines);
  const headers = parseCsvLine(lines[0]);
  const index = Object.fromEntries(headers.map((header, position) => [header, position]));
  const number = (cells, key) => {
    const value = Number(cells[index[key]]);
    return Number.isFinite(value) ? value : null;
  };
  const samples = [];
  const events = [];
  for (const line of lines.slice(1)) {
    const cells = parseCsvLine(line);
    const timeMs = number(cells, "time_ms");
    if (timeMs === null) continue;
    if (cells[index.section] === "event" && ["START", "STOP", "INTERRUPT"].includes(cells[index.type])) {
      events.push({
        type: cells[index.type],
        detail: cells[index.detail],
        videoTimeMs: csvStartMs - videoStartMs + timeMs,
        appSpeedKmh: number(cells, "speed_kmh"),
      });
      continue;
    }
    if (cells[index.section] !== "sample") continue;
    if (cells[index.phase] === "poststop") continue;
    samples.push({
      videoTimeMs: csvStartMs - videoStartMs + timeMs,
      longG: number(cells, "long_g"),
      latG: number(cells, "lat_g"),
      yawRateDps: number(cells, "yaw_rate"),
      rollRateDps: number(cells, "roll_rate_dps"),
      bankDeg: number(cells, "bank_deg"),
      gravityBankDeg: number(cells, "gravity_bank_deg"),
      vibrationG: number(cells, "vibration_g"),
      appSpeedKmh: number(cells, "speed_kmh"),
      iphoneGpsSpeedKmh: number(cells, "gps_speed_kmh"),
      gpsAccuracyM: number(cells, "gps_accuracy_m"),
      gpsTimestampMs: number(cells, "gps_timestamp_ms"),
      gpsSource: cells[index.gps_source] || "none",
    });
  }
  return {
    csvStartUtc: new Date(csvStartMs).toISOString(),
    videoStartUtc: new Date(videoStartMs).toISOString(),
    timingSource,
    csvZeroAtVideoSec: (csvStartMs - videoStartMs) / 1000,
    samples,
    events,
  };
}

function streamMp4(filePath, onProgress) {
  return (mp4boxFile) => {
    const fileSize = fs.statSync(filePath).size;
    const descriptor = fs.openSync(filePath, "r");
    const buffer = Buffer.allocUnsafe(CHUNK_SIZE);
    let offset = 0;
    let lastPercent = -1;
    try {
      while (offset < fileSize) {
        const bytesRead = fs.readSync(descriptor, buffer, 0, Math.min(CHUNK_SIZE, fileSize - offset), offset);
        if (!bytesRead) break;
        const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + bytesRead);
        arrayBuffer.fileStart = offset;
        mp4boxFile.appendBuffer(arrayBuffer);
        offset += bytesRead;
        const percent = Math.floor(offset / fileSize * 100);
        if (percent >= lastPercent + 10) {
          lastPercent = percent;
          onProgress?.(Math.min(100, percent));
        }
      }
      mp4boxFile.flush();
    } finally {
      fs.closeSync(descriptor);
    }
  };
}

function numericVector(value) {
  if (Number.isFinite(value)) return [value];
  if (Array.isArray(value)) return value.every(Number.isFinite) ? value : [];
  if (value && typeof value === "object") {
    const numbers = Object.values(value).filter(Number.isFinite);
    return numbers.length ? numbers : [];
  }
  return [];
}

function summarizeAxis(samples, axis) {
  let count = 0;
  let mean = 0;
  let m2 = 0;
  let squareSum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const sample of samples) {
    const value = numericVector(sample.value)[axis];
    if (!Number.isFinite(value)) continue;
    count += 1;
    const delta = value - mean;
    mean += delta / count;
    m2 += delta * (value - mean);
    squareSum += value * value;
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  if (!count) return null;
  return {
    count,
    mean,
    stddev: Math.sqrt(m2 / count),
    rms: Math.sqrt(squareSum / count),
    min,
    max,
  };
}

function summarizeStream(key, stream) {
  const samples = Array.isArray(stream.samples) ? stream.samples : [];
  let firstCtsMs = Infinity;
  let lastCtsMs = -Infinity;
  let timedSampleCount = 0;
  let firstVector = [];
  for (const sample of samples) {
    if (Number.isFinite(sample.cts)) {
      firstCtsMs = Math.min(firstCtsMs, sample.cts);
      lastCtsMs = Math.max(lastCtsMs, sample.cts);
      timedSampleCount += 1;
    }
    if (!firstVector.length) firstVector = numericVector(sample.value);
  }
  const durationMs = timedSampleCount > 1 ? lastCtsMs - firstCtsMs : 0;
  const sampleRateHz = durationMs > 0 ? (timedSampleCount - 1) * 1000 / durationMs : null;
  const gpsStream = key.startsWith("GPS");
  return {
    name: stream.name || key,
    units: stream.units || stream.sticky?.units || null,
    sampleCount: samples.length,
    firstCtsMs: timedSampleCount ? firstCtsMs : null,
    lastCtsMs: timedSampleCount ? lastCtsMs : null,
    sampleRateHz,
    vectorLength: firstVector.length,
    axes: gpsStream ? null : firstVector.map((_, axis) => summarizeAxis(samples, axis)),
  };
}

function findStreams(telemetry) {
  const found = [];
  for (const [deviceId, device] of Object.entries(telemetry || {})) {
    for (const [key, stream] of Object.entries(device.streams || {})) {
      found.push({ deviceId, deviceName: device["device name"] || device.name || null, key, stream });
    }
  }
  return found;
}

function interpolateVector(samples, targetMs) {
  let low = 0;
  let high = samples.length - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (samples[middle].cts < targetMs) low = middle + 1;
    else high = middle - 1;
  }
  if (low <= 0 || low >= samples.length) return null;
  const left = samples[low - 1];
  const right = samples[low];
  const a = numericVector(left.value);
  const b = numericVector(right.value);
  if (!a.length || a.length !== b.length || right.cts <= left.cts) return null;
  const weight = (targetMs - left.cts) / (right.cts - left.cts);
  return a.map((value, index) => value + (b[index] - value) * weight);
}

function averageVector(samples, targetMs, halfWindowMs) {
  let start = 0;
  let end = samples.length;
  const minimum = targetMs - halfWindowMs;
  const maximum = targetMs + halfWindowMs;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (samples[middle].cts < minimum) start = middle + 1;
    else end = middle;
  }
  const sums = [];
  let count = 0;
  for (let index = start; index < samples.length && samples[index].cts <= maximum; index += 1) {
    const vector = numericVector(samples[index].value);
    if (!vector.length) continue;
    for (let axis = 0; axis < vector.length; axis += 1) sums[axis] = (sums[axis] || 0) + vector[axis];
    count += 1;
  }
  return count ? sums.map((sum) => sum / count) : interpolateVector(samples, targetMs);
}

function correlation(a, b) {
  if (a.length < 3 || a.length !== b.length) return null;
  const meanA = a.reduce((sum, value) => sum + value, 0) / a.length;
  const meanB = b.reduce((sum, value) => sum + value, 0) / b.length;
  let covariance = 0;
  let varianceA = 0;
  let varianceB = 0;
  for (let index = 0; index < a.length; index += 1) {
    const da = a[index] - meanA;
    const db = b[index] - meanB;
    covariance += da * db;
    varianceA += da * da;
    varianceB += db * db;
  }
  const denominator = Math.sqrt(varianceA * varianceB);
  return denominator > 0 ? covariance / denominator : null;
}

function haversineMeters(a, b) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const dLat = radians(b[0] - a[0]);
  const dLon = radians(b[1] - a[1]);
  const lat1 = radians(a[0]);
  const lat2 = radians(b[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

function gpsSpeedSamples(samples) {
  const radius = 5;
  const result = [];
  for (let index = 0; index < samples.length; index += 1) {
    const left = samples[Math.max(0, index - radius)];
    const right = samples[Math.min(samples.length - 1, index + radius)];
    const value = numericVector(samples[index].value);
    const leftValue = numericVector(left.value);
    const rightValue = numericVector(right.value);
    const elapsedSec = (right.cts - left.cts) / 1000;
    const dop = value[7];
    const fix = value[8];
    if (elapsedSec <= 0 || leftValue.length < 2 || rightValue.length < 2 || fix < 2 || dop > 4) continue;
    const speedMs = haversineMeters(leftValue, rightValue) / elapsedSec;
    if (!Number.isFinite(speedMs) || speedMs > 60) continue;
    result.push({ cts: samples[index].cts, value: speedMs * 3.6 });
  }
  return result;
}

function projectGyroOntoGravity(gyroscope, gravity) {
  const projected = [];
  for (const sample of gyroscope) {
    const gyro = numericVector(sample.value);
    const gravityVector = interpolateVector(gravity, sample.cts);
    if (gyro.length < 3 || !gravityVector || gravityVector.length < 3) continue;
    const magnitude = Math.hypot(gravityVector[0], gravityVector[1], gravityVector[2]);
    if (magnitude < 1e-6) continue;
    const value = (
      gyro[0] * gravityVector[0]
      + gyro[1] * gravityVector[1]
      + gyro[2] * gravityVector[2]
    ) / magnitude;
    projected.push({ cts: sample.cts, value });
  }
  return projected;
}

function gravityTiltSamples(samples) {
  const sums = [0, 0, 0];
  let count = 0;
  for (const sample of samples) {
    const vector = numericVector(sample.value);
    if (vector.length < 3) continue;
    for (let axis = 0; axis < 3; axis += 1) sums[axis] += vector[axis];
    count += 1;
  }
  if (!count) return null;
  const means = sums.map((sum) => sum / count);
  const verticalAxis = means.map(Math.abs).indexOf(Math.max(...means.map(Math.abs)));
  const tiltAxes = [0, 1, 2].filter((axis) => axis !== verticalAxis);
  const verticalSign = means[verticalAxis] < 0 ? -1 : 1;
  const derived = [];
  for (const sample of samples) {
    const vector = numericVector(sample.value);
    if (vector.length < 3) continue;
    const vertical = vector[verticalAxis] * verticalSign;
    derived.push({
      cts: sample.cts,
      value: tiltAxes.map((axis) => Math.atan2(vector[axis] * verticalSign, vertical) * 180 / Math.PI),
    });
  }
  return { samples: derived, verticalAxis, tiltAxes, meanVector: means };
}

function compareChannel(
  phoneSamples,
  phoneKey,
  goproSamples,
  scale,
  smoothingWindowMs,
  fixedShiftSec = null,
  fixedAxis = null,
  allowedSigns = [1, -1],
) {
  const vectorLength = numericVector(goproSamples.find((sample) => numericVector(sample.value).length)?.value).length;
  const candidates = [];
  const shifts = Number.isFinite(fixedShiftSec)
    ? [fixedShiftSec]
    : Array.from({ length: 101 }, (_, index) => (index - 50) / 10);
  const axes = Number.isInteger(fixedAxis) ? [fixedAxis] : Array.from({ length: vectorLength }, (_, axis) => axis);
  for (const axis of axes) {
    for (const sign of allowedSigns) {
      for (const shiftSec of shifts) {
        const phone = [];
        const gopro = [];
        for (let index = 0; index < phoneSamples.length; index += 6) {
          const sample = phoneSamples[index];
          const phoneValue = sample[phoneKey];
          const vector = averageVector(
            goproSamples,
            sample.videoTimeMs + shiftSec * 1000,
            smoothingWindowMs / 2,
          );
          if (!Number.isFinite(phoneValue) || !vector || !Number.isFinite(vector[axis])) continue;
          phone.push(phoneValue);
          gopro.push(vector[axis] * scale * sign);
        }
        if (phone.length < 100) continue;
        const corr = correlation(phone, gopro);
        const errors = phone.map((value, index) => value - gopro[index]);
        const bias = errors.reduce((sum, value) => sum + value, 0) / errors.length;
        const rmse = Math.sqrt(errors.reduce((sum, value) => sum + value * value, 0) / errors.length);
        const centeredRmse = Math.sqrt(
          errors.reduce((sum, value) => sum + (value - bias) ** 2, 0) / errors.length,
        );
        const phoneMean = phone.reduce((sum, value) => sum + value, 0) / phone.length;
        const goproMean = gopro.reduce((sum, value) => sum + value, 0) / gopro.length;
        const phoneStddev = Math.sqrt(phone.reduce((sum, value) => sum + (value - phoneMean) ** 2, 0) / phone.length);
        const goproStddev = Math.sqrt(gopro.reduce((sum, value) => sum + (value - goproMean) ** 2, 0) / gopro.length);
        candidates.push({
          axis,
          sign,
          shiftSec,
          smoothingWindowMs,
          count: phone.length,
          correlation: corr,
          bias,
          rmse,
          centeredRmse,
          phoneMean,
          goproMean,
          phoneStddev,
          goproStddev,
          phoneMin: Math.min(...phone),
          phoneMax: Math.max(...phone),
          goproMin: Math.min(...gopro),
          goproMax: Math.max(...gopro),
        });
      }
    }
  }
  return candidates.sort((a, b) => b.correlation - a.correlation)[0] || null;
}

function replaySpeedModel(
  phoneSamples,
  dragCoefficient,
  speedProcessNoise,
  gpsSigmaScale = 1,
  gpsPredictionSec = 0,
) {
  let speedMs = Math.max(0, (phoneSamples[0]?.appSpeedKmh || 0) / 3.6);
  let variance = 0.04;
  let previousTimeMs = phoneSamples[0]?.videoTimeMs || 0;
  let previousGpsTimestamp = null;
  return phoneSamples.map((sample) => {
    const dt = Math.min(0.12, Math.max(0.005, (sample.videoTimeMs - previousTimeMs) / 1000));
    previousTimeMs = sample.videoTimeMs;
    const transition = Math.max(0, 1 - dragCoefficient * dt);
    speedMs = Math.max(0, speedMs + ((sample.longG || 0) * 9.80665 - dragCoefficient * speedMs) * dt);
    variance = transition * transition * variance + speedProcessNoise * dt;
    if (Number.isFinite(sample.iphoneGpsSpeedKmh)
      && Number.isFinite(sample.gpsTimestampMs)
      && sample.gpsTimestampMs !== previousGpsTimestamp) {
      previousGpsTimestamp = sample.gpsTimestampMs;
      const accuracy = Number.isFinite(sample.gpsAccuracyM) ? sample.gpsAccuracyM : 50;
      const derived = sample.gpsSource === "position";
      const baseSigma = derived
        ? Math.min(5, Math.max(1.2, accuracy * 0.25))
        : Math.min(3, Math.max(0.4, accuracy * 0.06));
      const sigma = Math.max(0.15, baseSigma * gpsSigmaScale);
      const gain = variance / (variance + sigma * sigma);
      const predictedGpsSpeedMs = Math.max(
        0,
        sample.iphoneGpsSpeedKmh / 3.6 + (sample.longG || 0) * 9.80665 * gpsPredictionSec,
      );
      speedMs = Math.max(0, speedMs + gain * (predictedGpsSpeedMs - speedMs));
      variance *= 1 - gain;
    }
    return { ...sample, replaySpeedKmh: speedMs * 3.6 };
  });
}

function replayBankModel(phoneSamples, rollSign, correctionTauSec, dynamicsScale) {
  let bankDeg = phoneSamples.find((sample) => Number.isFinite(sample.bankDeg))?.bankDeg || 0;
  let previousTimeMs = phoneSamples[0]?.videoTimeMs || 0;
  return phoneSamples.map((sample) => {
    const dt = Math.min(0.12, Math.max(0.005, (sample.videoTimeMs - previousTimeMs) / 1000));
    previousTimeMs = sample.videoTimeMs;
    const rollRateDps = Number.isFinite(sample.rollRateDps) ? sample.rollRateDps : 0;
    const predicted = bankDeg + rollSign * rollRateDps * dt;
    const observation = Number.isFinite(sample.bankDeg) ? sample.bankDeg : predicted;
    const dynamics = Math.abs(sample.longG || 0) + Math.abs(sample.latG || 0) + (sample.vibrationG || 0);
    const observationTrust = Math.exp(-dynamicsScale * dynamics);
    const correctionGain = (1 - Math.exp(-dt / correctionTauSec)) * observationTrust;
    bankDeg = predicted + correctionGain * (observation - predicted);
    return { ...sample, replayBankDeg: bankDeg };
  });
}

function evaluateBankTuning(phoneSamples, gravityTilt, imuShiftSec, rollTiltIndex) {
  if (!gravityTilt?.samples.length || rollTiltIndex < 0) return null;
  const candidates = [];
  for (const rollSign of [1, -1]) {
    for (const correctionTauSec of [0.3, 0.7, 1.5, 3, 6]) {
      for (const dynamicsScale of [0, 2, 5, 10]) {
        const replay = replayBankModel(phoneSamples, rollSign, correctionTauSec, dynamicsScale);
        const comparison = compareChannel(
          replay,
          "replayBankDeg",
          gravityTilt.samples,
          1,
          200,
          imuShiftSec,
          rollTiltIndex,
        );
        if (comparison) candidates.push({ rollSign, correctionTauSec, dynamicsScale, ...comparison });
      }
    }
  }
  return candidates.sort((a, b) => a.centeredRmse - b.centeredRmse).slice(0, 20);
}

function evaluateSpeedTuning(phoneSamples, goproSpeed) {
  if (!goproSpeed.length || phoneSamples.filter((sample) => Number.isFinite(sample.gpsTimestampMs)).length < 10) return null;
  const candidates = [];
  for (const dragCoefficient of [0, 0.005, 0.015, 0.025]) {
    for (const speedProcessNoise of [0.3, 0.45, 0.8, 1.2]) {
      for (const gpsSigmaScale of [0.35, 0.5, 0.75, 1]) {
        for (const gpsPredictionSec of [0, 0.4, 0.8, 1.2]) {
          const replay = replaySpeedModel(
            phoneSamples,
            dragCoefficient,
            speedProcessNoise,
            gpsSigmaScale,
            gpsPredictionSec,
          );
          const comparison = compareChannel(replay, "replaySpeedKmh", goproSpeed, 1, 1000, null, null, [1]);
          if (comparison) {
            candidates.push({
              dragCoefficient,
              speedProcessNoise,
              gpsSigmaScale,
              gpsPredictionSec,
              ...comparison,
            });
          }
        }
      }
    }
  }
  return candidates.sort((a, b) => a.rmse - b.rmse).slice(0, 24);
}

function comparePhoneWithGopro(phone, telemetryStreams) {
  const streamMap = Object.fromEntries(telemetryStreams.map(({ key, stream }) => [key, stream]));
  const acceleration = streamMap.ACCL?.samples || [];
  const gyroscope = streamMap.GYRO?.samples || [];
  const projectedYaw = projectGyroOntoGravity(gyroscope, streamMap.GRAV?.samples || []);
  const gravityTilt = gravityTiltSamples(streamMap.GRAV?.samples || []);
  const gpsSpeed = gpsSpeedSamples(streamMap.GPS9?.samples || streamMap.GPS5?.samples || []);
  const longitudinalComparison = acceleration.length
    ? compareChannel(phone.samples, "longG", acceleration, 1 / 9.80665, 200)
    : null;
  const imuShiftSec = longitudinalComparison?.shiftSec ?? 0;
  const rollTiltIndex = gravityTilt?.tiltAxes.indexOf(0) ?? -1;
  const pitchTiltIndex = gravityTilt?.tiltAxes.indexOf(2) ?? -1;
  const bankComparison = gravityTilt?.samples.length && rollTiltIndex >= 0
    ? compareChannel(phone.samples, "bankDeg", gravityTilt.samples, 1, 200, imuShiftSec, rollTiltIndex)
    : null;
  if (bankComparison) {
    bankComparison.goproVerticalAxis = gravityTilt.verticalAxis;
    bankComparison.goproTiltAxis = gravityTilt.tiltAxes[bankComparison.axis];
    bankComparison.goproMeanGravity = gravityTilt.meanVector;
    bankComparison.referenceFrame = "GoPro GRAV [X,Z,Y]: roll=atan2(X,Z)";
  }
  const bankVsPitchComparison = gravityTilt?.samples.length && pitchTiltIndex >= 0
    ? compareChannel(phone.samples, "bankDeg", gravityTilt.samples, 1, 200, imuShiftSec, pitchTiltIndex)
    : null;
  const appSpeedComparison = gpsSpeed.length
    ? compareChannel(phone.samples, "appSpeedKmh", gpsSpeed, 1, 1000, null, null, [1])
    : null;
  const iphoneGpsSpeedComparison = gpsSpeed.length
    ? compareChannel(phone.samples, "iphoneGpsSpeedKmh", gpsSpeed, 1, 1000, null, null, [1])
    : null;
  return {
    csvStartUtc: phone.csvStartUtc,
    videoStartUtc: phone.videoStartUtc,
    csvZeroAtVideoSec: phone.csvZeroAtVideoSec,
    timingSource: phone.timingSource,
    phoneSampleCount: phone.samples.length,
    events: phone.events.map((event) => ({
      ...event,
      videoTimeSec: event.videoTimeMs / 1000,
      videoTimeMs: undefined,
      goproGpsSpeedKmh: interpolateVector(gpsSpeed, event.videoTimeMs)?.[0] ?? null,
      goproGpsSpeedAlignedKmh: interpolateVector(
        gpsSpeed,
        event.videoTimeMs + (appSpeedComparison?.shiftSec || 0) * 1000,
      )?.[0] ?? null,
    })),
    imuShiftSec,
    longitudinalG: longitudinalComparison,
    lateralG: acceleration.length ? compareChannel(phone.samples, "latG", acceleration, 1 / 9.80665, 200) : null,
    yawRateDps: gyroscope.length ? compareChannel(phone.samples, "yawRateDps", gyroscope, 180 / Math.PI, 100) : null,
    yawRateProjectedDps: projectedYaw.length
      ? compareChannel(phone.samples, "yawRateDps", projectedYaw, 180 / Math.PI, 100)
      : null,
    rollRateDps: gyroscope.length
      ? compareChannel(phone.samples, "rollRateDps", gyroscope, 180 / Math.PI, 100, imuShiftSec)
      : null,
    bankDegFromGravity: bankComparison,
    bankDegVsGoproPitch: bankVsPitchComparison,
    bankTuningCandidates: evaluateBankTuning(phone.samples, gravityTilt, imuShiftSec, rollTiltIndex),
    appSpeedKmh: appSpeedComparison,
    iphoneGpsSpeedKmh: iphoneGpsSpeedComparison,
    speedTuningCandidates: evaluateSpeedTuning(phone.samples, gpsSpeed),
    note: "axis is zero-based in the interpreted GoPro vector; shiftSec is added to mapped video time; centeredRmse excludes the constant sensor/mounting bias.",
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }
  if (!args.mp4) throw new Error(`--mp4 is required\n\n${usage()}`);

  const mp4Path = path.resolve(args.mp4);
  const stat = fs.statSync(mp4Path);
  console.error(`Reading ${path.basename(mp4Path)} (${(stat.size / 1024 / 1024).toFixed(1)} MiB)`);
  let extracted;
  try {
    extracted = await gpmfExtract(streamMp4(mp4Path, (percent) => console.error(`  ${percent}%`)));
  } catch (error) {
    if (String(error).includes("terminate")) {
      throw new Error("No gpmd telemetry track found. Use the original GoPro MP4, not a transcoded copy.");
    }
    throw error;
  }
  const streamList = await goproTelemetry(extracted, { streamList: true, tolerant: true });
  const available = findStreams(streamList).map(({ deviceId, deviceName, key, stream }) => ({
    deviceId,
    deviceName,
    key,
    name: stream,
  }));
  const selected = args.streams.filter((key) => available.some((item) => item.key === key));
  const telemetry = selected.length
    ? await goproTelemetry(extracted, { stream: selected, repeatSticky: true, tolerant: true })
    : {};
  const telemetryStreams = findStreams(telemetry);
  const embeddedVideoStartMs = embeddedGpsVideoStart(telemetryStreams);
  const gpxExport = args.gpxOut ? writeGpx(args.gpxOut, telemetryStreams) : null;
  const streams = telemetryStreams.map(({ deviceId, deviceName, key, stream }) => ({
    deviceId,
    deviceName,
    key,
    ...summarizeStream(key, stream),
  }));
  const summary = {
    file: path.basename(mp4Path),
    fileSizeBytes: stat.size,
    videoDurationSec: extracted.timing.videoDuration,
    videoFrameRateHz: extracted.timing.frameDuration ? 1 / extracted.timing.frameDuration : null,
    telemetryStart: extracted.timing.start instanceof Date ? extracted.timing.start.toISOString() : extracted.timing.start,
    embeddedGpsVideoStartUtc: Number.isFinite(embeddedVideoStartMs)
      ? new Date(embeddedVideoStartMs).toISOString() : null,
    gpxExport,
    gpmfPayloadCount: extracted.timing.samples?.length || 0,
    availableStreams: available,
    streams,
    iphoneComparison: args.csv
      ? (() => {
          const videoStartMs = Number.isFinite(embeddedVideoStartMs)
            ? embeddedVideoStartMs
            : (args.gpx ? firstGpxTime(path.resolve(args.gpx)) : null);
          if (!Number.isFinite(videoStartMs)) {
            throw new Error("Could not derive UTC video start from GPX or embedded GPS telemetry.");
          }
          return comparePhoneWithGopro(
            loadPhoneSamples(
              path.resolve(args.csv),
              videoStartMs,
              Number.isFinite(embeddedVideoStartMs) ? "embedded-gps" : "gpx",
              args.runId,
            ),
            telemetryStreams,
          );
        })()
      : null,
    privacy: "GPS coordinates and full sensor samples are intentionally omitted.",
  };
  const json = `${JSON.stringify(summary, null, 2)}\n`;
  if (args.out) {
    fs.writeFileSync(path.resolve(args.out), json, "utf8");
    console.error(`Wrote ${path.resolve(args.out)}`);
  } else {
    process.stdout.write(json);
  }
}

export { embeddedGpsVideoStart, findStreams, gpsSpeedSamples, numericVector };

export async function readGoproStreams(mp4Path, streams) {
  const extracted = await gpmfExtract(streamMp4(mp4Path, percent => console.error(`  ${percent}%`)));
  return findStreams(await goproTelemetry(extracted, { stream: streams, repeatSticky: true, tolerant: true }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error?.stack || error);
    process.exitCode = 1;
  });
}
