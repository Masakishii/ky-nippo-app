import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId") || "";
    const where = userId ? { userId } : {};
    const rows = await (prisma as any).depositDebtLedger.findMany({
      where,
      orderBy: [{ txDate: "desc" }, { createdAt: "desc" }],
    });
    return NextResponse.json(rows);
  } catch (err) {
    console.error("GET /api/ledger error:", err);
    return NextResponse.json({ error: "台帳の取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const { userId, memberName, category, txType, amount, txDate, memo } = body;
    if (!memberName || !amount || Number(amount) <= 0) {
      return NextResponse.json({ error: "対象者と金額を正しく入力してください" }, { status: 400 });
    }
    const created = await (prisma as any).depositDebtLedger.create({
      data: {
        userId: String(userId || "default"),
        memberName: String(memberName),
        category: category === "debt" ? "debt" : "deposit",
        txType: txType === "out" ? "out" : "in",
        amount: Math.round(Number(amount)),
        txDate: String(txDate || new Date().toISOString().slice(0, 10)),
        memo: String(memo || ""),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/ledger error:", err);
    return NextResponse.json({ error: "台帳の登録に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    }
    await (prisma as any).depositDebtLedger.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/ledger error:", err);
    return NextResponse.json({ error: "削除に失敗しました" }, { status: 500 });
  }
}
