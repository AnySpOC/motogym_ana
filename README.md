# Moto Gym Ana

Moto Gym Ana is a browser-based moto gymkhana timing prototype for iPhone.
It uses only built-in iPhone motion/orientation sensors to detect start,
stop, acceleration, braking, banking, and turning events.

## Files

- `index.html` - app screen
- `styles.css` - layout and visual design
- `app.js` - sensor filtering, event detection, timer, CSV export
- `manifest.webmanifest` - install metadata for iPhone home screen
- `sw.js` - offline cache for installed / revisited use
- `server.mjs` - local static server
- `docs/SYSTEM_DESIGN.md` - current system and filter design
- `docs/DATA_ANALYSIS_2026-09-13.md` - analysis of the supplied ride log
- `docs/generated/Gym_Ana_System_Design.docx` - illustrated Japanese system design document
- `docs/generated/Gym_Ana_Data_Analysis_Report.docx` - illustrated Japanese ride-data analysis report
- `docs/generated/Gym_Ana_Data_Analysis_2026-10-04.docx` - latest GoPro and iPhone comparison report
- `docs/assets/` - use-case, architecture, activity, class, state, and analysis charts
- `scripts/build_design_documents.py` - reproducible document and chart generator
- `scripts/analyze_gopro_mp4.mjs` - GoPro GPMF sensor extraction and iPhone comparison
- `scripts/analyze_video_motion.mjs` - forward-video motion and stop/move validation
- `tests/automatic-timing.simulation.test.mjs` - deterministic 60 Hz automatic timing scenarios
- `tests/automatic-timing.robustness.test.mjs` - seeded vibration, GPS, cadence, and mounting sweep
- `tests/recorded-log-regression.test.mjs` - anonymized October 18 motorcycle log gate
- `docs/SIMULATION_TESTS.md` - simulation matrix, acceptance criteria, and limitations
- `scripts/release_gate.mjs` - combined software release gate and report generator
- `.github/workflows/ci.yml` - GitHub push / pull-request regression gate
- `.github/workflows/pages.yml` - release-gated GitHub Pages deployment
- `docs/CI_CD_AND_LOGGING.md` - CI/CD, run logging, retention, and monitoring boundaries
- `docs/architecture_explorer.html` - local visual source and algorithm walkthrough
- `notebooks/gym_ana_architecture.ipynb` - executable source, EKF, timing, and log walkthrough
- `docs/GOPRO_MP4_ANALYSIS_2026-10-03.md` - three-run GoPro MP4 evaluation
- `docs/DATA_ANALYSIS_2026-10-04.md` - analysis and tuning from the latest field logs
- `docs/DATA_ANALYSIS_2026-10-12.md` - gymkhana-like GoPro, GPS, IMU, and timing validation
- `docs/DATA_ANALYSIS_2026-11-14.md` - v42 final three-run gate and corrected GoPro comparison

## Local check on PC

```powershell
cd C:\app\gym_ana\repo
node server.mjs
```

Open:

```text
http://127.0.0.1:4173
```

Use this only for desktop layout checks. iPhone sensor checks need Safari on
iPhone.

## Automated tests

Run the complete deterministic regression suite, including synthetic 60 Hz
iPhone motion/GPS scenarios:

```powershell
npm test
```

Use `npm run test:simulation` for automatic START/STOP scenarios only. See
[`docs/SIMULATION_TESTS.md`](docs/SIMULATION_TESTS.md) for the scenario matrix
and acceptance criteria.

Run the randomized robustness sweep with `npm run test:robustness`. Run
`npm run release:gate` to execute every software gate and update the JSON and
Markdown reports in `docs/generated/`.

Use `npm run test:soak` before an iPhone release candidate. It runs 200 seeded
conditions and stores the compact evidence in
`docs/generated/ROBUSTNESS_SOAK_LATEST.json`.

GitHub Actions runs the regression suite and product release gate on every push
and pull request. A separate Pages workflow deploys the six PWA shell files only
after the gate passes on `main`. Repository Settings > Pages must use **GitHub
Actions** as its source. See
[`docs/CI_CD_AND_LOGGING.md`](docs/CI_CD_AND_LOGGING.md).

