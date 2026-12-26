# docs-archive（資料置き場）

要領書・仕様書・機能一覧の集約一覧。2026-12-26作成。

- 新規リポジトリ `Masakishii/docs-archive` はGitHub App権限（403 Resource not accessible by integration）で作成できなかったため、当面ここを資料置き場とする。本人がGitHubで `docs-archive`（private推奨）を作成し、Muse GitHub Appにアクセス許可すれば、ここから移行できる。
- 原本PDFは `docs/original-pdf/` にbase64（分割part含む）で保存。復元はpartを番号順に連結してbase64デコード。

## ky-nippo-app / docs/（21件）

- [KY活動記録作業検収労務精算_仕様書運用要領書.md](../docs/KY活動記録作業検収労務精算_仕様書運用要領書.md)
- [LogMemo_システム設計詳細仕様書.md](../docs/LogMemo_システム設計詳細仕様書.md)
- [genba-chat_臨時現場連絡ルームチャット_仕様書機能一覧.md](../docs/genba-chat_臨時現場連絡ルームチャット_仕様書機能一覧.md)
- [ky-nippo_仕様書.md](../docs/ky-nippo_仕様書.md)
- [ky-nippo_機能一覧.md](../docs/ky-nippo_機能一覧.md)
- [log-memo_仕様書.md](../docs/log-memo_仕様書.md)
- [log-memo_機能一覧.md](../docs/log-memo_機能一覧.md)
- [sticky-board_仕様書.md](../docs/sticky-board_仕様書.md)
- [sticky-board_機能一覧.md](../docs/sticky-board_機能一覧.md)
- [wolf-memo_仕様書.md](../docs/wolf-memo_仕様書.md)
- [wolf-memo_機能一覧.md](../docs/wolf-memo_機能一覧.md)
- [メールカレンダー_仕様書.md](../docs/メールカレンダー_仕様書.md)
- [メールカレンダー_機能一覧.md](../docs/メールカレンダー_機能一覧.md)
- [図面メモ画像編集_要件と現状仕様の差異一覧.md](../docs/図面メモ画像編集_要件と現状仕様の差異一覧.md)
- [現場システム_運用要領書詳細仕様書.md](../docs/現場システム_運用要領書詳細仕様書.md)
- [現場支援システム群_総合仕様書運用要領書.md](../docs/現場支援システム群_総合仕様書運用要領書.md)
- [現場記録画像メモ_スマホタブレット版GUI機能仕様書.md](../docs/現場記録画像メモ_スマホタブレット版GUI機能仕様書.md)
- [第一管理_総合仕様運用資料集.md](../docs/第一管理_総合仕様運用資料集.md)
- [豆図プロフロースタジオ構想_次世代作図システム検討資料69頁.md](../docs/豆図プロフロースタジオ構想_次世代作図システム検討資料69頁.md)
- [野帳_仕様書.md](../docs/野帳_仕様書.md)
- [野帳_機能一覧.md](../docs/野帳_機能一覧.md)

## mamezu / docs/（4件）

- [豆図_今後追加予定の機能一覧.md](https://github.com/Masakishii/mamezu/blob/main/docs/豆図_今後追加予定の機能一覧.md)
- [豆図_仕様書.md](https://github.com/Masakishii/mamezu/blob/main/docs/豆図_仕様書.md)
- [豆図_機能一覧.md](https://github.com/Masakishii/mamezu/blob/main/docs/豆図_機能一覧.md)
- [豆図_要領書.md](https://github.com/Masakishii/mamezu/blob/main/docs/豆図_要領書.md)

## mamezu / cad-sub/docs/（2件）

- [CADサブ_機能一覧.md](https://github.com/Masakishii/mamezu/blob/main/cad-sub/docs/CADサブ_機能一覧.md)
- [CADサブ_詳細仕様書.md](https://github.com/Masakishii/mamezu/blob/main/cad-sub/docs/CADサブ_詳細仕様書.md)

## 運用

- 今後の仕様書・機能一覧は、docs-archiveリポジトリ作成後はそちらへ。それまでは ky-nippo-app `docs/`（本文Markdown＋原本PDFは `docs/original-pdf/` base64、README一覧・SHA256・復元方法）または mamezu `docs/`（豆図関係）へ保存し、本一覧にも追記する。
- 大きなバイナリと秘密情報は入れない。1ファイル100MB制限、リポジトリ1GB以下推奨。
