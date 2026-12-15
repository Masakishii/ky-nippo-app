import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const NC_BASE = (process.env.ADMIN_NEXTCLOUD_URL || "").replace(/\/+$/, ""); // 例: https://nc.example.com/remote.php/dav/files/admin
const NC_USER = process.env.ADMIN_NEXTCLOUD_USER || "";
const NC_PASS = process.env.ADMIN_NEXTCLOUD_PASS || "";
const NC_ROOT = (process.env.ADMIN_NEXTCLOUD_ARCHIVE_DIR || "ChatArchives").replace(/^\/+|\/+$/g, "");
const UPLOAD_ROOT = path.join(process.cwd(), "uploads", "chat");

if (!NC_BASE || !NC_USER || !NC_PASS) {
  console.error("ADMIN_NEXTCLOUD_URL / USER / PASS が .env に設定されていません。");
  process.exit(1);
}

const authHeader = "Basic " + Buffer.from(`${NC_USER}:${NC_PASS}`).toString("base64");

async function webdavMkcol(relDir) {
  const parts = relDir.split("/").filter(Boolean);
  let cur = "";
  for (const part of parts) {
    cur += "/" + encodeURIComponent(part);
    await fetch(`${NC_BASE}${cur}`, { method: "MKCOL", headers: { Authorization: authHeader } });
  }
}

async function webdavPut(relPath, buf, contentType = "application/octet-stream") {
  const encoded = relPath.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  const res = await fetch(`${NC_BASE}/${encoded}`, {
    method: "PUT",
    headers: { Authorization: authHeader, "Content-Type": contentType },
    body: buf,
  });
  if (!res.ok) throw new Error(`WebDAV PUT 失敗 (${res.status}): ${relPath}`);
}

async function webdavDelete(relPath) {
  const encoded = relPath.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  const res = await fetch(`${NC_BASE}/${encoded}`, {
    method: "DELETE",
    headers: { Authorization: authHeader },
  });
  if (!res.ok && res.status !== 404) throw new Error(`WebDAV DELETE 失敗 (${res.status}): ${relPath}`);
}

async function main() {
  const now = Date.now();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;

  // 1. 閉鎖済みの単体ルームをNextcloudへ退避
  const closedRooms = await prisma.chatRoom.findMany({
    where: {
      scopeKey: { startsWith: "standalone:" },
      OR: [{ closedManually: true }, { expiresAt: { lt: BigInt(now) } }],
    },
  });

  for (const room of closedRooms) {
    const already = await prisma.chatArchiveLog.findUnique({ where: { roomId: room.roomId } });
    if (already) continue;

    const messages = await prisma.chatMessage.findMany({
      where: { roomId: room.roomId },
      orderBy: { id: "asc" },
    });
    const datePrefix = new Date().toISOString().slice(0, 10);
    const remoteFolder = `${NC_ROOT}/${datePrefix}_${room.roomId}`;

    await webdavMkcol(remoteFolder);

    // ログJSONとテキストをアップロード
    const logJson = JSON.stringify({ room: { ...room, expiresAt: Number(room.expiresAt), createdAt: Number(room.createdAt) }, messages: messages.map(m => ({ ...m, createdAt: Number(m.createdAt) })) }, null, 2);
    await webdavPut(`${remoteFolder}/messages.json`, Buffer.from(logJson, "utf8"), "application/json; charset=utf-8");

    // 添付ファイルをアップロード
    const localDir = path.join(UPLOAD_ROOT, room.roomId.replace(/[^a-zA-Z0-9_-]/g, ""));
    if (fs.existsSync(localDir)) {
      await webdavMkcol(`${remoteFolder}/files`);
      for (const fname of fs.readdirSync(localDir)) {
        const fpath = path.join(localDir, fname);
        if (fs.statSync(fpath).isFile()) {
          await webdavPut(`${remoteFolder}/files/${fname}`, fs.readFileSync(fpath));
        }
      }
      // 退避完了後にVPS側の添付ファイルを削除
      fs.rmSync(localDir, { recursive: true, force: true });
    }

    // 退避台帳に記録（3か月後に削除予定）
    await prisma.chatArchiveLog.create({
      data: {
        roomId: room.roomId,
        roomName: room.roomName,
        remoteFolder,
        deleteAfterAt: new Date(now + ninetyDaysMs),
      },
    });

    // VPS側のチャットデータも削除
    await prisma.chatMessage.deleteMany({ where: { roomId: room.roomId } });
    await prisma.chatMember.deleteMany({ where: { roomId: room.roomId } });
    await prisma.chatRoom.delete({ where: { roomId: room.roomId } });
    console.log(`📦 Nextcloudへ退避完了: ${room.roomId} -> ${remoteFolder}`);
  }

  // 2. 退避から3か月経過したフォルダをNextcloudから自動削除
  const expiredArchives = await prisma.chatArchiveLog.findMany({
    where: { deletedAt: null, deleteAfterAt: { lt: new Date(now) } },
  });

  for (const arc of expiredArchives) {
    await webdavDelete(arc.remoteFolder);
    await prisma.chatArchiveLog.update({
      where: { id: arc.id },
      data: { deletedAt: new Date() },
    });
    console.log(`🗑️ 3か月経過のためNextcloudから削除: ${arc.remoteFolder}`);
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
