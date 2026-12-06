import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, clearSession, getSessionUser } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, email, password, name, companyName } = body;

    if (action === "logout") {
      await clearSession();
      return NextResponse.json({ ok: true });
    }

    // デモアカウント即体験（DBに無ければ自動作成）
    if (action === "demo") {
      const demoEmail = "demo@example.com";
      let user = await prisma.user.findUnique({ where: { email: demoEmail } });
      if (!user) {
        const hash = await bcrypt.hash("password123", 10);
        user = await prisma.user.create({
          data: {
            email: demoEmail,
            passwordHash: hash,
            name: "椎名 正樹",
            companyName: "株式会社 バイセップス",
            postalCode: "〒530-0047",
            address: "大阪市北区西天満5-2-18 三井ビル東館",
            defaultDriver: "8112 椎名正樹",
            defaultJobType: "十工",
            templates: {
              create: [
                {
                  title: "手作業・手運び中の挟まれ防止",
                  location: "焼却炉・作業エリア",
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
                  customerName: "東海ビコー（株）",
                  siteName: "江戸川清掃工場",
                  workDate: new Date().toISOString().slice(0, 10),
                  workerName: "椎名 正樹",
                  jobType: "十工",
                  workSummary: "焼却炉周辺 機器解体・搬出補助作業",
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
                      location: "焼却炉",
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
                    { name: "椎名正樹", jobType: "十工" },
                    { name: "渡邊茂樹", jobType: "十工" },
                    { name: "山田昌幸", jobType: "十工" },
                    { name: "松田和文", jobType: "十工" },
                  ]),
                  unitPrice: 0,
                  driverName: "8112 椎名正樹",
                },
              ],
            },
          },
        });
      }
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

    if (!email || !password) {
      return NextResponse.json(
        { error: "メールアドレスとパスワードを入力してください" },
        { status: 400 }
      );
    }

    if (action === "register") {
      const exists = await prisma.user.findUnique({ where: { email } });
      if (exists) {
        return NextResponse.json(
          { error: "このメールアドレスは既に登録されています" },
          { status: 400 }
        );
      }
      const passwordHash = await bcrypt.hash(password, 10);
      const displayName = name || email.split("@")[0];
      const user = await prisma.user.create({
        data: {
          email,
          passwordHash,
          name: displayName,
          companyName: companyName || "株式会社 バイセップス",
          postalCode: "〒530-0047",
          address: "大阪市北区西天満5-2-18",
          defaultDriver: displayName,
          defaultJobType: "十工",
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

    // ログイン
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: "メールアドレスまたはパスワードが正しくありません" },
        { status: 401 }
      );
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "メールアドレスまたはパスワードが正しくありません" },
        { status: 401 }
      );
    }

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