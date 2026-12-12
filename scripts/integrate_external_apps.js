const fs = require("fs");
const path = require("path");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}
function copyIfExists(src, dest) {
  if (fs.existsSync(src)) {
    ensureDir(path.dirname(dest));
    fs.copyFileSync(src, dest);
    return true;
  }
  return false;
}
function findFirstHtml(dir, preferNames = ["index.html"]) {
  if (!fs.existsSync(dir)) return null;
  for (const name of preferNames) {
    const p = path.join(dir, name);
    if (fs.existsSync(p)) return p;
  }
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".html"));
  return files.length ? path.join(dir, files[0]) : null;
}

ensureDir("public/genba-suite");

// ---------------------------------------------------------
// 0. 豆図新旧・野帳・写真台帳・ヒヤリハットの共通データ変換ブリッジ
// ---------------------------------------------------------
if (!fs.existsSync("public/genba-suite/universal_mamezu_bridge.js")) {
  fs.writeFileSync(
    "public/genba-suite/universal_mamezu_bridge.js",
    `(function () {
  "use strict";
  const KEY = "genba_shared_mamezu_bridge_v1";
  const LATEST_OBJ_KEY = "genba_shared_mamezu_latest_obj_v1";
  const origSetItem = Storage.prototype.setItem;
  const origGetItem = Storage.prototype.getItem;

  function normalizeToArray(raw) {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object" && (parsed.pngDataUrl || parsed.dataUrl)) {
        return [{
          id: parsed.id || "mz_bridge_" + (parsed.updatedAt || Date.now()),
          title: parsed.title || "豆図スタジオ Pro",
          dataUrl: parsed.dataUrl || parsed.pngDataUrl,
          pngDataUrl: parsed.pngDataUrl || parsed.dataUrl,
          objects: parsed.objects || [],
          createdAt: parsed.createdAt || new Date().toLocaleString("ja-JP"),
          updatedAt: parsed.updatedAt || Date.now(),
        }];
      }
    } catch (_) {}
    return [];
  }

  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && k === KEY) {
      try {
        const parsed = JSON.parse(v);
        if (parsed && !Array.isArray(parsed) && (parsed.pngDataUrl || parsed.dataUrl)) {
          const item = {
            id: "mz_v5_" + Date.now(),
            title: parsed.title || "豆図スタジオ Pro",
            dataUrl: parsed.pngDataUrl || parsed.dataUrl,
            pngDataUrl: parsed.pngDataUrl || parsed.dataUrl,
            objects: parsed.objects || [],
            createdAt: new Date().toLocaleString("ja-JP"),
            updatedAt: parsed.updatedAt || Date.now(),
          };
          origSetItem.call(localStorage, LATEST_OBJ_KEY, JSON.stringify(item));
          const prevArr = normalizeToArray(origGetItem.call(localStorage, KEY));
          return origSetItem.call(localStorage, KEY, JSON.stringify([item, ...prevArr].slice(0, 30)));
        } else if (Array.isArray(parsed) && parsed.length > 0) {
          const top = parsed[0];
          if (top && (top.dataUrl || top.pngDataUrl)) {
            origSetItem.call(localStorage, LATEST_OBJ_KEY, JSON.stringify({
              id: top.id || "mz_arr_" + Date.now(),
              title: top.title || "共有豆図",
              pngDataUrl: top.pngDataUrl || top.dataUrl,
              dataUrl: top.dataUrl || top.pngDataUrl,
              objects: top.objects || [],
              updatedAt: Date.now(),
            }));
          }
        }
      } catch (_) {}
    }
    return origSetItem.call(this, k, v);
  };

  if (typeof document !== "undefined" && (document.title.includes("ヒヤリ") || location.pathname.includes("/hiyari-app/index.html"))) {
    Storage.prototype.getItem = function (k) {
      if (this === localStorage && k === KEY) {
        const latest = origGetItem.call(localStorage, LATEST_OBJ_KEY);
        if (latest) return latest;
      }
      return origGetItem.call(this, k);
    };
  }
})();`,
    "utf8"
  );
}

// ---------------------------------------------------------
// A. ZIPから工事写真台帳(kojisya) / 野帳(yacho) / 豆図旧CAD(mamezu) も確実に配置
//    (sticky-board内の workspace-studio もフォールバックとして利用)
// ---------------------------------------------------------
const wsDir = ".external-repos/sticky-board/docs/workspace-studio/workspace-studio/apps";

const ledgerSrc =
  findFirstHtml(".external-repos/kojisya", ["index.html", "construction_ledger_app.html"]) ||
  findFirstHtml(path.join(wsDir, "photo-ledger"));
if (ledgerSrc && !fs.existsSync("public/genba-suite/photo_ledger.html")) {
  copyIfExists(ledgerSrc, "public/genba-suite/photo_ledger.html");
  console.log("✅ Placed photo_ledger.html from", ledgerSrc);
}

const yachoSrc =
  findFirstHtml(".external-repos/yacho", ["index.html", "fieldnote_app.html"]) ||
  findFirstHtml(path.join(wsDir, "fieldnote"));
if (yachoSrc && !fs.existsSync("public/genba-suite/fieldnote.html")) {
  copyIfExists(yachoSrc, "public/genba-suite/fieldnote.html");
  console.log("✅ Placed fieldnote.html from", yachoSrc);
}

const mamezuOldSrc =
  findFirstHtml(".external-repos/mamezu", ["index.html", "mamezu_app.html"]) ||
  findFirstHtml(path.join(wsDir, "mamezu-studio"));
