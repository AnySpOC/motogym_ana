# Gym Ana コード設計書

## 1. 対象と方針

本書はPWA版v53の実装構造を、ソースコードの責務、状態、データフロー、試験境界の観点で記述する。物理・観測モデルの数式と要求仕様は`SYSTEM_DESIGN.md`を正とし、本書はコードを変更するときの案内図とする。

設計上の優先順位は次の通りである。

1. 発進・停止の誤検知を避ける。
2. 走行データを端末内へ確実に保存する。
3. 端末角度、車体振動、GPS周期差を吸収する。
4. 実データへ係数を過適合させず、未知の日・車両・端末へ一般化する。

## 2. 配置構造

| パス | 責務 |
|---|---|
| `index.html` | 操作、計測値、グラフ、保存履歴のDOM |
| `styles.css` | iPhoneを主対象とした表示 |
| `app.js` | センサー取得、較正、状態推定、イベント検出、保存、出力 |
| `sw.js` | アプリシェルのキャッシュとオフライン起動 |
| `manifest.webmanifest` | PWAメタデータ |
| `tests/app-simulation-harness.mjs` | 本番`app.js`を仮想DOM、IMU、GPS、IndexedDB上で実行 |
| `tests/*.test.mjs` | 単体、合成時系列、耐性、耐久、実走回帰試験 |
| `scripts/lib/speed_filters.mjs` | オフライン比較用EKF、UKF、粒子フィルタ群 |
| `scripts/lib/model_selection.mjs` | 日単位の過学習防止・候補採否判定 |
| `scripts/evaluate_existing_runs.mjs` | 現行係数とグリッド候補の既存ログ評価 |
| `scripts/compare_speed_filters.mjs` | フィルタ方式間の同一条件比較 |
| `scripts/release_gate.mjs` | 製品ゲート実行とJSON/Markdown証跡生成 |
| `docs/generated/` | 再生成可能な評価・リリース判定結果 |

ブラウザー配布物にはビルド工程がなく、`index.html`から`app.js`を直接読み込む。解析スクリプトとテストはNode.jsでのみ実行し、iPhoneへは配布しない。

## 3. 実行時アーキテクチャ

```text
DeviceMotion / DeviceOrientation / Geolocation
                    |
                    v
        入力検証・時刻差・欠測検出
                    |
                    v
   静止較正 -> 低域通過 -> 車体座標投影
                    |
                    v
             MotionEkf (5状態)
             |             |
             v             v
       START/STOP検出   表示・グラフ
             |
             v
    prestart / run / poststop サンプル
             |
             v
        IndexedDB runs store
             |
             v
          CSV / JSON出力
```

`app.js`は単一モジュールである。実クラスは`MotionEkf`だけで、画面制御、状態機械、保存は関数群と共有`state`オブジェクトで構成する。処理周期の主導権は`devicemotion`イベントにあり、GPSは非同期観測としてEKFと停止根拠へ入力される。

## 4. 主要コード責務

| 領域 | 主な関数・クラス | 入出力・副作用 |
|---|---|---|
| 状態推定 | `MotionEkf.predict/correct/updateGpsSpeed/zeroSpeed` | 速度、前後G、左右G、ヨー、バンクと共分散を更新 |
| センサー寿命 | `requestSensors`、`enableSensors`、`disableSensors` | iOS許可、リスナー、GPS watchを管理 |
| IMU入口 | `onDeviceMotion`、`onDeviceOrientation` | 欠測検出、較正、投影、状態更新、保存を駆動 |
| 較正 | `startCalibration`、`collectCalibrationSample`、`evaluateCalibration`、`finishCalibration` | バイアス、重力軸、振動プロファイルを生成 |
| 車体座標 | `calibrateAndProjectSample`、`maybeLockForwardAxis` | 端末3軸を前後・左右・鉛直へ投影 |
| 振動抑制 | `filterEngineVibration`、`applyDeadband` | 一次低域通過と個体別不感帯を適用 |
| 計測状態 | `armTimer`、`startRun`、`stopRun`、`detectEvents` | `sensor-on`、`armed`、`running`、`stopped`を遷移 |
| GPS | `startGps`、`onGpsPosition`、`gpsStopEvidence`、`resyncSpeedFromGps` | 新鮮度、重複時刻、速度外れ値、位置滞留を判定 |
| サンプル | `buildRawSample`、`storePreStartSample`、`storeRawSample`、`capturePostStopSamples` | 診断区間を含むschema 8行を生成 |
| 品質判定 | `assessRunQuality` | GPS、IMU周期、欠測、較正、外れ値から走行品質を判定 |
| 永続化 | `openDb`、`runDbOperation`、`queueRunSave`、`checkpointCurrentRun`、`dbPutMany` | IndexedDB再接続、直列保存、走行中チェックポイント、復元の一括保存 |
| 履歴・出力 | `loadRuns`、`renderHistory`、`selectedRuns`、`runsToCsv`、JSON出力関数 | 選択走行の出力・削除 |
| 中断 | `handleAppBackground` | PWA実行停止前に走行または待機診断を保存 |

