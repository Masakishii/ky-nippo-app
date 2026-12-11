import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const DB_KEY = 'ky_nippo_sticky_boards_v1';

async function readAllStickyBoards(): Promise<Record<string, any>> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({ where: { key: DB_KEY } });
    if (row?.value) {
      const parsed = typeof row.value === 'string' ? JSON.parse(row.value) : row.value;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

async function writeAllStickyBoards(boards: Record<string, any>): Promise<void> {
  const payload = JSON.stringify(boards);
  await (prisma as any).adminSetting?.upsert?.({
    where: { key: DB_KEY },
    update: { value: payload },
    create: { key: DB_KEY, value: payload },
  });
}

export async function GET(req: NextRequest) {
  const boardId = req.nextUrl.searchParams.get('boardId') || 'workspace_sticky_all';
  const boards = await readAllStickyBoards();
  return NextResponse.json({
    ok: true,
    data: boards[boardId] || null,
    source: 'prisma',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const boardId: string = body.boardId || 'workspace_sticky_all';
    const now = new Date().toISOString();
    const boards = await readAllStickyBoards();
    boards[boardId] = { ...body, boardId, updatedAt: now };
    await writeAllStickyBoards(boards);
    return NextResponse.json({ ok: true, data: boards[boardId], updatedAt: now, persisted: true });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
