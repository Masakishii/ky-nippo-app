import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccessContext } from "@/lib/access";
import { getStandaloneChatUser } from "@/lib/chatStandaloneAuth";
import { serializePublicRoom } from "@/lib/chatHelper";

export async function GET() {
  const ctx = await getAccessContext();
  const isNippoAllowed = Boolean(
    ctx && (ctx.isManager || ctx.isOrgRepresentative || ctx.accountType === "personal")
  );

  // Nippo未ログインの場合は単体チャットユーザーを確認
  if (!isNippoAllowed) {
    const standaloneUser = await getStandaloneChatUser();
    if (!standaloneUser) {
      return NextResponse.json(
        { ok: false, error: ctx ? "管理者権限が必要です" : "ログインが必要です" },
        { status: ctx ? 403 : 401 }
      );
    }

    const scopeKey = `standalone:${standaloneUser.id}`;
    const rooms = await (prisma as any).chatRoom.findMany({
      where: { scopeKey },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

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
      isStandalone: true,
      orgName: `${standaloneUser.displayName}（単体チャット）`,
      userName: standaloneUser.displayName,
      defaultWebhook: "",
      sites: [],
      rooms: roomsWithMeta,
    });
  }

  const [setting, rooms, orgSites, userSites] = await Promise.all([
    (prisma as any).chatOrgSetting.findUnique({ where: { scopeKey: ctx!.scopeKey } }),
    (prisma as any).chatRoom.findMany({
      where: { scopeKey: ctx!.scopeKey },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    ctx!.organizationId
      ? (prisma as any).orgSite.findMany({
          where: { organizationId: ctx!.organizationId, isActive: true },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve([]),
    prisma.site.findMany({
      where: { userId: ctx!.userId },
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
    isStandalone: false,
    orgName: ctx!.organizationName || ctx!.name,
    userName: ctx!.name,
    defaultWebhook: setting?.defaultWebhook || "",
    sites,
    rooms: roomsWithMeta,
  });
}
