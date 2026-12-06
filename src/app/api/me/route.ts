import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ user: null });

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
    },
  });
  return NextResponse.json({ user });
}

export async function PUT(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const updated = await prisma.user.update({
    where: { id: session.userId },
    data: {
      companyName: body.companyName,
      postalCode: body.postalCode,
      address: body.address,
      defaultDriver: body.defaultDriver,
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
    },
  });
  return NextResponse.json({ user: updated });
}