import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const organizationId = searchParams.get("organizationId") || "default";
    const list = await (prisma as any).customReportTemplate.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(list);
  } catch (err) {
    console.error("GET /api/custom-reports error:", err);
    return NextResponse.json({ error: "テンプレートの取得に失敗しました" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.name || !String(body.name).trim()) {
      return NextResponse.json({ error: "テンプレート名を入力してください" }, { status: 400 });
    }
    const created = await (prisma as any).customReportTemplate.create({
      data: {
        organizationId: String(body.organizationId || "default"),
        name: String(body.name).trim(),
        periodType: String(body.periodType || "monthly"),
        groupBy: String(body.groupBy || "detail"),
        orientation: body.orientation === "portrait" ? "portrait" : "landscape",
        columnsJson:
          typeof body.columnsJson === "string"
            ? body.columnsJson
            : JSON.stringify(body.columns || []),
        customFieldsJson:
          typeof body.customFieldsJson === "string"
            ? body.customFieldsJson
            : JSON.stringify(body.customFields || []),
      },
    });
    return NextResponse.json(created);
  } catch (err) {
    console.error("POST /api/custom-reports error:", err);
    return NextResponse.json({ error: "テンプレートの保存に失敗しました" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    }
    const updated = await (prisma as any).customReportTemplate.update({
      where: { id: String(body.id) },
      data: {
        name: String(body.name || "名称未設定").trim(),
        periodType: String(body.periodType || "monthly"),
        groupBy: String(body.groupBy || "detail"),
        orientation: body.orientation === "portrait" ? "portrait" : "landscape",
        columnsJson:
          typeof body.columnsJson === "string"
            ? body.columnsJson
            : JSON.stringify(body.columns || []),
        customFieldsJson:
          typeof body.customFieldsJson === "string"
            ? body.customFieldsJson
            : JSON.stringify(body.customFields || []),
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("PUT /api/custom-reports error:", err);
    return NextResponse.json({ error: "テンプレートの更新に失敗しました" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "IDが必要です" }, { status: 400 });
    await (prisma as any).customReportTemplate.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/custom-reports error:", err);
    return NextResponse.json({ error: "テンプレートの削除に失敗しました" }, { status: 500 });
  }
}
