# Gym Ana システム設計書

## 1. 文書情報

| 項目 | 内容 |
| --- | --- |
| 対象システム | iPhoneセンサーによるモトジムカーナ走行計測PWA |
| 対象版 | v47（低速前進・停止候補の表示とバンク角履歴） |
| 作成日 | 2026-09-20 |
| 公開先 | `https://anyspoc.github.io/motogym_ana/` |
| 主対象 | iPhone Safariおよびホーム画面へ追加したPWA |

## 2. 目的と適用範囲

Gym Anaは、車体へ固定したiPhoneの内蔵センサーだけを利用し、モトジムカーナ走行の発進、停止、加減速、旋回、バンクおよび走行時間を記録する試験用アプリである。

現在版は次の用途を対象とする。

- 発進および停止の自動検出
- 手動または自動による走行タイム計測
- 自動計測はジムカーナ会場などの閉鎖コースで、スタート地点から静止発進する運用を対象とする
- 前後G、左右G、ヨーレート、バンク角の推定
- IMU積分速度をGPS速度で補正した速度推定
- 走行単位の端末内保存とCSV、JSON出力
- 一度読み込んだ後のオフライン起動

公道用速度計、競技公式計時、安全制御または転倒検知装置としては使用しない。

## 3. 要求仕様

### 3.1 機能要求

| ID | 要求 |
| --- | --- |
| FR-01 | Sensor ON/OFFによりセンサー取得を明示的に開始、停止できること |
| FR-02 | Sensor OFF中は表示する計測値をゼロまたは未取得状態にすること |
| FR-03 | Calibration操作で静止補正を開始し、成功または失敗理由を表示すること |
| FR-04 | Auto待機とAuto解除により自動発進待ちを制御できること |
| FR-05 | 手動開始と計測停止により計測を明示的に開始、終了できること |
| FR-06 | 発進、停止、加速、減速、旋回、バンクを検出すること |
| FR-07 | GPSが利用可能な場合は推定速度の補正に使うこと |
| FR-08 | G、速度、バンク、旋回、分散、GPSを時系列保存すること |
| FR-09 | 保存済み走行をCSVまたはJSONで出力できること |
| FR-10 | 主要値を画面とグラフで確認できること |
| FR-11 | 保存走行のデータ品質を自動判定し、理由とともに出力できること |
| FR-12 | JSONバックアップを検証して端末保存へ復元できること |

### Automatic timing requirements

| ID | 要求 |
|---|---|
| AUT-01 | 自動計測の操作を受理したら待機中と表示し、準備不足・GPS未受信・移動中・発進可能を区別する。GPS未受信だけで待機ボタンを拒否しない。 |
| AUT-02 | 自動STARTは新しいGPSとIMUで静止を確認した後に限る。GPS速度が欠測しても、良好な複数のGPS位置から静止を裏づけられる場合は発進を待てる。GPS未取得または移動中の待機はSTARTではない。 |
| AUT-03 | IMUによる停止候補は未確定とし、再加速で解除する。自動STOPの確定・保存は複数のGPS測位による停止確認を必要とする。保存する終了時刻は、制動後の静止候補を複数のGPS測位が裏づける場合に限り補正できる。確定時の証拠が発進待ちの静止条件も満たしていれば、待機をやり直さず次走を待つ。 |
| AUT-04 | 同一候補版のソフトウェア試験とiPhone実機試験を区別し、走行原本・映像・実測ラベルを公開しない。 |

