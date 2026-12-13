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
  isOrgRepresentative: boolean;
  organizationId: string | null;
  organizationName: string;
  accountType: "organization" | "personal";
  scopeKey: string;
  personalScopeKey: string;
};

export function getScopedDbKey(
  baseKey: string,
  ctx: AccessContext,
  forcePersonal = false
): string {
  const scope = forcePersonal ? ctx.personalScopeKey : ctx.scopeKey;
  return `${baseKey}__${scope}`;
}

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
  let isOrgRepresentative = false;
  const superAdminEmail = String(process.env.SUPER_ADMIN_EMAIL || "").trim().toLowerCase();
  if (superAdminEmail && email === superAdminEmail) {
    isOrgRepresentative = true;
  }
  let organizationId: string | null = null;
  let organizationName = "";

  try {
    const ownedOrg = await (prisma as any).organization?.findFirst?.({
      where: { ownerUserId: user.id },
      select: { id: true, name: true },
    });
    if (ownedOrg) {
      isManager = true;
      isOrgRepresentative = true;
      organizationId = String(ownedOrg.id);
      organizationName = String(ownedOrg.name || "");
    } else if (((prisma as any).orgMember || (prisma as any).organizationMember)?.findMany) {
      const memberModel = (prisma as any).orgMember || (prisma as any).organizationMember;
      const allMembers = await memberModel
        .findMany({
          select: { role: true, loginId: true, name: true, userId: true, organizationId: true },
        })
        .catch(() => []);
      const normName = name.replace(/\s+/g, "");
      const memberships = Array.isArray(allMembers)
        ? allMembers.filter((m: any) => {
            if (m.userId && m.userId === user.id) return true;
            if (email && String(m.loginId || "").trim().toLowerCase() === email) return true;
            if (normName && String(m.name || "").replace(/\s+/g, "") === normName) return true;
            return false;
          })
        : [];

      if (memberships.length > 0) {
        organizationId = memberships[0]?.organizationId ? String(memberships[0].organizationId) : null;
        if (organizationId) {
          const orgRow = await (prisma as any).organization
            ?.findUnique?.({ where: { id: organizationId }, select: { name: true } })
            .catch(() => null);
          organizationName = String(orgRow?.name || "");
        }
        if (memberships.some((m: any) => MANAGER_ROLES.has(String(m?.role || "").toLowerCase()))) {
          isManager = true;
        }
        const REP_ROLES = new Set(["master_admin", "owner", "代表"]);
        if (memberships.some((m: any) => REP_ROLES.has(String(m?.role || "").toLowerCase()))) {
          isOrgRepresentative = true;
        }
      } else {
        // 組織メンバー未所属の単独（個人）アカウント
        isManager = true;
      }
    } else {
      isManager = true;
    }
  } catch {
    isManager = false;
  }

  const accountType: "organization" | "personal" = organizationId ? "organization" : "personal";
  const personalScopeKey = `user:${user.id}`;
  const scopeKey = organizationId ? `org:${organizationId}` : personalScopeKey;

  return {
    userId: user.id,
    email,
    name,
    isManager,
    isOrgRepresentative,
    organizationId,
    organizationName: organizationName || (accountType === "personal" ? `${name || email} (個人)` : "所属組織"),
    accountType,
    scopeKey,
    personalScopeKey,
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
