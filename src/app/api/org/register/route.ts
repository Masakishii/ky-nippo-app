import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

function generateInviteCode() {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `BCP-${num}`;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const accountType = body.accountType === "personal" ? "personal" : "corporate";
    const companyName = String(body.companyName || "").trim();
    const branchName = String(body.branchName || (accountType === "corporate" ? "本社" : "個人拠点")).trim();
    const region = String(body.region || "関東").trim();
    const ownerName = String(body.ownerName || "").trim();
    const email = String(body.email || body.loginId || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!companyName || !ownerName) {
      return NextResponse.json(
        { error: "会社名（屋号）と代表者・担当者氏名を入力してください" },
        { status: 400 }
      );
    }
    if (!email) {
      return NextResponse.json(
        { error: "ログイン用メールアドレス（またはID）を入力してください" },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "パスワードは6文字以上で入力してください" },
        { status: 400 }
      );
    }

    // 既存ユーザーの重複チェック
    const existingUser = await (prisma as any).user.findUnique({
      where: { email },
    });
    if (existingUser) {
      return NextResponse.json(
        { error: "このメールアドレス（ID）はすでに登録されています" },
        { status: 409 }
      );
    }

    // パスワード暗号化＆ログイン用ユーザー作成
    const hashed = await bcrypt.hash(password, 10);
    const userData: Record<string, any> = {
      email,
      passwordHash: hashed,
      name: ownerName,
      companyName,
    };

    const user = await (prisma as any).user.create({ data: userData });

    // 重複しない招待コードを生成
    let inviteCode = generateInviteCode();
    for (let i = 0; i < 5; i++) {
      const exists = await (prisma as any).organization.findUnique({
        where: { inviteCode },
      });
      if (!exists) break;
      inviteCode = generateInviteCode();
    }

    // 1. 組織（法人・自営業者 or 個人）を作成
    const org = await (prisma as any).organization.create({
      data: {
        ownerUserId: user.id,
        name: companyName,
        accountType,
        inviteCode,
        region,
        defaultDailyWage: Math.round(Number(body.defaultDailyWage || 12000)),
        defaultOvertimeRate: Math.round(Number(body.defaultOvertimeRate || 2000)),
      },
    });

    // 2. 初期拠点（本社・営業所など）を作成
    const branch = await (prisma as any).orgBranch.create({
      data: {
        organizationId: org.id,
        name: branchName,
        branchType:
          accountType === "corporate"
            ? branchName.includes("営業所")
              ? "office"
              : branchName.includes("支店")
              ? "branch"
              : "hq"
            : "office",
        sortOrder: 1,
      },
    });

    // 3. マスター管理者メンバーを作成
    const member = await (prisma as any).orgMember.create({
      data: {
        organizationId: org.id,
        name: ownerName,
        loginId: email,
        role: "master_admin",
        permissionsJson: JSON.stringify({
          manageSites: true,
          manageKy: true,
          manageWorkers: true,
          managePayout: true,
          manageLedger: true,
          viewBilling: true,
        }),
        dailyWage: Math.round(Number(body.defaultDailyWage || 12000)),
        dailyPayLimit: 10000,
        overtimeRate: Math.round(Number(body.defaultOvertimeRate || 2000)),
        allowanceRate: 1000,
        isActive: true,
      },
    });

    // 4. セッション発行（そのままログイン状態にする）
    await createSession(user.id, user.email);

    return NextResponse.json({
      user: { id: user.id, email: user.email },
      organization: org,
      branch,
      member,
    });
  } catch (err) {
    console.error("POST /api/org/register error:", err);
    return NextResponse.json({ error: "アカウント登録に失敗しました" }, { status: 500 });
  }
}
