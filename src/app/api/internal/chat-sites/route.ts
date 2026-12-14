import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const expectedKey = (process.env.CHAT_SYNC_KEY || "thanks2026").trim();
  const providedKey = (req.headers.get("x-chat-key") || "").trim();
  const targetOrgId = (process.env.CHAT_SYNC_ORG_ID || "").trim();

  if (!expectedKey || providedKey !== expectedKey) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  if (!targetOrgId) {
    return NextResponse.json({ ok: false, error: "CHAT_SYNC_ORG_ID is not configured" }, { status: 500 });
  }

  try {
    const org = await (prisma as any).organization.findUnique({
      where: { id: targetOrgId },
      select: { id: true, ownerUserId: true },
    });
    if (!org) {
      return NextResponse.json({ ok: false, error: "Organization not found" }, { status: 404 });
    }

    const [orgSites, userSites] = await Promise.all([
      (prisma as any).orgSite.findMany({
        where: { organizationId: org.id, isActive: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.site.findMany({
        where: { userId: org.ownerUserId },
        orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      }),
    ]);

    const seen = new Set<string>();
    const sites: Array<{
      site_key: string;
      site_name: string;
      kouban_no: string;
      dispatch_end: string;
      status: string;
    }> = [];

    for (const s of [...(orgSites || []), ...(userSites || [])]) {
      const name = String(s.siteName || "").trim();
      if (!name || seen.has(name)) continue;
      seen.add(name);
      sites.push({
        site_key: String(s.id),
        site_name: s.customerName ? `${name}（${s.customerName}）` : name,
        kouban_no: "",
        dispatch_end: "",
        status: "active",
      });
    }

    return NextResponse.json({ ok: true, sites });
  } catch (err: any) {
    console.error("GET /api/internal/chat-sites error:", err);
    return NextResponse.json({ ok: false, error: "現場一覧の取得に失敗しました" }, { status: 500 });
  }
}
