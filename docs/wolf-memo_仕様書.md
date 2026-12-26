# wolf-memo 仕様書

版: 2026-12-26 時点
対象: wolf-memo（図面メモアプリ）
正本: GitHub `Masakishii/wolf-memo`／ローカル確認先 `~/workspace/wolf-memo/`
直近の節目: 2026-12-26 連続線エンジン分離（コミット `975f5a17`、テスト13件）
公開予定: VPS ポート3008、`wolf-memo.thanksadd.xyz` 予定（2026-12-26時点で未確認。稼働確認は別途行う）

## 1. 概要

wolf-memo は、現場の図面メモを案件（プロジェクト）単位で残すための Next.js 製 Web アプリである。
1枚のメモは Fabric.js キャンバス上のベクター作図（線・図形・寸法・スタンプ・付箋・表など）と、
見出し・ステータス・タグ・補足テキスト・音声メモ等の属性からなる。

位置づけは「簡易メモ → 図面メモ（ピン位置の写真・簡単なメモ、CADに近い作図）」の系統であり、
豆図（フローチャート・工程表・ネットワーク図）や CADサブ（AutoCAD 2D主軸）とは別ツールである。
CAD寄りの作図部品（寸法・引出線・ハッチング・スナップ・レイヤー等）をメモ用途に組み込んでいる点が特徴。

## 2. 技術構成

| 項目 | 内容 |
|---|---|
| フレームワーク | Next.js 16.4.2（App Router）／React 19／TypeScript 5.7 |
| 描画 | Fabric.js 6.6.1（キャンバス上のオブジェクトモデル） |
| スタイル | Tailwind CSS 4.3 |
| ローカル保存 | Dexie 4.0（IndexedDB `WolfMemoDB`） |
| PDF | jsPDF 2.5（報告書・印刷用PDF生成） |
| アイコン | lucide-react |
| テスト | Node.js 標準テストランナー（`node --test tests/*.test.mjs`） |
| パッケージ名・版 | `wolf-memo` / 0.1.0（private） |

サーバー側の永続DBは持たず、データの正本はブラウザ内の IndexedDB である。
そのため端末・ブラウザを変えるとデータは引き継がれない（書き出し・読み込みでの移行が前提）。

## 3. ディレクトリ構成（主要部）

| 場所 | 中身 |
|---|---|
| `src/app/page.tsx` | メイン画面（キャンバス編集）。`useWolfCanvas` を中心に各パネル・モーダルを束ねる |
| `src/app/layout.tsx` / `globals.css` | レイアウト・全体スタイル |
| `src/components/dashboard/MemoDashboard.tsx` | メモ一覧（ダッシュボード） |
| `src/components/canvas/` | ツールバー、プロパティバー、レイヤーパネル、表エディタ、各モーダル（スタンプ／付箋／日時スタンプ／シンボル／画像編集／数量報告書／縮尺校正／音声メモ等）、モバイル用ヘッダー・下部バー |
| `src/hooks/canvas/` | キャンバス操作のフック群（初期化、描画、連続線、寸法、下絵、スナップ、履歴、ショートカット、表示領域、窓選択、レイヤー、表、変形、書式コピー等） |
| `src/lib/` | 純粋関数寄りのエンジン群（下記4章）。作図ロジックの核 |
| `src/types/memo.ts` | 案件・メモの型定義 |
| `src/lib/db.ts` | Dexie 定義と既定プロジェクト生成 |
| `tests/polylineEngine.test.mjs` | 連続線エンジンのテスト13件 |

## 4. エンジン（src/lib）

描画・編集ロジックは画面コンポーネントから分離し、`src/lib/` のエンジンに置く方針。
とくに連続線は 2026-12-26 に純粋関数エンジンとして分離し、テストで守る形にした
（過去に連続線とスナップで破綻した教訓による。土台を触る変更はテスト合格を条件とする）。

