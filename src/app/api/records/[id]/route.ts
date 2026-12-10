import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  // ログイン中のユーザー自身の記録のみ削除（他ユーザーのデータ保護）
  const deleted = await prisma.kyRecord.deleteMany({
    where: { id, userId: session.userId },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}


export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const updateData: Record<string, any> = {};

    const allowedFields = [
      "workDate",
      "customerName",
      "siteName",
      "shiftType",
      "billingMode",
      "unitPrice",
      "overtimeUnitPrice",
      "workerName",
      "workersList",
      "details",
      "kyHazards",
      "kyMeasures",
      "hazardPoint",
      "countermeasure",
      "allowanceTotal",
      "carFee",
      "trainFee",
      "highwayFee",
      "parkingFee",
      "gasAmountLiters",
      "gasUnitPrice",
      "materialFee",
      "leaseFee",
      "otherExpense",
      "memo",
    ];

    for (const key of allowedFields) {
      if (body[key] !== undefined) {
        updateData[key] =
          key === "workersList" || key === "details"
            ? typeof body[key] === "string"
              ? body[key]
              : JSON.stringify(body[key])
            : body[key];
      }
    }

    const updated = await (prisma as any).kyRecord.update({
      where: { id },
      data: updateData,
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/records/[id] error:", err);
    return NextResponse.json({ error: "更新に失敗しました" }, { status: 500 });
  }
}