対応する[実装設計](CODE_DESIGN.md#automatic-timing-traceability)、[試験](SIMULATION_TESTS.md#automatic-timing-regression)、[運用](PRODUCT_RELEASE_READINESS.md#automatic-timing-runbook)を参照する。

### 3.2 非機能要求

| ID | 要求 |
| --- | --- |
| NFR-01 | iPhone SafariのHTTPS環境で動作すること |
| NFR-02 | PWAキャッシュ後はWi-Fiなしで起動できること |
| NFR-03 | 60 Hz程度のDeviceMotion入力を端末内で処理できること |
| NFR-04 | 1走行あたり最大20,000サンプルを保持すること |
| NFR-05 | データは外部送信せずIndexedDBへ保存すること |
| NFR-06 | センサーまたはGPSが利用できなくても画面が停止しないこと |

## 4. システム構成

![システム構成図](assets/architecture_diagram.png)

```text
iPhone sensors
  DeviceMotion: acceleration, accelerationIncludingGravity, rotationRate
  DeviceOrientation: gamma
  Geolocation: position, speed, heading, accuracy
          |
          v
  Calibration and vehicle-axis projection
          |
          v
  Motion EKF <-------- GPS scalar speed update
          |
          +----> Event detector
          +----> Timer and graph
          +----> Run sample builder
                         |
                         v
                  IndexedDB / CSV / JSON
```

| ファイル | 責務 |
| --- | --- |
| `index.html` | 操作、状態、指標、グラフ、履歴の画面構造 |
| `styles.css` | iPhoneとPC向けレスポンシブ表示 |
| `app.js` | センサー、補正、EKF、GPS融合、検出、保存、出力 |
| `sw.js` | アプリシェルのオフラインキャッシュ |
| `manifest.webmanifest` | ホーム画面追加用PWA情報 |
| `tests/motion-model.test.mjs` | 推定器とCSV形式の回帰テスト |
| `tests/app-simulation-harness.mjs` | 本番`app.js`へ仮想IMU/GPSを入力する60 Hz試験環境 |
| `tests/automatic-timing.simulation.test.mjs` | 自動START/STOP、連続走行、振動、取付方向の合成時系列試験 |
| `tests/automatic-timing.robustness.test.mjs` | 振動、GPS周期、センサー周期、取付方向を変える固定seed耐性試験 |
| `tests/recorded-log-regression.test.mjs` | 座標と絶対時刻を除去した実走固定データの回帰試験 |
| `scripts/release_gate.mjs` | 全ソフトウェア試験の実行とリリース判定レポート生成 |
| `scripts/lib/model_selection.mjs` | 日単位の入れ子検証、時系列保留、ブートストラップによる過学習防止 |

コード単位の責務、状態、データフロー、変更手順は[`CODE_DESIGN.md`](CODE_DESIGN.md)に記載する。

## 5. 動作状態

![状態遷移図](assets/state_transition_diagram.png)

| 状態 | 内容 | 主な遷移 |
| --- | --- | --- |
| `idle` | 初期待機 | Sensor ONで`sensor-on` |
| `calibrating` | Calibration操作後の4秒間静止補正 | 成功または失敗後`sensor-on` |
| `sensor-on` | センサー取得中、未計測 | Calibrationで`calibrating`、Auto待機で`armed`、手動開始で`running` |
| `armed` | 自動静止確認および発進待ち | 静止確認後、前後Gしきい値超過で`running` |
| `running` | 計測中。自動計測では停止条件成立中に「停止候補中」と表示 | GPSを含む自動停止、計測停止、Sensor OFFで`stopped` |
| `stopped` | 手動計測完了、割込み終了、保存済み | Auto待機、手動開始またはSensor OFF |
| `sensor-off` | センサー停止 | Sensor ONで`sensor-on` |

Auto待機と手動開始はキャリブレーション成功後だけ有効になる。補正状態は`not-run`、`running`、`complete`、`failed`で保持し、失敗時は理由を画面に残す。
`sensor-on`では権限取得とGPS測位準備だけを行い、速度積分、グラフ追加、走行サンプル保存は行わない。`armed`では低運動かつ新鮮なGPS停止を600 ms確認してからSTART判定を有効にする。GPSが未取得または失効している場合はSTART判定を有効にしない。確認前後とも表示速度は0とする。

### 5.1 ユースケース図

![ユースケース図](assets/use_case_diagram.png)

### 5.2 自動計測アクティビティ図

![自動計測アクティビティ図](assets/activity_diagram.png)

### 5.3 論理クラス図

![論理クラス図](assets/class_diagram.png)

実装は単一の`app.js`を中心とするが、クラス図では保守時の責務を明確にするため、状態、推定、センサー、GPS、保存、走行データの論理クラスへ分解している。`MotionEkf`だけが実クラスで、その他は状態オブジェクトと関数群で構成される。

## 6. センサーと座標系

### 6.1 入力

- `acceleration`: 重力を除いた端末X、Y、Z加速度、単位 `m/s^2`
- `accelerationIncludingGravity`: 重力を含む端末X、Y、Z加速度
- `rotationRate.beta/gamma/alpha`: 端末X/Y/Z軸の角速度、単位 `deg/s`
- `DeviceOrientation.gamma`: 3軸姿勢推定が成立しない場合のバンク角補助値
- `GeolocationCoordinates.speed`: GPS速度、単位 `m/s`
- `accuracy`: 水平位置精度、単位 `m`
- `heading`: GPS方位、単位 `deg`

加速度は標準重力加速度 `g0 = 9.80665 m/s^2` で除算し、G単位へ変換する。

### 6.2 静止キャリブレーション

Sensor ONはセンサー取得だけを開始する。利用者がCalibrationを押した後、`Tcal = 4.0 s`の静止サンプル平均から次を求める。

```text
b_a = mean([a_x, a_y, a_z])
b_w = mean([gyro_x, gyro_y, gyro_z])
g_d = normalize(mean(accelerationIncludingGravity))
```

`b_a`は加速度オフセット、`b_w`は3軸ジャイロオフセット、`g_d`は端末座標上の静止重力方向である。走行中の補正済み加速度は`a_c = a_raw - b_a`とする。

完了条件は、入力15 Hz以上、60サンプル以上、平均加速度0.12 G以下、重力大きさ0.75から1.25 G、前半と後半の重力方向差7度以下、振動RMS 0.6 G以下である。条件外は`failed`として理由を表示する。

### 6.3 エンジン振動除去

補正済み3軸加速度は、車体座標の決定、イベント判定、速度積分の前に時定数`0.08 s`の一次低域通過フィルタへ通す。

```text
alpha = 1 - exp(-dt / 0.08)
a_lp = a_lp + alpha * (a_c - a_lp)
```

エンジン振動は正負が高速に反転するため`a_lp`では減衰し、持続する車体加減速は残る。`a_c - a_lp`の二乗平均を時定数`0.35 s`で追跡し、振動量`vibrationG`として内部保持する。Auto待機後は2.5秒以内のGPS観測が存在し、その速度が`0.8 m/s`未満かつ低運動である状態を`600 ms`確認した場合だけ発進待ちに入る。GPS未取得、GPS失効、走行中は発進待ちを成立させない。その後は、前後Gが学習済みしきい値を`100 ms`継続する強発進、または緩発進しきい値を`350 ms`継続する緩発進のどちらかでSTARTを成立させる。緩発進しきい値は`max(0.12 G, stationaryG + 0.04 G, startG * 0.72)`とし、学習済みしきい値を上限とする。計測開始時刻は候補区間の先頭へ戻す。この確認区間の前後Gは仮積分して現在速度へ引き継ぎ、STARTイベントは時刻0、速度0として記録する。

静止補正は、START待機時と同じエンジンアイドリング状態で実行することを推奨する。回転数や取付状態が大きく変わった場合は、再度Calibrationを実行する。

### 6.4 車体個体学習

Calibrationの4秒間を、現在のバイク、アイドリング状態、端末取付状態に対する教師付きの「停止」データとして使う。各サンプルから平均加速度とジャイロバイアスを除去し、加速度には実処理と同じ時定数`0.08 s`の低域通過フィルタを再生する。水平加速度振幅と車体鉛直軸まわり角速度の95パーセンタイルを、それぞれ`noise_g_p95`、`noise_yaw_p95`として求める。

```text
start_g_normal = clamp(max(0.10, 4 * noise_g_p95), 0.10, 0.24)
stationary_g = clamp(0.04 + 1.5 * noise_g_p95, 0.04, 0.09)
stationary_yaw = clamp(4 + 1.5 * noise_yaw_p95, 4, 12)
deadband_g = clamp(1.25 * noise_g_p95, 0.008, 0.05)
```

発進しきい値は感度設定の倍率をさらに適用する。学習値には上下限を設け、異常振動で判定が無制限に鈍くなることを防ぐ。この個体学習は大規模なニューラルネットワークではなく、1台のバイクで少量データから安定して適応できる統計モデルである。取付角度とエンジン状態への依存が強いため永続化せず、Sensor ON後のCalibrationごとに再学習する。学習値は走行JSONの`calibration.bikeProfile`へ保存する。

### 6.5 車体座標の決定

発進待ちまたは走行中に、補正済み加速度から重力方向成分を除く。

```text
a_h = a_c - dot(a_c, g_d) * g_d
```

Autoの静止確認完了後または手動計測中に、`|a_h| >= 0.08 G`となる方向を100 ms集積し、方向の内積が`0.8`以上で連続する場合だけ平均方向を車体前方向として固定する。80 msを超える欠測または約37度を超える方向変化があれば候補をリセットする。Autoを再待機するたびに前後軸を未確定へ戻す。最初の1サンプルだけで軸を決めないため、衝撃、エンジン振動、発進直後の旋回による軸誤認を抑える。

前後軸が未確定の間はバンク角を`0 deg`とし、端末固有の`DeviceOrientation.gamma`を車体バンク角として使用しない。これにより取付角度が初期バンクへ混入することを防ぐ。

```text
e_forward = normalize(a_h)
e_lateral = normalize(cross(g_d, e_forward))
longitudinal_g = dot(a_c, e_forward)
lateral_g = dot(a_c, e_lateral)
```

現在重力方向`g_now`から、バンク角の低周波観測値を次式で求める。

```text
bank_gravity = atan2(dot(g_now, e_lateral), dot(g_now, g_d))
```

旋回中の加速度は重力方向へ混入するため、`bank_gravity`をそのまま最終バンク角にはしない。車体前後軸へ射影したジャイロ角速度を短周期の変化、重力角を長周期のドリフト補正として融合する。

## 7. 状態推定

### 7.1 状態ベクトル

現行推定器は5状態の拡張カルマンフィルタである。

```text
x = [v, a_long, a_lat, yaw_rate, bank]^T
```

- `v`: 前進速度、`m/s`
- `a_long`: 前後加速度、G
- `a_lat`: 左右加速度、G
- `yaw_rate`: ヨーレート、`deg/s`
- `bank`: バンク角、`deg`

### 7.2 物理モデル

サンプル間隔を`dt`とする。加速度センサーはエンジン駆動力と走行抵抗を合成した車体の正味加速度を観測するため、速度へ別の走行抵抗項は加えない。

```text
a_drive = 0.75 * measured_long_g + 0.25 * a_long_(k-1)
v_k = max(0, v_(k-1) + a_drive * g0 * dt)
a_long_k = a_long_(k-1) * exp(-dt / 0.7)
a_lat_k = a_lat_(k-1) * exp(-dt / 0.7)
yaw_k = yaw_(k-1) * exp(-dt / 0.5)
bank_k = bank_(k-1) - roll_rate * dt
```

状態遷移ヤコビアン`F`で共分散を予測する。

```text
P_k^- = F P_(k-1) F^T + Q
```

`Q`は速度、加速度、ヨー、バンクのモデル誤差を表す。2026-10-04と2026-10-10のログ再生に基づき、速度のプロセスノイズは`1.2 * dt`とする。バンク角はロール速度が大きいほど予測誤差も大きくなるため、`(1 + min(3, |roll_rate| / 45)) * dt`とする。速度のプロセスノイズを振動に応じて増加させる案は9走行の日別一貫性を満たさなかったため採用しない。`dt`は`0.005`から`0.12 s`へ制限し、Safari停止復帰時の過大積分を防ぐ。

### 7.3 IMU観測モデル

```text
z_imu = [measured_long_g, measured_lat_g, measured_yaw_rate, measured_bank]^T
H_imu = [0 I_4]
```

更新式は次のとおり。

```text
y = z - Hx
S = HPH^T + R
K = PH^T S^-1
x = x + Ky
P = (I - KH)P
```

観測ノイズは固定値ではなく、静止キャリブレーション、エンジン振動、重力品質から毎サンプル決める。前後Gと左右Gの基準分散は`0.012`、ヨーの基準分散は`max(9, calibration_yaw_noise_p95^2)`、バンク角の基準分散は`30`である。

```text
vibration_scale = 1 + min(2, (vibration_g / 0.25)^2)
gravity_scale = 1 + min(8, (|norm(gravity) - 1| / 0.08)^2)
R_long = R_lat = 0.012 * vibration_scale
R_yaw = max(9, yaw_noise_p95^2) * yaw_vibration_scale * gravity_scale
dynamics = |a_long| + |a_lat| + vibration_g
R_bank = 30 * exp(min(4, 2 * dynamics)) * gravity_scale
```

4観測はスカラーで順次更新する。各イノベーションを予測標準偏差の6倍へ制限し、瞬間的な衝撃やジャイロ異常値が状態全体へ伝播するのを防ぐ。更新後は共分散行列を対称化し、対角値へ正の下限を設ける。制限発生は`imu_innovation_clipped`へ記録する。

これは2026-10-11のGoPro重力姿勢との比較で、ロールレート符号`-1`、補正時定数約`0.7 s`、運動量係数`2`がGPS同期の良好な2走行で共通して改善した結果に基づく。動的な旋回中はジャイロを優先し、低運動時に重力角へ戻す。

DeviceMotionの角速度`beta`、`gamma`、`alpha`を端末X、Y、Z軸の3次元ベクトルとして取得する。静止キャリブレーションで各軸のバイアスを除去する。`accelerationIncludingGravity - acceleration`で走行加速度を除いた重力ベクトルを求める。車体がバンクすると端末座標上の世界鉛直軸も変化するため、ヨーレートは各サンプルの重力ベクトルへ射影する。ロールレートはキャリブレーション後に確定した車体前後軸へ射影する。

```text
omega_device = [rotationRate.beta, rotationRate.gamma, rotationRate.alpha]
omega_corrected = omega_device - gyro_bias_vector
yaw_rate = dot(omega_corrected, normalize(current_gravity_vector))
roll_rate = dot(omega_corrected, calibrated_forward_vector)
```

これにより、端末Z軸と車体鉛直軸が一致するという仮定に加え、旋回中もキャリブレーション時の鉛直軸が不変という仮定を取り除く。前後軸確定後はロールレートも記録する。

定常で横滑りのない旋回では、速度`v`、世界鉛直軸まわりのヨーレート`r`、バンク角`phi`に次の関係がある。

```text
g0 * tan(phi) = v * r
```

ただし、ジムカーナの切り返し、加減速中、低速の舵角旋回、タイヤの横滑りでは成立しない。2026-10-31ログへ常時適用した速度疑似観測は現行速度より誤差が大きかったため、速度更新には使わない。`v >= 2 m/s`、`|yaw_rate| >= 4 deg/s`、`|bank| >= 3 deg`、`|roll_rate| <= 15 deg/s`の区間だけ期待バンク角との差を`turn_consistency_deg`へ記録し、今後の成立区間抽出に使う。

### 7.4 GPS速度観測

GPS速度が取得できる場合は`z_gps = speed`を使う。取得できない場合は、連続するGPS位置からHaversine距離を求めて速度を算出する。

```text
H_gps = [1, 0, 0, 0, 0]
```

直接速度の基準標準偏差は`clamp(accuracy * 0.06, 0.4, 3.0)`、位置差速度は`clamp(accuracy * 0.25, 1.2, 5.0)`とし、実走ログに基づく倍率`0.35`を掛ける。最終値は`0.15 m/s`未満にしない。水平精度が50 mを超える測位、負速度、90 m/sを超える速度は更新に使わない。

GPS更新周期はIMUより遅いため、IMU更新とは独立したスカラー観測更新として実装する。同一または逆行したGPS観測時刻は表示値として受信してもEKFへ再投入しない。単一観測の共分散更新はJoseph形式を使い、長時間更新時の対称性と正定値性を保つ。

手動開始で2.5秒以内の有効GPS速度がある場合は、走行中の開始に備えて速度状態をその値で初期化する。自動発進は従来どおり停止状態から開始する。

DeviceMotionのサンプル間隔が0.5秒を超えた場合は`GAP`を記録する。欠測後の次の有効GPSで速度状態と共分散を再初期化し、`SYNC`を記録する。長時間欠測中の加速度は復元できないため、GPSを回復基準とする。

### 7.5 ゼロ速度更新

低運動状態に加えて停止根拠が450 ms続いた場合だけ、速度をゼロへ拘束する。走行中の低運動状態だけでは等速走行と区別できないため、停止とは判定しない。

```text
|a_long| < stationary_g
|a_lat| < stationary_g
|yaw_rate| < stationary_yaw
かつ、GPSが2.5秒以内の観測で0.8 m/s未満
かつ、異なるGPS観測が複数あり、0.15 m/s未満が0.9秒継続し、その間の位置変位が1.5 m以下
または、0.8 m/s未満が2.2秒継続し、その間の位置変位が0.75 m以下
```

START時にも速度状態と速度関連共分散をゼロへ戻し、発進待ち中の積分値を走行へ持ち越さない。

## 8. イベント検出

| 感度 | START G | 加速 G | 減速 G | 旋回 deg/s | バンク deg | deadband G |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 低 | 0.22 | 0.32 | -0.34 | 48 | 24 | 0.035 |
| 標準 | 0.16 | 0.26 | -0.30 | 40 | 20 | 0.025 |
| 高 | 0.12 | 0.19 | -0.22 | 30 | 15 | 0.014 |

表のSTART Gとdeadband Gは個体学習がない場合の基準値である。Calibration成功後は車体個体学習値へ感度倍率と安全上下限を適用する。

自動STOPの確定・保存は、低運動状態と複数GPS観測による停止根拠がそろい、START後1.5秒を超えた場合に行う。早期候補はIMUだけで表示できるが、確定させない。GPS停止根拠には継続確認が含まれ、確定後に950 msを追加して待たない。既存の時刻補正はGPSで裏づけられた時刻を上限とし、GPS推定から3秒を超えてさかのぼらない。候補表示だけでは保存時刻を変更しない。GPSなしの自動STOPは行わず、完全に停車してから手動で終了できる。候補状態とGPS停止診断は`auto_stop_candidate`、`imu_first_stop_preview`、`gps_stop_evidence`、`gps_stop_observation_count`、`gps_stop_dwell_ms`、`gps_stop_displacement_m`へ保存する。

自動STOPした走行はスナップショットをIndexedDBへ保存し、AutoをONのまま新しい`armed`状態へ移る。発進待ちの静止条件も満たしたSTOPでは次走の発進待ちを即時成立させ、満たさない場合は静止を再確認する。同時にSTOP検出後5秒間のIMUとGPSを`poststop`診断サンプルとして前走へ追記し、同じ走行IDで保存を更新する。次走が5秒以内に始まっても、`poststop`は前走のタイム、最高速度、G集計から除外する。Sensor OFFまたは画面切替では取得済みの範囲までを`interrupted`として確定する。手動停止、Sensor OFF、画面切替による`INTERRUPT`では自動再待機しない。

Auto待機中は直近5秒の推定値と判定診断値を固定長リングバッファへ保持する。START成立時はSTART候補先頭を0 msとして、発進前を負の`time_ms`で走行データへ移す。STARTしないままAuto OFF、Sensor OFF、画面切替となった場合は、直前5秒を`NO_START`イベント付きの`no-start`診断走行として保存する。待機中の診断サンプルは緯度・経度を保存しない。

### ナビ併用とバックグラウンド

GoProはモデル評価用の独立した正解データであり、本番計測には不要である。iOSのWebアプリは、ナビアプリなどを前面にするとモーションセンサーの継続取得を保証できない。そのため本アプリは走行中に画面切替を検知すると、その時点を`INTERRUPT`として「ナビ/画面切替で計測中断」を記録し端末へ保存する。通常の`STOP`と区別し、走行サマリーの`status`を`interrupted`とする。発進待ち中の画面切替ではAuto待機を解除する。OS終了時の損失を小さくするため、走行中は15秒ごとにも同一走行IDでIndexedDBへ復旧用チェックポイントを保存する。本番ではナビを先に開始し、音声案内を利用して本アプリを前面に戻してからAuto待機を開始する。

## 9. データ設計

### 9.1 走行単位

各走行は次の構造でIndexedDBへ保存する。

```text
run
  id
  startedAtIso / endedAtIso / durationMs
  calibration
  summary
  events[]
  samples[]
```

### 9.2 主要サンプル項目

| 項目 | 単位 | 内容 |
| --- | --- | --- |
| `timeMs` | ms | STARTからの経過時間 |
| `longG`, `latG` | G | EKF後の前後、左右加速度 |
| `speedKmh` | km/h | IMUとGPSを融合した推定速度 |
| `gpsSpeedKmh` | km/h | GPS観測速度 |
| `gpsAccuracyM` | m | GPS水平精度 |
| `latitude`, `longitude` | deg | GPS位置 |
| `gpsHeadingDeg` | deg | GPS方位 |
| `gpsTimestampMs`, `gpsAgeMs` | ms | GPS測位時刻と受信時点の観測経過時間 |
| `gpsObservationSequence` | count | 時刻が前進したGPS観測の通番。CSVでは`gps_observation_sequence` |
| `bankDeg` | deg | バンク角 |
| `gravityBankDeg` | deg | 重力ベクトルだけから求めたバンク観測角。CSVでは`gravity_bank_deg` |
| `yawRate` | deg/s | ヨーレート |
| `gyroX`, `gyroY`, `gyroZ` | deg/s | 端末座標系の生3軸角速度 |
| `rollRate` | deg/s | 車体前後軸へ射影した角速度 |
| `vibrationG` | G | 低域通過フィルタで除去した高周波振動のRMS |
| `longGVariance`, `latGVariance` | G^2 | 移動窓分散 |
| `kalmanVariance` | mixed | 主要状態共分散の平均指標 |
| `confidence` | % | 入力有無、周期、姿勢値による簡易指標 |
| `gpsStopEvidence` | bool | 複数GPS観測による停止根拠の成立状態 |
| `gpsStopObservationCount` | count | 連続低速GPS観測数 |
| `gpsStopDwellMs` | ms | 連続低速GPS観測の継続時間 |
| `gpsStopDisplacementM` | m | 連続低速GPS観測の始点と終点の距離 |
| `phase` | enum | `prestart`、`running`、`poststop`。`poststop`は判定検証専用 |

走行本体のサンプル上限は20,000件である。60 Hzでは約5.6分、30 Hzでは約11.1分に相当する。これとは別にSTOP後診断を最大600件保持する。

走行品質は入力の解析可否を表す。v39では自動STARTに最も近いiPhone GPS速度も`quality.metrics.startGpsSpeedKmh`へ保存し、2 km/hを超える場合は`AUTO_START_GPS_MOVING`で25点減点して`review`対象にする。これはGPSを正解値とみなす判定ではなく、STARTが実発進より遅れた可能性を抽出する監査指標である。手動開始は対象外とする。

## 10. 保存とオフライン

- IndexedDBのDB名は`moto-gym-ana`、ストア名は`runs`とする。
- STOPまたはINTERRUPT時に走行データを自動保存する。
- CSVはイベント行とサンプル行を同じ列定義で出力する。
- 履歴のチェックボックスで任意の走行を複数選択し、選択JSONまたは選択CSVを1ファイルで出力できる。
- 複数走行CSVは`run_id`と`started_at_iso`で走行を識別する。
- 選択削除は確認後にIndexedDBから対象だけを削除する。
- JSONはキャリブレーションベクトルを含むため、詳細解析ではJSONを優先する。
- ログschema v3はv2の項目に加え、GPS速度残差を制限したかを`gps_innovation_clipped`へ保存する。
- ログschema v4は`gravity_error_g`、`turn_consistency_deg`、`imu_innovation_clipped`を追加する。
- ログschema v5は複数GPS観測による停止根拠、観測数、継続時間、位置変位を追加する。
- ログschema v6はSTOP後5秒の`poststop`診断サンプルと、取得状態・件数をdiagnosticsおよびsummaryへ追加する。
- ログschema v7はGPS観測通番を追加し、重複・逆行した測位がフィルタへ再投入されていないことを監査可能にする。
- ログschema v9は`strong_start_candidate_hold_ms`、`gentle_start_threshold_g`、`start_detection_mode`、`start_gps_speed_kmh`を追加し、GoProがない実走でもSTART判定を監査可能にする。
- ログschema v10は候補開始からSTART確定までの`start_decision_latency_ms`を追加する。強発進と緩発進で異なる確認時間を、イベント時刻のバックデート量と分離して監査する。
- Service Workerは`moto-gym-ana-v47`としてアプリシェルをキャッシュする。オンライン時はネットワークから最新版を取得し、失敗時だけキャッシュへフォールバックする。新しいService Workerが有効になった場合は画面を1回再読込する。
- 計測開始ボタンは前提条件不足でも押下できる。センサーまたは補正が不足する場合はイベントログへ理由を表示し、端末保存が一時的に利用不可の場合はIndexedDB接続を破棄して1回再接続する。履歴には手動の「保存を再確認」ボタンも表示する。
- 画面上部に実行中のアプリ版を常時表示し、実走前に解析対象の版を確認できるようにする。
- 走行準備パネルはセンサー、キャリブレーション、GPS鮮度、端末保存、自動待機を個別表示する。端末保存DBが利用できない場合は計測開始を禁止する。
- GPS鮮度はブラウザへの受信から2.5秒以内だけでなく、GPS観測時刻も2.5秒以内であることを要求する。キャッシュされた古い位置情報ではAuto準備を成立させない。
- Sensor ON操作時にStorage APIの永続化を要求する。未対応または拒否でもIndexedDBが利用可能なら計測できるが、重要ログの外部出力は引き続き必要である。
- iOSは容量圧迫時にWebデータを削除する可能性があるため、重要データは走行後に出力する。

## 11. 試験設計

### 11.1 自動試験

`npm test`は単体回帰と60 Hz合成時系列シミュレーションを連続実行し、いずれかのAssertionが不成立なら終了コード1を返す。`tests/motion-model.test.mjs`で次を検証する。

- 4秒静止後にキャリブレーションが完了すること
- 静かな車体では発進しきい値が安全下限まで下がり、振動増加時はしきい値と停止判定幅が自動的に上がること
- 重力方向が正規化されること
- 3軸ジャイロが端末取付角度によらず車体鉛直軸へ射影されること
- 3軸前方向が発進加速度で決定されること
- 走行中を示すGPS速度でAuto待機を有効にしてもSTARTせず、静止確認後にだけ発進待ちになること
- STARTイベントが時刻0、速度0 km/hで、確認区間の積分速度が現在値へ引き継がれること
- 0.3 Gを2秒与えた速度が物理的範囲に収まること
- 低運動だけでは走行中の速度が0へ拘束されないこと
- 新鮮なGPS停止観測で速度が0へ戻り自動停止すること
- 自動STOP後にAutoを維持して再静止確認へ戻り、ボタン再操作なしで2走目をSTARTできること
- 手動停止、Sensor OFF、画面切替中断では自動再待機しないこと
- GPS観測で速度状態が補正されること
- 走行中の手動開始で新鮮なGPS速度が初期値になること
- 0.5秒超のIMU欠測で`GAP`を記録し、次のGPSで`SYNC`すること
- CSVの全行が同じ列数になること

`tests/automatic-timing.simulation.test.mjs`は本番の`app.js`を仮想iPhone環境で動かし、エンジン振動中の誤START、走行中Auto ON、GPS未取得、START検出遅延、短時間停止、正式STOP、保存、再待機、連続2走、Sensor OFF、3種類の取付方向を検証する。外部データを使わず決定論的に再実行できる。詳細な入力と合格基準は`docs/SIMULATION_TESTS.md`に定義する。

v35では同一GPS時刻10回と逆行GPS時刻1回を注入し、速度状態と観測通番が変化せず、次の新しいGPS時刻だけが観測更新されることも決定論的に検証する。v42では1 Hz GPSと約1秒の更新揺らぎを入力し、位置滞留の停止根拠が更新間で消失せず、約3.1秒でSTOPすることを検証する。

v43のログschema 11は、`stopEvidenceOnsetTimeMs`、`stopConfirmedTimeMs`、`stopDecisionLatencyMs`、`stopDetectionMethod`、`stopGpsReliability`を追加する。推定された計測終了時刻と、画面・保存が確定した時刻を分離する。STOP後診断は5.1秒の独立タイマーでも最終化し、完了方式を`postStopFinalizedBy`へ保存する。

v44はschema 11を維持し、既存のイベントGPS列へSTART判定時の速度、精度、取得元、信頼度、GPS時刻とageを格納する。Auto READYは低速値だけで成立させず、500 ms以上連続する複数GPS点の変位3 m以内を要求する。長時間走行では発進前バッファと開始後3秒を固定保持する。

v45のschema 12は、`stopImuEvidenceOnsetTimeMs`、`stopTimingAdjustmentMs`、`stopBrakeContextMs`を追加する。直近8秒以内に前後Gが-0.05 G未満となり、その後に低運動かつGPS 0.35 m/s以下へ入った時刻をIMU候補とする。v46はGPS strictまたはdwellの推定時刻より早く、差が3秒以内の場合だけ採用し、`stopTimingAdjustmentMs`を-3000〜0 msに制限する。減速なし、惰性が長い場合、候補が古い場合、またはIMU候補がGPS推定より遅い場合は従来GPS時刻を使う。

v36の停止根拠ラッチは、確定時の先頭位置をアンカーとし、再移動、GPS速度0.8 m/s以上、GPS非鮮度で解除する。位置滞留には平均速度0.4 m/s以下、隣接GPS間隔1.6秒以内を要求し、徐行とGPS欠測前後の根拠結合を防ぐ。

START固定seed耐性試験は24条件を生成し、30〜100 Hzで誤START 0件、未検知0件、START遅延P95 300 ms以下を合格条件とする。STOP耐性試験は36条件でGPS 0の3連続バーストと重複、3.2秒のGPS欠測、1.8〜2.8 km/hの徐行、250〜1200 msのGPS間隔、位置ノイズ、3取付方向、30〜100 Hz、再待機、STOP後保存を検証し、誤STOP・未検知・再待機失敗・保存失敗0件、STOP遅延P95 5.5秒以下を要求する。匿名実走固定データは10月18日の自動START/STOPを位置情報なしで保持する。`npm run release:gate`は単体、合成、START耐性、STOP耐性、実走固定データを実行する。

連続走行耐久試験は30、60、100 Hzで各8走、合計24走を同一セッションで実行する。STOP後5秒保存と次走が重なる状態を作り、走行ID重複0件、保存欠落0件、再待機失敗0件、前走集計への次走データ混入0件を要求する。

リリース候補では`npm run test:soak`によりSTARTを200条件、`npm run test:stop-soak`によりSTOPを120条件へ拡大する。STOPの現在証跡は誤STOP・未検知・再待機失敗・保存失敗0件、遅延P95 2.956秒、最大3.367秒である。STARTの現在証跡は誤START 0件、未検知0件、P95 289 msである。

### 11.2 iPhone実機試験

1. 固定状態でSensor ONし、4秒間静止する。
2. GPS精度20 m以下を目安に待つ。
3. 既知距離20 m以上の直線を一定方向に走る。
4. 静止、発進、一定速、制動、完全停止を含める。
5. CSVとJSONを出力し、GPS速度、推定速度、動画または距離時間速度を比較する。
6. 右旋回と左旋回を行い、ヨーとバンクの符号を確認する。
7. GoPro GPXから速度2.5 m/s以上の方位変化率を算出し、ヨーの符号、遅延、RMSE、相関を比較する。

### 11.3 既存ログ再生

`scripts/evaluate_existing_runs.mjs`は指定ディレクトリ以下のCSVとGPXをUTC時刻で自動対応付けし、2秒を超える欠測で連続区間へ分割してから、品質条件を通過した区間へ速度モデル候補を再生する。再生器は本体と同じ速度・前後Gの2状態部分と共分散更新を使用する。走行ごとのGPS時間差は候補探索前に固定し、日付単位で1日を評価用に隠す交差検証を行う。

`--root`は複数回指定でき、時刻範囲とサンプル数が同じCSV/GPXは重複除外する。選択CSVではファイル名のエクスポート時刻ではなく、内部の`started_at_iso`を走行開始時刻として使用する。GoPro MP4しかない場合は`analyze_gopro_mp4.mjs --gpx-out`で内蔵GPSをローカルGPXへ変換できる。位置を含むGPXはGitへ格納しない。

波形評価とは別にUTCをずらさない実時間評価を行い、GPS更新間の加速度補間、加速度倍率、バイアス学習、遅延補償を探索する。候補はサンプル単位ではなく日付単位で評価し、同一日の道路、取付、GPS状態が訓練側と評価側へ漏れることを防ぐ。

候補を実機試験へ進めるには、次をすべて満たす必要がある。

1. 5日以上、12走以上のデータがある。
2. 最終候補が全体RMSEを10%以上改善し、悪化日がない。
3. 日付leave-one-outの入れ子検証で5%以上改善し、悪化日がない。
4. 最新20%の日付を隔離した時系列ホールドアウトで改善する。
5. 日付leave-one-outのout-of-fold結果を日付単位で2,000回ブートストラップし、改善率95%下限が0を超える。

旧CSVはSTART以後のサンプルだけを含むため、速度とSTOP時刻の比較には使えるが、START判定の再生には使わない。STARTはGPX上のイベント時速度を監査値として扱う。係数変更は、全体指標だけでなく各評価日で現行設定以下となることを条件とする。

`scripts/compare_speed_filters.mjs`は、同じ品質ゲートを通過した走行に対して、現行EKF、速度と前後加速度バイアスを状態とするEKF、UKF、粒子フィルタを比較する。すべて同じ前後G入力、GPS観測、初期値を用いる。波形時刻補正後とUTC実時間の両方を評価し、日付単位の交差検証で10%以上改善かつ未知日を一つも悪化させない方式だけを実機候補とする。実行は`npm run evaluate:filters -- --root <走行データフォルダ>`とする。

2026年11月3日時点の8日26走行、25,954比較点では、v31適応EKFの時刻整列RMSEは`3.094 km/h`、実時間RMSEは`4.146 km/h`だった。通常UKFは時刻整列`3.094 km/h`、物理UKFは`3.099 km/h`、バイアスEKFは`3.158 km/h`、160粒子フィルタは`3.511 km/h`だった。実時間で最良のtimestamp robust EKFも`4.110 km/h`で改善は約1%に留まり、日別悪化があった。全候補が上記の汎化条件のいずれかで不合格となったため、v36も速度推定には現行適応EKFを維持する。

## 12. 既知の制約と今後の設計

- 最初の大きな水平加速度を前方向とするため、横揺れや衝撃で誤学習する可能性がある。
- GPS速度の誤差分散を位置精度から近似しており、速度専用精度ではない。
- 現在の状態はスカラー前進速度で、東西、南北速度や走行軌跡を状態に含めていない。
- SafariのDeviceMotion値はiOS版、端末、取付振動の影響を受ける。3軸射影後も実機で符号を確認する。
- `confidence`は統計的な推定信頼区間ではなく、入力健全性の簡易表示である。
- バンク中の重力ベクトルには並進加速度が混入する。

次段階では、IMUイノベーションのチャンネル別記録と動的重力3成分の保存を優先する。v36の`poststop`とGPS停止診断により早期STOP後と停止確定過程を解析できるが、修正後の実車で停止遅延を再確認する必要がある。GPS速度残差は8σまたは3 m/sの大きい方へ制限し、単発異常値による速度ジャンプを防ぐ。UKFはステアリング角、車輪速、姿勢クォータニオン、タイヤスリップなど、追加観測または強い非線形モデルを導入する段階で再評価する。粒子フィルタは複数の運動仮説を同時に保持する必要が生じるまで採用しない。

## 13. 安全とプライバシー

- 端末を確実に車体へ固定し、閉鎖された安全な場所で試験する。
- 走行中に画面操作を行わない。
- GPS位置は端末のIndexedDBと出力ファイルに保存される。
- アプリ自身はログをサーバーへ送信しない。
- CSV、JSONを共有する場合は位置情報を含むことを確認する。