## Local architecture walkthrough

Start the local documentation server:

```powershell
pnpm run docs:serve
```

Open `http://127.0.0.1:4173/docs/architecture_explorer.html`. It explains the
source layout, vehicle-axis calibration, vibration filtering, EKF, automatic
START/STOP, structured logs, and release gates without requiring Jupyter.

For an executable version, open
`notebooks/gym_ana_architecture.ipynb` in VS Code or Jupyter. The notebook reads
the current source and release report instead of embedding field CSV, GPX, MP4,
or location data.

## iPhone check

1. Put the PC and iPhone on the same Wi-Fi.
2. Start the server on the PC.
3. Find the PC Wi-Fi IPv4 address with `ipconfig`.
4. Open this URL in iPhone Safari:

```text
http://PC_IPV4_ADDRESS:4173
```

Example:

```text
http://192.168.1.23:4173
```

If the page opens but sensor permission does not appear, use HTTPS. iOS Safari
often blocks DeviceMotion / DeviceOrientation on plain HTTP LAN addresses.

## Install on iPhone

The easiest field-test setup is to publish with GitHub Pages, open the HTTPS
URL once, and install it to the iPhone home screen.

1. Open `https://anyspoc.github.io/motogym_ana/` in iPhone Safari.
2. Tap the Safari share button.
3. Tap "Add to Home Screen".
4. Launch "Gym Ana" from the home screen once while online.
5. Tap `Sensor ON` and confirm that G values react to iPhone movement.

After that first online launch, the service worker caches the app shell. The app
can then open again from the home screen even with weak or no network. Sensor
permission may still need to be granted from the installed app screen.

This is not an App Store install. It is a PWA-style home-screen install, which is
the fastest way to test this prototype on your own iPhone.

## Data storage

Runs are saved automatically on the iPhone with IndexedDB when STOP is detected.
The app stores both event data and raw sensor time series for each run.

Auto timing also keeps the latest five seconds in a fixed memory buffer. When
START is detected, those samples are stored with negative `time_ms` values. If
Auto waiting is cancelled without START, the buffer is saved as a `no-start`
diagnostic run. Pre-start samples omit latitude and longitude. At 60 Hz this
adds about 300 rows to a saved run without allowing the wait buffer to grow.

Saved per run:

- summary: duration, max speed, max / min G, max bank, max yaw, sample count
- events: START, STOP, ACCEL, BRAKE, TURN, BANK, SENSOR, ERROR, SAVE
- samples: time, longitudinal G, lateral G, estimated speed, bank, yaw rate, confidence
- gyro samples: device-axis X/Y/Z angular rate and vehicle-axis roll rate

The in-memory trace graph still keeps only the latest visible samples, but saved
runs keep up to 20,000 raw samples per run. At around 30 Hz this is roughly 11
minutes, which is much longer than a normal moto gymkhana run.

Use:

1. Tap `Sensor ON`.
2. Start the engine, tap `Calibration`, and keep the motorcycle still for four seconds.
3. Confirm that the `走行準備` panel shows the sensor, calibration, GPS, and device storage as ready.
4. Tap `Auto待機` for automatic timing or `手動開始` for manual timing.
5. Use `計測停止` when an automatic stop is not appropriate.
6. Select one or more saved runs with the checkboxes.
7. Use `選択JSON` or `選択CSV` to export only those runs. Multi-run CSV
   includes `run_id` and `started_at_iso` columns.
8. Use `選択削除` to remove selected runs from the device after confirmation, or
   use `全JSON` to back up every saved run.

IndexedDB is practical for field testing, but iOS can remove browser storage
when storage pressure is high. Export important data after practice.

The app requests persistent browser storage when `Sensor ON` is tapped and shows
the result in the `走行準備` panel. Timing is blocked if IndexedDB itself is not
available. A rejected or unsupported persistence request does not guarantee data
loss, but exported JSON remains the required backup for important sessions.

