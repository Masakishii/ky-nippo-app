import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId") || "";
    const where = organizationId ? { organizationId } : {};

    let list = await (prisma as any).orgBranch.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    // 初回はデフォルト拠点（本社）を1件作成
    if (list.length === 0) {
      const created = await (prisma as any).orgBranch.create({
        data: {
          organizationId: organizationId || "default",
          name: "本社",
          branchType: "hq",
          sortOrder: 1,
        },
      });
      list = [created];
    }

    return NextResponse.json(list);
  } catch (err) {
    console.error("GET /api/org/branches error:", err);
    return NextResponse.json({ error: "拠点一覧の取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "拠点名を入力してください" }, { status: 400 });
    }
    const created = await (prisma as any).orgBranch.create({
      data: {
        organizationId: String(body.organizationId || "default"),
        name,
        branchType: String(body.branchType || "office"),
        sortOrder: Math.round(Number(body.sortOrder || 10)),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/org/branches error:", err);
    return NextResponse.json({ error: "拠点の登録に失敗しました" }, { status: 500 });
  }
}


export async function PUT(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    const name = String(body.name || "").trim();
    if (!id) {
      return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ error: "拠点名を入力してください" }, { status: 400 });
    }
    const updated = await (prisma as any).orgBranch.update({
      where: { id },
      data: {
        name,
        branchType: String(body.branchType || "office"),
        sortOrder: Math.round(Number(body.sortOrder ?? 10)),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/org/branches error:", err);
    return NextResponse.json({ error: "拠点の更新に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    await (prisma as any).orgBranch.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/org/branches error:", err);
    return NextResponse.json({ error: "拠点の削除に失敗しました" }, { status: 500 });
  }
}
