// @ts-nocheck
import { NextResponse } from "next/server";
import fs from "fs";

export const dynamic = "force-dynamic";

export async function GET() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const core = require("@/lib/stampPackCore");
  if (!fs.existsSync(core.DYNAMIC_BUNDLE_CACHE)) {
    core.syncAllStampPacks();
  }
  const js = fs.existsSync(core.DYNAMIC_BUNDLE_CACHE)
    ? fs.readFileSync(core.DYNAMIC_BUNDLE_CACHE, "utf8")
    : "";
  return new NextResponse(js, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  });
}
