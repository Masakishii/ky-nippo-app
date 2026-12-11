import { NextRequest, NextResponse } from 'next/server';

const TODOIST_API_BASE = 'https://api.todoist.com/api/v1/tasks';

function getTodoistConfig(request: NextRequest) {
  const token = (request.headers.get('X-Todoist-Token') || process.env.TODOIST_API_TOKEN || '').trim();
  const apiUrl = (request.headers.get('X-Sync-Url') || process.env.GENBA_SYNC_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const siteKey = (request.headers.get('X-Site-Key') || process.env.GENBA_SITE_KEY || 'private_main_2026').trim();
  return { token, apiUrl, siteKey };
}

export async function GET(request: NextRequest) {
  const { token, apiUrl, siteKey } = getTodoistConfig(request);

  try {
    if (token) {
      const res = await fetch(TODOIST_API_BASE, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        const errText = await res.text();
        return NextResponse.json(
          { error: `Todoist API エラー [${res.status}]: ${errText}` },
          { status: res.status }
        );
      }
      const tasks = await res.json();
      return NextResponse.json(tasks);
    }

    if (!apiUrl) {
      return NextResponse.json(
        { error: '右上の「⚙️ API・ID設定」から Todoist API トークンを入力してください。' },
        { status: 400 }
      );
    }

    const fallbackRes = await fetch(`${apiUrl}/api/todoist`, {
      headers: { 'X-Site-Key': siteKey },
      cache: 'no-store',
    });
    const fallbackData = await fallbackRes.json().catch(() => ({}));
    if (!fallbackRes.ok) {
      return NextResponse.json(
        { error: '右上の「⚙️ API・ID設定」から Todoist API トークンを入力してください。' },
        { status: 400 }
      );
    }
    return NextResponse.json(fallbackData);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '通信エラー';
    return NextResponse.json({ error: `通信エラー: ${message}` }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const { token, apiUrl, siteKey } = getTodoistConfig(request);

  try {
    const body = await request.json();
    const rawIds = Array.isArray(body.taskIds) ? body.taskIds : Array.isArray(body.ids) ? body.ids : [];
    const taskIds: string[] = rawIds.map((id: unknown) => String(id));
    const action: 'close' | 'delete' = body.action === 'delete' ? 'delete' : 'close';

    if (taskIds.length === 0) {
      return NextResponse.json({ error: 'taskIds が指定されていません' }, { status: 400 });
    }

    if (token) {
      const results = await Promise.allSettled(
        taskIds.map(async (id: string) => {
          const url =
            action === 'delete'
              ? `${TODOIST_API_BASE}/${encodeURIComponent(id)}`
              : `${TODOIST_API_BASE}/${encodeURIComponent(id)}/close`;
          const method = action === 'delete' ? 'DELETE' : 'POST';

          const res = await fetch(url, {
            method,
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) throw new Error(`Failed to ${action} task ${id}`);
          return id;
        })
      );

      const successCount = results.filter((r) => r.status === 'fulfilled').length;
      return NextResponse.json({ success: true, processed: successCount });
    }

    if (!apiUrl) {
      return NextResponse.json(
        { error: '右上の「⚙️ API・ID設定」から Todoist API トークンを入力してください。' },
        { status: 400 }
      );
    }

    const fallbackRes = await fetch(`${apiUrl}/api/todoist`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Site-Key': siteKey,
      },
      body: JSON.stringify({ taskIds, ids: taskIds, action }),
    });
    const fallbackData = await fallbackRes.json().catch(() => ({}));
    return NextResponse.json(fallbackData, { status: fallbackRes.status });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '更新エラー';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}