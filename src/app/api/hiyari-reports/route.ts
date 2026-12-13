import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";
import { syncToExternalStorage } from "@/lib/externalStorage";

const DB_KEY = "ky_nippo_hiyari_reports_v1";

async function readReports(dbKey: string): Promise<any[]> {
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

async function writeReports(dbKey: string, list: any[]): Promise<void> {
  const payload = JSON.stringify(list);
  await (prisma as any).adminSetting?.upsert?.({
    where: { key: dbKey },
    update: { valueJson: payload },
    create: { key: dbKey, valueJson: payload },
  });
}

export async function GET(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  const { searchParams } = new URL(req.url);
  const scope = searchParams.get("scope") === "personal" ? "personal" : "org";
  const dbKey = getScopedDbKey(DB_KEY, ctx, scope === "personal");

  try {
    const [reports, personalReports, orgReports] = await Promise.all([
      readReports(dbKey),
      readReports(getScopedDbKey(DB_KEY, ctx, true)),
      readReports(getScopedDbKey(DB_KEY, ctx, false)),
    ]);

    const siteSet = new Set<string>();
    let activeMembers: Array<{ id: string; name: string; jobType: string }> = [];
    let branches: any[] = [];

    if (ctx.organizationId) {
      const [orgMembers, orgBranches, orgSites] = await Promise.all([
        (prisma as any).orgMember?.findMany?.({ where: { organizationId: ctx.organizationId }, orderBy: { createdAt: "asc" } }).catch(() => []),
        (prisma as any).orgBranch?.findMany?.({ where: { organizationId: ctx.organizationId }, orderBy: { sortOrder: "asc" } }).catch(() => []),
        (prisma as any).orgSite?.findMany?.({ where: { organizationId: ctx.organizationId } }).catch(() => []),
      ]);
      activeMembers = (Array.isArray(orgMembers) ? orgMembers : [])
        .filter((m: any) => m.status !== "retired" && m.isActive !== false)
        .map((m: any) => ({ id: m.id, name: m.name, jobType: m.jobType || m.roleLabel || "" }));
      branches = Array.isArray(orgBranches) ? orgBranches : [];
      for (const s of Array.isArray(orgSites) ? orgSites : []) { const sn = s?.siteName || s?.name; if (sn) siteSet.add(String(sn).trim()); }
    } else {
      const [myMembers, mySites] = await Promise.all([
        (prisma as any).member?.findMany?.({ where: { userId: ctx.userId } }).catch(() => []),
        (prisma as any).site?.findMany?.({ where: { userId: ctx.userId } }).catch(() => []),
      ]);
      activeMembers = (Array.isArray(myMembers) ? myMembers : []).map((m: any) => ({
        id: m.id, name: m.name, jobType: "",
      }));
      for (const s of Array.isArray(mySites) ? mySites : []) { const sn = s?.siteName || s?.name; if (sn) siteSet.add(String(sn).trim()); }
    }

    return NextResponse.json({
      scope,
      reports,
      counts: { personal: personalReports.length, org: orgReports.length },
      masters: {
        orgName: ctx.organizationName,
        accountType: ctx.accountType,
        currentUserName: ctx.name || ctx.email,
        members: activeMembers,
        branches,
        sites: Array.from(siteSet).filter(Boolean),
      },
    });
  } catch (err) {
    console.error("GET /api/hiyari-reports error:", err);
    return NextResponse.json({ error: "ヒヤリハット一覧の取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  try {
    const body = await req.json();
    const scope = body.scope === "personal" ? "personal" : "org";
    const dbKey = getScopedDbKey(DB_KEY, ctx, scope === "personal");
    const list = await readReports(dbKey);

    if (body.action === "delete" && body.id) {
      const next = list.filter((x) => x.id !== body.id);
      await writeReports(dbKey, next);
      return NextResponse.json({ ok: true, reports: next });
    }

    const id = body.id || `hiyari_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const record = {
      ...body,
      id,
      scope,
      savedBy: ctx.name || ctx.email || "担当者",
      updatedAt: new Date().toISOString(),
    };
    const idx = list.findIndex((x) => x.id === id);
    const next = idx >= 0 ? list.map((x, i) => (i === idx ? record : x)) : [record, ...list].slice(0, 200);
    await writeReports(dbKey, next);
    const safe = (v: unknown) => String(v || "item").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 48);
    const datePart = new Date().toISOString().slice(0, 10);
    const whoPart = safe(body.reporterName || body.workerName || body.name || ctx.name || "報告");
    void syncToExternalStorage({
      scopeKey: scope === "personal" ? ctx.personalScopeKey : ctx.scopeKey,
      relativePath: `ヒヤリハット/${datePart}_${whoPart}_${safe(id)}.json`,
      content: JSON.stringify(record, null, 2),
      contentType: "application/json; charset=utf-8",
    });
    return NextResponse.json({ ok: true, report: record, reports: next });
  } catch (err) {
    console.error("POST /api/hiyari-reports error:", err);
    return NextResponse.json({ error: "保存に失敗しました" }, { status: 500 });
  }
}
