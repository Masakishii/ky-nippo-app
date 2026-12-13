import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, getScopedDbKey } from "@/lib/access";
import { syncToExternalStorage } from "@/lib/externalStorage";

const BASE_KEY = "ky_nippo_sticky_boards_v1";

export async function POST(req: NextRequest) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const { ctx } = guard;

  try {
    const body = await req.json();
    const kouban = String(body.kouban_no || body.site_key || "").trim();
    const rawBoard = String(body.boardId || "").trim();
    const isPriv =
      rawBoard.toUpperCase() === "PRIVATE" ||
      kouban.toUpperCase() === "PRIVATE" ||
      kouban.toLowerCase().startsWith("private_");

    const targetBoardId = isPriv
      ? "workspace_sticky_PRIVATE"
      : kouban
      ? `workspace_sticky_${kouban}`
      : "workspace_sticky_all";

    const dbKey = getScopedDbKey(BASE_KEY, ctx, isPriv);

    let boards: Record<string, any> = {};
    try {
      const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: dbKey } });
      const __rawVal = row?.valueJson ?? row?.value;
      if (__rawVal) boards = typeof __rawVal === "string" ? JSON.parse(__rawVal) : __rawVal;
    } catch {}

    const now = new Date().toISOString();
    const colorMap: Record<string, string> = {
      ledger: "mint",
      fieldnote: "sky",
      logmemo: "lemon",
      kouban: "sunset",
    };
    const newNote = {
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      shape: body.priority === "urgent" ? "pinned" : "classic",
      colorId: colorMap[String(body.source_app || "")] || "lemon",
      title: String(body.title || "現場起票メモ").slice(0, 60),
      content: String(body.body || ""),
      textStyle: { color: "#1e293b", fontSize: "base", bold: false, underline: false, strike: false, highlight: false },
      dateMode: "date_only",
      dateValue: now.slice(0, 10),
      projectCode: kouban && !isPriv ? kouban : "",
      mascotId: "black_cat",
      secretComment: body.media_url ? `添付画像URL: ${body.media_url}` : `起票元: ${body.source_app || "app"} (${ctx.name || ctx.email})`,
      secretTodos: [],
      x: 40 + Math.floor(Math.random() * 6) * 45,
      y: 60 + Math.floor(Math.random() * 5) * 40,
      rotate: 0,
      updatedAt: now,
    };

    const targetIds = isPriv
      ? [targetBoardId]
      : Array.from(new Set([targetBoardId, "workspace_sticky_all"]));

    for (const bId of targetIds) {
      const cur = boards[bId] || { boardId: bId, boardName: "現場付箋ボード", projects: [], categories: [], notes: [] };
      const notes = Array.isArray(cur.notes) ? cur.notes : [];
      boards[bId] = { ...cur, notes: [newNote, ...notes], updatedAt: now };
    }

    await (prisma as any).adminSetting?.upsert?.({
      where: { key: dbKey },
      update: { valueJson: JSON.stringify(boards) },
      create: { key: dbKey, valueJson: JSON.stringify(boards) },
    });
    void syncToExternalStorage({
      scopeKey: isPriv ? ctx.personalScopeKey : ctx.scopeKey,
      relativePath: "付箋ボード/boards.json",
      content: JSON.stringify(boards, null, 2),
      contentType: "application/json; charset=utf-8",
    });

    return NextResponse.json({ ok: true, boardId: targetBoardId, noteId: newNote.id });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
