import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const STORAGE_ROOT = process.env.STORAGE_ROOT || "/home/ubuntu/ky-nippo-storage";
const MEDIA_DIR = path.join(STORAGE_ROOT, "media");

function decryptJson(payload) {
  const key = Buffer.from(process.env.SYNC_CRED_SECRET || "", "hex");
  const [ivHex, tagHex, encHex] = payload.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const dec = Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]);
  return JSON.parse(dec.toString("utf8"));
}

function obscurePass(plain) {
  return execFileSync("rclone", ["obscure", plain], { encoding: "utf8" }).trim();
}

function buildRcloneEnv(provider, creds) {
  const env = { ...process.env };
  if (provider === "nextcloud") {
    env.RCLONE_CONFIG_TARGET_TYPE = "webdav";
    env.RCLONE_CONFIG_TARGET_VENDOR = "nextcloud";
    env.RCLONE_CONFIG_TARGET_URL = creds.url;
    env.RCLONE_CONFIG_TARGET_USER = creds.user;
    env.RCLONE_CONFIG_TARGET_PASS = obscurePass(creds.pass);
  } else if (provider === "sftp") {
    env.RCLONE_CONFIG_TARGET_TYPE = "sftp";
    env.RCLONE_CONFIG_TARGET_HOST = creds.host;
    env.RCLONE_CONFIG_TARGET_PORT = String(creds.port || 22);
    env.RCLONE_CONFIG_TARGET_USER = creds.user;
    env.RCLONE_CONFIG_TARGET_PASS = obscurePass(creds.pass);
  } else if (provider === "smb") {
    env.RCLONE_CONFIG_TARGET_TYPE = "smb";
    env.RCLONE_CONFIG_TARGET_HOST = creds.host;
    env.RCLONE_CONFIG_TARGET_USER = creds.user;
    env.RCLONE_CONFIG_TARGET_PASS = obscurePass(creds.pass);
  } else if (provider === "gdrive") {
    env.RCLONE_CONFIG_TARGET_TYPE = "drive";
    env.RCLONE_CONFIG_TARGET_TOKEN = creds.token; // OAuth token JSON
  } else if (provider === "sharepoint") {
    env.RCLONE_CONFIG_TARGET_TYPE = "onedrive";
    env.RCLONE_CONFIG_TARGET_DRIVE_TYPE = "documentLibrary";
    env.RCLONE_CONFIG_TARGET_DRIVE_ID = creds.driveId;
    env.RCLONE_CONFIG_TARGET_TOKEN = creds.token; // OAuth token JSON
  }
  return env;
}

async function main() {
  const configs = await prisma.storageSyncConfig.findMany({ where: { isActive: true } });

  for (const cfg of configs) {
    const srcDir = path.join(MEDIA_DIR, cfg.scopeKey);
    if (!fs.existsSync(srcDir)) continue;

    try {
      const creds = decryptJson(cfg.credentialsEnc);
      const env = buildRcloneEnv(cfg.provider, creds);
      execFileSync("rclone", ["copy", srcDir, `TARGET:${cfg.remotePath}`, "--retries", "3"], {
        env,
        stdio: "pipe",
      });
      await prisma.storageSyncConfig.update({
        where: { id: cfg.id },
        data: { lastSyncAt: new Date(), lastStatus: "ok" },
      });
      console.log(`[SYNC OK] ${cfg.scopeKey} -> ${cfg.provider}:${cfg.remotePath}`);
    } catch (err) {
      const msg = String(err?.stderr || err?.message || err).slice(0, 300);
      await prisma.storageSyncConfig.update({
        where: { id: cfg.id },
        data: { lastSyncAt: new Date(), lastStatus: `error: ${msg}` },
      });
      console.error(`[SYNC ERR] ${cfg.scopeKey} -> ${cfg.provider}: ${msg}`);
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
