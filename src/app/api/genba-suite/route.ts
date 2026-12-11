import { NextResponse } from "next/server";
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

    const id = body.id || `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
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
