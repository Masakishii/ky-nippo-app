import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireManager } from "@/lib/access";

const VALID_ROLES = new Set([
  "master_admin",
  "sub_admin",
  "sales",
  "foreman",
  "sub_leader",
  "worker",
  "guest_helper",
  "report_only",
]);

function parseCsvRows(csvText: string): string[][] {
  const clean = String(csvText || "").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(cell.trim());
        cell = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c !== ""));
}

export async function POST(req: Request) {
  const __guard = await requireManager();
  if (__guard.error) return __guard.error;

  try {
    const body = await req.json();
    const importType = body.type === "sites" ? "sites" : "members";
    const organizationId = String(body.organizationId || "default").trim() || "default";
    const csvText = String(body.csvText || "");

    const rows = parseCsvRows(csvText);
    if (rows.length === 0) {
      return NextResponse.json({ error: "CSVデータが空です" }, { status: 400 });
    }

    // 1行目がヘッダー行の場合はスキップ
    const first = rows[0].join(",");
    const dataRows =
      first.includes("氏名") ||
      first.includes("name") ||
      first.includes("現場名") ||
      first.includes("siteName")
        ? rows.slice(1)
        : rows;

    let importedCount = 0;
    const errors: string[] = [];

    if (importType === "members") {
      const branches = await (prisma as any).orgBranch.findMany({
        where: { organizationId },
      });
      const branchByName = new Map<string, string>();
      for (const b of branches) {
        if (b.name) branchByName.set(String(b.name).trim(), String(b.id));
      }

      for (let idx = 0; idx < dataRows.length; idx++) {
        const cols = dataRows[idx];
        // 列順: 氏名, 社員番号, 営業所名, 役割, 所属区分(employee/partner), 日当, 日払い上限, 残業単価, 手当単価, 電話, 緊急連絡先, CCUS_ID, ログインID
        const name = String(cols[0] || "").trim();
        if (!name) {
          errors.push(`${idx + 1}行目: 氏名が空のためスキップ`);
          continue;
        }
        const empNo = String(cols[1] || "").trim();
        const branchName = String(cols[2] || "").trim();
        const branchId = branchByName.get(branchName) || "";
        const rawRole = String(cols[3] || "worker").trim();
        const role = VALID_ROLES.has(rawRole) ? rawRole : "worker";
        const affiliation = cols[4] === "partner" || cols[4] === "協力会社" ? "partner" : "employee";
        const dailyWage = Math.round(Number(cols[5] || 12000)) || 12000;
        const dailyPayLimit = Math.round(Number(cols[6] || 10000)) || 10000;
        const overtimeRate = Math.round(Number(cols[7] || 2000)) || 2000;
        const allowanceRate = Math.round(Number(cols[8] || 1000)) || 1000;
        const phone = String(cols[9] || "").trim();
        const emergencyPhone = String(cols[10] || "").trim();
        const ccusId = String(cols[11] || "").trim();
        const loginId = String(cols[12] || "").trim();

        await (prisma as any).orgMember.create({
          data: {
            organizationId,
            branchId,
            empNo,
            name,
            loginId,
            role,
            permissionsJson: "{}",
            affiliation,
            status: "active",
            isActive: true,
            dailyWage,
            dailyPayLimit,
            overtimeRate,
            allowanceRate,
            phone,
            emergencyPhone,
            ccusId,
          },
        });
        importedCount += 1;
      }
    } else {
      for (let idx = 0; idx < dataRows.length; idx++) {
        const cols = dataRows[idx];
        // 列順: 現場名, 顧客・元請名, 請求単価, 統一人工日当, メモ
        const siteName = String(cols[0] || "").trim();
        if (!siteName) {
          errors.push(`${idx + 1}行目: 現場名が空のためスキップ`);
          continue;
        }
        const customerName = String(cols[1] || "").trim();
        const billingUnitPrice = Math.round(Number(cols[2] || 0)) || 0;
        const uniformDailyWage = Math.round(Number(cols[3] || 0)) || 0;
        const memo = String(cols[4] || "").trim();

        await (prisma as any).orgSite.create({
          data: {
            organizationId,
            customerName,
            siteName,
            billingUnitPrice,
            uniformDailyWage,
            memo,
          },
        });
        importedCount += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      importedCount,
      errors,
    });
  } catch (err) {
    console.error("POST /api/org/import error:", err);
    return NextResponse.json({ error: "CSV一括インポートに失敗しました" }, { status: 500 });
  }
}
