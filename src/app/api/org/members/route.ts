import { getSessionUser } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const VALID_ROLES = new Set([
  "master_admin",
  "sub_admin",
  "sales",
  "foreman",
  "sub_leader",
  "worker",
  "guest_helper",
  "report_only",
]);

function normalizeStatusAndActive(body: any) {
  const rawStatus = typeof body.status === "string" ? body.status : "";
  if (rawStatus === "active" || rawStatus === "suspended" || rawStatus === "retired") {
    return { status: rawStatus, isActive: rawStatus === "active" };
  }
  const isActive = body.isActive !== false;
  return { status: isActive ? "active" : "retired", isActive };
}

export async function GET(req: Request) {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId");
    const branchId = searchParams.get("branchId");
    if (!organizationId) return NextResponse.json([]);

    const where: any = { organizationId };
    if (branchId) where.branchId = branchId;

    const session = await getSessionUser();
    const BRANCH_SCOPED_ROLES = new Set(["sub_admin", "sales"]);
    if (session) {
      const actor = await (prisma as any).orgMember.findFirst({
        where: {
          organizationId,
          OR: [
            ...(session.email ? [{ loginId: session.email }, { loginId: session.email.toLowerCase() }] : []),
            ...(session.userId ? [{ userId: session.userId }] : []),
          ],
        },
      });
      if (actor && BRANCH_SCOPED_ROLES.has(String(actor.role)) && actor.branchId) {
        where.branchId = String(actor.branchId);
      }
    }

    const list = await (prisma as any).orgMember.findMany({
      where,
      orderBy: [{ status: "asc" }, { empNo: "asc" }, { createdAt: "asc" }],
    });
    return NextResponse.json(list);
  } catch (err) {
    console.error("GET /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const role = VALID_ROLES.has(String(body.role)) ? String(body.role) : "worker";
    const { status, isActive } = normalizeStatusAndActive(body);

    const rawPass = typeof body.password === "string" ? body.password.trim() : "";
    const passwordHash = rawPass ? await bcrypt.hash(rawPass, 10) : undefined;

    const created = await (prisma as any).orgMember.create({
      data: {
        ...(passwordHash ? { passwordHash } : {}),
        organizationId: String(body.organizationId),
        branchId: String(body.branchId || "").trim(),
        empNo: String(body.empNo || "").trim(),
        name: String(body.name || "").trim(),
        loginId: String(body.loginId || "").trim(),
        role,
        permissionsJson:
          typeof body.permissionsJson === "string"
            ? body.permissionsJson
            : JSON.stringify(body.permissions || {}),
        affiliation: body.affiliation === "partner" ? "partner" : "employee",
        status,
        isActive,
        dailyWage: Math.round(Number(body.dailyWage || 12000)),
        dailyPayLimit: Math.round(Number(body.dailyPayLimit || 10000)),
        overtimeRate: Math.round(Number(body.overtimeRate || 2000)),
        allowanceRate: Math.round(Number(body.allowanceRate || 1000)),
        phone: String(body.phone || "").trim(),
        emergencyPhone: String(body.emergencyPhone || "").trim(),
        ccusId: String(body.ccusId || "").trim(),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー登録に失敗しました" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });

    const role = VALID_ROLES.has(String(body.role)) ? String(body.role) : "worker";
    const { status, isActive } = normalizeStatusAndActive(body);

    const rawPass = typeof body.password === "string" ? body.password.trim() : "";
    const passwordHash = rawPass ? await bcrypt.hash(rawPass, 10) : undefined;

    const updated = await (prisma as any).orgMember.update({
      where: { id: String(body.id) },
      data: {
        ...(passwordHash ? { passwordHash } : {}),
        branchId: String(body.branchId || "").trim(),
        empNo: String(body.empNo || "").trim(),
        name: String(body.name || "").trim(),
        loginId: String(body.loginId || "").trim(),
        role,
        ...(body.permissionsJson !== undefined
          ? { permissionsJson: String(body.permissionsJson) }
          : body.permissions !== undefined
          ? { permissionsJson: JSON.stringify(body.permissions) }
          : {}),
        affiliation: body.affiliation === "partner" ? "partner" : "employee",
        status,
        isActive,
        dailyWage: Math.round(Number(body.dailyWage || 12000)),
        dailyPayLimit: Math.round(Number(body.dailyPayLimit || 10000)),
        overtimeRate: Math.round(Number(body.overtimeRate || 2000)),
        allowanceRate: Math.round(Number(body.allowanceRate || 1000)),
        phone: String(body.phone || "").trim(),
        emergencyPhone: String(body.emergencyPhone || "").trim(),
        ccusId: String(body.ccusId || "").trim(),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/org/members error:", err);
    return NextResponse.json({ error: "メンバー更新に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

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
