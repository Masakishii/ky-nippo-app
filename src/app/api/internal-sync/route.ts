import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/access";

const SYNC_PREFIXES = [
  "ky_nippo_kouban_sites_v1",
  "ky_nippo_logmemo_notes_v1",
  "ky_nippo_sticky_boards_v1",
  "ky_nippo_health_checks_v1",
  "ky_nippo_fieldnotes_v1",
  "ky_nippo_photo_ledgers_v1",
  "ky_nippo_hiyari_reports_v1",
  "ky_nippo_mamezu_saved_v1",
  "ky_nippo_media_pool_v1",
  "ky_nippo_sync_fieldnote_v1",
  "ky_nippo_sync_ledger_v1",
  "ky_nippo_sync_health_v1",
];

function isAuthorizedPeer(req: NextRequest): boolean {
  const secret = (process.env.INTERNAL_SYNC_SECRET || "").trim();
  if (!secret) return false;
  const token = (req.headers.get("x-internal-sync-token") || "").trim();
  return token.length > 0 && token === secret;
}

function isSyncKey(key: string): boolean {
  return SYNC_PREFIXES.some((p) => key === p || key.startsWith(`${p}__`));
}

// GET: VPN内の他自前サービスへ自VPSの同期対象データをエクスポート
export async function GET(req: NextRequest) {
  if (!isAuthorizedPeer(req)) {
    const guard = await requireManager();
    if (guard.error) return guard.error;
  }

  try {
    const rows = await (prisma as any).adminSetting?.findMany?.() || [];
    const records: Record<string, unknown> = {};
    for (const r of rows) {
      if (r?.key && isSyncKey(String(r.key))) {
        try {
          records[r.key] = typeof (r.valueJson ?? r.value) === "string" ? JSON.parse((r.valueJson ?? r.value)) : (r.valueJson ?? r.value);
        } catch {
          records[r.key] = (r.valueJson ?? r.value);
        }
      }
    }
    return NextResponse.json({
      ok: true,
      node: process.env.INTERNAL_NODE_NAME || "ky-nippo-vps",
      exportedAt: new Date().toISOString(),
      count: Object.keys(records).length,
      records,
    });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

// POST:
//   - action: "receive" -> 他の自前サービスからデータを受信してVPSのPrisma DBへ反映
//   - action: "push_to_peers" -> .envの INTERNAL_SYNC_PEERS へ自VPSのデータを一斉送信
//   - action: "pull_from_peer" -> 指定したVPN内ピアからデータを取り込み
export async function POST(req: NextRequest) {
  const peerAuthed = isAuthorizedPeer(req);
  if (!peerAuthed) {
    const guard = await requireManager();
    if (guard.error) return guard.error;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || "receive");

    // 1. 他サービスからのデータ受信＆マージ保存
    if (action === "receive" && body.records && typeof body.records === "object") {
      let updated = 0;
      for (const [k, v] of Object.entries(body.records)) {
        if (!isSyncKey(k)) continue;
        const payload = typeof v === "string" ? v : JSON.stringify(v);
        await (prisma as any).adminSetting?.upsert?.({
          where: { key: k },
          update: { valueJson: payload },
          create: { key: k, valueJson: payload },
        });
        updated++;
      }
      return NextResponse.json({ ok: true, action: "receive", updated });
    }

    // 2. VPN内の他自前サービス一覧 (INTERNAL_SYNC_PEERS) へPush同期
    if (action === "push_to_peers") {
      const secret = (process.env.INTERNAL_SYNC_SECRET || "").trim();
      const peersRaw = String(body.peerUrl || process.env.INTERNAL_SYNC_PEERS || "");
      const peers = peersRaw
        .split(",")
        .map((s) => s.trim().replace(/\/+$/, ""))
        .filter(Boolean);

      if (!peers.length) {
        return NextResponse.json(
          { ok: false, error: "INTERNAL_SYNC_PEERS が未設定です (.env.local を確認してください)" },
          { status: 400 }
        );
      }

      const rows = await (prisma as any).adminSetting?.findMany?.() || [];
      const records: Record<string, unknown> = {};
      for (const r of rows) {
        if (r?.key && isSyncKey(String(r.key))) {
          try {
            records[r.key] = typeof (r.valueJson ?? r.value) === "string" ? JSON.parse((r.valueJson ?? r.value)) : (r.valueJson ?? r.value);
          } catch {
            records[r.key] = (r.valueJson ?? r.value);
          }
        }
      }

      const results = [];
      for (const peer of peers) {
        const endpoint = peer.endsWith("/api/internal-sync") ? peer : `${peer}/api/internal-sync`;
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-internal-sync-token": secret,
            },
            body: JSON.stringify({ action: "receive", records }),
          });
          results.push({ peer, ok: res.ok, status: res.status });
        } catch (e) {
          results.push({ peer, ok: false, error: String(e) });
        }
      }
      return NextResponse.json({ ok: true, pushedKeys: Object.keys(records).length, results });
    }

    return NextResponse.json({ ok: false, error: "不明なアクションです" }, { status: 400 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