| ファイル | 役割 |
|---|---|
| `polylineEngine.ts`（170行） | 連続線の核。点追加・重複除去・始点へ閉じる判定、ガイド吸着（水平／垂直／直角／延長）、直交・15°刻み拘束、頂点の移動・挿入・削除、最近傍頂点／区間、長さ計算 |
| `polylineVertexControls.ts`（68行） | 連続線の頂点編集コントロール（Fabric 側の接続） |
| `cadSnapEngine.ts`（407行） | スナップ点抽出・最近傍スナップ・グリッド吸着・スナップ表示 |
| `cadStickyNote.ts`（516行） | 付箋（形状10種・色9系統・プリセット・日時付き付箋） |
| `cadSmartStampEngine.ts`（352行） | 日時自動更新スタンプ（形式整形・一括更新・テンプレート保存） |
| `cadTableEngine.ts`（1,022行） | 表（列型・セル装飾・結合・数式・合計行・テーマ・CSV/TSV入出力・プリセット表） |
| `cadStampData.ts`（749行）／`cadStampEngine.ts`（444行）／`cadStampRenderer.ts`（580行） | スタンプのデータ・生成・描画 |
| `cadCustomStampManager.ts`（129行） | カスタムスタンプの保存・削除 |
| `cadSymbols.ts`（513行） | 現場シンボル（クレーン、バックホウ、ダンプ、方位、レベル、通り芯等） |
| `cadDimensionGenerator.ts`（308行）／`dimensionLine.ts`（201行）／`cadAdvancedDimensions.ts`（121行） | 寸法線の生成・再構築、角度／半径寸法等 |
| `cadLeaderAnnotation.ts`（157行） | 引出線注記 |
| `cadLineGenerator.ts`（335行）／`cadLineModifier.ts`（170行）／`smartLine.ts`（217行） | 線の生成・二重線化・波線／ジグザグ化・トリム・延長・フィレット等 |
| `cadGeometryEditor.ts`（398行）／`cadStretchEngine.ts`（156行） | 図形編集・ストレッチ（頂点捕捉と実行） |
| `cadHatchPatterns.ts`（273行） | ハッチングパターン |
| `revCloud.ts`（153行） | 雲マーク（改訂雲） |
| `cadPinEngine.ts`（218行） | ピン（番号付け・集計表化・並び直し） |
| `cadLayerManager.ts`（96行） | レイヤー（表示・ロック・所属変更） |
| `cadAlignDistribute.ts`（134行） | 整列・分布 |
| `cadFormatPainter.ts`（120行） | 書式コピー（スタイル抽出・適用） |
| `cadGroupManager.ts`（113行）／`shapeConverter.ts`（162行） | グループ化／解除、図形変換 |
| `cadMeasurement.ts`（109行） | 計測（長さ・面積等の算出） |
| `fabricShapes.ts`（566行） | Fabric 図形生成の共通部 |
| `drawingConfig.ts`（119行） | 用紙寸法、色パレット、線幅・線種プリセット、縮尺設定の既定値 |
| `pdfReport.ts`（275行） | PDF報告書・画像書き出し・印刷 |
| `db.ts`（72行） | IndexedDB（Dexie）定義 |

## 5. データモデル

### 5.1 案件 Project

| 項目 | 型 | 備考 |
|---|---|---|
| `id` | string | UUID。既定プロジェクトは `proj_default` |
| `name` | string | 例: 工事名 |
| `siteAddress` | string? | 現場住所 |
| `contractorName` | string? | 施工会社／発注者 |
| `colorCode` | string? | 識別カラー |
| `createdAt` / `updatedAt` | number | UNIXタイムスタンプ |

案件が1件もない場合は既定プロジェクトを自動生成する（同時実行防止のシングルトン付き）。

### 5.2 メモ MemoItem

| 項目 | 型 | 備考 |
|---|---|---|
| `id` / `projectId` | string | メモID／所属案件ID |
| `title` | string | 見出し |
| `status` | `draft` / `pending` / `in_progress` / `completed` | 下書き／保留／対応中／完了 |
| `tags` | string[] | タグ |
| `canvasJson` | string | Fabric.js `canvas.toJSON()` による完全なベクターデータ |
| `thumbnailUrl` | string | 一覧用サムネイル（DataURL等） |
| `backgroundImageUrl` | string? | 下地の写真データ |
| `extractedDimensions` | 配列? | 寸法の抽出メタデータ（ラベル・mm値・手入力かどうか）。将来の集計・報告書用 |
| `notes` | string? | 補足テキスト |
| `audioNoteUrl` | string? | 音声メモ |
| `createdAt` / `updatedAt` | number | UNIXタイムスタンプ |

