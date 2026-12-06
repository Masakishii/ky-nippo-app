import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 200 });
  }
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      companyName: true,
      postalCode: true,
      address: true,
      defaultDriver: true,
      defaultJobType: true,
      managerPin: true,
    },
  });
  return NextResponse.json({ user });
}

export async function PUT(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const existing = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!existing) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const updated = await prisma.user.update({
    where: { id: session.userId },
    data: {
      companyName: body.companyName ?? existing.companyName,
      postalCode: body.postalCode ?? existing.postalCode,
      address: body.address ?? existing.address,
      defaultDriver: body.defaultDriver ?? existing.defaultDriver,
      managerPin: body.managerPin ? String(body.managerPin).trim() : existing.managerPin,
    },
    select: {
      id: true,
      email: true,
      name: true,
      companyName: true,
      postalCode: true,
      address: true,
      defaultDriver: true,
      defaultJobType: true,
      managerPin: true,
    },
  });
  return NextResponse.json({ user: updated });
}
