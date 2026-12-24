# 臨時・現場連絡ルームチャットシステム（genba-chat）仕様書・機能一覧

- 元ファイル: `genba-chat___________1.pdf`
- ページ数: 4
- SHA256: `0f17222622c5466ec78deefe8043b4103143799c66ea0416b5067b3248d8da66`
- 保存: 2026-12-24 本人アップロード分。本文はPDFからテキスト抽出（レイアウトは原本PDF参照）。原本は `original-pdf/genba-chat_臨時現場連絡ルームチャット_仕様書機能一覧.pdf.b64.part*` を連結してbase64復元。

---

```text
TEMPORARY FIELD COMMUNICATION SYSTEM SPECIFICATION
臨時・現場連絡ルームチャットシステム（                                                        genba-chat）
システム仕様書・機能一覧
対象基盤：   KAGOYA VPS / Node.js 22 / Express 5 / SQLite / Cloudflare Tunnel     作成日：   2026年12月14日


 1. システム基本仕様・インフラ構成
本システムは、工事現場ごとに一時的な専用連絡ルーム（定員最大 名）を即座に開設し、アカウント登                     5
録不要で現場作業員・協力会社とリアルタイムに連絡および現場写真の共有を行うための専用                                               Webチャ
ット基盤です。個人         SNSのアカウント交換や現場終了後の連絡網残存リスクを排除するため、工事終了
予定日の   10日後に自動でルームを閉鎖する時限クローズ機能と、すべての発言・添付画像を管理者専用
Discordチャンネルへ秘密裏に保全する監査転送機能を標準搭載しています。

 項目・レイヤー                   詳細仕様・技術構成


 システム名称                    臨時・現場連絡ルームチャットシステム（プロジェクトディレクトリ：

                            ~/genba-chat/ ）

 稼働サーバー環境                  KAGOYA CLOUD VPS（Ubuntu Server 26.04 LTS / IPv4優先通信設定済み）
 公開   URL・トンネル             https://chat.thanksadd.xyz （Cloudflare Zero Trust Tunnel cloudflared
                           経由で内部ポート 127.0.0.1:3456 へ暗号化ルーティング・ SSL自動更新）


 アプリケーション基盤                Node.js 22 / Express 5 / Multer（画像アップロード処理） / 単一ファイル構成フ
                           ロントエンド（ public/index.html ）


 データベース構成                  SQLite（Node.js標準 node:sqlite / WALモード有効化・ファイル名：
                            chat.db ）

 常駐・自動復旧管理                 PM2（プロセス名： genba-chat / pm2-ubuntu.service によりOS再起動時
                           も自動起動）


 外部システム連携                  ・工番管理ハブ（ genba-sync ）：稼働中の工番・現場名・工事終了予定日の

                           自動呼び出し

                           ・   Discord 監査転送：全員宛て・1対1個別発言・添付写真のリアルタイム自動記
                           録転送




 2. セキュリティ設計および権限制御仕様
現場作業員や外部協力会社が利用する「一般ユーザー画面」と、システム管理者が操作する「管理者モ

ード」をサーバー APIレベルで厳格に分離しています。一般ユーザーに対しては管理者専用機能の画面表
示およびAPIアクセスを遮断し、URL共有時の管理者パラメータ漏洩も防止します。




臨時・現場連絡ルームチャットシステム（               genba-chat）仕様書・機能一覧                                    Page 1 of 4
制御対象                 一般ユーザー（通常       URL・招待URLア            管理者（ ?admin=パスワード 認証

                     クセス時）                                 時）


Discord Webhook 設定                              API経                            Webhook指
                                                                             🔒
                     画面上に設定欄を一切非表示。                        新規ルーム作成時の個別

                     由の登録・変更リクエストもサーバー                     定、および入室後の「            管理」モー

                     側で拒否（     HTTP 401）。                  ダルから事後変更が可能。


監査ログ自動転送             転送機能の存在を非公開のまま、サー                                  1 1
                                                           全ルームの全員発言・ 対 発言・添付

                     バー既定の     Webhookへ全発言・画像を             写真が管理者専用 Discordへリアルタイ

                     自動記録。                                 ム記録される。


工番システム連携・      URL   現場呼び出しプルダウン・接続先             URL       稼働中現場一覧からの自動入力（工

                     欄ともに非表示。      API                     番・現場名・終了日）および接続先

                     （ /api/admin/kouban-sites ）も          URLの動的変更・保存が可能。
                     遮断。


ルーム強制終了権限            操作不可（自動有効期限到来まで利                      管理モーダル内の「        🛑   このチャット

                     用）。                                   を今すぐ強制終了する」ボタンから即

                                                           時クローズ可能。


招待   URL共有時の保護        https://chat.thanksadd.xyz/?         管理者が「   🔗   招待   URL」を押した場
                     room=ID をコピー出力。                       合も   admin パラメータを自動除去し
                                                           て安全な   URLのみをコピー。

 3. 機能一覧（詳細仕様・動作ロジック）
機能分類                 詳細仕様・現場操作フロー


ルーム作成・入室制御           アカウント登録やアプリインストール不要。表示名（最大          16文字）とルームID
                     （工番）のみで即入室可能。任意で入室合言葉（ PIN）を設定でき、 1ルームあ

                     たり最大 5名まで参加可能。端末固有 ID（ localStorage ）により再訪問時は自

                     動再入室。


自動有効期限クローズ           現場終了予定日の      10日後（23:59:59）を公開期限として自動算出（未指定時は作
                     成日から   10日後）。期限超過後はメッセージ閲覧・新規投稿ともに自動ロック
                     （ HTTP 410）され、現場終了後の情報漏洩や誤送信を防止。


      1 1                                   📢
                           👤
全員＆ 対 チャンネル切         画面上部のタブバーから「               全員」グループチャットと、入室済みメンバー個

替                    別の「          1 1
                               〇〇（ 対 個別チャット）」をワンタップで切替可能。未読件数バッ

                     ジをチャンネルごとに独立表示。


                                     @」ボタンから宛先候補（ @全員 または各メンバー名）を
                                                                                     👍
メンション・定型文支援          全員チャットでは「



                           🚚           ✅               👀
                     ワンタップ挿入可能。自分宛てメンションは強調枠でハイライト表示。「                                   了

                     解」「       現場着」「       完了報告」「          確認依頼」のクイック送信を搭載。


現場写真の自動圧縮送信          スマホカメラ撮影・画像選択時にブラウザ側    Canvas で長辺最大1280px・JPEG
                     品質   82%へ自動リサイズ圧縮し、現場の通信量削減と高速アップロードを実現。
                     投稿画像はタップで全画面ライトボックス拡大表示に対応。


リアルタイム差分同期           2.5秒間隔の軽量差分ポーリング（ afterId 指定）により、新規メッセージお
                     よび新規入室メンバーの参加状況をリアルタイムに画面へ反映。




臨時・現場連絡ルームチャットシステム（        genba-chat）仕様書・機能一覧                                      Page 2 of 4
 機能分類                        詳細仕様・現場操作フロー


 工番マスタ自動呼び出し                 管理者が新規ルーム作成タブを開くと、サーバー経由で工番管理ハブ

 （管理者専用）                     （ /api/sites ）へ問い合わせを実行。完了済み現場（ site_done ）や共通プ

                             ールを除外した稼働中現場のみを抽出し、選択時に「ルーム                    ID（工番）」「現場
                             名」「現場終了予定日」をフォームへ自動転記。


 Discord 秘密裏記録転送             メッセージ投稿     API完了時、非同期で対象ルームのWebhook（未設定時は .env
                             の DEFAULT_WEBHOOK ）へ送信。現場名・工番・送信種別（全員宛て／ 1対 1個

                             別と宛先名）・送信者・日本時間（ JST）・本文・添付画像ファイルを一括記

                             録。




 4. データベースおよび REST API 仕様
4.1 SQLite テーブル構成（ ~/genba-chat/chat.db ）
 テーブル名                  主要カラムと役割


 app_settings            key (PK), value — 工番システム接続先URL等のシステム全体設定を保持。

 rooms                   room_id (PK), room_name , kouban_no , passcode , discord_webhook ,
                         work_end_date , expires_at , closed_manually , max_members (既定5),
                         created_at

 members                 member_id (PK), room_id , display_name , joined_at — ルームごとの参加
                        者名簿。


 messages               id (PK), room_id , sender_id , sender_name , target_id ( ALL または相
                        手 ID), target_name , body , image_path , created_at




4.2 主要 REST API エンドポイント一覧
 メソッド           エンドポイント                        機能概要・アクセス権限


 POST           /api/rooms                     新規ルーム作成・既存ルーム情報更新（               Webhook設定
                                               は管理者認証時のみ有効）。


 GET            /api/rooms/:roomId             ルーム基本情報・有効期限・参加者一覧の取得

                                               （   Webhook URLは応答から除外）。
 POST           /api/rooms/:roomId/join        PIN検証および定員（5名）チェック後のルーム入室・
                                               表示名登録。


 GET            /api/rooms/:roomId/messages    自分が閲覧権限を持つメッセージ（全員宛て＋自分発

                                                    1 1
                                               着の 対 ）の差分取得。


 POST           /api/rooms/:roomId/send        テキスト・画像（ multipart/form-data ）投稿およ

                                               び   Discord自動転送。
 POST           /api/admin/verify              管理者パスワード検証および現在のシステム設定状態

                                               取得（管理者専用）。




臨時・現場連絡ルームチャットシステム（               genba-chat）仕様書・機能一覧                                 Page 3 of 4
メソッド       エンドポイント                             機能概要・アクセス権限


POST        /api/admin/kouban-sites            工番管理ハブからの稼働中現場一覧取得（管理者

                                               専用）。


POST        /api/admin/settings/kouban-url     工番システム接続先       URLの保存・更新（管理者専
                                               用）。


POST        /api/admin/rooms/:roomId/webhook   対象ルームの個別      Discord Webhook URLの事後変
                                               更（管理者専用）。


POST        /api/rooms/:roomId/close           対象ルームの即時手動クローズ（管理者専用）。




 5. 保守・ファイル構成および運用要領
 主要ファイル構成および保守コマンド（ ~/genba-chat/ ）

   主要ファイル： server.js （バックエンド本体）、 public/index.html （画面       UI）、 .env （管理
   者パスワード・既定       Webhook・工番URL）、 chat.db （SQLiteデータ）、 uploads/ （投稿写真フォ
   ルダ）。

   稼働・ログ確認： pm2       status / pm2 logs genba-chat --lines 30 / sudo systemctl status
   cloudflared
   設定反映・再起動： .env またはプログラム編集後に                 pm2 restart genba-chat を実行。
   バックアップ取得： tar       --exclude='node_modules' -czvf genba-chat-backup.tar.gz
   ~/genba-chat で全データ・プログラムを一括保全。




臨時・現場連絡ルームチャットシステム（         genba-chat）仕様書・機能一覧                                  Page 4 of 4

```
