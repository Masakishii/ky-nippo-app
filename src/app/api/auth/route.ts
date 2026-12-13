import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, clearSession, getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, email, loginId, password, name, companyName } = body;

    if (action === "logout") {
      await clearSession();
      return NextResponse.json({ ok: true });
    }

    // デモアカウント即体験（DBに無ければ自動作成）
    if (action === "demo_cleanup") {
      const demoUser = await prisma.user.findUnique({ where: { email: "demo@example.com" } });
      if (demoUser) {
        await prisma.kyRecord.deleteMany({
          where: { userId: demoUser.id, slipNo: { not: "12260534" } },
        });
        await prisma.site.deleteMany({ where: { userId: demoUser.id } });
      }
      return NextResponse.json({ ok: true });
    }

    if (action === "demo") {
      const demoEmail = "demo@example.com";
      let user = await prisma.user.findUnique({ where: { email: demoEmail } });
      if (!user) {
        const hash = await bcrypt.hash("password123", 10);
        user = await prisma.user.create({
          data: {
            email: demoEmail,
            passwordHash: hash,
            name: "山田 太郎",
            companyName: "株式会社 サンプル工業",
            postalCode: "〒100-0001",
            address: "東京都千代田区千代田1-1 サンプルビル3F",
            defaultDriver: "1234 山田太郎",
            defaultJobType: "土工",
            templates: {
              create: [
                {
                  title: "手作業・手運び中の挟まれ防止",
                  location: "第一ボイラー室・作業エリア",
                  workContent: "手作業（手元・手運び・解体・斫り）中の手元作業時",
                  hazard: "作業時、慌てて作業を行い指を挟んで怪我をする。",
                  probBefore: 3,
                  sevBefore: 1,
                  measure: "手元作業時は慌てて作業せず、周囲と手元を確認して作業を行う。",
                  probAfter: 1,
                  sevAfter: 1,
                },
              ],
            },
            records: {
              create: [
                {
                  slipNo: "12260534",
                  customerName: "東都プラント工業（株）",
                  siteName: "第一環境クリーンセンター",
                  workDate: new Date().toISOString().slice(0, 10),
                  workerName: "山田 太郎",
                  jobType: "土工",
                  workSummary: "第一ボイラー室周辺 機器解体・搬出補助作業",
                  temperature: "36.1",
                  checksJson: JSON.stringify({
                    procedure: true,
                    site: true,
                    equipment: true,
                    health: true,
                    breakfast: true,
                  }),
                  detailsJson: JSON.stringify([
                    {
                      id: "d-1",
                      shift: "終日",
                      location: "第一ボイラー室",
                      workContent: "手作業（手元・手運び・解体・斫り）中の手元作業時",
                      hazard: "作業時、慌てて作業を行い指を挟んで怪我をする。",
                      probBefore: 3,
                      sevBefore: 1,
                      measure: "手元作業時は慌てて作業せず、周囲と手元を確認して作業を行う。",
                      probAfter: 1,
                      sevAfter: 1,
                      isFocus: true,
                    },
                  ]),
                  safetyGoal: "周囲の確認よいか！周囲の確認よし！",
                  workersListJson: JSON.stringify([
                    { name: "山田太郎", jobType: "土工" },
                    { name: "佐藤健一", jobType: "土工" },
                    { name: "鈴木誠", jobType: "土工" },
                    { name: "高橋直樹", jobType: "土工" },
                  ]),
                  unitPrice: 0,
                  driverName: "1234 山田太郎",
                },
              ],
            },
          },
        });
      }
      // 前回セッションで残ったサンプル履歴を初期状態にリセット
      await prisma.kyRecord.deleteMany({
        where: { userId: user.id, slipNo: { not: "12260534" } },
      });
      await prisma.site.deleteMany({ where: { userId: user.id } });
      await createSession(user.id, user.email);
      return NextResponse.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          companyName: user.companyName,
          postalCode: user.postalCode,
          address: user.address,
          defaultDriver: user.defaultDriver,
          defaultJobType: user.defaultJobType,
        },
      });
    }

    const identifier = String(loginId || email || "").trim();
    if (!identifier || !password) {
      return NextResponse.json(
        { error: "ログインIDまたはメールアドレス、およびパスワードを入力してください" },
        { status: 400 }
      );
    }

    if (action === "register") {
      const exists = await prisma.user.findUnique({ where: { email: identifier } });
      if (exists) {
        return NextResponse.json(
          { error: "このメールアドレスは既に登録されています" },
          { status: 400 }
        );
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const displayName = name || identifier.split("@")[0];
      const user = await prisma.user.create({
        data: {
          email: identifier,
          passwordHash,
          name: displayName,
          companyName: companyName || "株式会社 サンプル工業",
          postalCode: "〒100-0001",
          address: "東京都千代田区千代田1-1",
          defaultDriver: displayName,
          defaultJobType: "土工",
        },
      });
      await createSession(user.id, user.email);
      return NextResponse.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          companyName: user.companyName,
          postalCode: user.postalCode,
          address: user.address,
          defaultDriver: user.defaultDriver,
          defaultJobType: user.defaultJobType,
        },
      });
    }

    // 1. まず User テーブルからログイン試行
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ email: identifier }, { email: identifier.toLowerCase() }],
      },
    });
    if (user) {
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        return NextResponse.json(
          { error: "ログインIDまたはパスワードが正しくありません" },
          { status: 401 }
        );
      }
      const linkedMember = await (prisma as any).orgMember.findFirst({
        where: {
          OR: [
            { userId: user.id },
            { loginId: user.email },
            { loginId: user.email.toLowerCase() },
          ],
        },
      });
      if (linkedMember && (linkedMember.status === "retired" || linkedMember.isActive === false)) {
        return NextResponse.json(
          { error: "退職済みのアカウントのためログインできません" },
          { status: 403 }
        );
      }
      if (linkedMember && linkedMember.status === "suspended") {
        return NextResponse.json(
          { error: "現在休職・停止中のアカウントです" },
          { status: 403 }
        );
      }

      await createSession(user.id, user.email);
      return NextResponse.json({
        user: {
          id: user.id,
          email: user.email,
          name: linkedMember?.name || user.name,
          companyName: user.companyName,
          postalCode: user.postalCode,
          address: user.address,
          defaultDriver: user.defaultDriver,
          defaultJobType: user.defaultJobType,
          orgRole: linkedMember?.role || null,
          organizationId: linkedMember?.organizationId || null,
        },
      });
    }

    // 2. OrgMember 個別ログイン（loginId / empNo / name）
    const member = await (prisma as any).orgMember.findFirst({
      where: {
        OR: [
          { loginId: identifier },
          { loginId: identifier.toLowerCase() },
          { empNo: identifier },
          { name: identifier },
        ],
      },
    });

    if (!member) {
      return NextResponse.json(
        { error: "ログインIDまたはパスワードが正しくありません" },
        { status: 401 }
      );
    }

    if (member.status === "retired" || member.isActive === false) {
      return NextResponse.json(
        { error: "退職済みのアカウントのためログインできません" },
        { status: 403 }
      );
    }
    if (member.status === "suspended") {
      return NextResponse.json(
        { error: "現在休職・停止中のアカウントです" },
        { status: 403 }
      );
    }

    let passwordOk = false;
    if (member.passwordHash && String(member.passwordHash).trim() !== "") {
      if (String(member.passwordHash).startsWith("$2")) {
        passwordOk = await bcrypt.compare(password, member.passwordHash);
      } else {
        passwordOk = password === member.passwordHash;
      }
    } else {
      // 未設定時は入力パスワードを初期パスワードとして設定（ただし空文字不可）
      passwordOk = String(password).length >= 4;
      if (passwordOk) {
        const hashed = await bcrypt.hash(password, 10);
        await (prisma as any).orgMember.update({
          where: { id: member.id },
          data: { passwordHash: hashed },
        });
      }
    }

    if (!passwordOk) {
      return NextResponse.json(
        { error: "ログインIDまたはパスワードが正しくありません" },
        { status: 401 }
      );
    }

    // セッション用のホスト User を解決（紐づきUser → 組織オーナー → 先頭User）
    let hostUser = member.userId
      ? await prisma.user.findUnique({ where: { id: member.userId } })
      : null;

    if (!hostUser && member.organizationId) {
      const org = await (prisma as any).organization.findUnique({
        where: { id: member.organizationId },
      });
      if (org?.ownerUserId) {
        hostUser = await prisma.user.findUnique({ where: { id: org.ownerUserId } });
      }
    }
    if (!hostUser) {
      hostUser = await prisma.user.findFirst();
    }
    if (!hostUser) {
      return NextResponse.json(
        { error: "組織のベースアカウントが見つかりません。先に管理者アカウントを作成してください" },
        { status: 400 }
      );
    }

    const sessionEmail = member.loginId || hostUser.email;
    await createSession(hostUser.id, sessionEmail);

    return NextResponse.json({
      user: {
        id: member.id,
        email: sessionEmail,
        name: member.name,
        companyName: hostUser.companyName,
        postalCode: hostUser.postalCode,
        address: hostUser.address,
        defaultDriver: `${member.empNo ? member.empNo + " " : ""}${member.name}`.trim(),
        defaultJobType: hostUser.defaultJobType,
        orgRole: member.role,
        organizationId: member.organizationId,
      },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "サーバーエラーが発生しました" }, { status: 500 });
  }
}

// アカウント完全削除（退会処理）
export async function DELETE() {
  try {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "未ログインです" }, { status: 401 });
    }
    await prisma.user.delete({ where: { id: session.userId } });
    await clearSession();
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "削除に失敗しました" }, { status: 500 });
  }
}
