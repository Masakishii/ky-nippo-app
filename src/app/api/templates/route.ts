import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const templates = await prisma.kyTemplate.findMany({
    where: { userId: session.userId },
  });
  return NextResponse.json({ templates });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const created = await prisma.kyTemplate.create({
    data: {
      userId: session.userId,
      title: body.title,
      location: body.location || "",
      workContent: body.workContent || "",
      hazard: body.hazard,
      probBefore: Number(body.probBefore || 3),
      sevBefore: Number(body.sevBefore || 1),
      measure: body.measure,
      probAfter: Number(body.probAfter || 1),
      sevAfter: Number(body.sevAfter || 1),
    },
  });
  return NextResponse.json({ template: created });
}

export async function DELETE(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await prisma.kyTemplate.deleteMany({
    where: { id, userId: session.userId },
  });
  return NextResponse.json({ ok: true });
}