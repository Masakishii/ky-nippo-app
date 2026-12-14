import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccessContext } from "@/lib/access";
import { deleteRoomUploadDir } from "@/lib/chatHelper";

export async function POST(req: Request, context: { params: Promise<{ roomId: string }> }) {
  const ctx = await getAccessContext();
  if (!ctx || (!ctx.isManager && !ctx.isOrgRepresentative && ctx.accountType !== "personal")) {
    return NextResponse.json({ ok: false, error: "管理者権限が必要です" }, { status: 403 });
  }
  const { roomId } = await context.params;
  const room = await (prisma as any).chatRoom.findUnique({ where: { roomId } });
  if (!room || room.scopeKey !== ctx.scopeKey) {
    return NextResponse.json({ ok: false, error: "対象のルームが見つかりません" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  if (body.action === "close") {
    await (prisma as any).chatRoom.update({
      where: { roomId },
      data: { closedManually: true },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "delete") {
    await prisma.$transaction([
      (prisma as any).chatMessage.deleteMany({ where: { roomId } }),
      (prisma as any).chatMember.deleteMany({ where: { roomId } }),
      (prisma as any).chatRoom.delete({ where: { roomId } }),
    ]);
    deleteRoomUploadDir(roomId);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "webhook") {
    const url = String(body.discord_webhook || "").trim();
    if (url && !url.startsWith("https://")) {
      return NextResponse.json({ ok: false, error: "https:// から始まるURLを入力してください" }, { status: 400 });
    }
    await (prisma as any).chatRoom.update({
      where: { roomId },
      data: { discordWebhook: url },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ ok: false, error: "不明な操作です" }, { status: 400 });
}
