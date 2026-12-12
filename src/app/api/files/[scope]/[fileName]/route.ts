import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/access";
import fs from "fs/promises";
import path from "path";

const STORAGE_ROOT = process.env.STORAGE_ROOT || "/home/ubuntu/ky-nippo-storage";
const MEDIA_DIR = path.join(STORAGE_ROOT, "media");

const MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
};

function safePart(s: string): string {
  return String(s || "").replace(/[^a-zA-Z0-9._-]/g, "");
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ scope: string; fileName: string }> }
) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;
  const ctx = "ctx" in (auth as any) ? (auth as any).ctx : auth;

  const { scope, fileName } = await context.params;
  const cleanScope = safePart(scope);
  const cleanFile = safePart(fileName);

  // 本人または自組織のスコープ以外はアクセス拒否
  const allowedScopes = new Set(
    [ctx.scopeKey, ctx.personalScopeKey]
      .filter(Boolean)
      .map((s: string) => s.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64))
  );
  if (!allowedScopes.has(cleanScope)) {
    return NextResponse.json({ error: "アクセス権限がありません" }, { status: 403 });
  }

  const filePath = path.join(MEDIA_DIR, cleanScope, cleanFile);
  try {
    const data = await fs.readFile(filePath);
    const ext = cleanFile.split(".").pop()?.toLowerCase() || "";
    return new NextResponse(data, {
      headers: {
        "Content-Type": MIME_MAP[ext] || "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "ファイルが見つかりません" }, { status: 404 });
  }
}
