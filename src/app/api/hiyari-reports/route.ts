import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";

const DB_KEY = "ky_nippo_hiyari_reports_v1";

async function readReports(): Promise<any[]> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({
      where: { key: DB_KEY },
    });
    if (row?.value) {
      const parsed = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

async function writeReports(list: any[]): Promise<void> {
  const payload = JSON.stringify(list);
  if ((prisma as any).adminSetting?.upsert) {
    await (prisma as any).adminSetting.upsert({
      where: { key: DB_KEY },
      update: { value: payload },
      create: { key: DB_KEY, value: payload },
    });
  }
}

export async function GET() {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const [reports, org, members, branches, recentRecords] = await Promise.all([
      readReports(),
      (prisma as any).organization?.findFirst?.().catch(() => null),
      (prisma as any).orgMember?.findMany?.({ orderBy: { createdAt: "asc" } }).catch(() => []),
      (prisma as any).orgBranch?.findMany?.({ orderBy: { sortOrder: "asc" } }).catch(() => []),
      (prisma as any).kyRecord?.findMany?.({ take: 80, orderBy: { createdAt: "desc" } }).catch(() => []),
    ]);

    const siteSet = new Set<string>();
    for (const r of Array.isArray(recentRecords) ? recentRecords : []) {
      if (r?.siteName) siteSet.add(String(r.siteName).trim());
    }

    const activeMembers = (Array.isArray(members) ? members : [])
      .filter((m: any) => m.status !== "retired" && m.isActive !== false)
      .map((m: any) => ({
        id: m.id,
        name: m.name,
        jobType: m.jobType || m.roleLabel || "",
      }));

    return NextResponse.json({
      reports,
      masters: {
        orgName: org?.name || "",
        currentUserName: guard.ctx?.name || "",
        members: activeMembers,
        branches: Array.isArray(branches) ? branches : [],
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

  try {
    const body = await req.json();
    const list = await readReports();

    if (body.action === "delete" && body.id) {
      const next = list.filter((x) => x.id !== body.id);
      await writeReports(next);
      return NextResponse.json({ ok: true, reports: next });
    }

    const data = body.data || {};
    const f = data.fields || {};
    const id = body.id || `hyr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const dateLabel =
      f.year && f.month && f.day
        ? `${f.year}-${String(f.month).padStart(2, "0")}-${String(f.day).padStart(2, "0")}`
        : new Date().toISOString().slice(0, 10);

    const record = {
      id,
      title:
        String(body.title || "").trim() ||
        `${dateLabel} ${f.siteName || "現場未入力"}（${f.workerName || guard.ctx?.name || "報告者"}）`,
      siteName: String(f.siteName || ""),
      workerName: String(f.workerName || guard.ctx?.name || ""),
      occurredDate: dateLabel,
      where: String(f.where || ""),
      situation: String(f.situation || "").slice(0, 200),
      hasSketchOrPhoto: Boolean(data.sketchDataUrl || data.photoDataUrl),
      submittedBy: guard.ctx?.name || guard.ctx?.email || "ユーザー",
      updatedAt: new Date().toISOString(),
      data,
    };

    const existingIdx = list.findIndex((x) => x.id === id);
    let next: any[];
    if (existingIdx >= 0) {
      next = [...list];
      next[existingIdx] = record;
    } else {
      next = [record, ...list].slice(0, 500);
    }

    await writeReports(next);
    return NextResponse.json({ ok: true, report: record, reports: next });
  } catch (err) {
    console.error("POST /api/hiyari-reports error:", err);
    return NextResponse.json({ error: "ヒヤリハット報告書のDB保存に失敗しました" }, { status: 500 });
  }
}
