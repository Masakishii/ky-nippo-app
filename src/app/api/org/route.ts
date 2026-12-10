import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function generateInviteCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `BCP-${num}`;
}

export async function GET(req: Request) {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  try {
    const { searchParams } = new URL(req.url);
    const ownerUserId = searchParams.get("ownerUserId") || "default";
    const companyName = searchParams.get("companyName") || "株式会社第一管理";

    let org = await (prisma as any).organization.findFirst({
      where: { ownerUserId },
    });

    if (!org) {
      org = await (prisma as any).organization.create({
        data: {
          ownerUserId,
          name: companyName,
          accountType: "corporate",
          inviteCode: generateInviteCode(),
          region: "関東",
          defaultDailyWage: 12000,
          defaultOvertimeRate: 2000,
        },
      });
    }
    return NextResponse.json(org);
  } catch (err) {
    console.error("GET /api/org error:", err);
    return NextResponse.json({ error: "組織情報の取得に失敗しました" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const { id, name, accountType, region, defaultDailyWage, defaultOvertimeRate } = body;
    if (!id) {
      return NextResponse.json({ error: "組織IDが必要です" }, { status: 400 });
    }
    const updated = await (prisma as any).organization.update({
      where: { id },
      data: {
        name: String(name || "未設定"),
        accountType: accountType === "personal" ? "personal" : "corporate",
        region: String(region || "関東"),
        defaultDailyWage: Math.round(Number(defaultDailyWage || 12000)),
        defaultOvertimeRate: Math.round(Number(defaultOvertimeRate || 2000)),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/org error:", err);
    return NextResponse.json({ error: "組織情報の更新に失敗しました" }, { status: 500 });
  }
}