if (mamezuOldSrc && !fs.existsSync("public/genba-suite/mamezu_cad.html")) {
  copyIfExists(mamezuOldSrc, "public/genba-suite/mamezu_cad.html");
  console.log("✅ Placed mamezu_cad.html from", mamezuOldSrc);
}

if (fs.existsSync(".external-repos/mamezu/mamezu_presets.js") && !fs.existsSync("public/genba-suite/mamezu_presets.js")) {
  copyIfExists(".external-repos/mamezu/mamezu_presets.js", "public/genba-suite/mamezu_presets.js");
} else if (fs.existsSync("public/hiyari-app/mamezu_presets.js") && !fs.existsSync("public/genba-suite/mamezu_presets.js")) {
  copyIfExists("public/hiyari-app/mamezu_presets.js", "public/genba-suite/mamezu_presets.js");
}

// ---------------------------------------------------------
// B. /api/admin-settings と /api/genba-suite の構成
// ---------------------------------------------------------
{
  const p = "src/app/api/admin-settings/route.ts";
  if (fs.existsSync(p)) {
    let code = fs.readFileSync(p, "utf8");
    const keys = [
      "ky_nippo_kouban_sites_v1",
      "ky_nippo_logmemo_notes_v1",
      "ky_nippo_sticky_boards_v1",
      "ky_nippo_health_checks_v1",
      "ky_nippo_photo_ledgers_v1",
      "ky_nippo_fieldnotes_v1",
      "ky_nippo_hiyari_reports_v1",
    ];
    for (const k of keys) {
      if (!code.includes(k)) {
        code = code.replace(
          "const ALLOWED_KEYS = new Set([",
          `const ALLOWED_KEYS = new Set([\n  "${k}",`
        );
      }
    }
    fs.writeFileSync(p, code, "utf8");
  }

  ensureDir("src/app/api/genba-suite");
  fs.writeFileSync(
    "src/app/api/genba-suite/route.ts",
    `import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/access";

const KEY_MAP: Record<string, string> = {
  photo_ledger: "ky_nippo_photo_ledgers_v1",
  fieldnote: "ky_nippo_fieldnotes_v1",
  health_check: "ky_nippo_health_checks_v1",
  kouban: "ky_nippo_kouban_sites_v1",
};

async function readList(dbKey: string): Promise<any[]> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: dbKey } });
    if (row?.value) {
      const parsed = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

async function writeList(dbKey: string, list: any[]): Promise<void> {
  const payload = JSON.stringify(list);
  if ((prisma as any).adminSetting?.upsert) {
    await (prisma as any).adminSetting.upsert({
      where: { key: dbKey },
      update: { value: payload },
      create: { key: dbKey, value: payload },
    });
  }
}

export async function GET(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "photo_ledger";
  const dbKey = KEY_MAP[kind] || KEY_MAP.photo_ledger;

  try {
    const [items, org, members, recentRecords] = await Promise.all([
      readList(dbKey),
      (prisma as any).organization?.findFirst?.().catch(() => null),
      (prisma as any).orgMember?.findMany?.({ orderBy: { createdAt: "asc" } }).catch(() => []),
      (prisma as any).kyRecord?.findMany?.({ take: 80, orderBy: { createdAt: "desc" } }).catch(() => []),
    ]);

    const siteSet = new Set<string>();
    for (const r of Array.isArray(recentRecords) ? recentRecords : []) {
      if (r?.siteName) siteSet.add(String(r.siteName).trim());
    }

    const activeMembers = (Array.isArray(members) ? members : [])
      .filter((m: any) => m.status !== "retired" && m.isActive !== false)
      .map((m: any) => String(m.name || "").trim())
      .filter(Boolean);

    return NextResponse.json({
      items,
      masters: {
        orgName: org?.name || "",
        sites: Array.from(siteSet).filter(Boolean),
        members: activeMembers,
      },
    });
  } catch (err) {
    console.error("GET /api/genba-suite error:", err);
    return NextResponse.json({ error: "データ取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const kind = String(body.kind || "photo_ledger");
    const dbKey = KEY_MAP[kind] || KEY_MAP.photo_ledger;
    const list = await readList(dbKey);

    if (body.action === "delete" && body.id) {
      const next = list.filter((x) => x.id !== body.id);
      await writeList(dbKey, next);
      return NextResponse.json({ ok: true, items: next });
    }

    if (body.action === "replace_all" && Array.isArray(body.items)) {
      await writeList(dbKey, body.items);
      return NextResponse.json({ ok: true, items: body.items });
    }

    const id = body.id || \`\${kind}_\${Date.now()}_\${Math.random().toString(36).slice(2, 5)}\`;
    const record = {
      id,
      title: String(body.title || "現場データ"),
      savedBy: guard.ctx?.name || guard.ctx?.email || "担当者",
      updatedAt: new Date().toISOString(),
      payload: body.payload || {},
    };

    const idx = list.findIndex((x) => x.id === id);
    const next = idx >= 0 ? list.map((x, i) => (i === idx ? record : x)) : [record, ...list].slice(0, 150);

    await writeList(dbKey, next);
    return NextResponse.json({ ok: true, item: record, items: next });
  } catch (err) {
    console.error("POST /api/genba-suite error:", err);
    return NextResponse.json({ error: "保存に失敗しました" }, { status: 500 });
  }
}
`,
    "utf8"
  );
}

// ---------------------------------------------------------
// C. 工番マネージャー (/kouban)
// ---------------------------------------------------------
const kmSrc = fs.existsSync(".external-repos/koubanmanager/app/page.tsx")
  ? ".external-repos/koubanmanager/app/page.tsx"
  : ".external-repos/koubanmanager/src/app/page.tsx";

