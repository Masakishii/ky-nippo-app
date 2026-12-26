# table-apps（VPS版）

豆図表テストアプリと表計算アプリを、依存なしのNode静的サーバーで配信する。

- `/` … メニュー
- `/mamezu-table-test/` … 豆図 表テストアプリ（単体HTML）
- `/spreadsheet/` … 表計算アプリ（単体HTML版）
- `/api/health` … `{"ok":true,"app":"table-apps","ui":"table-apps-v1",...}`

## ポート

既定 **3009**（3005 mail / 3006 cad-sub / 3007 mamezu-table / 3008 wolf-memo / 3010 log-memo-api と重ならない）。
待ち受けは `127.0.0.1`。公開は Cloudflare Tunnel で
`table.thanksadd.xyz` → `http://127.0.0.1:3009` を追加する想定。

## VPS適用

tarをホームに置いてから:

```bash
cd ~
ls -l table-apps.tar.gz && tar -xzf table-apps.tar.gz && cd table-apps && npm test
pm2 restart table-apps || PORT=3009 pm2 start server.mjs --name table-apps
pm2 save
curl -s http://127.0.0.1:3009/api/health; echo
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3009/mamezu-table-test/
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3009/spreadsheet/
```

healthに `table-apps-v1`、両ルート200で完了（ブラウザはCtrl+F5）。
`npm ci` は不要（依存なし）。`.env` やユーザーデータは含まない。

## データについて

両アプリともブラウザ保存（localStorage）方式。Museスペース版
（`dou-tu-biao-tesutoapuri` / `biao-ji-suan-apuri`）とは自動同期しない。
移行は各アプリのCSV/JSON書き出し・読み込みで行う。
Nextcloud接続情報もブラウザ保存で、サーバーには置かない。

## 更新

`public/` 配下のHTMLを差し替えて tar を作り直し、上記を再実行する。
healthの `ui`（server.mjs の `UI`）を上げると適用確認ができる。
