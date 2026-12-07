import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    let lanes = await (prisma as any).boardLane.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    let cards = await (prisma as any).boardCard.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    // 初回アクセス時はサンプルレーン＆縦札を自動生成（既存OrgSite/OrgMemberがあれば優先取り込み）
    if (lanes.length === 0) {
      const defaultLanes = [
        { title: "香取 道路改良", laneType: "site", subInfo: "車両 千葉1234（定員6）", shiftBadge: "", requiredCnt: 6, sortOrder: 1 },
        { title: "佐原 河川改修", laneType: "site", subInfo: "車両 千葉5678（定員6）", shiftBadge: "", requiredCnt: 6, sortOrder: 2 },
        { title: "成田 倉庫新築", laneType: "site", subInfo: "電車利用：成田線", shiftBadge: "夜勤", requiredCnt: 4, sortOrder: 3 },
        { title: "本社待機・応援", laneType: "standby", subInfo: "待機・応援要員", shiftBadge: "", requiredCnt: 0, sortOrder: 4 },
        { title: "管理人・休み", laneType: "off", subInfo: "第一寮管理 / 本日休み", shiftBadge: "", requiredCnt: 0, sortOrder: 5 },
      ];

      for (const l of defaultLanes) {
        await (prisma as any).boardLane.create({ data: l });
      }
      lanes = await (prisma as any).boardLane.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });

      const sampleCards = [
        { laneId: lanes[0].id, empNo: "001", name: "佐藤 太郎", affiliation: "employee", housing: "寮101", hasLicense: true, isDriver: true, roleLabel: "職長", qualifications: "1土木・玉掛", memo: "朝礼担当", sortOrder: 1 },
        { laneId: lanes[0].id, empNo: "002", name: "鈴木 一郎", affiliation: "partner", housing: "寮203", hasLicense: true, isDriver: false, roleLabel: "サブリーダー", qualifications: "玉掛・車両系", memo: "直行", sortOrder: 2 },
        { laneId: lanes[0].id, empNo: "003", name: "高橋 健", affiliation: "partner", housing: "通勤", hasLicense: true, isDriver: false, roleLabel: "作業員", qualifications: "足場", memo: "", sortOrder: 3 },
        { laneId: lanes[1].id, empNo: "007", name: "山田 大輔", affiliation: "employee", housing: "寮201", hasLicense: true, isDriver: true, roleLabel: "職長", qualifications: "1土木・玉掛", memo: "作業指示", sortOrder: 1 },
        { laneId: lanes[1].id, empNo: "008", name: "吉田 亮", affiliation: "partner", housing: "通勤", hasLicense: true, isDriver: false, roleLabel: "サブリーダー", qualifications: "車両系", memo: "直行", sortOrder: 2 },
        { laneId: lanes[2].id, empNo: "013", name: "斎藤 優", affiliation: "employee", housing: "寮105", hasLicense: true, isDriver: false, roleLabel: "職長", qualifications: "1土木・玉掛", memo: "現場管理", sortOrder: 1 },
        { laneId: lanes[3].id, empNo: "049", name: "田中 直樹", affiliation: "employee", housing: "寮110", hasLicense: true, isDriver: false, roleLabel: "待機", qualifications: "玉掛", memo: "連絡待ち", sortOrder: 1 },
        { laneId: lanes[3].id, empNo: "055", name: "大野 修", affiliation: "helper", housing: "通勤", hasLicense: true, isDriver: false, roleLabel: "応援", qualifications: "足場", memo: "応援班", sortOrder: 2 },
        { laneId: lanes[4].id, empNo: "056", name: "木村 浩", affiliation: "manager", housing: "寮001", hasLicense: true, isDriver: false, roleLabel: "管理人", qualifications: "寮管理", memo: "第一寮", sortOrder: 1 },
        { laneId: lanes[4].id, empNo: "057", name: "林 和也", affiliation: "off", housing: "通勤", hasLicense: true, isDriver: false, roleLabel: "休み", qualifications: "足場", memo: "有給", sortOrder: 2 },
      ];

      for (const c of sampleCards) {
        await (prisma as any).boardCard.create({ data: c });
      }
      cards = await (prisma as any).boardCard.findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      });
    }

    let branches = await (prisma as any).orgBranch.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    if (branches.length === 0) {
      const hq = await (prisma as any).orgBranch.create({
        data: { organizationId: "default", name: "本社", branchType: "hq", sortOrder: 1 },
      });
      branches = [hq];
    }
    return NextResponse.json({ lanes, cards, branches });
  } catch (err) {
    console.error("GET /api/board error:", err);
    return NextResponse.json({ error: "配置盤データの取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body.type === "lane") {
      const created = await (prisma as any).boardLane.create({
        data: {
          branchId: String(body.branchId || ""),
          title: String(body.title || "新規現場").trim(),
          laneType: String(body.laneType || "site"),
          subInfo: String(body.subInfo || "").trim(),
          shiftBadge: String(body.shiftBadge || "").trim(),
          requiredCnt: Math.round(Number(body.requiredCnt || 0)),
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
  try {
    const body = await req.json();
    if (body.type === "lane") {
      const updated = await (prisma as any).boardLane.update({
        where: { id: String(body.id) },
        data: {
          title: String(body.title || "").trim(),
          laneType: String(body.laneType || "site"),
          subInfo: String(body.subInfo || "").trim(),
          shiftBadge: String(body.shiftBadge || "").trim(),
          requiredCnt: Math.round(Number(body.requiredCnt || 0)),
        },
      });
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
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/board error:", err);
    return NextResponse.json({ error: "更新に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "card";
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });

    if (type === "lane") {
      await (prisma as any).boardLane.delete({ where: { id } });
    } else {
      await (prisma as any).boardCard.delete({ where: { id } });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/board error:", err);
    return NextResponse.json({ error: "削除に失敗しました" }, { status: 500 });
  }
}
