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
    let resources = await (prisma as any).boardResource.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });

    // 初回アクセス時はサンプルレーン＆縦札を自動生成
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

    // 車両・重機・電車札が0件ならサンプルを自動生成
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
        data: { organizationId: "default", name: "本社", branchType: "hq", sortOrder: 1 },
      });
      branches = [hq];
    }

    return NextResponse.json({ lanes, cards, resources, branches });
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
  try {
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
