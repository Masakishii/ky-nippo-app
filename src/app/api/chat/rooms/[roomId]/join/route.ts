import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getValidChatRoom } from "@/lib/chatHelper";

export async function POST(req: Request, context: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await context.params;
  const check = await getValidChatRoom(roomId);
  if ("error" in check) {
    return NextResponse.json({ ok: false, error: check.error }, { status: check.status });
  }
  const r = check.room;
  const body = await req.json().catch(() => ({}));

  if (r.passcode && String(body.passcode || "").trim() !== r.passcode) {
    return NextResponse.json({ ok: false, error: "入室合言葉（PIN）が正しくありません。" }, { status: 401 });
  }
  const displayName = String(body.display_name || "").trim().slice(0, 16);
  if (!displayName) {
    return NextResponse.json({ ok: false, error: "表示名を入力してください。" }, { status: 400 });
  }

  const memberId = String(body.member_id || "").trim() || `mem_${crypto.randomBytes(6).toString("hex")}`;
  const existing = await (prisma as any).chatMember.findUnique({
    where: { roomId_memberId: { roomId, memberId } },
  });

  if (existing) {
    await (prisma as any).chatMember.update({
      where: { roomId_memberId: { roomId, memberId } },
      data: { displayName },
    });
  } else {
    const cnt = await (prisma as any).chatMember.count({ where: { roomId } });
    if (cnt >= (r.maxMembers || 5)) {
      return NextResponse.json(
        { ok: false, error: `このルームは定員（最大${r.maxMembers || 5}人）に達しています。` },
        { status: 403 }
      );
    }
    await (prisma as any).chatMember.create({
      data: { roomId, memberId, displayName, joinedAt: BigInt(Date.now()) },
    });
  }

  const members = await (prisma as any).chatMember.findMany({
    where: { roomId },
    orderBy: { joinedAt: "asc" },
  });

  return NextResponse.json({
    ok: true,
    member_id: memberId,
    display_name: displayName,
    members: members.map((m: any) => ({
      member_id: m.memberId,
      display_name: m.displayName,
      joined_at: Number(m.joinedAt),
    })),
  });
}
