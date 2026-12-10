import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/access";

export async function GET(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const datePrefix = searchParams.get("date") || "";

    const where: any = guard.ctx.isManager
      ? {}
      : {
          OR: [
            { userId: guard.ctx.userId },
            ...(guard.ctx.name ? [{ workerName: guard.ctx.name }] : []),
          ],
        };

    const rows = await (prisma as any).attendanceStamp.findMany({
      where,
      orderBy: [{ stampedAt: "desc" }],
      take: 100,
    });

    const filtered = datePrefix
      ? rows.filter((r: any) => String(r.stampedAt || "").startsWith(datePrefix))
      : rows;

    return NextResponse.json({ stamps: filtered });
  } catch (err) {
    console.error("GET /api/attendance error:", err);
    return NextResponse.json({ error: "打刻履歴の取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const stampType = body.stampType === "check_out" ? "check_out" : "check_in";
    const siteName = String(body.siteName || "未指定現場").trim();
    const now = new Date();
    const timeHHMM =
      String(body.timeHHMM || "").trim() ||
      `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    const created = await (prisma as any).attendanceStamp.create({
      data: {
        userId: guard.ctx.userId,
        workerName: String(body.workerName || guard.ctx.name || guard.ctx.email || "作業員").trim(),
        siteName,
        stampType,
        stampedAt: now,
        timeHHMM,
        latitude: typeof body.latitude === "number" ? body.latitude : null,
        longitude: typeof body.longitude === "number" ? body.longitude : null,
        accuracyM: typeof body.accuracyM === "number" ? Math.round(body.accuracyM) : null,
        note: String(body.note || "").trim().slice(0, 200),
      },
    });

    return NextResponse.json({ ok: true, stamp: created });
  } catch (err) {
    console.error("POST /api/attendance error:", err);
    return NextResponse.json({ error: "GPS打刻の登録に失敗しました" }, { status: 500 });
  }
}
