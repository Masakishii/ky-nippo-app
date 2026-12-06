import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const body = await req.json();

  // 自分のレコードか確認して更新
  const existing = await prisma.kyRecord.findFirst({
    where: { id, userId: session.userId },
  });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.kyRecord.update({
    where: { id },
    data: {
      signatureDataUrl: body.signatureDataUrl ?? null,
      signedAt: body.signatureDataUrl ? new Date().toLocaleString("ja-JP") : null,
    },
  });

  return NextResponse.json({
    record: {
      ...updated,
      checks: JSON.parse(updated.checksJson),
      details: JSON.parse(updated.detailsJson),
      workersList: JSON.parse(updated.workersListJson),
    },
  });
}