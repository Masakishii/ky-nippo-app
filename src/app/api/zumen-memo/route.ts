import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function GET(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const koubanNo = searchParams.get("koubanNo")?.trim();

  if (koubanNo) {
    const project = await prisma.zumenMemoProject.findUnique({
      where: {
        userId_koubanNo: {
          userId: String(session.userId),
          koubanNo,
        },
      },
    });
    if (!project) {
      return NextResponse.json({ error: "該当する図面メモが見つかりません" }, { status: 404 });
    }
    return NextResponse.json({
      project: {
        id: project.id,
        koubanNo: project.koubanNo,
        projectName: project.projectName,
        updatedAt: project.updatedAt,
        data: JSON.parse(project.dataJson),
      },
    });
  }

  const projects = await prisma.zumenMemoProject.findMany({
    where: { userId: String(session.userId) },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      koubanNo: true,
      projectName: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "ログインが必要です" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const state = body?.project;
    const koubanNo = String(state?.koubanNo || "").trim();
    const projectName = String(state?.projectName || "無題の図面メモ").trim();

    if (!koubanNo) {
      return NextResponse.json({ error: "工番（koubanNo）を入力してください" }, { status: 400 });
    }

    const saved = await prisma.zumenMemoProject.upsert({
      where: {
        userId_koubanNo: {
          userId: String(session.userId),
          koubanNo,
        },
      },
      update: {
        projectName,
        dataJson: JSON.stringify(state),
      },
      create: {
        userId: String(session.userId),
        koubanNo,
        projectName,
        dataJson: JSON.stringify(state),
      },
      select: {
        id: true,
        koubanNo: true,
        projectName: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ ok: true, project: saved });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "DB保存に失敗しました" }, { status: 500 });
  }
}
