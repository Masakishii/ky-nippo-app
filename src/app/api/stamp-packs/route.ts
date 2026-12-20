// @ts-nocheck
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const core = require("@/lib/stampPackCore");
  const { searchParams } = new URL(req.url);
  const downloadId = searchParams.get("download");
  if (downloadId) {
    const p = path.join(core.INSTALLED_DIR, `${path.basename(downloadId)}.json`);
    if (!fs.existsSync(p)) return NextResponse.json({ error: "Pack not found" }, { status: 404 });
    return new NextResponse(fs.readFileSync(p, "utf8"), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${path.basename(downloadId)}.json"`,
      },
    });
  }
  const status = core.syncAllStampPacks();
  return NextResponse.json(status);
}

export async function POST(req: Request) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const core = require("@/lib/stampPackCore");
    const body = await req.json();
    const action = body.action || "sync";

    if (action === "sync") {
      return NextResponse.json(core.syncAllStampPacks());
    }

    // 大容量パック対応：チャンク分割でのアイテム追加・マージ保存
    if (action === "upsert_pack_chunk") {
      const packId = String(body.packId || `pack_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_");
      const existingPath = path.join(core.INSTALLED_DIR, `${packId}.json`);
      let base =
        !body.reset && fs.existsSync(existingPath)
          ? JSON.parse(fs.readFileSync(existingPath, "utf8"))
          : {
              packId,
              packName: body.packName || packId,
              enabled: true,
              stripText: Boolean(body.stripText),
              categories: [],
              items: [],
            };

      if (body.packName) base.packName = body.packName;
      if (Array.isArray(body.categories)) {
        const cMap = new Map((base.categories || []).map((c: any) => [String(c.id), c]));
        body.categories.forEach((c: any) => {
          if (c && c.id) cMap.set(String(c.id), c);
        });
        base.categories = Array.from(cMap.values());
      }

      const incoming = core.normalizePackObject(
        {
          packId,
          packName: base.packName,
          stripText: Boolean(body.stripText),
          categories: base.categories,
          items: body.items || [],
        },
        packId
      );

      const itemMap = new Map((base.items || []).map((it: any) => [it.id, it]));
      incoming.items.forEach((it: any) => itemMap.set(it.id, it));
      base.items = Array.from(itemMap.values());

      const catMap = new Map((base.categories || []).map((c: any) => [String(c.id), c]));
      incoming.categories.forEach((c: any) => catMap.set(String(c.id), c));
      base.categories = Array.from(catMap.values());
      base.updatedAt = new Date().toISOString();

      fs.writeFileSync(existingPath, JSON.stringify(base, null, 2), "utf8");

      if (body.finalize !== false) {
        return NextResponse.json(core.syncAllStampPacks());
      }
      return NextResponse.json({ ok: true, packId, partialCount: base.items.length });
    }

    if (action === "toggle_pack" && body.packId) {
      const p = path.join(core.INSTALLED_DIR, `${path.basename(body.packId)}.json`);
      if (fs.existsSync(p)) {
        const data = JSON.parse(fs.readFileSync(p, "utf8"));
        data.enabled = Boolean(body.enabled);
        fs.writeFileSync(p, JSON.stringify(data, null, 2), "utf8");
      }
      return NextResponse.json(core.syncAllStampPacks());
    }

    if (action === "delete_pack" && body.packId) {
      const p = path.join(core.INSTALLED_DIR, `${path.basename(body.packId)}.json`);
      if (fs.existsSync(p)) fs.unlinkSync(p);
      return NextResponse.json(core.syncAllStampPacks());
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("POST /api/stamp-packs error:", err);
    return NextResponse.json({ error: err?.message || "処理中にエラーが発生しました" }, { status: 500 });
  }
}
