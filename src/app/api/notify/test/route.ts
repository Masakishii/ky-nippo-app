import { NextResponse } from "next/server";
import { requireManager } from "@/lib/access";
import { sendExternalNotification } from "@/lib/notify";

export async function POST() {
  const guard = await requireManager();
  if (guard.error) return guard.error;

  const res = await sendExternalNotification({
    event: "test",
    title: "KY日報システム テスト通知",
    body: `管理者（${guard.ctx.name || guard.ctx.email}）からの外部通知テストです。`,
    forceTest: true,
  });

  return NextResponse.json(res);
}
