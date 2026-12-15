import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  sanitizeRoomId,
  ensureRoomUploadDir,
  getValidChatRoom,
  forwardToDiscordSilently,
} from "@/lib/chatHelper";

const ALLOWED_EXTS = new Set([
  ".jpg", ".jpeg", ".png", ".gif", ".webp",
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx",
  ".csv", ".txt", ".zip", ".rtf",
]);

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
  const uploadFile = (fd.get("file") || fd.get("image")) as File | null;

  if (!senderId || !senderName) {
    return NextResponse.json({ ok: false, error: "送信者情報が不正です。" }, { status: 400 });
  }

  let imagePath = "";
  let fileName = "";
  let fileMime = "";
  let localFilePath: string | null = null;

  if (uploadFile && typeof uploadFile.arrayBuffer === "function" && uploadFile.size > 0) {
    if (uploadFile.size > 20 * 1024 * 1024) {
      return NextResponse.json({ ok: false, error: "ファイルサイズが大きすぎます（最大20MB）" }, { status: 400 });
    }
    const origName = path.basename(uploadFile.name || "file.jpg");
    const ext = (path.extname(origName) || ".bin").toLowerCase();
    if (!ALLOWED_EXTS.has(ext)) {
      return NextResponse.json(
        { ok: false, error: `このファイル形式（${ext}）はアップロードできません。` },
        { status: 400 }
      );
    }

    const safeRoom = sanitizeRoomId(roomId);
    const roomDir = ensureRoomUploadDir(safeRoom);
    const savedFilename = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}${ext}`;
    localFilePath = path.join(roomDir, savedFilename);
    const buf = Buffer.from(await uploadFile.arrayBuffer());
    fs.writeFileSync(localFilePath, buf);

    imagePath = `/api/chat/uploads/${encodeURIComponent(safeRoom)}/${encodeURIComponent(savedFilename)}`;
    fileName = origName;
    fileMime = uploadFile.type || "application/octet-stream";
  }

  if (!body && !imagePath) {
    return NextResponse.json({ ok: false, error: "メッセージまたはファイルを選択してください。" }, { status: 400 });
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
      fileName,
      fileMime,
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
    file_name: fileName,
    file_mime: fileMime,
    created_at: now,
  };

  // 単体チャットルームは最終投稿から3か月(90日)へ有効期限を自動延長
  if (String(check.room.scopeKey || "").startsWith("standalone:")) {
    await (prisma as any).chatRoom.update({
      where: { roomId },
      data: { expiresAt: BigInt(Date.now() + 90 * 24 * 60 * 60 * 1000) },
    }).catch(() => {});
  }
  void forwardToDiscordSilently(check.room, msgObj, localFilePath);
  return NextResponse.json({ ok: true, message: msgObj });
}
