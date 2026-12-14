import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getValidChatRoom } from "@/lib/chatHelper";

export async function GET(req: Request, context: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await context.params;
  const check = await getValidChatRoom(roomId);
  if ("error" in check) {
    return NextResponse.json({ ok: false, error: check.error }, { status: check.status });
  }

  const { searchParams } = new URL(req.url);
  const memberId = String(searchParams.get("memberId") || "").trim();
  const afterId = Number(searchParams.get("afterId") || 0);
  if (!memberId) {
    return NextResponse.json({ ok: false, error: "memberIdが必要です" }, { status: 400 });
  }

  const [rows, members] = await Promise.all([
    (prisma as any).chatMessage.findMany({
      where: {
        roomId,
        id: { gt: afterId },
        OR: [{ targetId: "ALL" }, { senderId: memberId }, { targetId: memberId }],
      },
      orderBy: { id: "asc" },
      take: 200,
    }),
    (prisma as any).chatMember.findMany({
      where: { roomId },
      orderBy: { joinedAt: "asc" },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    messages: rows.map((m: any) => ({
      id: m.id,
      room_id: m.roomId,
      sender_id: m.senderId,
      sender_name: m.senderName,
      target_id: m.targetId,
      target_name: m.targetName,
      body: m.body,
      image_path: m.imagePath,
      file_name: m.fileName || "",
      file_mime: m.fileMime || "",
      created_at: Number(m.createdAt),
    })),
    members: members.map((m: any) => ({
      member_id: m.memberId,
      display_name: m.displayName,
      joined_at: Number(m.joinedAt),
    })),
    expires_at: Number(check.room.expiresAt),
  });
}
