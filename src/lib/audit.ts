import { prisma } from "@/lib/prisma";

export async function recordAuditLog(params: {
  actorId: string;
  actorName: string;
  actorEmail: string;
  action: string;
  targetKey: string;
  summary: string;
  detail?: unknown;
}) {
  try {
    await (prisma as any).auditLog.create({
      data: {
        actorId: params.actorId || "unknown",
        actorName: params.actorName || params.actorEmail || "管理者",
        actorEmail: params.actorEmail || "",
        action: params.action,
        targetKey: params.targetKey,
        summary: String(params.summary || "").slice(0, 300),
        detailJson: JSON.stringify(params.detail ?? {}).slice(0, 4000),
      },
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}
