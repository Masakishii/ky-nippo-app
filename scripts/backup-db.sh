#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/home/ubuntu/ky-nippo-app"
DB_FILE="$APP_DIR/prisma/dev.db"
BACKUP_DIR="$APP_DIR/backups/db"
mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_FILE" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] DB file not found: $DB_FILE" >&2
  exit 1
fi

STAMP="$(date '+%Y%m%d_%H%M%S')"
DEST_FILE="$BACKUP_DIR/dev_${STAMP}.db"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_FILE" ".backup '$DEST_FILE'"
else
  cp "$DB_FILE" "$DEST_FILE"
fi

# 14日より古いバックアップファイルを自動削除
find "$BACKUP_DIR" -name "dev_*.db" -type f -mtime +14 -delete

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup completed: $DEST_FILE"
