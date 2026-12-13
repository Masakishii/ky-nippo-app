import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/access";
import { syncToExternalStorage } from "@/lib/externalStorage";
import crypto from "crypto";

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

export async function GET() {
  const guard = await requireAuth();
  if (guard.error) return guard.error;
  const list = await readArchives();
  return NextResponse.json({ archives: list });
}

export async function POST(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const list = await readArchives();

    if (body.action === "issue") {
      const ym = String(body.reportMonth || new Date().toISOString().slice(0, 7)).replace("-", "");
      const prefix = `INV-${ym}-`;
      const sameMonthCount = list.filter((a) => String(a.docNo || "").startsWith(prefix)).length;
      const autoDocNo =
        body.docNo && String(body.docNo).trim()
          ? String(body.docNo).trim()
          : `${prefix}${String(sameMonthCount + 1).padStart(3, "0")}`;

      const prevVersions = list.filter((a) => a.docNo === autoDocNo);
      const version = prevVersions.length + 1;
      const shareToken = crypto.randomBytes(18).toString("hex");

      const record = {
        id: "arc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        docNo: autoDocNo,
        version,
        status: body.status || "issued", // draft | pending | issued | approved | paid
        issuedAt: new Date().toISOString(),
        issuedBy: guard.ctx?.name || guard.ctx?.email || "管理者",
        recipientName: String(body.recipientName || "取引先未指定"),
        docTitle: String(body.docTitle || "作業検収書 兼 ご請求明細書"),
        dateStart: String(body.dateStart || ""),
        dateEnd: String(body.dateEnd || ""),
        grandTotal: Number(body.grandTotal || 0),
        subtotal: Number(body.subtotal || 0),
        taxTotal: Number(body.taxTotal || 0),
        deductionTotal: Number(body.deductionTotal || 0),
        shareToken,
        sharePassword: String(body.sharePassword || ""),
        shareExpiresAt:
          body.shareExpiresAt ||
          new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        viewedAt: null,
        viewCount: 0,
        approvedAt: null,
        approvedSigner: "",
        approvedSignatureUrl: "",
         approvedComment: "",
        snapshot: body.snapshot || {},
      };

      const next = [record, ...list].slice(0, 500);
      await writeArchives(next);
    void syncToExternalStorage({
      scopeKey: guard.ctx.scopeKey,
      relativePath: "レポートスタジオ/archives.json",
      content: JSON.stringify(next, null, 2),
      contentType: "application/json; charset=utf-8",
    });
      return NextResponse.json({ ok: true, archive: record, archives: next });
    }

    if (body.action === "update_status") {
      const next = list.map((item) =>
        item.id === body.id
          ? {
              ...item,
              status: body.status || item.status,
              sharePassword:
                typeof body.sharePassword === "string" ? body.sharePassword : item.sharePassword,
            }
          : item
      );
      await writeArchives(next);
    void syncToExternalStorage({
      scopeKey: guard.ctx.scopeKey,
      relativePath: "レポートスタジオ/archives.json",
      content: JSON.stringify(next, null, 2),
      contentType: "application/json; charset=utf-8",
    });
      return NextResponse.json({ ok: true, archives: next });
    }

    if (body.action === "delete") {
      const next = list.filter((item) => item.id !== body.id);
      await writeArchives(next);
    void syncToExternalStorage({
      scopeKey: guard.ctx.scopeKey,
      relativePath: "レポートスタジオ/archives.json",
      content: JSON.stringify(next, null, 2),
      contentType: "application/json; charset=utf-8",
    });
      return NextResponse.json({ ok: true, archives: next });
    }

    return NextResponse.json({ error: "不明なアクションです" }, { status: 400 });
  } catch (err) {
    console.error("POST /api/report-studio/archives error:", err);
    return NextResponse.json({ error: "帳票アーカイブ保存に失敗しました" }, { status: 500 });
  }
}
