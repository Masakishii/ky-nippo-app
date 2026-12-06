import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { webhookUrl, content } = await req.json();
    if (!webhookUrl || !String(webhookUrl).startsWith("https://discord.com/api/webhooks/")) {
      return NextResponse.json(
        { error: "有効なDiscord Webhook URLを設定してください" },
        { status: 400 }
      );
    }
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: "Discordへの送信に失敗しました" },
        { status: 502 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "送信処理中にエラーが発生しました" }, { status: 500 });
  }
}
