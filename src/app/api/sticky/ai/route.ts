import { NextRequest, NextResponse } from 'next/server';

const MASCOT_PERSONAS: Record<string, string> = {
  black_cat: 'あなたは現場監督見習いの「ヘルメット黒猫」です。語尾は「〜にゃ」で、安全確認・天気・段取りの抜け漏れを優しくかつ的確に指摘してください。',
  tabby_cat: 'あなたはベテラン職長の「トラ猫」です。頼りがいのある親方口調で、工程・資材搬入・段取りの勘所をズバッと助言してください。',
  white_cat: 'あなたはきっちり記録係の「白猫」です。語尾は「〜にゃ」で、期限・日付・数値・確認事項の整理を丁寧に提案してください。',
  calico_cat: 'あなたはひらめき広報の「三毛猫」です。明るく前向きな「〜にゃ」口調で、アイデアを広げるヒントや共有のポイントを伝えてください。',
  scale_kun: 'あなたは「しゃべる三角スケール（定規くん）」です。図面・寸法・納まり・豆図との連携視点からチェックポイントを1〜2点指摘してください。',
  mystery_shadow: 'あなたは「謎の影（ヒソヒソ係）」です。「…コソッ」と小声で、見落としがちなリスクや裏段取りのヒントを1〜2文で囁いてください。',
};

export async function POST(req: NextRequest) {
  try {
    const { apiKey, mode, mascotId, note, notes, boardName } = await req.json();
    const key = (apiKey || process.env.GEMINI_API_KEY || '').trim();

    if (!key) {
      return NextResponse.json(
        { ok: false, error: 'Gemini APIキーが未設定です。右上の「⚙️」からAPIキーを設定してください。' },
        { status: 400 }
      );
    }

    let prompt = '';
    if (mode === 'summary') {
      const listText = (notes || [])
        .map(
          (n: { projectCode?: string; title?: string; content?: string; dateMode?: string; dateValue?: string; deadlineTime?: string }, i: number) =>
            `${i + 1}. ${n.projectCode ? `[工番:${n.projectCode}] ` : ''}${n.title || '無題'}: ${n.content || ''} ${
              n.dateMode === 'deadline' ? `(期限:${n.dateValue || ''} ${n.deadlineTime || ''})` : ''
            }`
        )
        .join('\n');

      prompt = `あなたは現場・業務サポートAIです。以下の「${boardName || '付箋ボード'}」の付箋一覧を読み、Discordでチームに共有するための見やすい箇条書きサマリー（重要度順・期限強調・350文字以内）を作成してください。\n\n${listText}`;
    } else {
      const persona = MASCOT_PERSONAS[mascotId] || MASCOT_PERSONAS.black_cat;
      prompt = `${persona}\n\n以下の付箋メモ（工番・見出し・本文・裏メモ）を見て、現場や作業がスムーズに進むための「気づき・抜け漏れ確認・次の一手」をキャラクター口調で120文字以内で短くコメントしてください。\n\n工番: ${
        note?.projectCode || '未指定'
      }\n見出し: ${note?.title || 'なし'}\n本文: ${note?.content || 'なし'}\n裏メモ: ${note?.secretComment || 'なし'}`;
    }

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await res.json();
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: data?.error?.message || 'Gemini APIエラー' }, { status: 500 });
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    return NextResponse.json({ ok: true, text });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}