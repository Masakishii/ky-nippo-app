#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

# ▼ 今後GitHubから直接 git pull で最新化したい場合は、ここに各リポジトリURLを設定してください（空欄のものは現在の .external-repos 内のファイルを使用します）
REPO_KOUBAN=""       # 例: "https://github.com/あなたのID/koubanmanager.git"
REPO_LOGMEMO=""      # 例: "https://github.com/あなたのID/memo-app.git"
REPO_STICKY=""       # 例: "https://github.com/あなたのID/sticky-board.git"
REPO_HEALTH=""       # 例: "https://github.com/あなたのID/healthcheckday.git"

sync_one_repo() {
  local name="$1"
  local url="$2"
  [ -z "$url" ] && return 0
  echo "🔄 GitHub同期中: $name ($url)"
  if [ -d ".external-repos/$name/.git" ]; then
    git -C ".external-repos/$name" pull --ff-only
  else
    rm -rf ".external-repos/$name"
    git clone --depth 1 "$url" ".external-repos/$name"
  fi
}

mkdir -p .external-repos
sync_one_repo "koubanmanager" "$REPO_KOUBAN"
sync_one_repo "memo-app"      "$REPO_LOGMEMO"
sync_one_repo "sticky-board"  "$REPO_STICKY"
sync_one_repo "healthcheckday" "$REPO_HEALTH"

echo "⚙️ VPS統合パッチ・DB配線を実行中..."
node scripts/integrate_external_apps.js

echo "🔨 Next.js 本番ビルド & PM2 再起動を実行中..."
npm run build && pm2 restart all
echo "✅ 全アプリの最新化・デプロイが完了しました！"
