import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  CHAT_UPLOAD_DIR,
  ensureChatUploadDir,
  getValidChatRoom,
  forwardToDiscordSilently,
} from "@/lib/chatHelper";

export async function POST(req: Request, context: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await context.params;
  const check = await getValidChatRoom(roomId);
  if ("error" in check) {
    return NextResponse.json({ ok: false, error: check.error }, { status: check.status });
  }

  const fd = await req.formData();
  const senderId = String(fd.get("sender_id") || "").trim();
  const senderName = String(fd.get("sender_name") || "").trim();
  const targetId = String(fd.get("target_id") || "ALL").trim() || "ALL";
  const targetName = String(fd.get("target_name") || "全員").trim() || "全員";
  const body = String(fd.get("body") || "").trim();
  const imageFile = fd.get("image") as File | null;

  if (!senderId || !senderName) {
    return NextResponse.json({ ok: false, error: "送信者情報が不正です。" }, { status: 400 });
  }

  let imagePath = "";
  let localFilePath: string | null = null;
  if (imageFile && typeof imageFile.arrayBuffer === "function" && imageFile.size > 0) {
    if (imageFile.size > 12 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: "画像サイズが大きすぎます（最大12MB）" }, { status: 400 });
    }
    ensureChatUploadDir();
    const filename = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}.jpg`;
    localFilePath = path.join(CHAT_UPLOAD_DIR, filename);
    const buf = Buffer.from(await imageFile.arrayBuffer());
    fs.writeFileSync(localFilePath, buf);
    imagePath = `/api/chat/uploads/${filename}`;
  }

  if (!body && !imagePath) {
    return NextResponse.json({ ok: false, error: "メッセージまたは写真を選択してください。" }, { status: 400 });
  }

  const now = Date.now();
  const created = await (prisma as any).chatMessage.create({
    data: {
      roomId,
      senderId,
      senderName,
      targetId,
      targetName,
      body,
      imagePath,
      createdAt: BigInt(now),
    },
  });

  const msgObj = {
    id: created.id,
    room_id: roomId,
    sender_id: senderId,
    sender_name: senderName,
    target_id: targetId,
    target_name: targetName,
    body,
    image_path: imagePath,
    created_at: now,
  };

  void forwardToDiscordSilently(check.room, msgObj, localFilePath);
  return NextResponse.json({ ok: true, message: msgObj });
}
