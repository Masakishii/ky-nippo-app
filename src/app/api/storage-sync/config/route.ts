import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/access";
import { encryptJson } from "@/lib/crypto";

const ALLOWED_PROVIDERS = new Set(["nextcloud", "sharepoint", "gdrive", "sftp", "smb"]);

function safeScope(s: string): string {
  return String(s || "item").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const ctx = "ctx" in (auth as any) ? (auth as any).ctx : auth;

  const usePersonal = req.nextUrl.searchParams.get("scope") === "personal";
  const scopeKey = safeScope(usePersonal ? ctx.personalScopeKey : ctx.scopeKey);

  const configs = await prisma.storageSyncConfig.findMany({
    where: { scopeKey },
    select: {
      id: true,
      provider: true,
      remotePath: true,
      isActive: true,
      lastSyncAt: true,
      lastStatus: true,
    },
  });

  return NextResponse.json({ ok: true, scopeKey, configs });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const ctx = "ctx" in (auth as any) ? (auth as any).ctx : auth;

  const body = await req.json();
  const usePersonal = body.scope === "personal";
  const scopeKey = safeScope(usePersonal ? ctx.personalScopeKey : ctx.scopeKey);
  const provider = String(body.provider || "");
  const remotePath = String(body.remotePath || "KY-Nippo").replace(/^\/+/, "");
  const credentials = body.credentials as Record<string, string>;

  if (!ALLOWED_PROVIDERS.has(provider) || !credentials || typeof credentials !== "object") {
    return NextResponse.json({ ok: false, error: "設定内容が不正です" }, { status: 400 });
  }

  const credentialsEnc = encryptJson(credentials);

  const saved = await prisma.storageSyncConfig.upsert({
    where: { scopeKey_provider: { scopeKey, provider } },
    update: { remotePath, credentialsEnc, isActive: body.isActive ?? true },
    create: { scopeKey, provider, remotePath, credentialsEnc, isActive: body.isActive ?? true },
    select: { id: true, provider: true, remotePath: true, isActive: true },
  });

  return NextResponse.json({ ok: true, config: saved });
}
