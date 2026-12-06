import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const records = await prisma.kyRecord.findMany({
    where: { userId: session.userId },
    orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
  });

  const formatted = records.map((r) => ({
    ...r,
    checks: JSON.parse(r.checksJson || "{}"),
    details: JSON.parse(r.detailsJson || "[]"),
    workersList: JSON.parse(r.workersListJson || "[]"),
  }));

  return NextResponse.json({ records: formatted });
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
      temperature: body.temperature || "",
      checksJson: JSON.stringify(body.checks || {}),
      detailsJson: JSON.stringify(body.details || []),
      safetyGoal: body.safetyGoal || "",
      workersListJson: JSON.stringify(body.workersList || []),
      unitPrice: Number(body.unitPrice || 0),
      overtimeUnitPrice: Number(body.overtimeUnitPrice || 0),
      billingMode: body.billingMode || "team",
      driverName: body.driverName || "",
      carFee: Number(body.carFee || 0),
      trainFee: Number(body.trainFee || 0),
      highwayFee: Number(body.highwayFee || 0),
      parkingFee: Number(body.parkingFee || 0),
      allowanceTotal: Number(body.allowanceTotal || 0),
      gasAmountLiters: Number(body.gasAmountLiters || 0),
      gasUnitPrice: Number(body.gasUnitPrice || 0),
      materialFee: Number(body.materialFee || 0),
      leaseFee: Number(body.leaseFee || 0),
      otherExpense: Number(body.otherExpense || 0),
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