if (fs.existsSync(kmSrc)) {
  ensureDir("src/app/kouban");
  let code = fs.readFileSync(kmSrc, "utf8");

  code = code
    .replace(/mamezuAppUrl:\s*['"][^'"]*['"]/g, "mamezuAppUrl: '/genba-suite?app=mamezu_new'")
    .replace(/healthAppUrl:\s*['"][^'"]*['"]/g, "healthAppUrl: '/genba-suite?app=health'")
    .replace(/fieldnoteAppUrl:\s*['"][^'"]*['"]/g, "fieldnoteAppUrl: '/genba-suite?app=fieldnote'")
    .replace(/ledgerAppUrl:\s*['"][^'"]*['"]/g, "ledgerAppUrl: '/genba-suite?app=photo_ledger'")
    .replace(/memoAppUrl:\s*['"][^'"]*['"]/g, "memoAppUrl: '/logmemo'")
    .replace(/stickyAppUrl:\s*['"][^'"]*['"]/g, "stickyAppUrl: '/sticky-board'");

  code = code.replace(
    "const res = await fetch(`${base}/api/sticky/push`, {",
    "await fetch('/api/sticky/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site_key: site.site_key, kouban_no: boardCode, boardId: boardCode, source_app: 'kouban', title: `${site.kouban_no ? `[${site.kouban_no}] ` : ''}${site.site_name}`, body: bodyLines, ref_id: site.site_key, priority: 'normal' }) }).catch(() => {});\n      const res = await fetch(`${base}/api/sticky/push`, {"
  );

  code = code.replace(
    "localStorage.setItem(STORAGE_KEY_SITES, JSON.stringify(next));",
    `localStorage.setItem(STORAGE_KEY_SITES, JSON.stringify(next));
      fetch('/api/genba-suite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'kouban', action: 'replace_all', items: next }),
      }).catch(() => {});`
  );

  code = code.replace(
    '<div className="min-h-screen bg-slate-100 text-slate-800 pb-16">',
    `<div className="min-h-screen bg-slate-100 text-slate-800 pb-16">
      <div className="bg-indigo-950 text-white px-4 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2 border-b border-indigo-800">
        <span className="font-extrabold text-amber-300">🏗️ 自社統合システム連動：工番・現場統括ハブ</span>
        <div className="flex items-center gap-2">
          <a href="/genba-suite" className="bg-indigo-700 hover:bg-indigo-600 px-2.5 py-1 rounded font-bold">統合スイート画面</a>
          <a href="/sticky-board" className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-2.5 py-1 rounded font-extrabold">📌 付箋ボード</a>
          <a href="/logmemo" className="bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 rounded font-extrabold">🧠 LogMemo</a>
          <a href="/" className="bg-white text-slate-900 hover:bg-slate-100 px-2.5 py-1 rounded font-extrabold">← 日報・管理トップへ</a>
        </div>
      </div>`
  );

  fs.writeFileSync("src/app/kouban/page.tsx", code, "utf8");
  console.log("✅ Integrated /kouban");
}

