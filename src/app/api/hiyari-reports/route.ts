import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";
import { syncToExternalStorage } from "@/lib/externalStorage";

const DB_KEY = "ky_nippo_hiyari_reports_v1";

function stripHtml(raw: unknown): string {
  return String(raw || "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractField(data: any, key: string): string {
  if (!data || typeof data !== "object") return "";
  const fromFields = data.fields && typeof data.fields === "object" ? data.fields[key] : "";
  if (fromFields && String(fromFields).trim()) return String(fromFields).trim();
  const fromHtml = data.fieldHtml && typeof data.fieldHtml === "object" ? stripHtml(data.fieldHtml[key]) : "";
  if (fromHtml) return fromHtml;
  if (data[key] && typeof data[key] === "string") return data[key].trim();
  return "";
}

function normalizeReportRecord(raw: any, fallbackUser = ""): any {
  const data = raw?.data && typeof raw.data === "object" ? raw.data : {};
  const siteName = String(raw?.siteName || extractField(data, "siteName") || "").trim();
  const workerName = String(raw?.workerName || extractField(data, "workerName") || "").trim();
  const jobType = String(raw?.jobType || extractField(data, "jobType") || "").trim();
  const company = String(raw?.company || extractField(data, "company") || "").trim();
  const where = String(raw?.where || extractField(data, "where") || "").trim();
  const doingWhat = String(raw?.doingWhat || extractField(data, "doingWhat") || "").trim();
  const situation = String(raw?.situation || extractField(data, "situation") || "").trim();
  const prevention = String(raw?.prevention || extractField(data, "prevention") || extractField(data, "improvement") || "").trim();

  const year = extractField(data, "year");
  const month = extractField(data, "month");
  const day = extractField(data, "day");
  const hour = extractField(data, "hour");
  const minute = extractField(data, "minute");
  const occurrenceDate =
    raw?.occurrenceDate ||
    (year || month || day
      ? `${year ? year + "年" : ""}${month ? month + "月" : ""}${day ? day + "日" : ""}${hour ? " " + hour + ":" + (minute || "00") : ""}`.trim()
      : "");

  const status: "draft" | "completed" =
    raw?.status === "draft" || raw?.status === "completed"
      ? raw.status
      : raw?.scope === "personal"
        ? "draft"
        : "completed";

  const hasSketch = Boolean(data?.sketchDataUrl || (Array.isArray(data?.mamezuObjects) && data.mamezuObjects.length > 0));
  const hasPhoto = Boolean(data?.photoDataUrl);
  const hasSketchOrPhoto = Boolean(raw?.hasSketchOrPhoto ?? (hasSketch || hasPhoto));

  const summarySource = situation || doingWhat || prevention || "";
  const shortSummary = summarySource ? summarySource.slice(0, 36) : "内容未入力";
  const generatedTitle = `${siteName || "現場未設定"}｜${workerName || raw?.savedBy || fallbackUser || "報告者未設定"}｜${shortSummary}`;
  const title =
    raw?.title && raw.title !== "undefined" && !String(raw.title).startsWith("undefined")
      ? String(raw.title)
      : generatedTitle;

  return {
    ...raw,
    title,
    status,
    siteName,
    workerName,
    jobType,
    company,
    where,
    doingWhat,
    situation,
    prevention,
    occurrenceDate,
    hasSketch,
    hasPhoto,
    hasSketchOrPhoto,
    savedBy: raw?.savedBy || fallbackUser || "担当者",
  };
}

async function readReports(dbKey: string, fallbackUser = ""): Promise<any[]> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: dbKey } });
    const rawVal = row?.valueJson ?? row?.value;
    if (rawVal) {
      const parsed = typeof rawVal === "string" ? JSON.parse(rawVal) : rawVal;
      if (Array.isArray(parsed)) {
        return parsed.map((item) => normalizeReportRecord(item, fallbackUser));
      }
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
  const fallbackUser = ctx.name || ctx.email || "";

  try {
    const [reports, personalReports, orgReports] = await Promise.all([
      readReports(dbKey, fallbackUser),
      readReports(getScopedDbKey(DB_KEY, ctx, true), fallbackUser),
      readReports(getScopedDbKey(DB_KEY, ctx, false), fallbackUser),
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
      for (const s of Array.isArray(orgSites) ? orgSites : []) {
        const sn = s?.siteName || s?.name;
        if (sn) siteSet.add(String(sn).trim());
      }
    } else {
      const [myMembers, mySites] = await Promise.all([
        (prisma as any).member?.findMany?.({ where: { userId: ctx.userId } }).catch(() => []),
        (prisma as any).site?.findMany?.({ where: { userId: ctx.userId } }).catch(() => []),
      ]);
      activeMembers = (Array.isArray(myMembers) ? myMembers : []).map((m: any) => ({
        id: m.id,
        name: m.name,
        jobType: "",
      }));
      for (const s of Array.isArray(mySites) ? mySites : []) {
        const sn = s?.siteName || s?.name;
        if (sn) siteSet.add(String(sn).trim());
      }
    }

    return NextResponse.json({
      scope,
      reports,
      counts: {
        personal: personalReports.length,
        org: orgReports.length,
        draft: reports.filter((r) => r.status === "draft").length,
        completed: reports.filter((r) => r.status === "completed").length,
      },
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
  const fallbackUser = ctx.name || ctx.email || "担当者";

  try {
    const body = await req.json();
    const scope = body.scope === "personal" ? "personal" : "org";
    const dbKey = getScopedDbKey(DB_KEY, ctx, scope === "personal");
    const list = await readReports(dbKey, fallbackUser);

    if (body.action === "delete" && body.id) {
      const next = list.filter((x) => x.id !== body.id);
      await writeReports(dbKey, next);
      return NextResponse.json({ ok: true, reports: next });
    }

    const id = body.id || `hiyari_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const normalized = normalizeReportRecord(
      {
        ...body,
        title: undefined, // 最新入力からタイトルを再生成
        id,
        scope,
        status: body.status === "draft" ? "draft" : "completed",
        savedBy: fallbackUser,
        updatedAt: new Date().toISOString(),
      },
      fallbackUser
    );

    const idx = list.findIndex((x) => x.id === id);
    const next = idx >= 0 ? list.map((x, i) => (i === idx ? normalized : x)) : [normalized, ...list].slice(0, 200);
    await writeReports(dbKey, next);

    const safe = (v: unknown) => String(v || "未設定").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40);
    const statusLabel = normalized.status === "draft" ? "下書き" : "完成";
    const datePart = new Date().toISOString().slice(0, 10);
    const sitePart = safe(normalized.siteName || "現場未設定");
    const whoPart = safe(normalized.workerName || fallbackUser);

    void syncToExternalStorage({
      scopeKey: scope === "personal" ? ctx.personalScopeKey : ctx.scopeKey,
      relativePath: `ヒヤリハット/${statusLabel}_${datePart}_${sitePart}_${whoPart}_${safe(id)}.json`,
      content: JSON.stringify(normalized, null, 2),
      contentType: "application/json; charset=utf-8",
    });

    return NextResponse.json({ ok: true, report: normalized, reports: next });
  } catch (err) {
    console.error("POST /api/hiyari-reports error:", err);
    return NextResponse.json({ error: "保存に失敗しました" }, { status: 500 });
  }
}
