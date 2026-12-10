import { sendExternalNotification } from "@/lib/notify";
import { requireAuth, requireManager } from "@/lib/access";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const ROLE_TO_LABEL: Record<string, string> = {
  master_admin: "管理者",
  sub_admin: "所長",
  sales: "営業",
  foreman: "職長",
  sub_leader: "サブリーダー",
  worker: "作業員",
  guest_helper: "応援",
  report_only: "作業員",
};

function mapMemberAffiliation(member: any) {
  const r = String(member.role || "").toLowerCase();
  if (r === "master_admin" || r === "sub_admin" || r === "sales") return "manager";
  if (r === "guest_helper") return "helper";
  if (member.affiliation === "partner") return "partner";
  return "employee";
}

async function resolveBoardAccess() {
  const session = await getSessionUser();
  if (!session) {
    return { role: "guest" as const, userName: "", email: "", organizationId: "" };
  }

  const user = await (prisma as any).user.findUnique({
    where: { id: session.userId },
  });
  const userName = String(user?.name || "").trim();
  const email = String(session.email || "").trim().toLowerCase();

  // 1. 組織オーナーは管理者
  const ownedOrg = await (prisma as any).organization.findFirst({
    where: { ownerUserId: session.userId },
  });
  if (ownedOrg) {
    return { role: "admin" as const, userName, email, organizationId: ownedOrg.id };
  }

    // 1.5 User 自身の role フィールドが管理者の場合
  const directUserRole = String(user?.role || "").toLowerCase();
  if (["admin", "master_admin", "sub_admin", "sales", "manager", "owner", "管理者", "代表"].some((k) => directUserRole.includes(k))) {
    const firstOrg = await (prisma as any).organization.findFirst().catch(() => null);
    return { role: "admin" as const, userName, email, organizationId: firstOrg?.id || "" };
  }

  // 2. OrgMember のロールを確認（スペース有無・大文字小文字の揺れを吸収）
  const normUserName = userName.replace(/\s+/g, "");
  const allOrgMembers = await (prisma as any).orgMember.findMany().catch(() => []);
  const matchedMembers = Array.isArray(allOrgMembers)
    ? allOrgMembers.filter((m: any) => {
        if (m.userId && m.userId === session.userId) return true;
        if (email && String(m.loginId || "").trim().toLowerCase() === email) return true;
        if (normUserName && String(m.name || "").replace(/\s+/g, "") === normUserName) return true;
        return false;
      })
    : [];
  // 複数ヒット時は管理者系ロールを優先
  const adminRoleSet = new Set(["master_admin", "sub_admin", "sales", "admin", "manager", "owner"]);
  const member =
    matchedMembers.find((m: any) => adminRoleSet.has(String(m.role || "").toLowerCase())) ||
    matchedMembers[0] ||
    null;

  if (member) {
    const r = String(member.role || "").toLowerCase();
    if (r === "master_admin" || r === "sub_admin" || r === "sales" || r === "admin" || r === "manager") {
      return { role: "admin" as const, userName: member.name || userName, email, organizationId: member.organizationId || "" };
    }
    if (r === "foreman" || r === "leader" || r === "sub_leader" || r.includes("職長")) {
      return { role: "foreman" as const, userName: member.name || userName, email, organizationId: member.organizationId || "" };
    }
    return { role: "worker" as const, userName: member.name || userName, email, organizationId: member.organizationId || "" };
  }

  // 3. 配置盤の個人札に「職長」として登録されている場合は職長扱い
  if (userName) {
    const foremanCard = await (prisma as any).boardCard.findFirst({
      where: { name: userName, roleLabel: "職長" },
    });
    if (foremanCard) {
      return { role: "foreman" as const, userName, email, organizationId: "" };
    }
  }

  const orgCount = await (prisma as any).organization.count();
  const memberCount = await (prisma as any).orgMember.count().catch(() => 0);
  if (memberCount === 0) {
    const firstOrg = await (prisma as any).organization.findFirst().catch(() => null);
    return { role: "admin" as const, userName, email, organizationId: firstOrg?.id || "" };
  }
  if (orgCount === 0) {
    return { role: "admin" as const, userName, email, organizationId: "" };
  }
  return { role: "worker" as const, userName, email, organizationId: "" };
}

