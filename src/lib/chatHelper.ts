import fs from "fs";
import path from "path";
import { prisma } from "@/lib/prisma";

export const CHAT_UPLOAD_ROOT = path.join(process.cwd(), "uploads", "chat");

export function sanitizeRoomId(roomId: string): string {
  return String(roomId || "").replace(/[^a-zA-Z0-9_-]/g, "") || "unknown";
}

export function getRoomUploadDir(roomId: string): string {
  return path.join(CHAT_UPLOAD_ROOT, sanitizeRoomId(roomId));
}

export function ensureRoomUploadDir(roomId: string): string {
  const dir = getRoomUploadDir(roomId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function deleteRoomUploadDir(roomId: string) {
  const dir = getRoomUploadDir(roomId);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export function calcExpiresAt(workEndDateStr: string, fallbackDays = 10): number {
  if (workEndDateStr && /^\d{4}-\d{2}-\d{2}$/.test(workEndDateStr)) {
    const [y, m, d] = workEndDateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d, 23, 59, 59, 999);
    dt.setDate(dt.getDate() + 10);
    return dt.getTime();
  }
  return Date.now() + fallbackDays * 24 * 60 * 60 * 1000;
}

export async function getValidChatRoom(roomId: string) {
  const row = await (prisma as any).chatRoom.findUnique({ where: { roomId } });
  if (!row) {
    return { error: "ルームが見つかりません。URLまたはルームIDを確認してください。", status: 404 as const };
  }
  if (row.closedManually) {
    return { error: "この臨時チャットは管理者により終了しました。", status: 403 as const };
  }
  if (Date.now() > Number(row.expiresAt)) {
    return { error: "公開期限（現場終了10日後）を過ぎたため、このチャットは自動終了しました。", status: 410 as const };
  }
  return { room: row };
}

export function serializePublicRoom(r: any) {
  return {
    room_id: r.roomId,
    room_name: r.roomName,
    kouban_no: r.koubanNo,
    work_end_date: r.workEndDate,
    expires_at: Number(r.expiresAt),
    max_members: r.maxMembers || 5,
    requires_passcode: Boolean(r.passcode),
    closed_manually: Boolean(r.closedManually),
    created_at: Number(r.createdAt),
  };
}

export async function forwardToDiscordSilently(
  room: any,
  msgObj: {
    sender_name: string;
    target_id: string;
    target_name: string;
    body: string;
    file_name?: string;
    file_mime?: string;
    created_at: number;
  },
  localFilePath: string | null
) {
  let webhook = String(room.discordWebhook || "").trim();
  if (!webhook) {
    const orgSetting = await (prisma as any).chatOrgSetting.findUnique({
      where: { scopeKey: room.scopeKey },
    });
    webhook = String(orgSetting?.defaultWebhook || "").trim();
  }
  if (!webhook || !webhook.startsWith("https://")) return;

  try {
    const scopeLabel =
      msgObj.target_id === "ALL"
        ? "📢 **全員宛て**"
        : `🔒 **1対1個別 (${msgObj.sender_name} ➔ ${msgObj.target_name})**`;
    const timeStr = new Date(msgObj.created_at).toLocaleString("ja-JP", {
      timeZone: "Asia/Tokyo",
    });

    let attachNote = "";
    let attachBuf: Buffer | null = null;
    if (localFilePath && fs.existsSync(localFilePath)) {
      const stat = fs.statSync(localFilePath);
      if (stat.size <= 9.5 * 1024 * 1024) {
        attachBuf = fs.readFileSync(localFilePath);
      } else {
        attachNote = `📎 添付ファイル: **${msgObj.file_name || path.basename(localFilePath)}**（※容量超過のためDiscord添付省略・サーバー保存済）`;
      }
    }

    const header = [
      `💬 **【臨時チャット記録】${room.roomName}**${room.koubanNo ? `（工番: ${room.koubanNo}）` : ""}`,
      `${scopeLabel} ｜ 送信者: **${msgObj.sender_name}** ｜ ${timeStr}`,
      msgObj.body ? `> ${msgObj.body.replace(/\n/g, "\n> ")}` : "",
      attachNote,
    ]
      .filter(Boolean)
      .join("\n");

    const form = new FormData();
    form.append("payload_json", JSON.stringify({ content: header }));
    if (attachBuf && localFilePath) {
      const mime = msgObj.file_mime || "application/octet-stream";
      const blob = new Blob([new Uint8Array(attachBuf)], { type: mime });
      form.append("files[0]", blob, msgObj.file_name || path.basename(localFilePath));
    }
    await fetch(webhook, { method: "POST", body: form });
  } catch (err: any) {
    console.error("[Chat Discord Forward Error]", err?.message || err);
  }
}
