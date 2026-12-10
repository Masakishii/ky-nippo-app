import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId");
    if (!organizationId) return NextResponse.json([]);
    const list = await (prisma as any).orgSite.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(list);
  } catch (err) {
    console.error("GET /api/org/sites error:", err);
    return NextResponse.json({ error: "現場一覧の取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const created = await (prisma as any).orgSite.create({
      data: {
        organizationId: String(body.organizationId),
        customerName: String(body.customerName || "").trim(),
        siteName: String(body.siteName || "").trim(),
        billingUnitPrice: Math.round(Number(body.billingUnitPrice || 0)),
        uniformDailyWage: Math.round(Number(body.uniformDailyWage || 0)),
        memo: String(body.memo || "").trim(),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/org/sites error:", err);
    return NextResponse.json({ error: "現場登録に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    await (prisma as any).orgSite.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/org/sites error:", err);
    return NextResponse.json({ error: "現場削除に失敗しました" }, { status: 500 });
  }
}
