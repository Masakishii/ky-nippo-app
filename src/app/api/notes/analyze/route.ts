import { NextRequest, NextResponse } from 'next/server';
import { analyzeMemo } from '@/lib/logmemo/gemini';
import { sendAiAnalysisToDiscord } from '@/lib/logmemo/discord';

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  const discordWebhookUrl = (request.headers.get('X-Discord-Webhook') || '').trim();
  const todoistToken = (request.headers.get('X-Todoist-Token') || '').trim();
  const geminiApiKey = (request.headers.get('X-Gemini-Key') || '').trim();
  const externalWorkerUrl = (
    request.headers.get('X-Ai-Worker-Url') ||
    process.env.AI_WORKER_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  const rawBody = await request.json();

  // 将来VPS（X-Ai-Worker-Url / AI_WORKER_URL）が指定されている場合はVPS側へ処理を委譲
  if (externalWorkerUrl) {
    try {
      const targetEndpoint = externalWorkerUrl.endsWith('/analyze')
        ? externalWorkerUrl
        : `${externalWorkerUrl}/api/notes/analyze`;

      const forwardHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (discordWebhookUrl) forwardHeaders['X-Discord-Webhook'] = discordWebhookUrl;
      if (todoistToken) forwardHeaders['X-Todoist-Token'] = todoistToken;
      if (geminiApiKey) forwardHeaders['X-Gemini-Key'] = geminiApiKey;

      const vpsRes = await fetch(targetEndpoint, {
        method: 'POST',
        headers: forwardHeaders,
        body: JSON.stringify(rawBody),
      });

      const vpsData = await vpsRes.json().catch(() => ({
        ok: false,
        error: `VPS応答エラー (HTTP ${vpsRes.status})`,
      }));

      return NextResponse.json(
        {
          ...vpsData,
          executedOn: 'vps',
          totalMs: Date.now() - startTime,
        },
        { status: vpsRes.ok ? 200 : vpsRes.status }
      );
    } catch (err: unknown) {
      return NextResponse.json(
        {
          ok: false,
          executedOn: 'vps',
          error: `VPS接続失敗: ${err instanceof Error ? err.message : '通信エラー'}`,
          durationMs: Date.now() - startTime,
        },
        { status: 502 }
      );
    }
  }

  // デフォルト：Cloudflare Workers 上で実行
  if (!geminiApiKey && !process.env.GEMINI_API_KEY) {
    return NextResponse.json({
      ok: false,
      skipped: true,
      executedOn: 'cloudflare',
      error: 'Gemini APIキー未設定',
      durationMs: 0,
    });
  }

  try {
    const contentText = String(rawBody.content ?? '');
    const csvDataText = String(rawBody.csvData ?? '');
    const liteImages: string[] = Array.isArray(rawBody.liteImages)
      ? rawBody.liteImages.filter((x: unknown) => typeof x === 'string' && x.startsWith('data:'))
      : rawBody.image && String(rawBody.image).startsWith('data:')
        ? [String(rawBody.image)]
        : [];

    const aiContent = csvDataText
      ? `${contentText}\n\n【以下のCSV表データを読み取って集計・要約してください】\n${csvDataText}`
      : contentText;

    const analysis = await analyzeMemo(aiContent, liteImages, geminiApiKey);
    if (!analysis || analysis.errorDetail) {
      return NextResponse.json({
        ok: false,
        executedOn: 'cloudflare',
        error: analysis?.errorDetail || 'Gemini AI解析に失敗しました',
        durationMs: analysis?.durationMs ?? Date.now() - startTime,
      });
    }

    const notifyStart = Date.now();
    await sendAiAnalysisToDiscord(analysis, {
      customWebhookUrl: discordWebhookUrl,
      customTodoistToken: todoistToken,
    });
    const notifyMs = Date.now() - notifyStart;

    return NextResponse.json({
      ok: true,
      executedOn: 'cloudflare',
      mode: analysis.mode,
      category: analysis.category,
      usedModel: analysis.usedModel || 'gemini',
      todosCount: analysis.todos?.length || 0,
      aiMs: analysis.durationMs ?? 0,
      notifyMs,
      totalMs: Date.now() - startTime,
      analysis,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      {
        ok: false,
        executedOn: 'cloudflare',
        error: err instanceof Error ? err.message : 'AIスピンアウト処理エラー',
        durationMs: Date.now() - startTime,
      },
      { status: 500 }
    );
  }
}