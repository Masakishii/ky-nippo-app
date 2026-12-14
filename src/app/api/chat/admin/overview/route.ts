import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccessContext } from "@/lib/access";
import { serializePublicRoom } from "@/lib/chatHelper";

export async function GET() {
  const ctx = await getAccessContext();
  if (!ctx) {
    return NextResponse.json({ ok: false, error: "ログインが必要です" }, { status: 401 });
  }
  if (!ctx.isManager && !ctx.isOrgRepresentative && ctx.accountType !== "personal") {
    return NextResponse.json({ ok: false, error: "管理者権限が必要です" }, { status: 403 });
  }

  const [setting, rooms, orgSites, userSites] = await Promise.all([
    (prisma as any).chatOrgSetting.findUnique({ where: { scopeKey: ctx.scopeKey } }),
    (prisma as any).chatRoom.findMany({
      where: { scopeKey: ctx.scopeKey },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    ctx.organizationId
      ? (prisma as any).orgSite.findMany({
          where: { organizationId: ctx.organizationId, isActive: true },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    prisma.site.findMany({
      where: { userId: ctx.userId },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    }),
  ]);

  const seen = new Set<string>();
  const sites: Array<{ site_key: string; site_name: string }> = [];
  for (const s of [...(orgSites || []), ...(userSites || [])]) {
    const name = String(s.siteName || "").trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    sites.push({
      site_key: String(s.id),
      site_name: s.customerName ? `${name}（${s.customerName}）` : name,
    });
  }

  const roomsWithMeta = await Promise.all(
    (rooms || []).map(async (r: any) => {
      const memberCount = await (prisma as any).chatMember.count({ where: { roomId: r.roomId } });
      return {
        ...serializePublicRoom(r),
        has_custom_webhook: Boolean(r.discordWebhook),
        discord_webhook: r.discordWebhook || "",
        member_count: memberCount,
      };
    })
  );

  return NextResponse.json({
    ok: true,
    orgName: ctx.organizationName || ctx.name,
    userName: ctx.name,
    defaultWebhook: setting?.defaultWebhook || "",
    sites,
    rooms: roomsWithMeta,
  });
}