検索・絞り込みは `MemoFilterOptions`（案件・ステータス・検索語・タグ）で行う。
IndexedDB の索引は projects が `id, name, createdAt, updatedAt`、
memos が `id, projectId, title, status, *tags, createdAt, updatedAt`。

### 5.3 キャンバス上のオブジェクト

作図要素は Fabric オブジェクトとして `canvasJson` に保存される。
付箋・日時スタンプ・表・ピン・引出線などは、再編集に必要な設定値を
オブジェクト側のカスタム属性として保持し、読み込み時にエンジンが復元する。

## 6. 主要機能の仕様

### 6.1 連続線（2026-12-26 改善）

- 核は `src/lib/polylineEngine.ts` の純粋関数群。画面側は `usePolylineTool` フックと
  `polylineVertexControls.ts` が接続する。
- 点の追加: 近すぎる点は無視（ダブルクリック重複の除去）。始点近くをクリックすると
  始点へ閉じて閉じた図形になる。
- ガイド吸着: 直前点・始点を通る水平／垂直ガイド、直前区間に直角なガイド、
  直前区間の延長ガイドへ吸着する。ガイド線は作図中に表示される。
- 拘束: 直交（水平／垂直）固定、角度15°刻みの吸着を切り替えられる。
- 頂点編集: 配置後に頂点の移動・区間への挿入・削除ができる。
  閉じた図形は始点（＝終点）を動かしても閉じたまま保たれる。
  頂点が2点未満になる削除は行わない。
- 検証: `tests/polylineEngine.test.mjs` に13件（重複除去、閉じる判定、ガイド4種、
  直交、15°、頂点編集、閉図形の維持、最近傍・長さ）。`npm test` で実行。

### 6.2 付箋（cadStickyNote.ts）

- 形状10種: arch / rect / rounded / arrow / bubble / circle / ribbon / hexagon / dogear / wave
- 色9系統: yellow / pink / green / blue / purple / orange / craft / dark / white
- プリセット `STICKY_PRESETS` は背景・枠・文字色・アクセント帯・テープ・ピン・模様・バッジアイコンを持つ。
- `createStickyNoteObject()` で配置。`withDateTime` により日時付き付箋にできる。
- 編集は付箋モーダル／付箋編集モーダルで行う。

### 6.3 日時自動更新スタンプ（cadSmartStampEngine.ts）

- 設定 `SmartStampConfig`: 形状（circle / double_circle / rect / rounded_rect / none）、色、
  行数1〜3、各行テキスト、区切り線、自動日時かどうか、日時形式。
- 日時形式 `formatCurrentDate()`: `YYYY/MM/DD`、`YYYY-MM-DD`、`YYYY.MM.DD`、
  `YYYY年MM月DD日`、和暦 `R.MM.DD`、時刻付き等。本文中の `{DATE}` を置換する。
- `refreshDynamicStamps()` で配置済みの自動更新スタンプを一括で現在日時に更新する。
- テンプレートは localStorage `wolf_smart_stamp_templates` に保存する。

### 6.4 表（cadTableEngine.ts）

- データ `CadTableData`: 列定義（型 text / number / date / checkbox / slider、整列）、行、
  セル情報（太字・色・結合・数式）、合計行、テーマ、罫線・ヘッダー色、3桁区切り。
- プリセット表: 仕上表、材料数量集計表など（`createPresetTable`）。
- 数式評価（`evaluateFormula` / `recalculateTableFormulas` / `evaluateTableComputations`）。
- 入出力: CSV書き出し・読み込み、TSV貼り付け（Excel等からの貼り付け）。
- 配置は `createCadTableObject()`、編集は表エディタパネル（`TableEditorPanel` / `useCadTable`）。
- ピン集計表・図形数量表を表データとして生成できる
  （`createPinSummaryTableData` / `createShapeQuantityTableData`）。

