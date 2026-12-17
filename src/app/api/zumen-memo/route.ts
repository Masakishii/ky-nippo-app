import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data", "genba-memo-v2");

function sanitizeKouban(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "default";
}

export async function GET(req: NextRequest) {
  try {
    const koubanNo = req.nextUrl.searchParams.get("koubanNo") || "K-2026-0418";
    const safeName = sanitizeKouban(koubanNo);
    const filePath = path.join(DATA_DIR, `${safeName}.json`);

    try {
      const content = await fs.readFile(filePath, "utf8");
      const project = JSON.parse(content);
      return NextResponse.json({ ok: true, project });
    } catch {
      return NextResponse.json({ ok: true, project: null });
    }
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load genba memo" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const koubanNo = String(body?.koubanNo || body?.project?.koubanNo || "K-2026-0418");
    const project = body?.project;

    if (!project || typeof project !== "object") {
      return NextResponse.json({ ok: false, error: "Invalid project payload" }, { status: 400 });
    }

    await fs.mkdir(DATA_DIR, { recursive: true });
    const safeName = sanitizeKouban(koubanNo);
    const filePath = path.join(DATA_DIR, `${safeName}.json`);

    const saved = {
      ...project,
      koubanNo,
      updatedAt: new Date().toISOString(),
    };

    await fs.writeFile(filePath, JSON.stringify(saved, null, 2), "utf8");
    return NextResponse.json({ ok: true, koubanNo, updatedAt: saved.updatedAt });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save genba memo" },
      { status: 500 }
    );
  }
}