See [`docs/PRODUCT_RELEASE_READINESS.md`](docs/PRODUCT_RELEASE_READINESS.md) for
the current product-release decision and the remaining native iOS work.

## Sensor controls and graph

- `Sensor ON` requests permission and prepares the iPhone motion sensors and GPS.
  It does not integrate speed, draw a run graph, or save samples.
- `Sensor OFF` removes sensor listeners and resets live G / speed / variance values to zero.
- `Calibration` explicitly starts a four-second stationary calibration. Automatic
  and manual timing remain disabled until calibration completes successfully.
- The same four seconds learn a motorcycle-specific idle profile from the 95th
  percentile of filtered acceleration and gyro noise. The learned profile adjusts
  launch sensitivity, stationary limits, and the G deadband for the current bike
  and mount. It is relearned after every Sensor ON instead of reusing a stale mount.
- Completion requires at least 15 Hz input, a valid gravity magnitude, less than
  7 degrees of gravity-direction drift, low mean acceleration, and vibration below
  the abnormal-mount threshold. Failure remains visible with its reason.
- The three-axis acceleration passes through a low-pass filter before axis detection,
  event detection, and speed integration. Fast engine vibration is rejected, while
  automatic START requires sustained forward acceleration for about 0.14 seconds.
  Acceleration accumulated during that confirmation window is carried into the
  current speed, while the START event itself remains zero speed at time zero.
- For the best vibration baseline, perform the four-second calibration with the
  engine idling in the same state used while waiting for START.
- `Auto待機` first confirms low motion and a fresh stopped GPS speed for 0.6 seconds.
- After an automatic STOP is saved, Auto remains enabled and returns to standstill
  confirmation automatically. The next launch can start a new run without pressing
  `Auto待機` again.
  It then waits for sustained forward acceleration and starts
  timing. Enabling Auto while already moving cannot trigger START or lock the forward
  axis. Speed and run samples begin at the confirmed START.
- `Auto解除` cancels only the automatic launch wait.
- `手動開始` starts timing immediately. If a usable GPS fix was received
  within 2.5 seconds, its speed initializes the run instead of forcing 0 km/h.
- `計測停止` stops and saves either an automatic or manual run.
- Sensitivity changes detection thresholds and a small G deadband.
  - Low: fewer false detections, better for vibration tests.
  - Normal: default.
  - High: reacts earlier, but can false-trigger more easily.

The trace graph shows:

- green: longitudinal G
- cyan: lateral G
- amber: rolling G variance

`Vibration` shows the RMS magnitude of the high-frequency acceleration removed
by the engine-vibration filter. It is also written to CSV as `vibration_g`.

`G Var` is rolling variance for longitudinal / lateral G. If this value rises
while the bike is stopped, the mount or sensor noise is influencing the reading.
`Kalman P` is the current internal covariance estimate of the G filters.

The app also auto-detects the three-dimensional forward axis. The first clear
acceleration after `Auto待機` or `手動開始` is projected onto the horizontal
plane measured during calibration. This supports portrait, landscape, reversed,
and tilted mounts. Keep the mount rigid after calibration.

The three DeviceMotion angular-rate components are treated as the device X/Y/Z
gyro vector (`beta`, `gamma`, `alpha`). Stationary calibration removes the bias
of every axis, then the vector is projected onto the calibrated vehicle vertical
axis for yaw rate. This avoids assuming that `alpha` is always the motorcycle yaw
axis. The original three components and projected roll rate are saved for field
validation. GPS fix timestamp and observation age are also saved so that browser
delivery delay can be measured before delayed-observation correction is enabled.

Speed is estimated from acceleration and corrected with iPhone GPS when a
usable high-accuracy position is available. GPS continues to work outdoors
without Wi-Fi, although the first fix may take longer. The GPS card shows the
reported speed and horizontal accuracy. The app rejects fixes worse than 50 m
and clamps speed back to zero only when fresh GPS reports a stop, or when an
IMU-only run is already very slow immediately after braking. Low acceleration
alone is not treated as stationary because it can also mean constant-speed travel.

