import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  STANDALONE_COOKIE,
  hashPassword,
  verifyPassword,
  signStandaloneToken,
  getStandaloneChatUser,
} from "@/lib/chatStandaloneAuth";

export async function GET() {
  const user = await getStandaloneChatUser();
  return NextResponse.json({ ok: true, user: user || null });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const mode = String(body.mode || "login"); // "register" | "login" | "logout"

  if (mode === "logout") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(STANDALONE_COOKIE);
    return res;
  }

  const username = String(body.username || "").trim();
  const password = String(body.password || "");
  const displayName = String(body.displayName || "").trim();

  if (!username || !password) {
    return NextResponse.json({ ok: false, error: "アカウント名とパスワードを入力してください" }, { status: 400 });
  }

  let user: any = null;
  if (mode === "register") {
    if (!displayName) {
      return NextResponse.json({ ok: false, error: "表示名を入力してください" }, { status: 400 });
    }
    const exists = await (prisma as any).chatStandaloneUser.findUnique({ where: { username } });
    if (exists) {
      return NextResponse.json({ ok: false, error: "そのアカウント名は既に使用されています" }, { status: 409 });
    }
    user = await (prisma as any).chatStandaloneUser.create({
      data: { username, displayName, passwordHash: hashPassword(password) },
    });
  } else {
    user = await (prisma as any).chatStandaloneUser.findUnique({ where: { username } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json({ ok: false, error: "アカウント名またはパスワードが正しくありません" }, { status: 401 });
    }
  }

  const res = NextResponse.json({
    ok: true,
    user: { id: user.id, username: user.username, displayName: user.displayName },
  });
  res.cookies.set(STANDALONE_COOKIE, signStandaloneToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90, // 90日
  });
  return res;
}
