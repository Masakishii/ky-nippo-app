import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAccessContext } from "@/lib/access";

export async function POST(req: Request) {
  const ctx = await getAccessContext();
  if (!ctx || (!ctx.isManager && !ctx.isOrgRepresentative && ctx.accountType !== "personal")) {
    return NextResponse.json({ ok: false, error: "管理者権限が必要です" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const defaultWebhook = String(body.defaultWebhook || "").trim();
  if (defaultWebhook && !defaultWebhook.startsWith("https://")) {
    return NextResponse.json({ ok: false, error: "https:// から始まるWebhook URLを入力してください" }, { status: 400 });
  }

  await (prisma as any).chatOrgSetting.upsert({
    where: { scopeKey: ctx.scopeKey },
    create: { scopeKey: ctx.scopeKey, defaultWebhook },
    update: { defaultWebhook },
  });

  return NextResponse.json({ ok: true, defaultWebhook });
}
