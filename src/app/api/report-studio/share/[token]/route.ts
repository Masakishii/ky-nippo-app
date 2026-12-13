import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const ARCHIVE_KEY = "ky_nippo_report_archives_v1";

async function readArchives(): Promise<any[]> {
  try {
    const row = await (prisma as any).adminSetting?.findUnique?.({
      where: { key: ARCHIVE_KEY },
    });
    const __rawVal = row?.valueJson ?? row?.value;
    if (__rawVal) {
      const parsed = typeof __rawVal === "string" ? JSON.parse(__rawVal) : __rawVal;
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

async function writeArchives(list: any[]): Promise<void> {
  const payload = JSON.stringify(list);
  if ((prisma as any).adminSetting?.upsert) {
    await (prisma as any).adminSetting.upsert({
      where: { key: ARCHIVE_KEY },
      update: { valueJson: payload },
      create: { key: ARCHIVE_KEY, valueJson: payload },
    });
  }
}

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const { searchParams } = new URL(req.url);
  const pwd = searchParams.get("pwd") || "";

  const list = await readArchives();
  const target = list.find((a) => a.shareToken === token);
  if (!target) {
    return NextResponse.json({ error: "共有リンクが見つからないか無効です" }, { status: 404 });
  }

  if (target.shareExpiresAt && new Date(target.shareExpiresAt).getTime() < Date.now()) {
    return NextResponse.json({ error: "共有リンクの有効期限が切れています" }, { status: 410 });
  }

  if (target.sharePassword && target.sharePassword !== pwd) {
    return NextResponse.json({ requirePassword: true }, { status: 401 });
  }

  // 既読トラッキング更新
  const nowIso = new Date().toISOString();
  const next = list.map((a) =>
    a.id === target.id
      ? {
          ...a,
          viewedAt: a.viewedAt || nowIso,
          lastViewedAt: nowIso,
          viewCount: Number(a.viewCount || 0) + 1,
        }
      : a
  );
  await writeArchives(next);

  const safeDoc = { ...target };
  delete safeDoc.sharePassword;
  return NextResponse.json({ document: safeDoc });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const body = await req.json().catch(() => ({}));
  const pwd = String(body.password || "");

  const list = await readArchives();
  const target = list.find((a) => a.shareToken === token);
  if (!target) {
    return NextResponse.json({ error: "共有リンクが見つかりません" }, { status: 404 });
  }
  if (target.sharePassword && target.sharePassword !== pwd) {
    return NextResponse.json({ error: "パスワードが一致しません" }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  let updatedDoc: any = null;
  const next = list.map((a) => {
    if (a.id !== target.id) return a;
    updatedDoc = {
      ...a,
      status: "approved",
      approvedAt: nowIso,
      approvedSigner: String(body.signerName || "元請確認者"),
      approvedSignatureUrl: String(body.signatureDataUrl || ""),
      approvedComment: String(body.comment || ""),
    };
    return updatedDoc;
  });

  await writeArchives(next);
  return NextResponse.json({ ok: true, document: updatedDoc });
}
