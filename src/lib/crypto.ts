import crypto from "node:crypto";

function getKey(): Buffer {
  const hex = process.env.SYNC_CRED_SECRET || "";
  if (hex.length !== 64) {
    throw new Error("SYNC_CRED_SECRET (64 hex chars) is not configured");
  }
  return Buffer.from(hex, "hex");
}

export function encryptJson(obj: Record<string, unknown>): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(obj), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${enc.toString("hex")}`;
}

export function decryptJson<T = Record<string, string>>(payload: string): T {
  const [ivHex, tagHex, encHex] = payload.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", getKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const dec = Buffer.concat([decipher.update(Buffer.from(encHex, "hex")), decipher.final()]);
  return JSON.parse(dec.toString("utf8")) as T;
}