// ---------------------------------------------------------
// D. LogMemo (/logmemo + /api/notes + /api/todoist)
// ---------------------------------------------------------
if (fs.existsSync(".external-repos/memo-app/src/app/page.tsx")) {
  ensureDir("src/lib/logmemo");
  ensureDir("src/app/logmemo/login");
  ensureDir("src/app/api/notes/analyze");
  ensureDir("src/app/api/todoist");

  copyIfExists(".external-repos/memo-app/src/lib/offlineQueue.ts", "src/lib/logmemo/offlineQueue.ts");
  copyIfExists(".external-repos/memo-app/src/lib/gemini.ts", "src/lib/logmemo/gemini.ts");
  copyIfExists(".external-repos/memo-app/src/lib/discord.ts", "src/lib/logmemo/discord.ts");
  copyIfExists(".external-repos/memo-app/src/lib/stickyPush.ts", "src/lib/logmemo/stickyPush.ts");
  copyIfExists(".external-repos/memo-app/src/app/api/todoist/route.ts", "src/app/api/todoist/route.ts");

  if (fs.existsSync(".external-repos/memo-app/src/app/api/notes/analyze/route.ts")) {
    let anCode = fs.readFileSync(".external-repos/memo-app/src/app/api/notes/analyze/route.ts", "utf8");
    anCode = anCode
      .replace("@/lib/gemini", "@/lib/logmemo/gemini")
      .replace("@/lib/discord", "@/lib/logmemo/discord");
    fs.writeFileSync("src/app/api/notes/analyze/route.ts", anCode, "utf8");
  }

  fs.writeFileSync(
    "src/app/api/notes/route.ts",
    `import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendToDiscord } from '@/lib/logmemo/discord';

const DB_KEY = 'ky_nippo_logmemo_notes_v1';

async function readLocalDbNotes(): Promise<Record<string, any[]>> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: DB_KEY } });
    if (row?.value) {
      const parsed = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

async function writeLocalDbNotes(mapObj: Record<string, any[]>): Promise<void> {
  try {
    const payload = JSON.stringify(mapObj);
    await (prisma as any).adminSetting?.upsert?.({
      where: { key: DB_KEY },
      update: { value: payload },
      create: { key: DB_KEY, value: payload },
    });
  } catch {}
}

function getRequestConfig(request: NextRequest) {
  const url = new URL(request.url);
  const apiUrl = (request.headers.get('X-Sync-Url') || process.env.GENBA_SYNC_URL || '').trim().replace(/\\/+$/, '');
  const siteKey = (request.headers.get('X-Site-Key') || url.searchParams.get('site_key') || process.env.GENBA_SITE_KEY || 'private_main_2026').trim();
  const siteName = decodeURIComponent(request.headers.get('X-Site-Name') || process.env.GENBA_SITE_NAME || 'プライベート・個人メモ').trim();
  const discordWebhookUrl = (request.headers.get('X-Discord-Webhook') || '').trim();
  return { apiUrl, siteKey, siteName, discordWebhookUrl };
}

function normalizeNoteImages(note: Record<string, unknown>): Record<string, unknown> {
  const raw = note.image_url;
  let imageUrls: string[] = [];
  if (Array.isArray(raw)) {
    imageUrls = raw.filter((x): x is string => typeof x === 'string' && x.length > 0);
  } else if (typeof raw === 'string' && raw.trim().length > 0) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) imageUrls = parsed.filter((x): x is string => typeof x === 'string' && x.length > 0);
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
  const { apiUrl, siteKey, siteName } = getRequestConfig(request);
  if (apiUrl) {
    try {
      let res = await fetch(\`\${apiUrl}/api/notes\`, { method: 'GET', headers: { 'X-Site-Key': siteKey }, cache: 'no-store' });
      if (res.status === 403) {
        await fetch(\`\${apiUrl}/api/sites/register\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ site_key: siteKey, site_name: siteName, contractor: 'LogMemo' }),
        }).catch(() => {});
        res = await fetch(\`\${apiUrl}/api/notes\`, { method: 'GET', headers: { 'X-Site-Key': siteKey }, cache: 'no-store' });
      }
      if (res.ok) {
        const data = await res.json().catch(() => []);
        const rawNotes = Array.isArray(data) ? data : Array.isArray(data?.notes) ? data.notes : [];
        return NextResponse.json(rawNotes.map((n: Record<string, unknown>) => normalizeNoteImages(n)));
      }
    } catch {}
  }
  const allMap = await readLocalDbNotes();
  const list = Array.isArray(allMap[siteKey]) ? allMap[siteKey] : [];
  return NextResponse.json(list.map((n) => normalizeNoteImages(n)));
}

export async function POST(request: NextRequest) {
  const totalStart = Date.now();
  const { apiUrl, siteKey, siteName, discordWebhookUrl } = getRequestConfig(request);
  try {
    const body = await request.json();
    const contentText = String(body.content ?? '');
    const csvDataText = String(body.csvData ?? body.csv_data ?? '');
    const highResImages: string[] = Array.isArray(body.images)
      ? body.images.filter((x: unknown) => typeof x === 'string' && x.length > 0)
      : body.image ? [String(body.image)] : [];
    const liteImages: string[] = Array.isArray(body.liteImages)
      ? body.liteImages.filter((x: unknown) => typeof x === 'string' && x.length > 0)
      : body.litePreview ? [String(body.litePreview)] : highResImages;
    const storedImageField = liteImages.length > 1 ? JSON.stringify(liteImages) : liteImages[0] || '';

    let savedNote: Record<string, unknown> = normalizeNoteImages({
      id: \`note_\${Date.now()}_\${Math.random().toString(36).slice(2, 5)}\`,
      content: contentText || (highResImages.length > 0 ? \`（写真 \${highResImages.length}枚）\` : '（表データ）'),
      image_url: storedImageField || null,
      csv_data: csvDataText || null,
      created_at: new Date().toISOString(),
    });

    const allMap = await readLocalDbNotes();
    const curList = Array.isArray(allMap[siteKey]) ? allMap[siteKey] : [];
    allMap[siteKey] = [savedNote, ...curList].slice(0, 200);
    await writeLocalDbNotes(allMap);

    let cloudSynced = true;
    let syncError = '';
    const syncStart = Date.now();

    if (apiUrl) {
      try {
        const payload = JSON.stringify({ content: contentText, image: storedImageField, csvData: csvDataText });
        let res = await fetch(\`\${apiUrl}/api/notes\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Site-Key': siteKey },
          body: payload,
        });
        if (res.status === 403) {
          await fetch(\`\${apiUrl}/api/sites/register\`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ site_key: siteKey, site_name: siteName, contractor: 'LogMemo' }),
          }).catch(() => {});
          res = await fetch(\`\${apiUrl}/api/notes\`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Site-Key': siteKey },
            body: payload,
          });
        }
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data && data.ok !== false && !data.error) savedNote = normalizeNoteImages(data);
        }
      } catch (e) {
        syncError = e instanceof Error ? e.message : '社内DB保存済';
      }
    }
    const syncMs = Date.now() - syncStart;

    let discordSent = false;
    let discordError = '';
    const discordStart = Date.now();
    if (discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL) {
      const dRes = await sendToDiscord({
        content: contentText,
        base64Images: highResImages,
        csvData: csvDataText || null,
        customWebhookUrl: discordWebhookUrl,
      });
      if (dRes && dRes.messageId) discordSent = true;
      else discordError = 'Discord送信失敗';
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
    return NextResponse.json({ error: err instanceof Error ? err.message : '保存エラー' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const { apiUrl, siteKey } = getRequestConfig(request);
  const { searchParams } = new URL(request.url);
  const id = (searchParams.get('id') || '').trim();
  if (!id) return NextResponse.json({ error: 'ID未指定' }, { status: 400 });

  const allMap = await readLocalDbNotes();
  if (Array.isArray(allMap[siteKey])) {
    allMap[siteKey] = allMap[siteKey].filter((n: any) => String(n.id) !== id);
    await writeLocalDbNotes(allMap);
  }
  if (apiUrl) {
    await fetch(\`\${apiUrl}/api/notes?id=\${encodeURIComponent(id)}\`, {
      method: 'DELETE',
      headers: { 'X-Site-Key': siteKey },
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true, deleted: id });
}
`,
    "utf8"
  );

  copyIfExists(".external-repos/memo-app/src/app/login/page.tsx", "src/app/logmemo/login/page.tsx");

  let mmPage = fs.readFileSync(".external-repos/memo-app/src/app/page.tsx", "utf8");
  mmPage = mmPage
    .replace("@/lib/offlineQueue", "@/lib/logmemo/offlineQueue")
    .replace("navigator.serviceWorker.register('/sw.js')", "Promise.resolve()")
    .replace(
      "const res = await fetch(`${baseUrl}/api/sticky/push`, {",
      "await fetch('/api/sticky/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site_key: resolvedSiteKey, kouban_no: resolvedKouban, boardId: isPrivate ? 'PRIVATE' : undefined, source_app: 'logmemo', title: firstLine, body: bodyLines || "（画像メモ）", media_url: params.imageUrl || "", ref_id: params.trackingId || "" }) }).catch(() => {});\n      const res = await fetch(`${baseUrl}/api/sticky/push`, {"
    );
  fs.writeFileSync("src/app/logmemo/page.tsx", mmPage, "utf8");
  console.log("✅ Integrated /logmemo");
}

