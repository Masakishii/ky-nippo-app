#!/usr/bin/env bash
set -e
cd "$(dirname "$0")/.."

if [ -f .env.local ]; then
  set -a; source .env.local; set +a
fi

if [ -z "$INTERNAL_SYNC_SECRET" ] || [ -z "$INTERNAL_SYNC_PEERS" ]; then
  echo "⚠️ .env.local に INTERNAL_SYNC_SECRET と INTERNAL_SYNC_PEERS を設定してください。"
  echo "例:"
  echo "  INTERNAL_SYNC_SECRET=\"長めのランダム文字列\""
  echo "  INTERNAL_SYNC_PEERS=\"http://100.x.x.x:3000,http://192.168.1.50:8080\""
  exit 1
fi

curl -sS -X POST "http://127.0.0.1:3000/api/internal-sync" \
  -H "Content-Type: application/json" \
  -H "x-internal-sync-token: ${INTERNAL_SYNC_SECRET}" \
  -d '{"action":"push_to_peers"}'
echo ""
