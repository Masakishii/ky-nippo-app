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

    // 拠点管理者の指定 / 指定削除アクション
    if (body.action === "assign_manager") {
      const branchId = String(body.branchId || "").trim();
      const memberId = String(body.memberId || "").trim();
      if (!branchId || !memberId) {
        return NextResponse.json({ error: "拠点とメンバーを選択してください" }, { status: 400 });
      }
      const target = await (prisma as any).orgMember.findUnique({ where: { id: memberId } });
      if (!target) {
        return NextResponse.json({ error: "対象メンバーが見つかりません" }, { status: 404 });
      }
      // 既に master_admin の場合はロール維持しつつ所属拠点を更新、それ以外は sub_admin（支店・営業所管理者）へ昇格
      const nextRole = target.role === "master_admin" ? "master_admin" : "sub_admin";
      const updated = await (prisma as any).orgMember.update({
        where: { id: memberId },
        data: {
          branchId,
          role: nextRole,
        },
      });
      return NextResponse.json({ ok: true, member: updated });
    }

    if (body.action === "remove_manager") {
      const memberId = String(body.memberId || "").trim();
      const clearBranch = Boolean(body.clearBranch);
      if (!memberId) {
        return NextResponse.json({ error: "メンバーIDが必要です" }, { status: 400 });
      }
      const updated = await (prisma as any).orgMember.update({
        where: { id: memberId },
        data: {
          role: "worker",
          ...(clearBranch ? { branchId: "" } : {}),
        },
      });
      return NextResponse.json({ ok: true, member: updated });
    }

    // 通常の支店・営業所新規作成
    const name = String(body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "支店・営業所名を入力してください" }, { status: 400 });
    }
    let orgId = String(body.organizationId || "").trim();
    if (!orgId) {
      const firstOrg = await (prisma as any).organization?.findFirst?.().catch(() => null);
      orgId = firstOrg?.id || "default";
    }
    const created = await (prisma as any).orgBranch.create({
      data: {
        organizationId: orgId,
        name,
        branchType: String(body.branchType || "office"),
        sortOrder: Math.round(Number(body.sortOrder || 10)),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/org/branches error:", err);
    return NextResponse.json({ error: "拠点操作に失敗しました" }, { status: 500 });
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
      return NextResponse.json({ error: "支店・営業所名を入力してください" }, { status: 400 });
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

    // 所属メンバーと配置盤レーンの branchId 紐付けを安全に解除してから削除
    await (prisma as any).orgMember?.updateMany?.({
      where: { branchId: id },
      data: { branchId: "" },
    }).catch(() => {});

    await (prisma as any).boardLane?.updateMany?.({
      where: { branchId: id },
      data: { branchId: "" },
    }).catch(() => {});

    await (prisma as any).orgBranch.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/org/branches error:", err);
    return NextResponse.json({ error: "拠点の削除に失敗しました" }, { status: 500 });
  }
}
