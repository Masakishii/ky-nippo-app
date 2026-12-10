import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

const MANAGER_ROLES = new Set([
  "master_admin",
  "sub_admin",
  "sales",
  "admin",
  "manager",
  "owner",
  "管理者",
  "責任者",
  "代表",
]);

export type AccessContext = {
  userId: string;
  email: string;
  name: string;
  isManager: boolean;
};

export async function getAccessContext(): Promise<AccessContext | null> {
  const session = await getSessionUser();
  if (!session?.userId) return null;

  const user = await (prisma as any).user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, name: true },
  });
  if (!user) return null;

  const email = String(user.email || session.email || "").trim().toLowerCase();
  const name = String(user.name || "").trim();

  let isManager = false;
  try {
    const ownedOrg = await (prisma as any).organization?.findFirst?.({
      where: { ownerUserId: user.id },
      select: { id: true },
    });
    if (ownedOrg) {
      isManager = true;
    } else if (((prisma as any).orgMember || (prisma as any).organizationMember)?.findMany) {
      const allMembers = await ((prisma as any).orgMember || (prisma as any).organizationMember).findMany({
        select: { role: true, loginId: true, name: true, userId: true },
      }).catch(() => []);
      const normName = name.replace(/\s+/g, "");
      const memberships = Array.isArray(allMembers)
        ? allMembers.filter((m: any) => {
            if (m.userId && m.userId === user.id) return true;
            if (email && String(m.loginId || "").trim().toLowerCase() === email) return true;
            if (normName && String(m.name || "").replace(/\s+/g, "") === normName) return true;
            return false;
          })
        : await ((prisma as any).orgMember || (prisma as any).organizationMember).findMany({
        where: {
          OR: [
            ...(email ? [{ loginId: email }] : []),
            ...(name ? [{ name }] : []),
          ],
        },
        select: { role: true },
      });
      if (
        Array.isArray(memberships) &&
        memberships.some((m: any) => MANAGER_ROLES.has(String(m?.role || "").toLowerCase()))
      ) {
        isManager = true;
      } else if (Array.isArray(memberships) && memberships.length === 0) {
        // 組織メンバー未所属の単独アカウントは自身のワークスペース管理者扱い
        isManager = true;
      }
    } else {
      isManager = true;
    }
  } catch {
    isManager = false;
  }

  return {
    userId: user.id,
    email,
    name,
    isManager,
  };
}

export async function requireAuth(): Promise<
  { ctx: AccessContext; error: null } | { ctx: null; error: NextResponse }
> {
  const ctx = await getAccessContext();
  if (!ctx) {
    return {
      ctx: null,
      error: NextResponse.json({ error: "ログインが必要です" }, { status: 401 }),
    };
  }
  return { ctx, error: null };
}

export async function requireManager(): Promise<
  { ctx: AccessContext; error: null } | { ctx: null; error: NextResponse }
> {
  const res = await requireAuth();
  if (res.error) return res;
  if (!res.ctx.isManager) {
    return {
      ctx: null,
      error: NextResponse.json({ error: "管理者権限が必要です" }, { status: 403 }),
    };
  }
  return res;
}
