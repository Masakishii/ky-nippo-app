export interface StickyPushPayload {
  apiBase?: string;
  siteKey?: string;
  koubanNo?: string;
  spaceCategory?: string;
  title?: string;
  content: string;
  imageUrl?: string;
  noteId?: string;
  isUrgent?: boolean;
}

export async function pushLogMemoToSticky(params: StickyPushPayload) {
  const baseUrl = (params.apiBase || 'https://genba-sync.thanksadd.workers.dev').replace(/\/+$/, '');
  const isPrivate =
    params.spaceCategory === 'private' ||
    (params.siteKey || '').toUpperCase() === 'PRIVATE';

  const resolvedSiteKey = isPrivate ? 'PRIVATE' : (params.siteKey || '').trim();
  const resolvedKouban = isPrivate
    ? 'PRIVATE'
    : (params.koubanNo || resolvedSiteKey || '').trim();

  const lines = (params.content || '').trim().split(/\r?\n/);
  const autoTitle =
    (params.title || '').trim() ||
    (lines[0] ? lines[0].slice(0, 28) : 'LogMemo 現場メモ');

  const res = await fetch(`${baseUrl}/api/sticky/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(resolvedSiteKey ? { 'X-Site-Key': resolvedSiteKey } : {}),
    },
    body: JSON.stringify({
      site_key: resolvedSiteKey,
      kouban_no: resolvedKouban,
      boardId: isPrivate ? 'PRIVATE' : undefined,
      source_app: 'logmemo',
      title: autoTitle,
      body: params.content,
      media_url: params.imageUrl || '',
      ref_id: params.noteId || '',
      priority: params.isUrgent ? 'urgent' : 'normal',
    }),
  });

  if (!res.ok) {
    throw new Error(`付箋ボード送信失敗 (${res.status})`);
  }
  return await res.json();
}