// ---------------------------------------------------------
// E. Sticky Board (/sticky-board + /api/sticky + /api/sticky/push + drawing_pc.html)
// ---------------------------------------------------------
if (fs.existsSync(".external-repos/sticky-board/src/app/page.tsx")) {
  ensureDir("src/types");
  ensureDir("src/app/sticky-board");
  ensureDir("src/app/api/sticky/ai");
  ensureDir("src/app/api/sticky/push");

  copyIfExists(".external-repos/sticky-board/src/types/stickyNote.ts", "src/types/stickyNote.ts");
  copyIfExists(
    ".external-repos/sticky-board/docs/workspace-studio/workspace-studio/apps/drawing-pc/pc_illustrator_gui_1.html",
    "public/genba-suite/drawing_pc.html"
  );

  fs.writeFileSync(
    "src/app/api/sticky/route.ts",
    `import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const DB_KEY = 'ky_nippo_sticky_boards_v1';

async function readAllStickyBoards(): Promise<Record<string, any>> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: DB_KEY } });
    if (row?.value) {
      const parsed = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

async function writeAllStickyBoards(boards: Record<string, any>): Promise<void> {
  const payload = JSON.stringify(boards);
  await (prisma as any).adminSetting?.upsert?.({
    where: { key: DB_KEY },
    update: { value: payload },
    create: { key: DB_KEY, value: payload },
  });
}

export async function GET(req: NextRequest) {
  const boardId = req.nextUrl.searchParams.get('boardId') || 'workspace_sticky_all';
  const boards = await readAllStickyBoards();
  return NextResponse.json({
    ok: true,
    data: boards[boardId] || null,
    source: 'prisma',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const boardId: string = body.boardId || 'workspace_sticky_all';
    const now = new Date().toISOString();
    const boards = await readAllStickyBoards();
    boards[boardId] = { ...body, boardId, updatedAt: now };
    await writeAllStickyBoards(boards);
    return NextResponse.json({ ok: true, data: boards[boardId], updatedAt: now, persisted: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
`,
    "utf8"
  );

  fs.writeFileSync(
    "src/app/api/sticky/push/route.ts",
    `import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const DB_KEY = 'ky_nippo_sticky_boards_v1';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const kouban = String(body.kouban_no || body.site_key || '').trim();
    const rawBoard = String(body.boardId || '').trim();
    const targetBoardId =
      rawBoard === 'PRIVATE' || kouban === 'PRIVATE'
        ? 'workspace_sticky_PRIVATE'
        : kouban
        ? \`workspace_sticky_\${kouban}\`
        : 'workspace_sticky_all';

    let boards: Record<string, any> = {};
    try {
      const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: DB_KEY } });
      if (row?.value) boards = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
    } catch {}

    const now = new Date().toISOString();
    const colorMap: Record<string, string> = {
      ledger: 'mint',
      fieldnote: 'sky',
      logmemo: 'lemon',
      kouban: 'sunset',
    };
    const newNote = {
      id: \`stk_\${Date.now()}_\${Math.random().toString(36).slice(2, 6)}\`,
      shape: body.priority === 'urgent' ? 'pinned' : 'classic',
      colorId: colorMap[String(body.source_app || '')] || 'lemon',
      title: String(body.title || '現場起票メモ').slice(0, 60),
      content: String(body.body || ''),
      textStyle: { color: '#1e293b', fontSize: 'base', bold: false, underline: false, strike: false, highlight: false },
      dateMode: 'date_only',
      dateValue: now.slice(0, 10),
      projectCode: kouban && kouban !== 'PRIVATE' ? kouban : '',
      mascotId: 'black_cat',
      secretComment: body.media_url ? \`添付画像URL: \${body.media_url}\` : \`起票元: \${body.source_app || 'app'}\`,
      secretTodos: [],
      x: 40 + (Math.floor(Math.random() * 6) * 45),
      y: 60 + (Math.floor(Math.random() * 5) * 40),
      rotate: 0,
      updatedAt: now,
    };

    for (const bId of Array.from(new Set([targetBoardId, 'workspace_sticky_all']))) {
      const cur = boards[bId] || { boardId: bId, boardName: '現場付箋ボード', projects: [], categories: [], notes: [] };
      const notes = Array.isArray(cur.notes) ? cur.notes : [];
      boards[bId] = { ...cur, notes: [newNote, ...notes], updatedAt: now };
    }

    await (prisma as any).adminSetting?.upsert?.({
      where: { key: DB_KEY },
      update: { value: JSON.stringify(boards) },
      create: { key: DB_KEY, value: payloadValue(boards) },
    });

    return NextResponse.json({ ok: true, boardId: targetBoardId, noteId: newNote.id });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}

function payloadValue(obj: unknown): string {
  return JSON.stringify(obj);
}
`,
    "utf8"
  );

  let aiCode = fs.readFileSync(".external-repos/sticky-board/src/app/api/sticky/ai/route.ts", "utf8");
  aiCode = aiCode.replace(
    "models/gemini-3.8-flash:generateContent",
    "models/gemini-flash-latest:generateContent"
  );
  fs.writeFileSync("src/app/api/sticky/ai/route.ts", aiCode, "utf8");

  let sbPage = fs.readFileSync(".external-repos/sticky-board/src/app/page.tsx", "utf8");
  sbPage = sbPage.replace("navigator.serviceWorker.register('/sw.js')", "Promise.resolve()");
  sbPage = sbPage.replace(
    "fetchFromCloud(loadedCfg, true);",
    `try {
      const sp = new URLSearchParams(window.location.search);
      const roomParam = (sp.get('room') || sp.get('kouban') || '').trim();
      if (roomParam) {
        loadedCfg = { ...loadedCfg, activeProjectCode: roomParam };
        setCfg(loadedCfg);
      }
    } catch {}
    fetchFromCloud(loadedCfg, true);`
  );
  fs.writeFileSync("src/app/sticky-board/page.tsx", sbPage, "utf8");
  console.log("✅ Integrated /sticky-board");
}

