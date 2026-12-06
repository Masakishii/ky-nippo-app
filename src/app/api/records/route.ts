import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // ログイン中の userId のデータのみ取得（データ完全分離）
  const rawRecords = await prisma.kyRecord.findMany({
    where: { userId: session.userId },
    orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
  });

  const records = rawRecords.map((r) => ({
    ...r,
    checks: JSON.parse(r.checksJson || "{}"),
    details: JSON.parse(r.detailsJson || "[]"),
    workersList: JSON.parse(r.workersListJson || "[]"),
  }));

  return NextResponse.json({ records });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const created = await prisma.kyRecord.create({
    data: {
      userId: session.userId,
      slipNo: body.slipNo,
      customerName: body.customerName,
      siteName: body.siteName,
      workDate: body.workDate,
      workerName: body.workerName,
      jobType: body.jobType,
      workSummary: body.workSummary || "",
      temperature: body.temperature || "未検温",
      checksJson: JSON.stringify(body.checks || {}),
      detailsJson: JSON.stringify(body.details || []),
      safetyGoal: body.safetyGoal || "",
      workersListJson: JSON.stringify(body.workersList || []),
      unitPrice: Number(body.unitPrice || 0),
      driverName: body.driverName || "",
      carFee: Number(body.carFee || 0),
      trainFee: Number(body.trainFee || 0),
      highwayFee: Number(body.highwayFee || 0),
      parkingFee: Number(body.parkingFee || 0),
    },
  });

  return NextResponse.json({
    record: {
      ...created,
      checks: JSON.parse(created.checksJson),
      details: JSON.parse(created.detailsJson),
      workersList: JSON.parse(created.workersListJson),
    },
  });
}