import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";
import { syncToExternalStorage } from "@/lib/externalStorage";

const BASE_KEY = "ky_nippo_sticky_boards_v1";

function isPrivateBoard(boardId: string): boolean {
  const b = boardId.toUpperCase();
  return b === "PRIVATE" || b.includes("_PRIVATE");
}

async function readBoards(dbKey: string): Promise<Record<string, any>> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: dbKey } });
    const __rawVal = row?.valueJson ?? row?.value;
    if (__rawVal) {
      const parsed = typeof __rawVal === "string" ? JSON.parse(__rawVal) : __rawVal;
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {}
  return {};
}

async function writeBoards(dbKey: string, boards: Record<string, any>): Promise<void> {
  const payload = JSON.stringify(boards);
  await (prisma as any).adminSetting?.upsert?.({
    where: { key: dbKey },
    update: { valueJson: payload },
    create: { key: dbKey, valueJson: payload },
  });
}

export async function GET(req: NextRequest) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  const boardId = req.nextUrl.searchParams.get("boardId") || "workspace_sticky_all";
  const dbKey = getScopedDbKey(BASE_KEY, ctx, isPrivateBoard(boardId));
  const boards = await readBoards(dbKey);

  return NextResponse.json({
    ok: true,
    data: boards[boardId] || null,
    scopeKey: ctx.scopeKey,
    source: "prisma",
  });
}

export async function POST(req: NextRequest) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  try {
    const body = await req.json();
    const boardId: string = body.boardId || "workspace_sticky_all";
    const dbKey = getScopedDbKey(BASE_KEY, ctx, isPrivateBoard(boardId));
    const now = new Date().toISOString();
    const boards = await readBoards(dbKey);
    boards[boardId] = { ...body, boardId, updatedAt: now };
    await writeBoards(dbKey, boards);
    void syncToExternalStorage({
      scopeKey: isPrivateBoard(boardId) ? ctx.personalScopeKey : ctx.scopeKey,
      relativePath: "付箋ボード/boards.json",
      content: JSON.stringify(boards, null, 2),
      contentType: "application/json; charset=utf-8",
    });
    return NextResponse.json({ ok: true, data: boards[boardId], updatedAt: now, persisted: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