// ---------------------------------------------------------
// F. 健康確認メモ (public/genba-suite/health.html)
// ---------------------------------------------------------
const hcSrc = findFirstHtml(".external-repos/healthcheckday", ["index.html", "code_artifact (36).html"]);
if (hcSrc) {
  let hcHtml = fs.readFileSync(hcSrc, "utf8");
  const hcBridgeJs = `(function () {
  "use strict";
  async function initHealthBridge() {
    if (document.getElementById("kyHealthTopBar")) return;
    try {
      const sp = new URLSearchParams(window.location.search);
      const sk = sp.get("site_key") || "";
      const sn = sp.get("site_name") || "";
      if (sk) localStorage.setItem("health_check_cf_site_key", sk);
      if (sn) localStorage.setItem("health_check_cf_site_name", sn);
    } catch (_) {}

    const bar = document.createElement("div");
    bar.id = "kyHealthTopBar";
    bar.style.cssText = "background:#1e1b4b;color:#fff;padding:6px 12px;font-size:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #4338ca;";
    bar.innerHTML = \`
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span style="background:#fbbf24;color:#0f172a;font-weight:800;padding:2px 6px;border-radius:4px;font-size:10px;">自社システム連動</span>
        <button type="button" id="btnKyImportMembers" style="background:#0284c7;color:#fff;border:0;padding:4px 10px;border-radius:6px;font-weight:700;cursor:pointer;">
          👥 登録社員名簿からメンバー一括取込
        </button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" id="btnKySaveHealthDb" style="background:#10b981;color:#0f172a;border:0;padding:4px 10px;border-radius:6px;font-weight:800;cursor:pointer;">
          ☁️ 社内DBへ保存
        </button>
        <a href="/kouban" style="color:#fde68a;font-weight:700;text-decoration:none;">🏗️ 工番管理へ</a>
      </div>
    \`;
    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById("btnKyImportMembers").onclick = async () => {
      try {
        const res = await fetch("/api/genba-suite?kind=health_check", { cache: "no-store" });
        const data = await res.json();
        const list = data?.masters?.members || [];
        if (!list.length) {
          alert("登録されている有効な社員メンバーが見つかりませんでした");
          return;
        }
        if (!confirm(\`登録社員 \${list.length}名（\${list.slice(0, 5).join("、")}...）を健康確認リストに読み込みますか？\`)) return;
        const cur = JSON.parse(localStorage.getItem("health_check_members") || "[]");
        const merged = Array.from(new Set([...cur, ...list]));
        localStorage.setItem("health_check_members", JSON.stringify(merged));
        location.reload();
      } catch (_) {
        alert("社員名簿の取得に失敗しました");
      }
    };

    document.getElementById("btnKySaveHealthDb").onclick = async () => {
      try {
        const dateVal = document.getElementById("dateInput")?.value || new Date().toISOString().slice(0, 10);
        const siteName = localStorage.getItem("health_check_cf_site_name") || "現場";
        const payload = {
          date: dateVal,
          siteKey: localStorage.getItem("health_check_cf_site_key") || "",
          siteName,
          members: JSON.parse(localStorage.getItem("health_check_members") || "[]"),
          times: JSON.parse(localStorage.getItem("health_check_times") || "[]"),
          state: JSON.parse(localStorage.getItem("health_check_state") || "{}"),
          work: localStorage.getItem("health_check_work") || "",
          comment: localStorage.getItem("health_check_comment") || "",
        };
        const res = await fetch("/api/genba-suite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "health_check",
            title: \`\${dateVal} \${siteName} 健康確認記録\`,
            payload,
          }),
        });
        if (res.ok) alert(\`✅ 社内DBへ「\${dateVal} \${siteName} 健康確認記録」を保存しました！\`);
      } catch (_) {
        alert("保存エラーが発生しました");
      }
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initHealthBridge);
  else initHealthBridge();
})();`;

  fs.writeFileSync("public/genba-suite/ky_health_bridge.js", hcBridgeJs, "utf8");
  if (!hcHtml.includes("ky_health_bridge.js")) {
    hcHtml = hcHtml.replace("</body>", '  <script src="/genba-suite/ky_health_bridge.js"></script>\n</body>');
  }
  fs.writeFileSync("public/genba-suite/health.html", hcHtml, "utf8");
  console.log("✅ Integrated public/genba-suite/health.html");
}