export async function GET() {
  const __guard = await requireAuth();
  if (__guard.error) return __guard.error;

  try {
    const access = await resolveBoardAccess();
    if (access.role === "guest") {
      return NextResponse.json({ error: "ログインが必要です", accessRole: "guest" }, { status: 401 });
    }
    // 作業員は後段で自分の配置現場・最小限フィールドのみに絞り込んで返却
    let lanes = await (prisma as any).boardLane.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    let cards = await (prisma as any).boardCard.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    let resources = await (prisma as any).boardResource.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    if (lanes.length === 0) {
      const defaultLanes = [
        { title: "香取 道路改良", laneType: "site", subInfo: "朝礼8:00", shiftBadge: "", requiredCnt: 6, requiredQuals: "1土木,玉掛", sortOrder: 1 },
        { title: "佐原 河川改修", laneType: "site", subInfo: "護岸工事", shiftBadge: "", requiredCnt: 6, requiredQuals: "玉掛,車両系", sortOrder: 2 },
        { title: "成田 倉庫新築", laneType: "site", subInfo: "電車直行", shiftBadge: "夜勤", requiredCnt: 4, requiredQuals: "1土木", sortOrder: 3 },
        { title: "本社待機・応援", laneType: "standby", subInfo: "待機・応援要員", shiftBadge: "", requiredCnt: 0, requiredQuals: "", sortOrder: 4 },
        { title: "管理人・休み", laneType: "off", subInfo: "第一寮管理 / 本日休み", shiftBadge: "", requiredCnt: 0, requiredQuals: "", sortOrder: 5 },
      ];
      for (const l of defaultLanes) {
        await (prisma as any).boardLane.create({ data: l });
      }
      lanes = await (prisma as any).boardLane.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
    }

    if (resources.length === 0 && lanes.length >= 3) {
      const sampleRes = [
        { laneId: lanes[0].id, resourceType: "vehicle", name: "ハイエース1号", plateOrCode: "千葉 1234", capacity: 6, operatorName: "佐藤", status: "active", sortOrder: 1 },
        { laneId: lanes[1].id, resourceType: "vehicle", name: "ハイエース2号", plateOrCode: "千葉 5678", capacity: 4, operatorName: "山田", status: "inspection_soon", sortOrder: 1 },
        { laneId: lanes[1].id, resourceType: "machine", name: "バックホウ0.25", plateOrCode: "重機 001", capacity: 0, operatorName: "山田", status: "active", sortOrder: 2 },
        { laneId: lanes[2].id, resourceType: "train", name: "電車利用", plateOrCode: "成田線", capacity: 0, operatorName: "", status: "active", sortOrder: 1 },
      ];
      for (const r of sampleRes) {
        await (prisma as any).boardResource.create({ data: r });
      }
      resources = await (prisma as any).boardResource.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
    }

    let branches = await (prisma as any).orgBranch.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    if (branches.length === 0) {
      const hq = await (prisma as any).orgBranch.create({
        data: { organizationId: access.organizationId || "default", name: "本社", branchType: "hq", sortOrder: 1 },
      });
      branches = [hq];
    }

    const isAdminUser = access.role === "admin" || Boolean(__guard.ctx?.isManager);
    const isWorkerOrNonManager = !isAdminUser && (access.role === "worker" || access.role === "foreman");

    if (isWorkerOrNonManager) {
      const myNormName = String(access.userName || __guard.ctx.name || "").replace(/\s+/g, "");
      const myLaneIds = new Set(
        cards
          .filter((c: any) => myNormName && String(c.name || "").replace(/\s+/g, "") === myNormName)
          .map((c: any) => c.laneId)
      );
      lanes = lanes
        .filter((l: any) => myLaneIds.has(l.id))
        .map((l: any) => ({
          id: l.id,
          title: l.title,
          laneType: l.laneType,
          subInfo: l.subInfo || "",
          shiftBadge: l.shiftBadge || "",
          address: l.address || "",
          sortOrder: l.sortOrder ?? 0,
        }));
      cards = cards
        .filter((c: any) => myLaneIds.has(c.laneId))
        .map((c: any) => ({
          id: c.id,
          laneId: c.laneId,
          name: c.name,
          roleLabel: c.roleLabel || "作業員",
          sortOrder: c.sortOrder ?? 0,
        }));
      resources =
        access.role === "foreman"
          ? resources.filter((r: any) => myLaneIds.has(r.laneId))
          : [];
      branches = [];
    }

    return NextResponse.json({
      lanes,
      cards,
      resources,
      branches,
      accessRole: access.role,
      currentUserName: access.userName,
    });
  } catch (err) {
    console.error("GET /api/board error:", err);
    return NextResponse.json({ error: "配置盤データの取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const access = await resolveBoardAccess();
    if (access.role !== "admin" && access.role !== "foreman") {
      return NextResponse.json({ error: "操作権限がありません" }, { status: 403 });
    }
    const body = await req.json();

    // メンバー管理（OrgMember）から未配置の在籍メンバーを待機レーンへ一括同期
    if (body.type === "sync_members") {
      const branchId = String(body.branchId || "").trim();
      const whereMember: any = {
        status: "active",
        isActive: true,
      };
      if (access.organizationId) {
        whereMember.organizationId = access.organizationId;
      }
      if (branchId && branchId !== "ALL") {
        whereMember.branchId = branchId;
      }

      const activeMembers = await (prisma as any).orgMember.findMany({
        where: whereMember,
        orderBy: [{ empNo: "asc" }, { createdAt: "asc" }],
      });

      let standbyLane = await (prisma as any).boardLane.findFirst({
        where: branchId && branchId !== "ALL"
          ? { laneType: "standby", branchId }
          : { laneType: "standby" },
        orderBy: { sortOrder: "asc" },
      });
      if (!standbyLane) {
        standbyLane = await (prisma as any).boardLane.findFirst({
          where: { laneType: "standby" },
          orderBy: { sortOrder: "asc" },
        });
      }
      if (!standbyLane) {
        standbyLane = await (prisma as any).boardLane.create({
          data: {
            branchId: branchId && branchId !== "ALL" ? branchId : "",
            title: "本社待機・応援",
            laneType: "standby",
            subInfo: "メンバー名簿より同期",
            sortOrder: 90,
          },
        });
      }

      const existingCards = await (prisma as any).boardCard.findMany();
      const existingNames = new Set(
        existingCards.map((c: any) => String(c.name || "").replace(/\s+/g, ""))
      );
      const existingEmpNos = new Set(
        existingCards.map((c: any) => String(c.empNo || "").trim()).filter(Boolean)
      );

      let addedCount = 0;
      let skippedCount = 0;

      for (const m of activeMembers) {
        const normName = String(m.name || "").replace(/\s+/g, "");
        const empNo = String(m.empNo || "").trim();
        if (!normName || existingNames.has(normName) || (empNo && existingEmpNos.has(empNo))) {
          skippedCount++;
          continue;
        }
        await (prisma as any).boardCard.create({
          data: {
            laneId: standbyLane.id,
            empNo,
            name: String(m.name).trim(),
            affiliation: mapMemberAffiliation(m),
            housing: "通勤",
            hasLicense: true,
            isDriver: false,
            roleLabel: ROLE_TO_LABEL[m.role] || "作業員",
            qualifications: "",
            memo: m.phone ? `TEL: ${m.phone}` : "",
            sortOrder: 50 + addedCount,
          },
        });
        existingNames.add(normName);
        if (empNo) existingEmpNos.add(empNo);
        addedCount++;
      }

      return NextResponse.json({
        ok: true,
        addedCount,
        skippedCount,
        standbyLaneTitle: standbyLane.title,
      });
    }

    if (body.type === "lane") {
      const created = await (prisma as any).boardLane.create({
        data: {
          branchId: String(body.branchId || ""),
          title: String(body.title || "新規現場").trim(),
          laneType: String(body.laneType || "site"),
          subInfo: String(body.subInfo || "").trim(),
          shiftBadge: String(body.shiftBadge || "").trim(),
          requiredCnt: Math.round(Number(body.requiredCnt || 0)),
          requiredQuals: String(body.requiredQuals || "").trim(),
          sortOrder: Math.round(Number(body.sortOrder || 99)),
        },
      });
      return NextResponse.json(created);
    }

    if (body.type === "resource") {
      const created = await (prisma as any).boardResource.create({
        data: {
          laneId: String(body.laneId),
          resourceType: String(body.resourceType || "vehicle"),
          name: String(body.name || "車両").trim(),
          plateOrCode: String(body.plateOrCode || "").trim(),
          capacity: Math.round(Number(body.capacity || 0)),
          operatorName: String(body.operatorName || "").trim(),
          status: String(body.status || "active"),
          sortOrder: Math.round(Number(body.sortOrder || 99)),
        },
      });
      return NextResponse.json(created);
    }

    const created = await (prisma as any).boardCard.create({
      data: {
        laneId: String(body.laneId),
        empNo: String(body.empNo || "").trim(),
        name: String(body.name || "新規作業員").trim(),
        affiliation: String(body.affiliation || "employee"),
        housing: String(body.housing || "通勤").trim(),
        hasLicense: body.hasLicense !== false,
        isDriver: Boolean(body.isDriver),
        roleLabel: String(body.roleLabel || "作業員").trim(),
        qualifications: String(body.qualifications || "").trim(),
        memo: String(body.memo || "").trim(),
        sortOrder: Math.round(Number(body.sortOrder || 99)),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/board error:", err);
    return NextResponse.json({ error: "登録に失敗しました" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const access = await resolveBoardAccess();
    if (access.role !== "admin" && access.role !== "foreman") {
      return NextResponse.json({ error: "操作権限がありません" }, { status: 403 });
    }
    const body = await req.json();
    if (body.type === "lane") {
      const updated = await (prisma as any).boardLane.update({
        where: { id: String(body.id) },
        data: {
          title: body.title !== undefined ? String(body.title).trim() : undefined,
          laneType: body.laneType !== undefined ? String(body.laneType) : undefined,
          subInfo: body.subInfo !== undefined ? String(body.subInfo).trim() : undefined,
          shiftBadge: body.shiftBadge !== undefined ? String(body.shiftBadge).trim() : undefined,
          requiredCnt: body.requiredCnt !== undefined ? Math.round(Number(body.requiredCnt || 0)) : undefined,
          requiredQuals: body.requiredQuals !== undefined ? String(body.requiredQuals).trim() : undefined,
        },
      });
      void sendExternalNotification({
      event: "board_change",
      title: "縦札配置盤の更新",
      body: `管理者（${__guard.ctx.name || __guard.ctx.email}）が配置盤を更新しました。`,
    }).catch(() => {});
    return NextResponse.json(updated);
    }

    if (body.type === "resource") {
      const updated = await (prisma as any).boardResource.update({
        where: { id: String(body.id) },
        data: {
          laneId: body.laneId ? String(body.laneId) : undefined,
          resourceType: body.resourceType !== undefined ? String(body.resourceType) : undefined,
          name: body.name !== undefined ? String(body.name).trim() : undefined,
          plateOrCode: body.plateOrCode !== undefined ? String(body.plateOrCode).trim() : undefined,
          capacity: body.capacity !== undefined ? Math.round(Number(body.capacity || 0)) : undefined,
          operatorName: body.operatorName !== undefined ? String(body.operatorName).trim() : undefined,
          status: body.status !== undefined ? String(body.status) : undefined,
        },
      });
      void sendExternalNotification({
      event: "board_change",
      title: "縦札配置盤の更新",
      body: `管理者（${__guard.ctx.name || __guard.ctx.email}）が配置盤を更新しました。`,
    }).catch(() => {});
    return NextResponse.json(updated);
    }

    const updated = await (prisma as any).boardCard.update({
      where: { id: String(body.id) },
      data: {
        laneId: body.laneId ? String(body.laneId) : undefined,
        empNo: body.empNo !== undefined ? String(body.empNo).trim() : undefined,
        name: body.name !== undefined ? String(body.name).trim() : undefined,
        affiliation: body.affiliation !== undefined ? String(body.affiliation) : undefined,
        housing: body.housing !== undefined ? String(body.housing).trim() : undefined,
        hasLicense: body.hasLicense !== undefined ? Boolean(body.hasLicense) : undefined,
        isDriver: body.isDriver !== undefined ? Boolean(body.isDriver) : undefined,
        roleLabel: body.roleLabel !== undefined ? String(body.roleLabel).trim() : undefined,
        qualifications: body.qualifications !== undefined ? String(body.qualifications).trim() : undefined,
        memo: body.memo !== undefined ? String(body.memo).trim() : undefined,
      },
    });
    void sendExternalNotification({
      event: "board_change",
      title: "縦札配置盤の更新",
      body: `管理者（${__guard.ctx.name || __guard.ctx.email}）が配置盤を更新しました。`,
    }).catch(() => {});
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/board error:", err);
    return NextResponse.json({ error: "更新に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const access = await resolveBoardAccess();
    if (access.role !== "admin" && access.role !== "foreman") {
      return NextResponse.json({ error: "操作権限がありません" }, { status: 403 });
    }
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "card";
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });

    if (type === "lane") {
      await (prisma as any).boardLane.delete({ where: { id } });
    } else if (type === "resource") {
      await (prisma as any).boardResource.delete({ where: { id } });
    } else {
      await (prisma as any).boardCard.delete({ where: { id } });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/board error:", err);
    return NextResponse.json({ error: "削除に失敗しました" }, { status: 500 });
  }
}
