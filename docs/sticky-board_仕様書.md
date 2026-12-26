# sticky-board 仕様書

- 作成日: 2026年12月26日（2026-12-26時点）
- 版: 1.0
- 正本: GitHub Masakishii/sticky-board（Next.js付箋単体アプリ）
- 最終更新: 2026-11-29（GitHub最新コミット。付箋データの正規化・自動クリーンアップ等の修正）
- 確認方法: 2026-12-26にGitHubリポジトリ構成とコミット履歴を読み取り確認。画面の実機確認は未実施のため、細部は未確認を含む

## 1. 概要

sticky-boardは、付箋（スティッキーノート）をボード上に貼って整理する単体アプリである。ky-nippo-app内にも付箋ボード（src/app/sticky-board、board）があるが、単体版との役割分担・どちらが現行かは未確認。

## 2. システム構成

| 項目 | 内容 |
|---|---|
| フレームワーク | Next.js、TypeScript、React（src/app、src/types） |
| 画面 | src/app/page.tsx（単一画面構成）、layout.tsx、globals.css |
| API | src/app/api/sticky（ボード単位の保存・取得） |
| 保存 | ボードIDをキーにペイロード全体を保存する方式（sticky_boardsテーブル、board_id／payload／updated_at）。DB基盤の詳細（接続先等）は未確認 |
| 型定義 | src/types/stickyNote.ts（付箋）、fieldPackage.ts（現場パッケージ連携の型とみられる） |
| PWA | public/manifest.json、public/sw.js（Service Worker、オフラインキャッシュ sticky-board-offline-v3）、icon.svg。ホーム画面追加とオフライン表示に対応 |
| 資料 | docs/ に workspace-studio 関連資料 |

## 3. 機能仕様（確認できた範囲）

- 付箋の作成・編集・配置をボード単位で保存し、再読み込みで復元する。
- 付箋の文字スタイル（textStyle）を持ち、欠けたデータを読み込んでも落ちないよう正規化（sanitize）する。2026-11-29に、キャッシュ済み付箋の自動クリーンアップとsetNotesの構文エラー修正が入った。
- 競合コピー（conflict copies）の扱い、PRIVATEスペース、外部からの付箋投入（external push notes）に対応する（2026-11-29コミット）。
- 雲形（cloud shape）の付箋・枠表現を持つ（スカラップ状の矩形フレームへ変更済み）。
- AI連携APIの痕跡（api/sticky/ai）がビルド成果物側に残っており、現行ソースでの有無は未確認。

## 4. データ・同期

- 保存単位はボード全体のペイロード。付箋1件ごとの差分保存ではないため、同時編集時は競合コピーで吸収する形とみられる。
- オフライン時はService Workerのキャッシュで画面を開ける。オフライン編集の同期方法は未確認。

## 5. 運用・注意

- 最終更新は2026-11-29で、以後約1か月更新がない。現行として使うか、ky-nippo内の付箋へ寄せるかは未決定。
- リポジトリ内にビルド成果物（.next）が含まれている。
- 認証の有無、公開URL、VPS配置は未確認。認証情報・キーの値は本文書に含めない。

## 6. 未確認事項

- 公開URL・稼働場所・認証方式
- ky-nippo内付箋ボードとの関係（どちらが正か）
- AI連携機能の現行有無と内容
- 付箋の色・サイズ・検索・共有などの細部仕様（実機未確認）