// ---------------------------------------------------------
// G. 静的HTMLアプリ群へ共通ブリッジ＆付箋ミラーリング配線
// ---------------------------------------------------------
for (const htmlPath of [
  "public/genba-suite/photo_ledger.html",
  "public/genba-suite/fieldnote.html",
  "public/genba-suite/mamezu_cad.html",
  "public/hiyari-app/index.html",
  "public/hiyari-app/mamezu_studio.html",
]) {
  if (fs.existsSync(htmlPath)) {
    let h = fs.readFileSync(htmlPath, "utf8");
    if (!h.includes("universal_mamezu_bridge.js")) {
      h = h.replace("</head>", '  <script src="/genba-suite/universal_mamezu_bridge.js"></script>\n</head>');
    }
    if (!h.includes("/*__LOCAL_STICKY_MIRROR__*/")) {
      const mirrorScript = `<script>/*__LOCAL_STICKY_MIRROR__*/
(function(){
  try {
    const sp = new URLSearchParams(location.search);
    const sk = sp.get("site_key"), sn = sp.get("site_name");
    if (sk) {
      for (const k of ["genba_cloud_sync_config_v1", "genba_fieldnote_cloud_sync_v1", "mamezu_studio_cloud_cfg_v1"]) {
        const cur = JSON.parse(localStorage.getItem(k) || "{}");
        cur.activeSiteKey = sk; cur.siteKey = sk;
        cur.savedSites = cur.savedSites || [];
        if (!cur.savedSites.some(x => x.siteKey === sk)) cur.savedSites.unshift({ siteKey: sk, siteName: sn || sk, url: cur.activeUrl || cur.apiUrl || "" });
        localStorage.setItem(k, JSON.stringify(cur));
      }
    }
  } catch(_){}
  const origFetch = window.fetch;
  window.fetch = async function(input, init) {
    try {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      if (urlStr.includes("/api/sticky/push") && !urlStr.startsWith("/api/sticky/push") && init && init.method === "POST") {
        origFetch("/api/sticky/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: init.body }).catch(()=>{});
      }
    } catch(_){}
    return origFetch.apply(this, arguments);
  };
})();
</script>`;
      h = h.replace("</head>", mirrorScript + "\n</head>");
    }
    fs.writeFileSync(htmlPath, h, "utf8");
  }
}

// ---------------------------------------------------------
// H. 全10アプリ対応 統合スイート画面 & トップメニュー1クリックボタン追加
// ---------------------------------------------------------
ensureDir("src/app/genba-suite");
fs.writeFileSync(
  "src/components/HiyariHattoStudioEmbed.tsx",
  `"use client";

import React, { useEffect, useState } from "react";

export type GenbaAppTab =
  | "kouban"
  | "logmemo"
  | "sticky"
  | "health"
  | "fieldnote"
  | "photo_ledger"
  | "hiyari"
  | "mamezu_new"
  | "mamezu_cad"
  | "drawing_pc";

const APP_TABS: Array<{
  id: GenbaAppTab;
  label: string;
  url: string;
  activeCls: string;
}> = [
  { id: "kouban",       label: "🏗️ 工番・現場統括",       url: "/kouban",                         activeCls: "bg-amber-400 text-slate-950 shadow" },
  { id: "logmemo",      label: "🧠 LogMemo(AIメモ)",      url: "/logmemo",                        activeCls: "bg-cyan-500 text-slate-950 shadow" },
  { id: "sticky",       label: "📌 現場付箋ボード",       url: "/sticky-board",                   activeCls: "bg-yellow-300 text-slate-950 shadow" },
  { id: "health",       label: "🩺 健康確認メモ",         url: "/genba-suite/health.html",        activeCls: "bg-teal-500 text-slate-950 shadow" },
  { id: "fieldnote",    label: "📓 測量・記録野帳",       url: "/genba-suite/fieldnote.html",     activeCls: "bg-emerald-600 text-white shadow" },
  { id: "photo_ledger", label: "📷 工事写真台帳",         url: "/genba-suite/photo_ledger.html",  activeCls: "bg-orange-500 text-white shadow" },
  { id: "hiyari",       label: "⚠️ ヒヤリ・ハット",       url: "/hiyari-app/index.html",          activeCls: "bg-rose-600 text-white shadow" },
  { id: "mamezu_new",   label: "📐 豆図Pro(新1000印)",    url: "/hiyari-app/mamezu_studio.html",  activeCls: "bg-indigo-600 text-white shadow" },
  { id: "mamezu_cad",   label: "📏 豆図Pro(旧寸法CAD)",   url: "/genba-suite/mamezu_cad.html",    activeCls: "bg-sky-600 text-white shadow" },
  { id: "drawing_pc",   label: "🖼️ 図面ピン編集(PC)",     url: "/genba-suite/drawing_pc.html",    activeCls: "bg-purple-600 text-white shadow" },
];

export default function HiyariHattoStudioEmbed({
  initialApp = "kouban",
}: {
  initialApp?: GenbaAppTab;
}) {
  const [activeApp, setActiveApp] = useState<GenbaAppTab>(initialApp);
  const [fullView, setFullView] = useState<boolean>(false);
  const [extraQuery, setExtraQuery] = useState<string>("");

  useEffect(() => {
    if (initialApp) setActiveApp(initialApp);
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.delete("app");
      const q = sp.toString();
      setExtraQuery(q ? \`?\${q}\` : "");
    } catch {}
  }, [initialApp]);

  const currentTab = APP_TABS.find((t) => t.id === activeApp) || APP_TABS[0];
  const iframeSrc = currentTab.url + extraQuery;

  return (
    <div
      className={
        fullView
          ? "fixed inset-0 z-50 bg-slate-950 flex flex-col"
          : "bg-slate-900 rounded-xl border border-slate-700 shadow-lg overflow-hidden flex flex-col"
      }
    >
      <div className="bg-slate-950 text-white px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1">
          {APP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveApp(t.id)}
              className={\`px-2.5 py-1.5 rounded-md font-extrabold transition cursor-pointer \${
                activeApp === t.id ? t.activeCls : "bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800"
              }\`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <a
            href={iframeSrc}
            target="_blank"
            rel="noreferrer"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-2.5 py-1 rounded border border-slate-600 whitespace-nowrap"
          >
            ↗ 別タブ単体起動
          </a>
          <button
            type="button"
            onClick={() => setFullView((v) => !v)}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-3 py-1 rounded whitespace-nowrap cursor-pointer"
          >
            {fullView ? "✕ 全画面を閉じる" : "⛶ 画面いっぱいに拡大"}
          </button>
        </div>
      </div>

      <iframe
        key={iframeSrc}
        src={iframeSrc}
        title={currentTab.label}
        className={\`w-full border-0 bg-slate-200 \${
          fullView ? "flex-1" : "h-[86vh] min-h-[760px]"
        }\`}
      />
    </div>
  );
}
`,
  "utf8"
);

