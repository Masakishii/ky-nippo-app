import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const STANDALONE_COOKIE = "ky_chat_standalone_session";
const SECRET = process.env.SESSION_SECRET || process.env.NEXTAUTH_SECRET || "ky-chat-standalone-secret-change-me";

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(password, salt, 64).toString("hex");
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(check, "hex"));
}

export function signStandaloneToken(userId: string): string {
  const sig = crypto.createHmac("sha256", SECRET).update(userId).digest("hex");
  return `${userId}.${sig}`;
}

export function verifyStandaloneToken(token: string): string | null {
  const [userId, sig] = String(token || "").split(".");
  if (!userId || !sig) return null;
  const expected = crypto.createHmac("sha256", SECRET).update(userId).digest("hex");
  if (sig.length !== expected.length) return null;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)) ? userId : null;
}

export async function getStandaloneChatUser() {
  const store = await cookies();
  const token = store.get(STANDALONE_COOKIE)?.value;
  if (!token) return null;
  const userId = verifyStandaloneToken(token);
  if (!userId) return null;
  return (prisma as any).chatStandaloneUser.findUnique({
    where: { id: userId },
    select: { id: true, username: true, displayName: true },
  });
}
