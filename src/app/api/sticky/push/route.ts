import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const DB_KEY = 'ky_nippo_sticky_boards_v1';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const kouban = String(body.kouban_no || body.site_key || '').trim();
    const rawBoard = String(body.boardId || '').trim();
    const targetBoardId =
      rawBoard === 'PRIVATE' || kouban === 'PRIVATE'
        ? 'workspace_sticky_PRIVATE'
        : kouban
        ? `workspace_sticky_${kouban}`
        : 'workspace_sticky_all';

    let boards: Record<string, any> = {};
    try {
      const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: DB_KEY } });
      if (row?.value) boards = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
    } catch {}

    const now = new Date().toISOString();
    const colorMap: Record<string, string> = {
      ledger: 'mint',
      fieldnote: 'sky',
      logmemo: 'lemon',
      kouban: 'sunset',
    };
    const newNote = {
      id: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      shape: body.priority === 'urgent' ? 'pinned' : 'classic',
      colorId: colorMap[String(body.source_app || '')] || 'lemon',
      title: String(body.title || '現場起票メモ').slice(0, 60),
      content: String(body.body || ''),
      textStyle: { color: '#1e293b', fontSize: 'base', bold: false, underline: false, strike: false, highlight: false },
      dateMode: 'date_only',
      dateValue: now.slice(0, 10),
      projectCode: kouban && kouban !== 'PRIVATE' ? kouban : '',
      mascotId: 'black_cat',
      secretComment: body.media_url ? `添付画像URL: ${body.media_url}` : `起票元: ${body.source_app || 'app'}`,
      secretTodos: [],
      x: 40 + (Math.floor(Math.random() * 6) * 45),
      y: 60 + (Math.floor(Math.random() * 5) * 40),
      rotate: 0,
      updatedAt: now,
    };

    for (const bId of Array.from(new Set([targetBoardId, 'workspace_sticky_all']))) {
      const cur = boards[bId] || { boardId: bId, boardName: '現場付箋ボード', projects: [], categories: [], notes: [] };
      const notes = Array.isArray(cur.notes) ? cur.notes : [];
      boards[bId] = { ...cur, notes: [newNote, ...notes], updatedAt: now };
    }

    await (prisma as any).adminSetting?.upsert?.({
      where: { key: DB_KEY },
      update: { value: JSON.stringify(boards) },
      create: { key: DB_KEY, value: payloadValue(boards) },
    });

    return NextResponse.json({ ok: true, boardId: targetBoardId, noteId: newNote.id });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}

function payloadValue(obj: unknown): string {
  return JSON.stringify(obj);
}