fs.writeFileSync(
  "src/app/genba-suite/page.tsx",
  `"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import HiyariHattoStudioEmbed, { GenbaAppTab } from "@/components/HiyariHattoStudioEmbed";

const VALID_TABS: GenbaAppTab[] = [
  "kouban", "logmemo", "sticky", "health", "fieldnote",
  "photo_ledger", "hiyari", "mamezu_new", "mamezu_cad", "drawing_pc"
];

function SuiteBody() {
  const sp = useSearchParams();
  const rawTab = (sp.get("app") || "kouban") as GenbaAppTab;
  const initialApp: GenbaAppTab = VALID_TABS.includes(rawTab) ? rawTab : "kouban";
  return <HiyariHattoStudioEmbed initialApp={initialApp} />;
}

export default function GenbaSuitePage() {
  return (
    <div className="min-h-screen bg-slate-100 p-2 sm:p-4 space-y-3">
      <div className="max-w-[1760px] mx-auto flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow text-xs">
        <span className="font-extrabold text-sm">
          🏗️ 現場デジタル全10アプリ統合ワークスペース（工番・AIメモ・付箋・健康・野帳・写真台帳・ヒヤリ・豆図Pro）
        </span>
        <Link href="/" className="bg-white text-slate-900 hover:bg-slate-100 font-extrabold px-3 py-1.5 rounded-lg">
          ← トップ画面（KY・日報・請求・管理）へ戻る
        </Link>
      </div>
      <div className="max-w-[1760px] mx-auto">
        <Suspense fallback={<div className="p-8 text-center font-bold">読み込み中...</div>}>
          <SuiteBody />
        </Suspense>
      </div>
    </div>
  );
}
`,
  "utf8"
);

// トップ画面 (src/app/page.tsx) に全アプリの1クリック直行ボタンを追加
{
  const p = "src/app/page.tsx";
  if (fs.existsSync(p)) {
    let code = fs.readFileSync(p, "utf8");
    const targetAnchor = 'href="/hiyari"';
    const idx = code.indexOf(targetAnchor);
    if (idx !== -1) {
      const startTag = code.lastIndexOf("<a", idx);
      let extra = "";
      if (!code.includes('href="/kouban"')) {
        extra += `<a href="/kouban" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-amber-100 text-amber-950 border-amber-500 hover:bg-amber-200 shadow-xs">🏗️ 工番・現場統括ハブ</a>\n                `;
      }
      if (!code.includes('href="/logmemo"')) {
        extra += `<a href="/logmemo" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-cyan-50 text-cyan-950 border-cyan-400 hover:bg-cyan-100 shadow-xs">🧠 LogMemo(AIメモ)</a>\n                `;
      }
      if (!code.includes('href="/sticky-board"')) {
        extra += `<a href="/sticky-board" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-yellow-50 text-yellow-950 border-yellow-400 hover:bg-yellow-100 shadow-xs">📌 現場付箋ボード</a>\n                `;
      }
      if (!code.includes('app=health')) {
        extra += `<a href="/genba-suite?app=health" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-emerald-50 text-emerald-950 border-emerald-400 hover:bg-emerald-100 shadow-xs">🩺 健康確認メモ</a>\n                `;
      }
      if (!code.includes('app=fieldnote')) {
        extra += `<a href="/genba-suite?app=fieldnote" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-teal-50 text-teal-950 border-teal-400 hover:bg-teal-100 shadow-xs">📓 現場測量・野帳</a>\n                `;
      }
      if (!code.includes('app=photo_ledger')) {
        extra += `<a href="/genba-suite?app=photo_ledger" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-orange-50 text-orange-950 border-orange-400 hover:bg-orange-100 shadow-xs">📷 工事写真台帳</a>\n                `;
      }
      if (!code.includes('app=mamezu_cad')) {
        extra += `<a href="/genba-suite?app=mamezu_cad" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-sky-50 text-sky-950 border-sky-400 hover:bg-sky-100 shadow-xs">📏 豆図Pro(旧CAD)</a>\n                `;
      }
      if (extra) {
        code = code.slice(0, startTag) + extra + code.slice(startTag);
        fs.writeFileSync(p, code, "utf8");
      }
    }
  }
}

console.log("🎉 全10アプリの展開・変換・配線が完了しました！");