## 5. 状態モデル

`state`は実行時の唯一の共有状態であり、次の領域に分かれる。

| 領域 | 代表フィールド |
|---|---|
| 状態機械 | `mode`、`measurementMode`、`autoMeasurementEnabled`、`startedAt`、`stoppedAt` |
| 較正・座標 | `calibrationState`、`gravityVector`、`forwardVector`、`lateralVector`、`bikeProfile` |
| 推定値 | `speedMs`、`longG`、`latG`、`yawRate`、`bankDeg`、`kalmanVariance` |
| GPS | `gpsSpeedMs`、`gpsAccuracyM`、`gpsTimestampMs`、`gpsObservationSequence`、`gpsObservations` |
| STOP根拠 | `gpsStopEvidence`、`gpsStopDwellMs`、`gpsStopDisplacementM`、`gpsStopLatch` |
| 記録 | `preStartSamples`、`rawSamples`、`events`、`postStopCaptures`、`currentRunId` |
| 保存 | `savedRuns`、`storageAvailable`、`selectedRunIds`、`lastCheckpointAt` |

状態遷移は次の不変条件を守る。

- `sensor-on`では推定速度を積分せず、走行サンプルも作らない。
- `armed`は較正完了かつ新鮮なGPS静止確認後だけSTART可能となる。
- `running`の自動STOPには低運動、直前の減速、複数GPS観測、位置滞留を要求する。
- Sensor OFFまたは画面中断では進行中データを保存してから取得を止める。
- STOP後診断は走行集計へ混ぜず、最大5秒を別phaseで追記する。

### Automatic timing traceability

