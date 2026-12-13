import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey, AccessContext } from "@/lib/access";
import { mergeCoreSitesIntoKouban, syncKoubanSitesToCore } from "@/lib/siteBridge";
import fs from "fs/promises";
import path from "path";
import { syncToExternalStorage } from "@/lib/externalStorage";

const STORAGE_ROOT = process.env.STORAGE_ROOT || "/home/ubuntu/ky-nippo-storage";
const MEDIA_DIR = path.join(STORAGE_ROOT, "media");

async function readJsonSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key } });
    const raw = row?.valueJson ?? row?.value;
    if (raw) {
      return typeof raw === "string" ? JSON.parse(raw) : raw;
    }
  } catch {}
  return fallback;
}

async function writeJsonSetting(key: string, val: unknown): Promise<void> {
  const payload = JSON.stringify(val);
  await (prisma as any).adminSetting?.upsert?.({
    where: { key },
    update: { valueJson: payload },
    create: { key, valueJson: payload },
  });
}

function isPrivateKey(k: string): boolean {
  const s = k.toLowerCase();
  return s === "private" || s.startsWith("private_");
}

function safeFilePart(s: string): string {
  return String(s || "item").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

async function handleRequest(
  req: NextRequest,
  ctx: AccessContext,
  segments: string[]
) {
  // パス正規化: /api/genba-sync/api/sites -> sites
  const cleanSegs = segments[0] === "api" ? segments.slice(1) : segments;
  const route = cleanSegs.join("/");
  const method = req.method.toUpperCase();
  const siteKey = (
    req.headers.get("X-Site-Key") ||
    req.nextUrl.searchParams.get("site_key") ||
    "COMMON_SHARED_POOL"
  ).trim();
  const usePersonal = isPrivateKey(siteKey);

  // --- 1. 現場・工番一覧 (/api/sites) ---
  if (route === "sites") {
    const dbKey = getScopedDbKey("ky_nippo_kouban_sites_v1", ctx);
    if (method === "GET") {
      const rawSites = await readJsonSetting<any[]>(dbKey, []);
      const { merged, addedCount } = await mergeCoreSitesIntoKouban(ctx, rawSites);
      if (addedCount > 0) await writeJsonSetting(dbKey, merged);
      return NextResponse.json({ ok: true, sites: merged });
    }
    if (method === "DELETE") {
      if (!ctx.isManager) {
        return NextResponse.json({ ok: false, error: "管理者権限が必要です" }, { status: 403 });
      }
      const targetKey = (req.nextUrl.searchParams.get("site_key") || "").trim();
      const sites = await readJsonSetting<any[]>(dbKey, []);
      const next = sites.filter((s) => s?.site_key !== targetKey);
      await writeJsonSetting(dbKey, next);
      return NextResponse.json({ ok: true, deleted: targetKey });
    }
  }

  // --- 2. 現場・工番登録 (/api/sites/register) ---
  if (route === "sites/register" && method === "POST") {
    const body = await req.json().catch(() => ({}));
    const sk = String(body.site_key || "").trim();
    if (!sk) return NextResponse.json({ ok: false, error: "site_key必須" }, { status: 400 });

    // 一般作業員による工番マスタの直接書き換えを防止（共通プール自動登録のみ許可）
    if (!ctx.isManager && sk !== "COMMON_SHARED_POOL" && !isPrivateKey(sk)) {
      return NextResponse.json({ ok: false, error: "工番の登録・編集は管理者権限が必要です" }, { status: 403 });
    }

    const dbKey = getScopedDbKey("ky_nippo_kouban_sites_v1", ctx);
    const sites = await readJsonSetting<any[]>(dbKey, []);
    const idx = sites.findIndex((s) => s?.site_key === sk);
    const entry = {
      ...(idx >= 0 ? sites[idx] : {}),
      ...body,
      site_key: sk,
      site_name: String(body.site_name || sk),
      updated_at: Date.now(),
      created_at: idx >= 0 ? sites[idx].created_at || Date.now() : Date.now(),
    };
    if (idx >= 0) sites[idx] = entry;
    else sites.unshift(entry);
    await writeJsonSetting(dbKey, sites);
    await syncKoubanSitesToCore(ctx, [entry]);
    void syncToExternalStorage({
      scopeKey: ctx.scopeKey,
      relativePath: "master/kouban_sites.json",
      content: JSON.stringify(sites, null, 2),
      contentType: "application/json; charset=utf-8",
    });
    return NextResponse.json({ ok: true, site: entry });
  }

  // --- 3. 工番自動採番 (/api/kouban/next?year=2026) ---
  if (route === "kouban/next" && method === "GET") {
    const year = req.nextUrl.searchParams.get("year") || String(new Date().getFullYear());
    const dbKey = getScopedDbKey("ky_nippo_kouban_sites_v1", ctx);
    const sites = await readJsonSetting<any[]>(dbKey, []);
    let maxNum = 0;
    const re = new RegExp(`^[A-Z]?${year}-(\\d+)$`, "i");
    for (const s of sites) {
      const m = String(s?.kouban_no || "").trim().match(re);
      if (m) maxNum = Math.max(maxNum, parseInt(m[1], 10) || 0);
    }
    const nextKouban = `A${year}-${String(maxNum + 1).padStart(2, "0")}`;
    return NextResponse.json({ ok: true, kouban_no: nextKouban, next: nextKouban, next_kouban_no: nextKouban });
  }

  // --- 4. 共通写真・豆図プール (/api/media, /api/media/upload, /api/media/delete) ---
  if (route === "media" && method === "GET") {
    const dbKey = getScopedDbKey("ky_nippo_media_pool_v1", ctx, usePersonal);
    const pool = await readJsonSetting<Record<string, any[]>>(dbKey, {});
    return NextResponse.json({ ok: true, media: pool[siteKey] || [] });
  }

  if (route === "media/upload" && method === "POST") {
    const fd = await req.formData();
    const file = fd.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ ok: false, error: "ファイルが見つかりません" }, { status: 400 });
    }
    const mediaType = String(fd.get("media_type") || "photo");
    const mediaId = safeFilePart(String(fd.get("media_id") || `med_${Date.now()}`));
    const takenAt = String(fd.get("taken_at") || "");
    const ext = (file.name.split(".").pop() || (mediaType === "mamezu" ? "png" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "") || "png";

    const scopeFolder = safeFilePart(usePersonal ? ctx.personalScopeKey : ctx.scopeKey);
    const dir = path.join(MEDIA_DIR, scopeFolder);
    await fs.mkdir(dir, { recursive: true });

    const fileName = `${mediaId}_${Date.now()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(path.join(dir, fileName), buf);
    // media/upload external sync (Nextcloud / SharePoint)
    void syncToExternalStorage({
      scopeKey: usePersonal ? ctx.personalScopeKey : ctx.scopeKey,
      relativePath: `${siteKey}/${mediaType}/${fileName}`,
      content: buf,
      contentType: (file as File).type || "application/octet-stream",
    });
    const storageUrl = `/api/files/${scopeFolder}/${fileName}`;

    const dbKey = getScopedDbKey("ky_nippo_media_pool_v1", ctx, usePersonal);
    const pool = await readJsonSetting<Record<string, any[]>>(dbKey, {});
    const list = Array.isArray(pool[siteKey]) ? pool[siteKey] : [];
    const mediaObj = {
      media_id: mediaId,
      media_type: mediaType,
      storage_url: storageUrl,
      taken_at: takenAt,
      uploaded_by: ctx.name || ctx.email,
      created_at: Date.now(),
    };
    pool[siteKey] = [mediaObj, ...list.filter((x) => x.media_id !== mediaId)].slice(0, 120);
    await writeJsonSetting(dbKey, pool);
    return NextResponse.json({ ok: true, media: mediaObj });
  }

  if (route === "media/delete" && method === "POST") {
    const body = await req.json().catch(() => ({}));
    const ids = new Set<string>(Array.isArray(body.media_ids) ? body.media_ids.map(String) : []);
    const dbKey = getScopedDbKey("ky_nippo_media_pool_v1", ctx, usePersonal);
    const pool = await readJsonSetting<Record<string, any[]>>(dbKey, {});
    const cur = Array.isArray(pool[siteKey]) ? pool[siteKey] : [];
    let deletedCount = 0;
    const kept: any[] = [];
    for (const item of cur) {
      if (ids.has(String(item.media_id))) {
        deletedCount++;
      if (typeof item.storage_url === "string") {
        if (item.storage_url.startsWith("/api/files/")) {
          const rel = item.storage_url.replace(/^\/api\/files\//, "");
          await fs.unlink(path.join(MEDIA_DIR, rel)).catch(() => {});
        } else if (item.storage_url.startsWith("/uploads/genba-media/")) {
          const fp = path.join(process.cwd(), "public", item.storage_url);
          await fs.unlink(fp).catch(() => {});
        }
      }
      } else {
        kept.push(item);
      }
    }
    pool[siteKey] = kept;
    await writeJsonSetting(dbKey, pool);
    return NextResponse.json({ ok: true, deletedCount });
  }

  // --- 5. 付箋ボード (/api/sticky, /api/sticky/push) ---
  if (route === "sticky" || route === "sticky/push") {
    const targetUrl = new URL(`/api/${route}${req.nextUrl.search}`, req.url);
    const forwardRes = await fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": "application/json",
        cookie: req.headers.get("cookie") || "",
      },
      body: method === "POST" ? await req.text() : undefined,
    });
    const text = await forwardRes.text();
    return new NextResponse(text, {
      status: forwardRes.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  // --- 6. 野帳・写真台帳・健康確認のサイト別同期 ---
  if (route === "fieldnote" || route === "fieldnote/sync") {
    const dbKey = getScopedDbKey("ky_nippo_sync_fieldnote_v1", ctx, usePersonal);
    const map = await readJsonSetting<Record<string, any[]>>(dbKey, {});
    if (method === "GET") return NextResponse.json({ ok: true, pages: map[siteKey] || [] });
    const body = await req.json().catch(() => ({}));
    map[siteKey] = Array.isArray(body.pages) ? body.pages : [];
    await writeJsonSetting(dbKey, map);
    return NextResponse.json({ ok: true, syncedCount: map[siteKey].length });
  }

  if (route === "ledger" || route === "ledger/sync") {
    const dbKey = getScopedDbKey("ky_nippo_sync_ledger_v1", ctx, usePersonal);
    const map = await readJsonSetting<Record<string, any[]>>(dbKey, {});
    if (method === "GET") return NextResponse.json({ ok: true, items: map[siteKey] || [] });
    const body = await req.json().catch(() => ({}));
    map[siteKey] = Array.isArray(body.items) ? body.items : [];
    await writeJsonSetting(dbKey, map);
    return NextResponse.json({ ok: true, syncedCount: map[siteKey].length });
  }

  if (route === "health") {
    const dbKey = getScopedDbKey("ky_nippo_sync_health_v1", ctx, usePersonal);
    const map = await readJsonSetting<Record<string, Record<string, any>>>(dbKey, {});
    const dateKey = req.nextUrl.searchParams.get("date") || new Date().toISOString().slice(0, 10);
    if (method === "GET") {
      return NextResponse.json({ ok: true, data: map[siteKey]?.[dateKey] || null });
    }
    const body = await req.json().catch(() => ({}));
    const d = String(body.date || dateKey);
    if (!map[siteKey]) map[siteKey] = {};
    map[siteKey][d] = body;
    await writeJsonSetting(dbKey, map);
    return NextResponse.json({ ok: true, date: d });
  }

  return NextResponse.json({ ok: false, error: `未対応ルート: ${route}` }, { status: 404 });
}

export async function GET(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { path: segs } = await context.params;
  return handleRequest(req, guard.ctx, segs || []);
}

export async function POST(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { path: segs } = await context.params;
  return handleRequest(req, guard.ctx, segs || []);
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { path: segs } = await context.params;
  return handleRequest(req, guard.ctx, segs || []);
}
