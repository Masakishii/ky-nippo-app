# ky-nippo 仕様書

- 作成日: 2026年12月26日（2026-12-26時点）
- 版: 1.0
- 正本: GitHub Masakishii/ky-nippo-app（アプリ群の正本。最新版とサンプルを集約）
- 公開URL: https://ky-nippo.thanksadd.xyz
- 確認方法: 2026-12-26にGitHubリポジトリ構成（src/app、src/app/api、public/genba-suite、docs、prisma）を読み取り確認。GitHub最新コミットは2026-12-25（stamp-backup追加）。VPS側とGitHub側にずれがある可能性があり、記述と実コードが食い違う場合は実コードを優先する

## 1. 概要

ky-nippoは、KY（危険予知）・日報を中心に、現場の記録を一か所に集める統合アプリである。簡易メモから図面メモ、野帳・工事写真、豆図、工番システム、KY・日報へ広がったアプリ群の中核で、genba-suite（全10アプリ統合ワークスペース）とstamp-manager（スタンプ共通管理）を含む。

## 2. システム構成

| 項目 | 内容 |
|---|---|
| フレームワーク | Next.js（App Router、Turbopack）、TypeScript、React、Node.js、Tailwind CSS |
| DB・ORM | PostgreSQL、Prisma（prisma/schema.prisma） |
| 常駐 | VPSでpm2 ky-nippo（ポート3000） |
| 公開 | Cloudflare Tunnel経由で https://ky-nippo.thanksadd.xyz |
| 正本管理 | GitHub Masakishii/ky-nippo-app。VPS側の変更をGitHubへ寄せる運用。並行作業（GoogleのAI側）の最新コミットを反映前に確認し上書きしない |
| 資料置き場 | 同リポジトリ docs/（仕様書・要領書のMarkdown、原本PDFは docs/original-pdf/） |
| スタンプ管理 | stamp-manager（/stamp-manager）。管理・バックアップ先は同リポジトリ stamp-backup/（システム管理の stamp-packs/ とは別） |

## 3. 画面・モジュール構成（src/app）

| ルート | 役割 |
|---|---|
| （トップ） | 入口・ダッシュボード |
| reports | KY・日報などの報告書 |
| kouban | 工番システム（工事別管理） |
| members / branches / register / settings | メンバー・拠点・登録・設定 |
| chat | チャット（genba-chatとの役割分担は未確認） |
| hiyari | ヒヤリ・ハット |
| logmemo | LogMemo（VPS版log-memoとの役割の重なりは未確認） |
| sticky-board / board | 付箋ボード（単体版sticky-boardとの関係は未確認） |
| zumen-memo | 図面メモ（ピン位置の写真・メモ。2026-12-16〜17に基盤・刷新） |
| genba-suite | 統合ワークスペース（下記） |
| stamp-manager | スタンプ共通管理 |
| share / mock-reports | 共有・見本報告書 |

## 4. genba-suite（public/genba-suite）

全10アプリ統合ワークスペースのタブ群。単一HTML形式のアプリを含む。

| ファイル | 内容 |
|---|---|
| fieldnote.html | 野帳システム最新版（現場測量・記録野帳） |
| photo_ledger.html | 工事写真・写真台帳 |
| health.html | 健康確認 |
| drawing_pc.html / mamezu_cad.html | 豆図Pro新 |
| mamezu_simple.html | 豆図シンプル |
| mamezu_presets.js / mamezu_stamp_bundle.js 等 | 略図プリセット・スタンプ連携 |
| ky_health_bridge.js / ky_mamezu_cloud.js 等 | KY・健康・クラウド連携ブリッジ |

public配下には旧版群 hiyari-ai／hiyari-app／hiyari-check／hiyari-lite も残っており、現行ヒヤリへの統合状況は未確認（アーカイブ候補）。

## 5. API構成（src/app/api）

auth、members、org、sites、records、reports系（custom-reports、report-studio、templates）、attendance、daily-pay、ledger（精算）、hiyari-reports、hiyari-ai、chat、board、sticky、notes、files、storage-sync、genba-suite、genba-sync、internal-sync、discord、notify、todoist、stamp-packs、zumen-memo、admin-settings、audit-logs、me など。

## 6. スタンプ共通管理（stamp-manager）

- 建設系描画システムと豆図で共通利用するスタンプの共通マスターを管理し、全アプリへ同時適用・同期する。
- 現在有効な総数は4,049点（2026-12-24夜に合体パック167点を投入済み。内訳は年末年始・四季100点、突起鉄筋3点、台車・パレット・荷役50点、ヒヤリ台車2点、レール・チェーン継ぎ足し12点）。
- 2026-12-26朝に作成した丸猫50点・面白40点パックは stamp-backup/ に保存済みだが、stamp-managerへの投入は未確認（有効総数4,049点には含めない）。
- 標準パックJSON形式で投入し、豆図側はスタンプ同期で取り込む。スタンプを作成・更新したら納品と同時に stamp-backup/packs/ へ入れ、READMEのパック一覧と投入状態を更新する運用。

## 7. 連携

- 豆図（Next.js版・表入り版）: スタンプ同期、JSON受け渡し。
- Nextcloud: 豆図等の保存先（接続情報は画面設定・ブラウザ保存）。
- Discord: 通知・投稿連携（api/discord）。
- log-memo（VPS版）: 将来の工番連携・分け方は未決。

## 8. 運用・注意

- GitHubが正本。VPS側で進んだ分がGitHubにないと実態とずれるため、反映間隔の管理が要る。
- flow-studio／flow-studio-v2は引き継ぎまとめではky-nippo-app内とされるが、GitHub内では見つからず正本の場所は未確認。
- 深夜自動更新の対象化は未決定（まずlog-memoだけ）。
- 認証情報・キーの値は本文書に含めない。

## 9. 未確認事項

- 各モジュール（工番、LogMemo、付箋、健康確認、写真台帳、ヒヤリ、豆図Pro新旧）の使用状況と現行／旧版の切り分け
- genba-chatとky-nippo内chatの役割分担
- flow-studio系の正本の場所
- VPS稼働版とGitHub最新版の差分
