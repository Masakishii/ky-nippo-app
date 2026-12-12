import { prisma } from "@/lib/prisma";
import { AccessContext } from "@/lib/access";

const SYSTEM_SITE_KEYS = new Set(["COMMON_SHARED_POOL", "PRIVATE", "private_main_2026"]);

function isSystemSite(siteKey?: string, siteName?: string): boolean {
  const k = String(siteKey || "").trim();
  const n = String(siteName || "").trim();
  if (!n) return true;
  if (SYSTEM_SITE_KEYS.has(k) || k.toLowerCase().startsWith("private_")) return true;
  return false;
}

/**
 * 本体の現場マスタ (OrgSite / Site) を読み込み、工番リストへ未登録の現場を自動マージする
 */
export async function mergeCoreSitesIntoKouban(
  ctx: AccessContext,
  koubanList: any[]
): Promise<{ merged: any[]; addedCount: number }> {
  const list = Array.isArray(koubanList) ? [...koubanList] : [];
  const existingKeys = new Set(list.map((s) => String(s?.site_key || "").trim()));
  const existingNames = new Set(list.map((s) => String(s?.site_name || "").trim()));
  let addedCount = 0;

  try {
    if (ctx.organizationId) {
      const orgSites = await (prisma as any).orgSite
        ?.findMany?.({
          where: { organizationId: ctx.organizationId, isActive: true },
          orderBy: { createdAt: "desc" },
        })
        .catch(() => []);

      for (const s of Array.isArray(orgSites) ? orgSites : []) {
        const sName = String(s?.siteName || "").trim();
        const sKey = `orgsite_${s.id}`;
        if (!sName || existingKeys.has(sKey) || existingNames.has(sName)) continue;

        list.push({
          site_key: sKey,
          site_name: sName,
          kouban_no: "",
          prime_contractor: "",
          client_name: String(s?.customerName || "").trim(),
          dispatch_start: "",
          dispatch_end: "",
          dispatch_members: [],
          note: String(s?.memo || "").trim(),
          work_history: [],
          created_at: s?.createdAt ? new Date(s.createdAt).getTime() : Date.now(),
          isUnorganized: true,
        });
        existingKeys.add(sKey);
        existingNames.add(sName);
        addedCount++;
      }
    } else {
      const mySites = await (prisma as any).site
        ?.findMany?.({
          where: { userId: ctx.userId },
          orderBy: { createdAt: "desc" },
        })
        .catch(() => []);

      for (const s of Array.isArray(mySites) ? mySites : []) {
        const sName = String(s?.siteName || "").trim();
        const sKey = `site_${s.id}`;
        if (!sName || existingKeys.has(sKey) || existingNames.has(sName)) continue;

        list.push({
          site_key: sKey,
          site_name: sName,
          kouban_no: "",
          prime_contractor: "",
          client_name: String(s?.customerName || "").trim(),
          dispatch_start: "",
          dispatch_end: "",
          dispatch_members: [],
          note: String(s?.memo || "").trim(),
          work_history: [],
          created_at: s?.createdAt ? new Date(s.createdAt).getTime() : Date.now(),
          isUnorganized: true,
        });
        existingKeys.add(sKey);
        existingNames.add(sName);
        addedCount++;
      }
    }
  } catch (e) {
    console.error("mergeCoreSitesIntoKouban error:", e);
  }

  return { merged: list, addedCount };
}

/**
 * 工番管理で登録・更新された現場を、本体の現場マスタ (OrgSite / Site) へ未登録分のみ自動追加する
 */
export async function syncKoubanSitesToCore(
  ctx: AccessContext,
  koubanItems: any[]
): Promise<void> {
  if (!Array.isArray(koubanItems) || koubanItems.length === 0) return;

  try {
    if (ctx.organizationId) {
      const existing = await (prisma as any).orgSite
        ?.findMany?.({
          where: { organizationId: ctx.organizationId },
          select: { siteName: true },
        })
        .catch(() => []);
      const nameSet = new Set(
        (Array.isArray(existing) ? existing : []).map((x: any) => String(x?.siteName || "").trim())
      );

      for (const item of koubanItems) {
        const sName = String(item?.site_name || "").trim();
        if (isSystemSite(item?.site_key, sName) || nameSet.has(sName)) continue;
        const customerName = String(item?.client_name || item?.prime_contractor || "").trim();
        const memoParts = [
          item?.kouban_no ? `工番:${item.kouban_no}` : "",
          item?.note ? String(item.note).trim() : "",
        ].filter(Boolean);

        await (prisma as any).orgSite
          ?.create?.({
            data: {
              organizationId: ctx.organizationId,
              siteName: sName,
              customerName,
              memo: memoParts.join(" / "),
              isActive: true,
            },
          })
          .catch(() => {});
        nameSet.add(sName);
      }
    } else {
      const existing = await (prisma as any).site
        ?.findMany?.({
          where: { userId: ctx.userId },
          select: { siteName: true },
        })
        .catch(() => []);
      const nameSet = new Set(
        (Array.isArray(existing) ? existing : []).map((x: any) => String(x?.siteName || "").trim())
      );

      for (const item of koubanItems) {
        const sName = String(item?.site_name || "").trim();
        if (isSystemSite(item?.site_key, sName) || nameSet.has(sName)) continue;
        const customerName = String(item?.client_name || item?.prime_contractor || "未設定").trim();
        const memoParts = [
          item?.kouban_no ? `工番:${item.kouban_no}` : "",
          item?.note ? String(item.note).trim() : "",
        ].filter(Boolean);

        await (prisma as any).site
          ?.create?.({
            data: {
              userId: ctx.userId,
              siteName: sName,
              customerName,
              memo: memoParts.join(" / "),
            },
          })
          .catch(() => {});
        nameSet.add(sName);
      }
    }
  } catch (e) {
    console.error("syncKoubanSitesToCore error:", e);
  }
}
