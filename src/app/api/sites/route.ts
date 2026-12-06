import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sites = await prisma.site.findMany({
    where: { userId: session.userId },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ sites });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  if (!body.siteName || !body.customerName) {
    return NextResponse.json({ error: "現場名と顧客名は必須です" }, { status: 400 });
  }

  const site = await prisma.site.create({
    data: {
      userId: session.userId,
      siteName: String(body.siteName).trim(),
      customerName: String(body.customerName).trim(),
      defaultLocation: String(body.defaultLocation || "").trim(),
      defaultUnitPrice: Number(body.defaultUnitPrice || 0),
      defaultOtPrice: Number(body.defaultOtPrice || 0),
      defaultDriver: String(body.defaultDriver || "").trim(),
      memo: String(body.memo || "").trim(),
    },
  });

  return NextResponse.json({ site });
}
