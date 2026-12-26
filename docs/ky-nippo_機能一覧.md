# ky-nippo 機能一覧

- 作成日: 2026年12月26日（2026-12-26時点）
- 正本: GitHub Masakishii/ky-nippo-app／公開URL: https://ky-nippo.thanksadd.xyz
- 状態は記録と2026-12-26のGitHub構成確認による。使用状況が分からないものは未確認と明記する

## 本体（KY・日報・管理）
| 機能 | 内容 | 状態 |
|---|---|---|
| KY・日報 | KY活動記録、日報、報告書（reports、custom-reports、report-studio） | 稼働中 |
| 工番システム | 工事別管理（kouban、sites） | 未確認 |
| メンバー・拠点 | members、branches、register、org | 稼働中（詳細未確認） |
| 出勤・精算 | attendance、daily-pay、ledger | 未確認 |
| ヒヤリ・ハット | hiyari、hiyari-reports、hiyari-ai | 稼働中（旧版群との関係は未確認） |
| チャット | chat（genba-chatとの分担未確認） | 未確認 |
| LogMemo | logmemo（VPS版log-memoとの重なり未確認） | 未確認 |
| 付箋ボード | sticky-board、board | 未確認 |
| 図面メモ | zumen-memo（ピン・写真・メモ） | 更新中 |
| 共有・見本 | share、mock-reports | 未確認 |
| 管理・監査 | admin-settings、audit-logs、settings | 未確認 |

## genba-suite（統合ワークスペース）
| 機能 | 内容 | 状態 |
|---|---|---|
| 野帳 | fieldnote.html（最新版はここ） | 更新中 |
| 写真台帳 | photo_ledger.html | 未確認 |
| 健康確認 | health.html | 未確認 |
| 豆図Pro新 | drawing_pc.html、mamezu_cad.html | 未確認 |
| 豆図シンプル | mamezu_simple.html | 停止候補・未確認 |
| 連携ブリッジ | 健康・クラウド・スタンプ同期の各JS | 未確認 |

## スタンプ
| 機能 | 内容 | 状態 |
|---|---|---|
| stamp-manager | 共通マスター管理、全アプリへ同時適用 | 稼働中 |
| 有効スタンプ数 | 4,049点（2026-12-24合体パック167点投入済み） | 確認済み |
| 標準パック投入 | 標準パックJSON、豆図へ同期 | 稼働中 |
| stamp-backup | GitHub内バックアップ、パック一覧管理 | 運用中 |
| 丸猫50点・面白40点 | 作成・バックアップ済み、投入未確認 | 未確認 |

## 基盤・連携
| 機能 | 内容 | 状態 |
|---|---|---|
| 認証 | auth、me | 稼働中 |
| ファイル・同期 | files、storage-sync、genba-sync、internal-sync | 未確認 |
| Discord連携 | api/discord、notify | 未確認 |
| 資料置き場 | docs/（仕様書Markdown＋原本PDF） | 運用中 |
| 旧版群 | hiyari-ai／app／check／lite | 停止候補・未確認 |
