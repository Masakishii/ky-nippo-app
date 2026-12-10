import { sendExternalNotification } from "@/lib/notify";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId") || "default";
    const items = await prisma.dailyPayReceipt.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json(items);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "GET failed" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const amount = Number(body.amount || 0);
    const method = String(body.method || "現金渡し");
    const transferFee = method === "振込受領" ? Math.max(0, Number(body.transferFee || 0)) : 0;
    const feeBorneConfirmed = method === "振込受領" ? Boolean(body.feeBorneConfirmed) : true;

    if (method === "振込受領" && !feeBorneConfirmed) {
      return NextResponse.json(
        { error: "振込受領の場合は「振込手数料は本人負担」の確認チェックが必要です。" },
        { status: 400 }
      );
    }

    const netAmount = Math.max(0, amount - transferFee);
    const created = await prisma.dailyPayReceipt.create({
      data: {
        organizationId: String(body.organizationId || "default"),
        workerName: String(body.workerName || "作業員"),
        date: String(body.date || new Date().toISOString().slice(0, 10)),
        amount,
        method,
        transferFee,
        feeBorneConfirmed,
        netAmount,
        memo: String(body.memo || ""),
        status: String(body.status || "申請中"),
      },
    });
    void sendExternalNotification({
      event: "daily_pay",
      title: "日払い申請・登録",
      body: `作業員：${created.workerName}\n日付：${created.date}\n金額：¥${Number(created.amount || 0).toLocaleString()}（${created.method} / 手取¥${Number(created.netAmount || 0).toLocaleString()}）${created.memo ? `\nメモ：${created.memo}` : ""}`,
    }).catch(() => {});
    return NextResponse.json(created, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "POST failed" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    const updated = await prisma.dailyPayReceipt.update({
      where: { id: String(body.id) },
      data: {
        ...(body.status !== undefined ? { status: String(body.status) } : {}),
        ...(body.transferFee !== undefined ? { transferFee: Number(body.transferFee || 0) } : {}),
      },
    });
    return NextResponse.json(updated);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "PATCH failed" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
    await prisma.dailyPayReceipt.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "DELETE failed" }, { status: 500 });
  }
}
