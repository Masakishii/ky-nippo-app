import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";
import { syncToExternalStorage } from "@/lib/externalStorage";
import { sendToDiscord } from "@/lib/logmemo/discord";

const BASE_KEY = "ky_nippo_logmemo_notes_v1";

function isPrivateSiteKey(siteKey: string): boolean {
  const s = siteKey.toLowerCase();
  return s === "private" || s.startsWith("private_");
}

async function readLocalDbNotes(dbKey: string): Promise<Record<string, any[]>> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: dbKey } });
    const __rawVal = row?.valueJson ?? row?.value;
    if (__rawVal) {
      const parsed = typeof __rawVal === "string" ? JSON.parse(__rawVal) : __rawVal;
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {}
  return {};
}

async function writeLocalDbNotes(dbKey: string, mapObj: Record<string, any[]>): Promise<void> {
  try {
    const payload = JSON.stringify(mapObj);
    await (prisma as any).adminSetting?.upsert?.({
      where: { key: dbKey },
      update: { valueJson: payload },
      create: { key: dbKey, valueJson: payload },
    });
  } catch {}
}

function getRequestConfig(request: NextRequest) {
  const url = new URL(request.url);
  const apiUrl = (request.headers.get("X-Sync-Url") || process.env.GENBA_SYNC_URL || "").trim().replace(/\/+$/, "");
  const siteKey = (request.headers.get("X-Site-Key") || url.searchParams.get("site_key") || "private_main_2026").trim();
  const siteName = decodeURIComponent(request.headers.get("X-Site-Name") || "プライベート・個人メモ").trim();
  const discordWebhookUrl = (request.headers.get("X-Discord-Webhook") || "").trim();
  return { apiUrl, siteKey, siteName, discordWebhookUrl };
}

function normalizeNoteImages(note: Record<string, unknown>): Record<string, unknown> {
  const raw = note.image_url;
  let imageUrls: string[] = [];
  if (Array.isArray(raw)) {
    imageUrls = raw.filter((x): x is string => typeof x === "string" && x.length > 0);
  } else if (typeof raw === "string" && raw.trim().length > 0) {
    const trimmed = raw.trim();
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) imageUrls = parsed.filter((x): x is string => typeof x === "string" && x.length > 0);
      } catch {
        imageUrls = [trimmed];
      }
    } else {
      imageUrls = [trimmed];
    }
  }
  return { ...note, image_url: imageUrls[0] || null, image_urls: imageUrls };
}

