import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  const existing = await prisma.member.findFirst({ where: { id, userId: session.userId } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.member.update({
    where: { id },
    data: {
      name: body.name !== undefined ? String(body.name).trim() : existing.name,
      jobType: body.jobType !== undefined ? String(body.jobType).trim() : existing.jobType,
      assignedSite:
        body.assignedSite !== undefined ? String(body.assignedSite).trim() : existing.assignedSite,
      dailyWage: body.dailyWage !== undefined ? Number(body.dailyWage || 0) : existing.dailyWage,
      allowance: body.allowance !== undefined ? Number(body.allowance || 0) : existing.allowance,
    },
  });

  return NextResponse.json({ member: updated });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const deleted = await prisma.member.deleteMany({
    where: { id, userId: session.userId },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
