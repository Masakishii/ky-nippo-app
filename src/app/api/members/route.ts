import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const members = await prisma.member.findMany({
    where: { userId: session.userId },
    orderBy: [{ createdAt: "asc" }],
  });

  return NextResponse.json({ members });
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.name || !String(body.name).trim()) {
    return NextResponse.json({ error: "氏名は必須です" }, { status: 400 });
  }

  const member = await prisma.member.create({
    data: {
      userId: session.userId,
      name: String(body.name).trim(),
      jobType: String(body.jobType || "土工").trim(),
      assignedSite: String(body.assignedSite || "").trim(),
      dailyWage: Number(body.dailyWage || 0),
      allowance: Number(body.allowance || 0),
    },
  });

  return NextResponse.json({ member });
}