export async function GET(request: NextRequest) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  const { apiUrl, siteKey, siteName } = getRequestConfig(request);
  const dbKey = getScopedDbKey(BASE_KEY, ctx, isPrivateSiteKey(siteKey));

  if (apiUrl) {
    try {
      let res = await fetch(`${apiUrl}/api/notes`, { method: "GET", headers: { "X-Site-Key": siteKey }, cache: "no-store" });
      if (res.status === 403) {
        await fetch(`${apiUrl}/api/sites/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ site_key: siteKey, site_name: siteName, contractor: ctx.organizationName || "LogMemo" }),
        }).catch(() => {});
        res = await fetch(`${apiUrl}/api/notes`, { method: "GET", headers: { "X-Site-Key": siteKey }, cache: "no-store" });
      }
      if (res.ok) {
        const data = await res.json().catch(() => []);
        const rawNotes = Array.isArray(data) ? data : Array.isArray(data?.notes) ? data.notes : [];
        return NextResponse.json(rawNotes.map((n: Record<string, unknown>) => normalizeNoteImages(n)));
      }
    } catch {}
  }

  const allMap = await readLocalDbNotes(dbKey);
  const list = Array.isArray(allMap[siteKey]) ? allMap[siteKey] : [];
  return NextResponse.json(list.map((n) => normalizeNoteImages(n)));
}

export async function POST(request: NextRequest) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  const totalStart = Date.now();
  const { apiUrl, siteKey, siteName, discordWebhookUrl } = getRequestConfig(request);
  const dbKey = getScopedDbKey(BASE_KEY, ctx, isPrivateSiteKey(siteKey));

  try {
    const body = await request.json();
    const contentText = String(body.content ?? "");
    const csvDataText = String(body.csvData ?? body.csv_data ?? "");
    const highResImages: string[] = Array.isArray(body.images)
      ? body.images.filter((x: unknown) => typeof x === "string" && x.length > 0)
      : body.image ? [String(body.image)] : [];
    const liteImages: string[] = Array.isArray(body.liteImages)
      ? body.liteImages.filter((x: unknown) => typeof x === "string" && x.length > 0)
      : body.litePreview ? [String(body.litePreview)] : highResImages;
    const storedImageField = liteImages.length > 1 ? JSON.stringify(liteImages) : liteImages[0] || "";

    let savedNote: Record<string, unknown> = normalizeNoteImages({
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      content: contentText || (highResImages.length > 0 ? `（写真 ${highResImages.length}枚）` : "（表データ）"),
      image_url: storedImageField || null,
      csv_data: csvDataText || null,
      created_at: new Date().toISOString(),
    });

    const allMap = await readLocalDbNotes(dbKey);
    const curList = Array.isArray(allMap[siteKey]) ? allMap[siteKey] : [];
    allMap[siteKey] = [savedNote, ...curList].slice(0, 200);
    await writeLocalDbNotes(dbKey, allMap);
    void syncToExternalStorage({
      scopeKey: ctx.scopeKey,
      relativePath: "ログメモ/notes.json",
      content: JSON.stringify(allMap, null, 2),
      contentType: "application/json; charset=utf-8",
    });

    let cloudSynced = true;
    let syncError = "";
    const syncStart = Date.now();

    if (apiUrl) {
      try {
        const payload = JSON.stringify({ content: contentText, image: storedImageField, csvData: csvDataText });
        let res = await fetch(`${apiUrl}/api/notes`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Site-Key": siteKey },
          body: payload,
        });
        if (res.status === 403) {
          await fetch(`${apiUrl}/api/sites/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ site_key: siteKey, site_name: siteName, contractor: ctx.organizationName || "LogMemo" }),
          }).catch(() => {});
          res = await fetch(`${apiUrl}/api/notes`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Site-Key": siteKey },
            body: payload,
          });
        }
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data && data.ok !== false && !data.error) savedNote = normalizeNoteImages(data);
        }
      } catch (e) {
        syncError = e instanceof Error ? e.message : "社内DB保存済";
      }
    }
    const syncMs = Date.now() - syncStart;

    let discordSent = false;
    let discordError = "";
    const discordStart = Date.now();
    if (discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL) {
      const dRes = await sendToDiscord({
        content: contentText,
        base64Images: highResImages,
        csvData: csvDataText || null,
        customWebhookUrl: discordWebhookUrl,
      });
      if (dRes && dRes.messageId) discordSent = true;
      else discordError = "Discord送信失敗";
    }

    return NextResponse.json({
      ...savedNote,
      cloudSynced,
      syncError,
      syncMs,
      discordSent,
      discordError,
      discordMs: Date.now() - discordStart,
      totalMs: Date.now() - totalStart,
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "保存エラー" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  const { apiUrl, siteKey } = getRequestConfig(request);
  const { searchParams } = new URL(request.url);
  const id = (searchParams.get("id") || "").trim();
  if (!id) return NextResponse.json({ error: "ID未指定" }, { status: 400 });

  const dbKey = getScopedDbKey(BASE_KEY, ctx, isPrivateSiteKey(siteKey));
  const allMap = await readLocalDbNotes(dbKey);
  if (Array.isArray(allMap[siteKey])) {
    allMap[siteKey] = allMap[siteKey].filter((n: any) => String(n.id) !== id);
    await writeLocalDbNotes(dbKey, allMap);
    void syncToExternalStorage({
      scopeKey: ctx.scopeKey,
      relativePath: "ログメモ/notes.json",
      content: JSON.stringify(allMap, null, 2),
      contentType: "application/json; charset=utf-8",
    });
  }
  if (apiUrl) {
    await fetch(`${apiUrl}/api/notes?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "X-Site-Key": siteKey },
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true, deleted: id });
}
