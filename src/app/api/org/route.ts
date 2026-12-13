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
    const authUser = (__guard as any).user;
    const ownerUserId = authUser?.id || searchParams.get("ownerUserId") || "default";
    const companyName = authUser?.companyName || searchParams.get("companyName") || "株式会社第一管理";

    // 1) まず自分がオーナーの組織があるか確認
    let org = await (prisma as any).organization.findFirst({
      where: { ownerUserId },
    });

    // 2) オーナーでない場合、OrgMember として所属している会社の組織を検索
    if (!org && authUser) {
      const orConds: any[] = [];
      if (authUser.id) orConds.push({ userId: authUser.id });
      if (authUser.email) orConds.push({ loginId: authUser.email });
      if (authUser.name) orConds.push({ name: authUser.name });

      if (orConds.length > 0) {
        const memberRecord = await (prisma as any).orgMember.findFirst({
          where: { OR: orConds, isActive: true },
          orderBy: { createdAt: "asc" },
        });
        if (memberRecord?.organizationId) {
          org = await (prisma as any).organization.findUnique({
            where: { id: memberRecord.organizationId },
          });
        }
      }
    }

    // 3) それでも無く、同じ会社名の既存組織があればそこに紐付け（勝手なオーナー昇格を防止）
    if (!org && companyName) {
      const sameCompanyOrg = await (prisma as any).organization.findFirst({
        where: { name: companyName },
        orderBy: { createdAt: "asc" },
      });
      if (sameCompanyOrg) {
        org = sameCompanyOrg;
      }
    }

    // 4) 新規法人オーナー（workerロール以外）の場合のみ初期組織を作成
    if (!org) {
      if (authUser?.role === "worker") {
        return NextResponse.json({ error: "所属組織が未設定です" }, { status: 404 });
      }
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
