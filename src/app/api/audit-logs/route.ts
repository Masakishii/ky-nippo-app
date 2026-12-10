import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/access";

export async function GET() {
  const guard = await requireManager();
  if (guard.error) return guard.error;

  try {
    const logs = await (prisma as any).auditLog.findMany({
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    });
    return NextResponse.json({ logs });
  } catch (err) {
    console.error("GET /api/audit-logs error:", err);
    return NextResponse.json({ error: "監査ログの取得に失敗しました" }, { status: 500 });
  }
}
