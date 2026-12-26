# 資料（仕様書・要領書）

現場システム群の仕様書・要領書PDFの保管場所。本文はテキスト抽出Markdown、原本PDFはbase64で `original-pdf/` に保存（2026-12-24 本人アップロード分、全7件。うちLogMemo仕様書は同一ファイルが2件届いたため1件に集約）。

| 資料 | ページ | 元ファイル | 本文 | 原本 |
|---|---:|---|---|---|
| 図面メモ・画像編集システム本体：要件と現状仕様の差異一覧 | 5 | `PDF.pdf` | [図面メモ画像編集_要件と現状仕様の差異一覧.md](図面メモ画像編集_要件と現状仕様の差異一覧.md) | `original-pdf/図面メモ画像編集_要件と現状仕様の差異一覧.pdf.b64` |
| LogMemo システム設計・詳細仕様書 | 16 | `LogMemo.pdf` | [LogMemo_システム設計詳細仕様書.md](LogMemo_システム設計詳細仕様書.md) | `original-pdf/LogMemo_システム設計詳細仕様書.pdf.b64.part01〜part05` |
| 現場支援システム群 総合仕様書・運用要領書・機能詳細書 | 8 | `upload.pdf` | [現場支援システム群_総合仕様書運用要領書.md](現場支援システム群_総合仕様書運用要領書.md) | `original-pdf/現場支援システム群_総合仕様書運用要領書.pdf.b64.part01〜part03` |
| 現場システム 運用要領書・詳細仕様書 | 7 | `upload-304ee246.pdf` | [現場システム_運用要領書詳細仕様書.md](現場システム_運用要領書詳細仕様書.md) | `original-pdf/現場システム_運用要領書詳細仕様書.pdf.b64.part01〜part03` |
| KY活動記録 ＆ 作業検収・労務精算システム 仕様書・運用要領書 | 4 | `KY.pdf` | [KY活動記録作業検収労務精算_仕様書運用要領書.md](KY活動記録作業検収労務精算_仕様書運用要領書.md) | `original-pdf/KY活動記録作業検収労務精算_仕様書運用要領書.pdf.b64.part01〜part03` |
| 第一管理 総合仕様・運用資料集（完全統合・印刷用版） | 7 | `upload-9dbc24e5.pdf` | [第一管理_総合仕様運用資料集.md](第一管理_総合仕様運用資料集.md) | `original-pdf/第一管理_総合仕様運用資料集.pdf.b64.part01〜part07` |

## 原本PDFの復元

```bash
# 分割なし
base64 -d original-pdf/<名前>.pdf.b64 > <名前>.pdf
# 分割あり（順番に連結）
cat original-pdf/<名前>.pdf.b64.part* | base64 -d > <名前>.pdf
sha256sum <名前>.pdf   # 下の値と一致を確認
```

| 資料 | SHA256 |
|---|---|
| 図面メモ・画像編集システム本体：要件と現状仕様の差異一覧 | `caa29e3284a70fa8f32e7144be69f579898989068d8ea2ebc06da1658d5d45ae` |
| LogMemo システム設計・詳細仕様書 | `61dada83b1f8009922fff25dcd38fd74ae95fd311b283040d3cc8d7ea5e33c20` |
| 現場支援システム群 総合仕様書・運用要領書・機能詳細書 | `5ee41186eef52106022658f097f6c75613b0333a2897459f04a9e9c03e3b7b5f` |
| 現場システム 運用要領書・詳細仕様書 | `304ee246ff896d6a0aa89694e4ebe9648fdc2ef7205799570c72e9bd9838dc5a` |
| KY活動記録 ＆ 作業検収・労務精算システム 仕様書・運用要領書 | `7dc5dafa7da5920b1e1a4a242f7d5d1497f99d018107d3590629b009fdd85a75` |
| 第一管理 総合仕様・運用資料集（完全統合・印刷用版） | `9dbc24e576fa41980ccd29e5d20bf9713523855d02067e74659fe8bbf2c19c84` |

注: `LogMemo______________0_4lvb.pdf` は `LogMemo.pdf` とSHA256が完全一致する同一ファイルのため、重複保存せず1件に集約しています。

秘密情報の実値（パスワード・トークン等）は含まれていないことを保存前に確認済み（環境変数名の記載のみ）。

## 2026-12-26 各アプリ仕様書・機能一覧

| 資料 | 本文 | 原本PDF SHA256 |
|---|---|---|
| wolf-memo_仕様書 | [wolf-memo_仕様書.md](wolf-memo_仕様書.md) | `b94281518ce30e2d4c0e72a4d0b452508e33a6a7ec32c28838facacfdf057514` |
| wolf-memo_機能一覧 | [wolf-memo_機能一覧.md](wolf-memo_機能一覧.md) | `0b1199d92795521a026c170435d0d025e2b1787d0ce7c52cd1f3620c3d05c986` |
| 野帳_仕様書 | [野帳_仕様書.md](野帳_仕様書.md) | `6ec9c975b1b006b6f0897b32a61060dbc3e8ff3937028bf72e20e9b953628444` |
| 野帳_機能一覧 | [野帳_機能一覧.md](野帳_機能一覧.md) | `b7e36af9f79c003354089ce23508b982ae840abbc503f0d8f90d78baf8ea25ca` |
| log-memo_仕様書 | [log-memo_仕様書.md](log-memo_仕様書.md) | `9ec7177960b680d2f004277ee215091a823e587bbd93bd53c77e421b791039f5` |
| log-memo_機能一覧 | [log-memo_機能一覧.md](log-memo_機能一覧.md) | `bd253baa67014bd8273d29d6ebe2efad50c667b48e579494a299c55f4f6501e8` |
| ky-nippo_仕様書 | [ky-nippo_仕様書.md](ky-nippo_仕様書.md) | `b45ee3e418eba28c91e9a073b634e1ee2a736dec226d2a37c28d05317e86a720` |
| ky-nippo_機能一覧 | [ky-nippo_機能一覧.md](ky-nippo_機能一覧.md) | `73457e47f4febf0f8bd7117e14b7b77de5afad86046a73cc86292d4e0fdc8a50` |
| メールカレンダー_仕様書 | [メールカレンダー_仕様書.md](メールカレンダー_仕様書.md) | `b460814a50f50d6e75aedec4f1f432fc6ccad7546af772503649a1deb65348db` |
| メールカレンダー_機能一覧 | [メールカレンダー_機能一覧.md](メールカレンダー_機能一覧.md) | `f01d95a120cd8765575b072bbd2a8d7ded238dcf3b1260118d4adb91f8019728` |
| sticky-board_仕様書 | [sticky-board_仕様書.md](sticky-board_仕様書.md) | `982af1b6508948c7edcb7688e1e1e6c694e1ab38bf1ce701444abaad05ee87d9` |
| sticky-board_機能一覧 | [sticky-board_機能一覧.md](sticky-board_機能一覧.md) | `d3d0a8b73b4b8cb2e9e36059ed70c1e1e38a77288c033ad9043636de6d4c82c1` |

原本は `original-pdf/<名前>.pdf.b64` を `base64 -d` で復元。CADサブ・豆図表入り版は Masakishii/mamezu 側に保存。