[AUT-01〜04](SYSTEM_DESIGN.md#automatic-timing-requirements)の実装箇所:

| ID | 実装 |
|---|---|
| AUT-01 | `enableAutoMeasurement` が `armTimer` で待機し、`ensureMeasurementReady` と `renderPreflight` が操作結果・GPS待機理由を表示する。 |
| AUT-02 | `gpsReadyEvidence` と `detectEvents` が静止と発進を別々に判定する。速度が欠測した場合に限り、`gpsReadyByPosition` が精度10 m以内の新しい3点以上を測位・受信の両時刻で1秒以上確認する。点間1.5 m超や明らかな連続移動を除外し、IMU低運動と組み合わせる。位置を速度0としてフィルタやSTOPへ渡さない。 |
| AUT-03 | `ImuFirstStopPreview` は単独でSTOPを確定しない。`StopResumeGuard` が再加速前の低速測位を無効化する。制動後の静止中に直接速度0.15 m/s未満・精度10 m以内の測位が少なくとも2点あり、測位・受信の両間隔650 ms以上と変位0.75 m以内を満たす場合は `gpsBrakeStopEvidence` で早期確定できる。確定後、速度予測による時刻補正が使えない場合は `assessQuietStopCorrection` が最終制動後のIMU静止と、その後の連続した直接GPS速度・全測位ペアの変位0.75 m以内を照合する。採用時は `imu-quiet-confirmed` を記録し、確定条件や再待機は変えない。 |
| AUT-04 | CIとPagesは `scripts/release_gate.mjs` を実行する。実機ログ監査は別に実行する。 |

## 6. 推定器インターフェース

`MotionEkf`の状態ベクトルは`[speedMs, longG, latG, yawRate, bankDeg]`である。`predict(dt, measurement)`が物理モデルを進め、`correct(measurement)`がIMUを観測更新し、`updateGpsSpeed(speedMs, accuracyM, derived)`がGPS速度をスカラー更新する。

外れ値はinnovation gateで残差を制限し、共分散はJoseph形式で更新する。GPS欠測時はIMUで予測を継続するが、センサー間隔が0.5秒を超えた場合は積分を連結せず、次の有効GPSで再同期する。停止時は`zeroSpeed()`で速度を0へ拘束する。

UKF、バイアスEKF、粒子フィルタは比較用実装であり、本番経路には入っていない。未知データへの改善が証明されるまで、計算量の大きい方式へ置換しない。

バンク推定は車体前後軸のジャイロで角度を進め、重力観測の信頼度を加速度・ヨー・ロール速度で調整する。旋回中に重力由来角とジャイロ予測が大きく食い違う場合や、分離された重力がない場合は、重力で補正しない。GPS速度の再同期でも直前のバンク角を保持し、IMU欠測をまたいだジャイロ積分は行わない。直立較正が角度の基準であり、車体の実角度は別の基準で検証する。CSVの `bank_observation_mode` で適用された補正状態を確認できる。

## 7. データ設計

走行オブジェクトはID、版、開始・終了時刻、計測方式、較正品質、イベント、サンプルを保持する。サンプルは`prestart`、`run`、`poststop`のphaseを持ち、走行開始前後の判定根拠を同じschemaで監査できる。

v37の走行オブジェクトは`quality`に`good`、`review`、`invalid`、`diagnostic`の状態、0〜100点、理由コード、品質指標を保持する。判定対象は走行中サンプルだけとし、GPS被覆率、GPS観測数と精度、IMU周期P95、センサー欠測、較正結果、GPS/IMU外れ値率、正常終了を評価する。品質が低くても原本は削除せず、解析・学習へ投入する前の選別情報として扱う。品質点は入力データの健全性であり、タイムや速度の正確さを保証する精度点ではない。

保存は`queueRunSave`で直列化し、同じ走行のSTOP保存とSTOP後追記の競合を防ぐ。15秒ごとのチェックポイントはSafari中断時の損失範囲を制限する。最大サンプル数は1走20,000件で、容量はIndexedDBと端末空き容量に依存する。

v38で追加したJSONバックアップは`backupVersion`、アプリ版、schema版、出力日時、走行配列を持つ。復元時はJSON構造、日時、計測時間、schema版、走行数、サンプル数を検証し、同じ走行IDは既存データを優先してスキップする。複数走行は1つのIndexedDBトランザクションで保存し、未来schemaは解釈せず拒否する。Storage Estimate APIが利用可能な場合は、オリジン全体の使用量と上限を履歴欄へ表示する。

v39の自動STARTは、学習済みしきい値を100 ms超える強発進経路と、しきい値の72%相当を350 ms継続する緩発進経路を持つ。緩発進しきい値は`max(0.12 G, stationaryG + 0.04 G, startG * 0.72)`とし、強発進しきい値を上限とする。両経路とも候補先頭を計測開始時刻へ戻す。自動START時のiPhone GPS速度が2 km/hを超える走行は`AUTO_START_GPS_MOVING`として品質確認対象にする。

v40はSTART監査値をschema 9へ追加する。各サンプルに緩発進しきい値と強発進候補継続時間を保存し、CSV末尾に走行単位の検出方式とSTART時GPS速度を出力する。履歴にも強発進、緩発進、手動とSTART時GPS速度を表示する。モデル選択は最低日数と最低走行数の両方を満たさない場合を`evaluable: false`とし、改善率、日別非悪化、時間ホールドアウト、ブートストラップの合格表示を禁止する。

v41は候補開始からSTART確定までの`startDecisionLatencyMs`を走行へ保存し、履歴とCSVへ表示する。`scripts/audit_field_runs.mjs`は選択CSVを走行単位へ分割し、版、schema、START/STOP、発進前・STOP後サンプル、品質、START時GPS速度、確定待ち時間、緩発進件数を検査する。強発進は400 ms、緩発進は750 msを確定待ち時間の監査上限とする。

v42はGPS停止根拠が確定した後の追加950 ms保持を廃止する。0.15 m/s未満の厳格停止は異なるGPS観測2点と900 ms以上の継続で確定し、イベント時刻を先頭観測へ戻す。GPSが揺れる場合は従来の2.2秒位置滞留を維持し、GPSなしのIMU停止だけは950 ms保持を残す。

v43はSTART/STOPの推定時刻、根拠開始時刻、確定時刻、判定待ち時間、方式、GPS信頼度を分離してイベント、診断、CSVへ保存する。STOP後5秒の診断tailはDeviceMotion到着時の最終化に加え、独立タイマーでも保存を確定する。Sensor OFF、pagehide、backgroundによる中断時は`postStopFinalizedBy`へ理由を残す。

v44はAuto READYにGPS速度だけでなく500 ms以上の複数観測と3 m以内の位置滞留を要求する。STARTイベントは判定時のGPS値を固定保存する。rawサンプルが20,000件に達した場合も発進前と開始後3秒を保護し、中間の古い走行サンプルを削除する。

Auto READYの静止速度上限は0.35 m/s（約1.26 km/h）とし、静止判定に使う連続観測すべてに適用する。低速走行中の再加速を発進と誤認しないための待機条件で、成立済みの発進候補を確認する条件や自動STOPの速度条件には適用しない。

v45は直近8秒の減速履歴、低運動、GPS 0.35 m/s以下が揃った最初のIMU時刻をSTOP候補として保持する。v46では、IMU候補がGPS推定時刻より早く、差が3秒以内の場合だけ採用する。3秒はGPS位置滞留の2.2秒確認を覆う上限である。IMUによる終了時刻の後ろ倒しは禁止し、それ以外は従来GPS時刻へ戻す。方式、IMU候補、補正量、減速からの経過はschema 12へ保存する。

測位時刻による停止推定の補正では、既存条件を満たしたIMU候補のみを対象とする。端末が直接報告したGPS速度の測位から候補生成までが300 ms以内なら、その測位時刻を使える。ただし直近減速後の連続低運動区間、計測開始から1.5秒以降、GPS推定の最大3秒前に制限する。IMU欠測や再加速では低運動区間をリセットする。GPSによる確定条件は変更せず、schema 12の停止IMU根拠時刻には採用した推定時刻を記録する。

自動計測中、直近の減速と新鮮な低速GPSがあり、停止候補が200 ms続くと、GPSの停止確定前でも「停止候補中」と表示する。候補中も計測・記録・タイマー表示は継続し、候補が消えれば通常の走行表示に戻る。候補表示を確定時刻や保存のトリガーにはしない。CSVの `auto_stop_candidate` はこの段階も記録する。

発進待機中は、端末が直接報告した新しいGPS速度3点が低速域で連続上昇すると「低速前進を確認中」と表示する。速度が低下したり観測が古くなったりすると候補を解除する。その間に従来の発進条件が確定した場合は、候補表示から確定までの時間をSTART詳細（CSV）と `creepObservedBeforeConfirmationMs`（JSON）に残す。候補はSTART・STOPや保存時刻を変更しない。

### 論文を参考にした速度モデルの比較

- [Sharp, The Stability and Control of Motorcycles (1971)](https://doi.org/10.1243/JMES_JOUR_1971_013_051_02): タイヤ特性を含む二輪車の力学。端末ログで識別できないブレーキ入力、タイヤ力、荷重移動を個別に推定するのではなく、まず前後の合加速度を使う。
- [Roll Angle Estimation of a Motorcycle through Inertial Measurements (2021)](https://doi.org/10.3390/s21196626): 姿勢推定のモデルと検証の参考。論文の実験構成とiPhone単体の観測は同じではないため、係数や精度をそのまま移植しない。
- [Challa et al., A Fixed-Lag Smoothing Solution to Out-of-Sequence Information Fusion Problems (2002)](https://intlpress.com/site/pub/files/_fulltext/journals/cis/2002/0002/0004/CIS-2002-0004-a001.pdf): 遅れて到着する観測を扱う考え方の参考。今回の実験は論文の推定器そのものではなく、直近の測位時刻へ戻す簡易再伝播。

再生モデルは状態 `[速度 v, 残留加速度バイアス b]` を使い、車体前後方向の観測加速度 `a_x` に対して `v_next = v + (a_x - b) * dt`、`b_next = b + process_noise` とする。GPS速度の観測は `z = v(t_fix) + observation_noise`。GPSの誤差分散は速度の取得方式ごとの比較用仮定であり、位置精度を速度精度と解釈しない。IMU欠測をまたがず、新しいGPS観測が到着するまで過去の出力は変更しない。直近2秒の新しい測位だけを再計算する。低速GPSは厳密な静止を意味しないため、STOP確定や速度ゼロの強制観測には使わない。

ローカルの比較は `node scripts/compare_fix_time_speed.mjs DATA_DIR [...]`。同じフィルタで到着時刻更新と測位時刻更新を比較する。これは速度の評価であり、走行タイムの採否は別の映像評価で確かめる。

`--current-ekf` は実機コードの `MotionEkf` を再利用し、同じCSV入力でGPSの更新時刻だけを比較する。到着済みの単調増加GPS観測だけを使い、最大2秒の履歴内で測位時刻にGPS更新を挿入してIMU更新を再計算する。CSVの前後Gは処理済みで、生センサー、較正時の分散、静止や中断の状態遷移をそのまま再現するものではない。全体とGoPro基準5 km/h以下を分け、時計の追加フィッティングはしない。

実験用の `scripts/replay_wls_stop.mjs` は、GPSで記録済みのSTOPだけを対象とし、既存の確定時刻までに届いた観測を使う。前後加速度とGPS速度を同時に評価し、一定減速から静止へ入る仮説と一定の微速走行へ入る仮説を比較する。前後Gを200 ms単位に集約し、連続したIMUを独立な測定点として過大評価しない。横G・旋回・振動が大きい区間はIMUの重みを下げる。仮説の差、推定時刻の幅、欠測を確認し、弱い根拠では現行時刻を維持する。スコア差と区間幅は探索用の規則であり、統計的な信頼区間や本番の確定判定ではない。

CSV/JSONには位置情報を含み得る。ブラウザーからサーバーへ自動送信はしないが、公開リポジトリへ実走原本を登録しない。回帰試験には絶対時刻と座標を除いた匿名fixtureだけを使う。

実験用の `scripts/replay_brake_stop_prediction.mjs` は、連続した減速の後に前後G・横G・ヨーレートが低い状態が300 ms続けば、GPSを待たずに停止候補を出す。欠測や再加速があれば候補は取り消す。確定済みSTOPの周辺を再生し、候補区間に届いた複数の低速GPS測位と、その後に再移動を示すGPS測位がないことを照合する。候補の先頭、候補を出せた時刻、GPSの支持が揃った時刻、従来の最大3秒制限をかけた補正時刻を分けて記録する。GPSの支持時刻は停止確定時刻ではない。微速走行と静止を区別できない場合があるため、この再生は本番の保存条件・時刻を変更しない。

アプリの試験実装では `BrakeStopPreview` が、端末の直接GPS速度を測位時刻に対応させ、最大3秒の前後Gの積分から残存速度を推定する。減速後の推定速度がゼロ付近で、横・前後方向の加速度の合成値とヨーレートが静止補正の範囲に300 ms入れば「停止候補中」を表示する。従来のGPS停止確定時まで静止状態が続き、候補以後に異なる直接GPS測位2点以上が0.35 m/s以下、そのうち1点以上が0.15 m/s以下で、移動を示す有効な測位がない場合だけ、候補開始をSTOP時刻に使う。従来より早い場合に限り、GPS推定から3秒以内に制限する。100 msを超えるIMU欠測では候補を破棄する。確定条件や確定済みの記録は変更しない。方式は `gps-strict+imu-prediction` または `gps-dwell+imu-prediction` として保存する。`scripts/replay_calibrated_stop_preview.mjs` は同じ予測・時刻採用条件を再生する。既存CSVに較正時のヨーしきい値がないため、再生では下限の4度/秒を使う。

STOPイベントとCSVには補正の採否理由、GPS根拠の測位数、補正前のGPS推定時刻を記録する。候補が消えた場合はIMU欠測・IMU運動・GPS移動を区別する。サンプル行には実際に使った静止ヨーしきい値を追記する。いずれも追加項目で、旧CSVからも既存の時刻とセンサー値を読み込める。

`replay_calibrated_stop_preview.mjs --compare-cumulative` は、現行の減速判定に加えて、500〜2000 msの前後G積分で0.45 m/s以上速度が落ち、減速が落ち着いた場合を拾う実験を並行再生する。再加速をまたいで積算せず、GPSによる初速、停止予測範囲、静止継続、保存時の補正条件は現行と同じとする。現行STOPの15秒前からの探索結果をサンプル数で集計する（独立した停止イベント数ではない）。この経路は実機アプリでは使わない。

`diagnose_stop_speed_components.mjs` は、評価区間の始点・中央・終点それぞれに対し、同じIMU速度変化をiPhone GPS初速とGoPro GPX由来初速に足して比較する。IMU欠測区間は積分せず、負の残り速度はゼロに丸めない。GPSによる初速の違いを調べる診断であり、GPX由来速度も誤差を含むため、映像や時計合わせと独立した停止真値には使わない。

`replay_calibrated_stop_preview.mjs --compare-multi-gps` は、3.5秒以内の異なる直接GPS速度3点をIMU積分で共通時刻に揃え、中央値と少なくとも他の1点が0.45 m/s以内なら中央値を使う。点数が不足または不一致なら従来の最新1点に戻る。単発の外れ値を抑える試験であり、複数測位に共通する遅れ・偏りは推定しない。`--compare-cumulative` との同時指定では組み合わせも個別に再生する。GPSの停止確定条件を変更しない。

`diagnose_gps_speed_lag.mjs` は、直接GPS速度の無補正・定数差・比較時刻差・両方を日付を分けて比較する。`phone(t) - GoPro(t - lag)` での正の時刻差には、端末の速度の応答だけでなく時計基準やGPXの処理差も含まれる。全モデルで共通の観測を使い、IMUの前後Gで減速・加速・その他を分類する。診断結果は端末設定や停止判定には反映しない。

`replay_calibrated_stop_preview.mjs --gps-lag-ms=1000` は、受信済みGPS速度を測位時刻より指定分だけ前の観測と仮定し、最大3秒の連続IMU履歴で現在まで進める。履歴不足では従来値に戻る。GPSの停止確認・候補取り消しに使う測位時刻は変更しない。固定遅れは微速走行で誤った停止候補を作り得るため再生専用とする。

自動STOPでは、前後軸が確定し低速GPSが続く間に、静止較正のしきい値を超える前向き加速が180 ms続くと、確定前のGPS滞留根拠とIMU候補を無効化する。再加速の最後の検出時点より後に測定したGPSだけで停止根拠を作り直す。遅れて受信した再加速前の測位は使わない。手動STOPや確定済みの記録には影響しない。

車体座標の加速度は、端末オフセットと前後軸・横軸を共通に使い、速度推定用の時定数80 msとタイム判定用の45 msに分ける。低遅延側は再加速判定だけに使い、静止較正で実測した低遅延側の水平加速度ノイズP95に応じてしきい値を上げる。重力分離済みの加速度を取得できない場合、または車体の前後軸を確定していない場合は低遅延側を出力しない。再加速時は旧GPS停止根拠を無効化してから速度のゼロ拘束を判定する。CSVには両系統を比較するため `timing_long_g`、`timing_lat_g`、`timing_noise_p95_g` を追記する。START条件とバンク推定器は変更しない。

自動START確定後は、車体の前後軸に低遅延加速度の直前履歴を投影し直し、同方向の信号が連続した場合だけ開始時刻を50〜150 ms早める。前後軸が未確定、READY前、低速GPSの裏づけがない、横揺れや旋回が大きい、またはセンサー欠測がある場合は従来時刻を維持する。STARTの確定条件と確定時の速度推定値はそのままとし、時刻の前倒し幅をイベントとCSVの `start_timing_advance_ms` に保存する。

停止中のGPS測位がまとめて到着して受信時刻では滞留を確認できない場合、直接GPS速度が0.15 m/s未満の異なる3点以上が位置半径1.5 m以内で、最新測位が750 ms以内なら、測位時刻で滞留を確認する。IMUで減速後の低運動が続き、従来の停止確定時点の静止条件も満たす必要がある。再加速前の測位は使わず、停止時刻は確認時刻の最大3秒前までとし、他の補正を重ねない。CSVの `stop_gps_time_basis` で受信基準とまとめて届いた測位基準を区別する。

`scripts/score_stop_regression.mjs` は、映像の停止区間と、明らかに移動中の区間を別々に採点する。停止時刻は時計ずれの許容幅で区間を広げ、基準と候補の誤差差を比較する。誤STOP判定には移動区間を逆に狭め、同期の不確かさに依存しない場合だけ数える。採点コードと合成テストのみを管理し、実走の映像ラベルや結果は公開リポジトリに置かない。この再生は実機リリース判定を代替しない。

自動STOPの早期表示は、IMUで持続減速と250 msの低運動を検出すると開始する。再加速・旋回・欠測・候補後に測った移動GPSで解除し、iPhone GPSと速度推定の両方で明らかに走行中なら表示しない。静止較正で振動が大きい場合は低運動判定に平滑化した加速度を使う。早期表示はタイマーや保存時刻を変更せず、自動確定・保存には従来どおりGPS根拠が必要となる。GPSなしでのIMU単独自動STOPは行わず、必要なら停止後に手動で終了できる。CSVの `imu_first_stop_preview` で早期表示を区別する。

## 8. 過学習防止設計

候補モデルの採用単位はサンプル行ではなく走行日である。同一日の連続点を訓練と評価へ無作為分割すると、道路、取付、GPS状態が重複して精度を過大評価するためである。

`evaluateGeneralization`は次をすべて満たした候補だけを採用する。

1. 5日以上かつ12走以上の評価データがある。
2. 全データで現行よりRMSEを10%以上改善する。
3. 最終的に配布する同一候補が、どの日も悪化させない。
4. 日付leave-one-outの入れ子評価で5%以上改善し、悪化日がない。
5. 最新20%の日付を完全に隔離した時系列ホールドアウトで改善する。
6. 日付単位2,000回ブートストラップの改善率95%下限が0を超える。入力には、各日を隠して選択した候補のout-of-fold結果だけを使う。

候補探索と評価を分離するため、leave-one-date-outでは各foldの訓練日のみで候補を選ぶ。最終候補の全日評価も別に保持し、foldごとに異なる都合のよい候補と混同しない。ブートストラップもこのout-of-fold列を日付単位で再標本化するため、全データで選んだ候補を同じデータで再評価する選択バイアスを持ち込まない。乱数seedは固定し、同じ入力から同じ判定を生成する。

2026-11-03時点の26走・8日評価では、EKF係数候補、UKF、物理UKF、バイアスEKF、粒子フィルタの全候補がこのゲートを通過しなかった。したがって本番は現行`MotionEkf`を維持する。

## 9. 試験境界

| 試験 | 保証する範囲 |
|---|---|
| `motion-model.test.mjs` | 数値安定性、較正、schema、主要モデル回帰 |
| `model-selection.test.mjs` | 汎化改善候補の採用、最新日悪化候補とデータ不足の拒否 |
| `automatic-timing.simulation.test.mjs` | 本番コードの状態遷移と主要異常系 |
| robustness / endurance | 周期・振動・GPS条件分布と連続保存 |
| `recorded-log-regression.test.mjs` | 匿名実走ログの固定回帰 |
| 既存ログ再評価 | 日をまたぐ速度精度と方式比較 |
| iPhone閉鎖コース試験 | 実GPS、取付共振、iOS中断、操作性 |

合成試験合格は実機品質の代替ではない。リリース状態はソフトウェアゲートとフィールドゲートを分離して表示する。

## 10. 変更手順

推定係数またはフィルタ方式を変更するときは、次の順序を守る。

1. 新候補を本番とは別の解析モジュールへ実装する。
2. 単体試験と固定seed合成試験を追加する。
3. 既存全ログを日単位で評価し、四重の汎化ゲートを通す。
4. 本番`app.js`へ最小変更で移植する。
5. `npm test`と`npm run test:product`を実行する。
6. 閉鎖コースで連続3走し、START、STOP、保存、再待機を確認する。

## 11. 既知の設計負債

- `app.js`がセンサー、推定、UI、保存を含むため変更影響が広い。次の大規模改修では、純粋な推定器、状態機械、保存adapter、UI controllerへ分割する。
- PWAはiOSバックグラウンド継続を保証できない。製品版はSwift/SwiftUI、Core Motion、Core Locationへ移植する。
- 現在のデータは主に1台のバイクと限られた端末・取付条件である。係数の追加調整より先に車両差・端末差の検証を増やす。
- GPSを正解値として使うため、急旋回やマルチパスでは正解側にも誤差がある。最終的な時刻精度評価には動画または外部計時基準を併用する。
