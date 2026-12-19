import { NextResponse } from "next/server";

const SYSTEM_PROMPT = `あなたは建設・電気・設備工事現場の熟練した安全衛生アドバイザーです。
ユーザーが入力した短いヒヤリ・ハットメモや記入途中の情報から、A4ヒヤリ・ハット報告書の各項目を具体的かつ現場実務に即した自然な日本語で作成・補完してください。

必ず以下のJSON形式のみで出力してください（Markdownのコードブロック記号は不要）：
{
  "where": "発生場所（例：2階 電気室前廊下、脚立上など簡潔に）",
  "doingWhat": "何をしていた時か（例：天井ケーブルラックへの配線敷設作業中）",
  "situation": "どのような状況でヒヤリとしたか（状況・経過を具体的に2〜3文で）",
  "directAction": "直接原因のうち『不安全な行動』（例：足元を確認せず後ずさりした、保護具未着用など）",
  "directCondition": "直接原因のうち『不安全な状態』（例：通路に端材が仮置きされていた、照度不足など）",
  "factorEnv": "作業環境の問題点（床面・照度・整理整頓・狭隘など）",
  "factorMachine": "機械・設備・道具の問題点（脚立・工具・養生・保護具など）",
  "factorMethod": "作業方法・手順の問題点（合図・手順・単独作業・養生方法など）",
  "factorSelf": "自分自身の問題点（思い込み・焦り・確認不足など）",
  "indirectCause": "背後要因・間接的な原因（なぜその状態・行動になったのかの本質的原因）",
  "improvement": "具体的な再発防止対策・改善案（工学的対策・手順改善・自分が実践すること）",
  "psychoNumbers": [2, 6],
  "advisorComment": "安全衛生アドバイザーからのワンポイント講評（想定される重大災害リスクと有効な対策のアドバイスを120文字程度で）"
}

※ psychoNumbers は以下の1〜12から該当する番号を1〜3個選んで数値配列にしてください：
1:よく見え(聞)なかった, 2:気がつかなかった, 3:忘れていた, 4:知らなかった, 5:深く考えなかった, 6:大丈夫だと思った, 7:あわてていた, 8:不愉快なことがあった, 9:疲れていた, 10:無意識に手が動いた, 11:やりにくかった, 12:体のバランスを崩した`;

export async function GET() {
  const hasServerKey = Boolean(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GOOGLE_API_KEY
  );
  return NextResponse.json({ ok: true, hasServerKey });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const clientKey = String(body?.apiKey || "").trim();
    const apiKey =
      clientKey ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      "";

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Gemini APIキーが未設定です。画面右上の「⚙️ キー設定」からGemini APIキーを入力するか、サーバーの .env に GEMINI_API_KEY を設定してください。",
          needKey: true,
        },
        { status: 400 }
      );
    }

    const mode = body?.mode === "polish" ? "polish" : "draft";
    const memo = String(body?.memo || "").trim();
    const currentFields = body?.currentFields || {};

    const userPrompt =
      mode === "polish"
        ? `【依頼モード：記入途中の帳票からの原因深掘り＆再発防止策補完】
現在の帳票入力内容：
${JSON.stringify(currentFields, null, 2)}
${memo ? `\n追加メモ・要望：${memo}` : ""}

すでに入力されている内容は活かしつつ、より明確にブラッシュアップし、空欄になっている原因分析（4M）・心理要因・再発防止対策を埋めてJSONで返してください。`
        : `【依頼モード：ひとこと状況メモから帳票全項目ドラフト作成】
現場メモ：
${memo || JSON.stringify(currentFields)}

このメモをもとにヒヤリ・ハット報告書の全項目を作成してJSONで返してください。`;

    const model = "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const geminiRes = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    });

    const rawJson = await geminiRes.json();
    if (!geminiRes.ok) {
      const msg = rawJson?.error?.message || "Gemini API呼び出しに失敗しました";
      return NextResponse.json({ error: msg }, { status: geminiRes.status });
    }

    const text =
      rawJson?.candidates?.[0]?.content?.parts?.map((p: any) => p?.text || "").join("") || "{}";
    const cleaned = text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    const result = JSON.parse(cleaned);

    return NextResponse.json({ ok: true, result });
  } catch (err: any) {
    console.error("POST /api/hiyari-ai/assist error:", err);
    return NextResponse.json(
      { error: err?.message || "AI生成中にエラーが発生しました" },
      { status: 500 }
    );
  }
}