## Motion model

The app uses a lightweight extended Kalman filter rather than independent
one-dimensional filters. The state vector is:

```text
[speed, longitudinal_g, lateral_g, yaw_rate, bank_deg]
```

Prediction model:

```text
drive_g = 0.75 * measured_longitudinal_g + 0.25 * filtered_longitudinal_g
speed_k = speed_{k-1} + drive_g * g * dt
longitudinal_g, lateral_g, yaw_rate = decayed random walk
bank_deg = blended toward atan(lateral_g)
GPS speed = periodic scalar observation when accuracy is usable
fresh zero-speed GPS, or very-low-speed post-braking IMU evidence, clamps speed to zero
IMU gap > 0.5 s = log GAP and hard-sync speed on the next usable GPS fix
```

Observation model:

```text
z = [
  measured_longitudinal_g,
  measured_lateral_g,
  measured_yaw_rate,
  measured_bank_deg
]
```

The GPS observation is applied separately because it arrives much more slowly
than DeviceMotion samples.

No artificial drag is applied to speed. The accelerometer already observes net
vehicle acceleration, so subtracting a separate drag term caused constant-speed
runs to decay between GPS fixes. Speed process noise is `1.2 * dt`, and the GPS
speed sigma is scaled by `0.35`, allowing a fresh, accurate GPS observation to
correct accumulated integration error sooner. These values were replayed against
the independent GoPro data from 2026-10-04 and 2026-10-10.

## GoPro GPX synchronization

The CSV filename encodes the run start in UTC. GoPro GPX points also contain UTC
timestamps, so video time can be calculated as `csv_time - first_gpx_time`.
Compare a run reproducibly with:

```powershell
python scripts\analyze_synced_runs.py --csv <gym-ana.csv> --gpx <gopro.gpx> --video-duration <seconds>
```

The report includes overlap, video offset, sampling gaps, speed RMSE, bias,
correlation, and the best clock shift. It also derives course yaw rate from GPX
above 2.5 m/s and reports the best yaw sign and time alignment. Exact coordinates
remain in the local source files and are not required in a public issue.

## Multi-run replay evaluation

To scan existing CSV and GPX files recursively, reject low-quality pairings, and
compare 400 speed-model settings with date-held-out cross-validation, run:

```powershell
npm run evaluate:existing -- --root C:\Users\foxho\Videos
```

Add `--json <file>` to retain the machine-readable result. The evaluator fixes
each run's GPS time offset before comparing candidates, so each candidate is
scored against the same reference samples. See
`docs/EXISTING_DATA_REPLAY_2026-10-18.md` for the latest result and limitations.
Repeat `--root` to combine folders; duplicate CSV and GPX recordings are removed
by their time range and sample count.

## GoPro MP4 sensor comparison

Original GoPro MP4 files contain a `gpmd` telemetry track. It provides a much
higher-rate reference than GPX: the supplied HERO13 files contain accelerometer
and gyroscope data at about 200 Hz, plus gravity/orientation at about 60 Hz and
GPS at about 10 Hz. Install the analysis dependencies once:

```powershell
pnpm install
```

Then compare one recording with its iPhone CSV and GoPro GPX:

```powershell
pnpm analyze:gopro -- --mp4 <original.MP4> --csv <gym-ana.csv> --gpx <video.gpx> --out <summary.json>
```

The tool streams the MP4 in small blocks, searches axis direction, sign, and a
clock shift of +/-5 seconds, and compares 200 ms low-pass acceleration and 100 ms
low-pass angular rate. The summary intentionally omits coordinates and full raw
samples. Use the original uppercase `.MP4`; the supplied transcoded `(1).MP4`
copies no longer contain the telemetry track.

The transcoded `(1).MP4` copies can still be used for image-motion analysis. This
is faster than decoding the original HEVC files and does not need embedded
telemetry:

```powershell
pnpm analyze:video -- --mp4 <video (1).MP4> --gpx <video.gpx> --csv <gym-ana.csv> --out <motion.json>
```

