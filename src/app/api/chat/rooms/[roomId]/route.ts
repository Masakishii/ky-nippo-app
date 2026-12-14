import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getValidChatRoom, serializePublicRoom } from "@/lib/chatHelper";

export async function GET(_req: Request, context: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await context.params;
  const check = await getValidChatRoom(roomId);
  if ("error" in check) {
    return NextResponse.json({ ok: false, error: check.error }, { status: check.status });
  }
  const members = await (prisma as any).chatMember.findMany({
    where: { roomId },
    orderBy: { joinedAt: "asc" },
  });

  return NextResponse.json({
    ok: true,
    room: serializePublicRoom(check.room),
    members: members.map((m: any) => ({
      member_id: m.memberId,
      display_name: m.displayName,
      joined_at: Number(m.joinedAt),
    })),
  });
}
