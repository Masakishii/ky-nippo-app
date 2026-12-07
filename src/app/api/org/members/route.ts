import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId");
    if (!organizationId) return NextResponse.json([]);
    const list = await (prisma as any).orgMember.findMany({
      where: { organizationId },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(list);
  } catch (err) {
    console.error("GET /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const created = await (prisma as any).orgMember.create({
      data: {
        organizationId: String(body.organizationId),
        name: String(body.name || "").trim(),
        loginId: String(body.loginId || "").trim(),
        role: String(body.role || "worker"),
        permissionsJson:
          typeof body.permissionsJson === "string"
            ? body.permissionsJson
            : JSON.stringify(body.permissions || {}),
        dailyWage: Math.round(Number(body.dailyWage || 12000)),
        dailyPayLimit: Math.round(Number(body.dailyPayLimit || 10000)),
        overtimeRate: Math.round(Number(body.overtimeRate || 2000)),
        allowanceRate: Math.round(Number(body.allowanceRate || 1000)),
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー登録に失敗しました" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    const updated = await (prisma as any).orgMember.update({
      where: { id: String(body.id) },
      data: {
        name: String(body.name || "").trim(),
        loginId: String(body.loginId || "").trim(),
        role: String(body.role || "worker"),
        permissionsJson:
          typeof body.permissionsJson === "string"
            ? body.permissionsJson
            : JSON.stringify(body.permissions || {}),
        dailyWage: Math.round(Number(body.dailyWage || 12000)),
        dailyPayLimit: Math.round(Number(body.dailyPayLimit || 10000)),
        overtimeRate: Math.round(Number(body.overtimeRate || 2000)),
        allowanceRate: Math.round(Number(body.allowanceRate || 1000)),
        isActive: body.isActive !== false,
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー更新に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    await (prisma as any).orgMember.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー削除に失敗しました" }, { status: 500 });
  }
}
