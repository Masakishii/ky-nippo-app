import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const webhooks: string[] = Array.isArray(body?.webhooks) ? body.webhooks : [];
    const content: string = String(body?.content || "");
    const pngDataUrl: string = String(body?.pngDataUrl || "");
    const fileName: string = String(body?.fileName || "zumen_memo.png");

    const validUrls = webhooks
      .map((u) => String(u || "").trim())
      .filter((u) => /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(u));

    if (validUrls.length === 0) {
      return NextResponse.json({ ok: false, error: "有効なDiscord Webhook URLが選択されていません" }, { status: 400 });
    }

    let pngBuffer: Buffer | null = null;
    if (pngDataUrl.startsWith("data:image/")) {
      const base64 = pngDataUrl.split(",")[1] || "";
      pngBuffer = Buffer.from(base64, "base64");
    }

    const results = await Promise.all(
      validUrls.map(async (url) => {
        const form = new FormData();
        form.append("payload_json", JSON.stringify({ content: content.slice(0, 1900) }));
        if (pngBuffer) {
          const blob = new Blob([new Uint8Array(pngBuffer)], { type: "image/png" });
          form.append("files[0]", blob, fileName);
        }
        const res = await fetch(url, { method: "POST", body: form });
        return { ok: res.ok, status: res.status };
      })
    );

    const successCount = results.filter((r) => r.ok).length;
    return NextResponse.json({
      ok: successCount > 0,
      sent: successCount,
      total: validUrls.length,
      error: successCount === 0 ? "Discordへの送信に失敗しました" : undefined,
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || "送信エラー" }, { status: 500 });
  }
}
