import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/access";
import { decryptJson } from "@/lib/crypto";
import { normalizeScopeKey, testExternalStorage } from "@/lib/externalStorage";

export async function POST(req: NextRequest) {
  const auth = await requireAuth();
  if (auth instanceof NextResponse) return auth;
  const ctx = "ctx" in (auth as any) ? (auth as any).ctx : auth;

  try {
    const body = await req.json();
    const usePersonal = body.scope === "personal";
    const scopeKey = normalizeScopeKey(usePersonal ? ctx.personalScopeKey : ctx.scopeKey);
    const provider = String(body.provider || "");
    let remotePath = String(body.remotePath || "KY-Nippo");
    let creds = (body.credentials && typeof body.credentials === "object")
      ? (body.credentials as Record<string, string>)
      : null;

    if (!creds || Object.keys(creds).length === 0) {
      const saved = await prisma.storageSyncConfig.findUnique({
        where: { scopeKey_provider: { scopeKey, provider } },
      });
      if (!saved) {
        return NextResponse.json({ ok: false, error: "保存済みの設定が見つかりません" }, { status: 404 });
      }
      creds = decryptJson<Record<string, string>>(saved.credentialsEnc);
      remotePath = saved.remotePath;
    }

    await testExternalStorage(provider, remotePath, creds);

    await prisma.storageSyncConfig.updateMany({
      where: { scopeKey, provider },
      data: { lastSyncAt: new Date(), lastStatus: "OK: 接続テスト成功" },
    });

    return NextResponse.json({ ok: true, message: `${provider} への接続とテストファイル作成に成功しました` });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: String(e?.message || "接続テストに失敗しました") },
      { status: 400 }
    );
  }
}
