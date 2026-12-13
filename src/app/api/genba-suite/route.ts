import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";
import { mergeCoreSitesIntoKouban, syncKoubanSitesToCore } from "@/lib/siteBridge";
import { syncToExternalStorage } from "@/lib/externalStorage";

const FOLDER_MAP: Record<string, string> = {
  photo_ledger: "写真台帳",
  fieldnote: "野帳",
  health_check: "健康確認",
  kouban: "工番マスタ",
  mamezu: "豆図",
};

function safePart(v: string): string {
  return String(v || "item").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 48);
}

const KEY_MAP: Record<string, string> = {
  photo_ledger: "ky_nippo_photo_ledgers_v1",
  fieldnote: "ky_nippo_fieldnotes_v1",
  health_check: "ky_nippo_health_checks_v1",
  kouban: "ky_nippo_kouban_sites_v1",
  mamezu: "ky_nippo_mamezu_saved_v1",
};

async function readList(dbKey: string): Promise<any[]> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: dbKey } });
    const rawVal = row?.valueJson ?? row?.value;
    if (rawVal) {
      const parsed = typeof rawVal === "string" ? JSON.parse(rawVal) : rawVal;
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
      update: { valueJson: payload },
      create: { key: dbKey, valueJson: payload },
    });
  }
}

export async function GET(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") || "photo_ledger";
  const scopeParam = searchParams.get("scope") || "org";
  const forcePersonal = scopeParam === "personal";
  const baseKey = KEY_MAP[kind] || KEY_MAP.photo_ledger;
  const dbKey = getScopedDbKey(baseKey, ctx, forcePersonal);

  try {
    let items = await readList(dbKey);
    if (kind === "kouban") {
      const { merged, addedCount } = await mergeCoreSitesIntoKouban(ctx, items);
      items = merged;
      if (addedCount > 0) await writeList(dbKey, items);
    }
    const siteSet = new Set<string>();
    const memberSet = new Set<string>();

    if (ctx.organizationId) {
      const [orgSites, orgMembers] = await Promise.all([
        (prisma as any).orgSite?.findMany?.({ where: { organizationId: ctx.organizationId } }).catch(() => []),
        (prisma as any).orgMember
          ?.findMany?.({ where: { organizationId: ctx.organizationId }, orderBy: { createdAt: "asc" } })
          .catch(() => []),
      ]);
      for (const s of Array.isArray(orgSites) ? orgSites : []) {
        { const sn = s?.siteName || s?.name; if (sn) siteSet.add(String(sn).trim()); }
      }
      for (const m of Array.isArray(orgMembers) ? orgMembers : []) {
        if (m?.status !== "retired" && m?.isActive !== false && m?.name) {
          memberSet.add(String(m.name).trim());
        }
      }
    } else {
      const [mySites, myMembers, myRecords] = await Promise.all([
        (prisma as any).site?.findMany?.({ where: { userId: ctx.userId } }).catch(() => []),
        (prisma as any).member?.findMany?.({ where: { userId: ctx.userId } }).catch(() => []),
        (prisma as any).kyRecord
          ?.findMany?.({ where: { userId: ctx.userId }, take: 50, orderBy: { createdAt: "desc" } })
          .catch(() => []),
      ]);
      for (const s of Array.isArray(mySites) ? mySites : []) { const sn = s?.siteName || s?.name; if (sn) siteSet.add(String(sn).trim()); }
      for (const r of Array.isArray(myRecords) ? myRecords : []) if (r?.siteName) siteSet.add(String(r.siteName).trim());
      for (const m of Array.isArray(myMembers) ? myMembers : []) if (m?.name) memberSet.add(String(m.name).trim());
    }

    const koubanItems = await readList(getScopedDbKey(KEY_MAP.kouban, ctx));
    for (const k of koubanItems) if (k?.site_name) siteSet.add(String(k.site_name).trim());

    return NextResponse.json({
      items,
      scope: {
        scopeKey: ctx.scopeKey,
        personalScopeKey: ctx.personalScopeKey,
        accountType: ctx.accountType,
        isManager: ctx.isManager,
        organizationId: ctx.organizationId,
        organizationName: ctx.organizationName,
        userId: ctx.userId,
        userName: ctx.name || ctx.email,
      },
      masters: {
        orgName: ctx.organizationName,
        sites: Array.from(siteSet).filter(Boolean),
        members: Array.from(memberSet).filter(Boolean),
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
  const { ctx } = guard;

  try {
    const body = await req.json();
    const kind = String(body.kind || "photo_ledger");
    const forcePersonal = body.scope === "personal";

    // 工番マスタの更新は管理者のみ許可
    if (kind === "kouban" && !ctx.isManager) {
      return NextResponse.json(
        { error: "工番マスタの編集・削除は管理者アカウントのみ可能です" },
        { status: 403 }
      );
    }

    const baseKey = KEY_MAP[kind] || KEY_MAP.photo_ledger;
    const dbKey = getScopedDbKey(baseKey, ctx, forcePersonal);
    const list = await readList(dbKey);

    if (body.action === "delete" && body.id) {
      const next = list.filter((x) => x.id !== body.id);
      await writeList(dbKey, next);
      return NextResponse.json({ ok: true, items: next });
    }

    if (body.action === "replace_all" && Array.isArray(body.items)) {
      await writeList(dbKey, body.items);
      if (kind === "kouban") await syncKoubanSitesToCore(ctx, body.items);
      void syncToExternalStorage({
        scopeKey: forcePersonal ? ctx.personalScopeKey : ctx.scopeKey,
        relativePath: `${FOLDER_MAP[kind] || kind}/all_${kind}.json`,
        content: JSON.stringify(body.items, null, 2),
        contentType: "application/json; charset=utf-8",
      });
      return NextResponse.json({ ok: true, items: body.items });
    }

    const id = body.id || `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const record = {
      id,
      title: String(body.title || "現場データ"),
      scope: forcePersonal ? "personal" : "org",
      savedBy: ctx.name || ctx.email || "担当者",
      updatedAt: new Date().toISOString(),
      payload: body.payload || {},
    };

    const idx = list.findIndex((x) => x.id === id);
    const next = idx >= 0 ? list.map((x, i) => (i === idx ? record : x)) : [record, ...list].slice(0, 150);

    await writeList(dbKey, next);
    const datePart = new Date().toISOString().slice(0, 10);
    void syncToExternalStorage({
      scopeKey: forcePersonal ? ctx.personalScopeKey : ctx.scopeKey,
      relativePath: `${FOLDER_MAP[kind] || kind}/${datePart}_${safePart(record.title)}_${safePart(record.id)}.json`,
      content: JSON.stringify(record, null, 2),
      contentType: "application/json; charset=utf-8",
    });
    return NextResponse.json({ ok: true, item: record, items: next });
  } catch (err) {
    console.error("POST /api/genba-suite error:", err);
    return NextResponse.json({ error: "保存に失敗しました" }, { status: 500 });
  }
}