The tool decodes grayscale 160x90 frames at 5 fps, calculates sparse optical
flow, compares it with GPX speed, and evaluates a per-video stationary/moving
threshold. It stores no frames and no coordinates.

The model is intentionally small enough to run in iPhone Safari. It is not a
full motorcycle multibody model; it is a sensor-fusion model for stable event
detection and field calibration.

## HTTPS option for iPhone sensors

One quick option is ngrok:

```powershell
cd C:\app\gym_ana\repo
node server.mjs
ngrok http 4173
```

Open the generated `https://...ngrok-free.app` URL on iPhone Safari, then tap:

1. `Sensor ON`
2. Start the engine, tap `Calibration`, and keep the motorcycle still for four seconds
3. Tap `Auto待機`
4. Move the iPhone forward to trigger START
5. Provide a fresh zero-speed GPS observation, or tap `計測停止`
6. Export CSV or JSON after the run

For the v50 field smoke gate, select one automatic run in the history and export
one `選択CSV`. Audit it with:

```powershell
npm run audit:field -- --csv "C:\path\to\gym-ana-selected.csv"
```

The audit checks v50/schema 12, START and STOP, pre-start and finalized post-STOP
samples, data quality, START/STOP decision latency and method, GPS reliability,
and at least one gentle launch for a normal multi-run gate. For the single v50
logging smoke run, pass `--minimum-runs 1 --minimum-gentle-runs 0`. `NO_START`
diagnostics are reported separately and do not count as failed runs.

For local video validation, use `node scripts/score_visual_stop.mjs EVENTS.json LABELS.json CLOCK_TOLERANCE_SEC`.
The events manifest contains `id`, `kind`, `set`, `zero` (UTC epoch milliseconds),
`appSec` and `gpsSec` (both relative to video zero). The scorer joins manually
labeled video time ranges, expands them by the supplied clock tolerance, and
reports development and holdout separately. It declares a winner only when the
absolute error is more than 100 ms better across the entire reference range.
Use `--allow-provisional` only for exploratory checks. Keep manifests, labels
and scoring output derived from field recordings outside the public repository.

To evaluate an experimental IMU-first stop timestamp without changing app
behavior, run `node scripts/replay_imu_stop.mjs EVENTS.json LABELS.json LOG.csv [...]`.
It uses directly reported GPS velocity at the fix time as an anchor, integrates
recorded longitudinal G, and evaluates the timestamp against the saved STOP.
This only replays the timestamp within the recorded run, not the live STOP
state machine or false-stop rate. Development and holdout are reported separately.

`node scripts/analyze_brake_observations.mjs EVENTS.json STATIONARY_WINDOWS.json LOG.csv [...]`
compares integrated longitudinal acceleration with GPS speed changes at the
original fix times. Stationary windows are video-relative `{id, videoRangeSec}`
records, not event transition labels. The residual estimated after STOP is
diagnostic only; do not use it to fit or score an earlier STOP in the same run.

`node scripts/replay_creep_start.mjs EVENTS.json LABELS.json LOG.csv [...]`
explores correcting an already recorded START from earlier rising direct GPS
fixes and IMU activity. It cannot detect a missed START; compare both endpoint
and whole-run error before adopting any correction. A day used to design this
hypothesis is not independent validation, regardless of its manifest label.

`node scripts/replay_paired_timing.mjs EVENTS.json LABELS.json LOG.csv [...]`
replays that START hypothesis alongside an earlier STOP estimate based on
continuous quiet IMU after braking and low-speed GPS support. It preserves the
recorded STOP and the 3-second cap as preconditions and only tests the saved
timestamp, not live detection. Its scores are exploratory, never release approval.

`node scripts/replay_ekf_timing.mjs EVENTS.json LABELS.json LOG.csv [...]`
adds the same sustained EKF speed check to both GPS arrival-time and fix-time
replays. It can confirm or reject existing timestamp candidates but cannot
recover a missed event or measure the live false-detection rate.

## Safety

For real riding tests, mount the iPhone firmly and test in a safe closed area.
Do not operate the phone while riding.
