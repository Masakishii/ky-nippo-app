import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getAccessContext } from "@/lib/access";
import { getStandaloneChatUser } from "@/lib/chatStandaloneAuth";
import { calcExpiresAt, serializePublicRoom } from "@/lib/chatHelper";

export async function POST(req: Request) {
  const ctx = await getAccessContext();
  const standaloneUser = !ctx ? await getStandaloneChatUser() : null;
  const isNippoAllowed = Boolean(ctx && (ctx.isManager || ctx.isOrgRepresentative || ctx.accountType === "personal"));
  if (!isNippoAllowed && !standaloneUser) {
    return NextResponse.json({ ok: false, error: "ルーム作成にはログインが必要です" }, { status: 403 });
  }
  const effectiveScopeKey = isNippoAllowed ? ctx!.scopeKey : `standalone:${standaloneUser.id}`;
  const effectiveOrgId = isNippoAllowed ? ctx!.organizationId : null;

  const body = await req.json().catch(() => ({}));
  const rawId = String(body.room_id || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
  const roomId =
    rawId ||
    `chat_${new Date().toISOString().slice(0, 10).replace(/-/g, "")}_${crypto.randomBytes(3).toString("hex")}`;
  const roomName = String(body.room_name || "").trim() || `現場臨時チャット (${roomId})`;
  const koubanNo = String(body.kouban_no || rawId || "").trim();
  const passcode = String(body.passcode || "").trim();
  const discordWebhook = String(body.discord_webhook || "").trim();
  const workEndDate = String(body.work_end_date || "").trim();
  const expiresAt = isNippoAllowed ? BigInt(calcExpiresAt(workEndDate, 10)) : BigInt(Date.now() + 90 * 24 * 60 * 60 * 1000);

  const existing = await (prisma as any).chatRoom.findUnique({ where: { roomId } });
  if (existing && existing.scopeKey !== effectiveScopeKey) {
    return NextResponse.json(
      { ok: false, error: "そのルームIDは既に使用されています。別のIDを指定してください。" },
      { status: 409 }
    );
  }

  const saved = existing
    ? await (prisma as any).chatRoom.update({
        where: { roomId },
        data: {
          roomName,
          koubanNo: koubanNo || existing.koubanNo,
          passcode,
          discordWebhook: discordWebhook || existing.discordWebhook,
          workEndDate: workEndDate || existing.workEndDate,
          expiresAt: workEndDate ? expiresAt : existing.expiresAt,
          closedManually: false,
        },
      })
    : await (prisma as any).chatRoom.create({
        data: {
          roomId,
          scopeKey: effectiveScopeKey,
          organizationId: effectiveOrgId,
          roomName,
          koubanNo,
          passcode,
          discordWebhook,
          workEndDate,
          expiresAt,
          closedManually: false,
          maxMembers: 5,
          createdAt: BigInt(Date.now()),
        },
      });

  return NextResponse.json({ ok: true, room: serializePublicRoom(saved) });
}