### 6.5 作図・編集（その他）

- 基本図形: 直線、連続線、矩形、円等の図形、文字、ペン（手書き）。
- 線種: 実線／破線／点線／一点鎖線／二点鎖線等。線幅プリセット、色パレット。
- 寸法: 寸法線、角度寸法、半径寸法。引出線注記（指す点→折れ点→文字）。
- 雲マーク、波線・ジグザグ線、二重線化、ハッチング。
- 編集: トリム（交点で切断）、延長（境界まで）、フィレット、ストレッチ、
  鏡像、整列・分布、グループ化／解除、書式コピー、窓選択。
- スナップ: 図形の端点等のスナップ点へ吸着し、表示で知らせる。グリッド吸着あり。
- レイヤー: 既定レイヤー（`DEFAULT_CAD_LAYERS`）を持ち、表示／ロック／所属変更ができる。
- ピン: 種別ごとの自動番号付け、番号の並び直し、集計表化。
- スタンプ・シンボル: スタンプ一覧（分類付き）から配置、カスタムスタンプ登録、
  現場シンボル（クレーン、バックホウ、ダンプ、方位記号、レベル記号、通り芯等）。
- 下絵: 写真・画像・DXFを下地に敷き、縮尺校正（実寸合わせ）を行って作図できる。
  画像編集モーダルあり。
- 計測・数量: オブジェクトの長さ・面積等の計測、数量報告書モーダル。
- 履歴: Undo／Redo。キーボードショートカット対応。
- 音声メモ: 音声メモドロワーから補足を残せる。

### 6.6 入出力

- 画像書き出し（`downloadCanvasImage`）、PDF印刷／報告書（`printCanvasAsPdf`、jsPDF）。
- 報告書設定（`ReportSettings` / 報告書設定モーダル）で出力形式を調整する。
- 表のCSV書き出し。DXFの読み込み（下絵・作図として取り込み）。
- メモ自体の保存は IndexedDB への自動保存が基本。

## 7. 画面構成

- ダッシュボード: 案件・メモ一覧、ステータス・タグ・検索での絞り込み。
- 編集画面: 上部ヘッダー、左ツールバー、プロパティバー（選択中オブジェクトの詳細）、
  レイヤーパネル、表エディタパネル、右クリックメニュー、寸法バー、下絵操作バー。
- モバイル: 専用ヘッダーと下部バーを持ち、スマホでも編集できる構成。

## 8. 運用・デプロイ

- 開発: `npm run dev`／ビルド: `npm run build`／起動: `npm run start`／テスト: `npm test`。
- VPS公開はポート3008・`wolf-memo.thanksadd.xyz` を予定しているが、
  2026-12-26時点で稼働・DNS・公開範囲（ログイン保護の有無）は未確認。
  公開前に、データがブラウザ内保存であること（サーバーに個人データを持たないこと）と
  合わせて確認する。
- GitHub が正本。並行作業（他のAI等）で入った最新コミットを反映前に確認し、上書きしない。

## 9. 未確認・今後の確認事項

- VPS（ポート3008）への適用と公開URLの稼働確認。
- スタンプ総数と、描画システム共通マスター（4,049点）との同期範囲。
  wolf-memo 側スタンプデータ（`cadStampData.ts`）が共通マスターの何点分を含むかは未照合。
- 豆図・野帳・写真台帳とのデータ受け渡し形式（JSON互換）の突き合わせ。
- 実機（スマホ）での連続線ガイド・頂点編集の操作感確認。

## 10. 参照

- GitHub `Masakishii/wolf-memo`（コミット `975f5a17`、2026-12-26）
- `wolf-memo_付箋日時スタンプ表_構成メモ.md`（2026-12-26確認、付箋・日時スタンプ・表の切り出しモック付き）
- 機能の網羅一覧は `wolf-memo_機能一覧.md` を参照。
