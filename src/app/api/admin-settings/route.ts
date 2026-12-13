import { recordAuditLog } from "@/lib/audit";
import { sendExternalNotification } from "@/lib/notify";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireManager } from "@/lib/access";

const ALLOWED_KEYS = new Set([
  "ky_nippo_fieldnotes_v1",
  "ky_nippo_photo_ledgers_v1",
  "ky_nippo_health_checks_v1",
  "ky_nippo_sticky_boards_v1",
  "ky_nippo_logmemo_notes_v1",
  "ky_nippo_kouban_sites_v1",
  "ky_nippo_hiyari_reports_v1",
  "ky_nippo_studio_form_submissions_v1",
  "ky_nippo_studio_forms_v1",
  "ky_nippo_branch_fleet_v1",
  "ky_nippo_customer_profiles_v1",
  "ky_nippo_report_archives_v1",
  "ky_nippo_report_studio_v1",
  "ky_nippo_audit_logs_v1",
  "ky_nippo_board_sync_v1",
  "ky_nippo_card_state_v1",
  "ky_nippo_ledger_entries_v1",
  "ky_nippo_rate_change_rules_v1",
  "ky_nippo_baseup_rules_v1",
  "ky_nippo_worker_adj_v1",
  "ky_nippo_statutory_policy_v1",
  "ky_nippo_retired_users_v1",
  "ky_nippo_tenure_rules_v1",
  "ky_nippo_worker_hire_dates_v1",
  "ky_nippo_debt_balances_v1",
  "ky_nippo_debt_repay_reports_v1",
  "ky_nippo_reimburse_cash1000_v1",
  "ky_nippo_material_reimburse_v1",
  "ky_nippo_debt_min_tenure_v1",
  "ky_nippo_debt_plans_v1",
  "ky_nippo_external_notify_v1",
  "ky_nippo_bank_accounts_v1",
  "ky_nippo_visibility_policy_v1",
  "ky_nippo_point_unit_policy_v1",
  "ky_nippo_kentaikyo_ccus_settings_v1",
]);

function safeParse(json: string, fallback: any = null) {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

export async function GET() {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const rows = await (prisma as any).adminSetting.findMany();
    const rawMap: Record<string, any> = {};
    for (const row of rows) {
      rawMap[row.key] = safeParse(row.valueJson, null);
    }

    if (guard.ctx.isManager) {
      return NextResponse.json({ settings: rawMap, isManager: true });
    }

    // 一般作業員向け：本人分・計算に必要な最小限のみにサーバー側で絞り込み
    const myName = guard.ctx.name;
    const filtered: Record<string, any> = {};

    if (rawMap.ky_nippo_kentaikyo_ccus_settings_v1) {
      filtered.ky_nippo_kentaikyo_ccus_settings_v1 = rawMap.ky_nippo_kentaikyo_ccus_settings_v1;
    }
    if (rawMap.ky_nippo_point_unit_policy_v1) {
      filtered.ky_nippo_point_unit_policy_v1 = rawMap.ky_nippo_point_unit_policy_v1;
    }
    if (rawMap.ky_nippo_visibility_policy_v1) {
      filtered.ky_nippo_visibility_policy_v1 = rawMap.ky_nippo_visibility_policy_v1;
    }
    if (rawMap.ky_nippo_baseup_rules_v1) {
      filtered.ky_nippo_baseup_rules_v1 = rawMap.ky_nippo_baseup_rules_v1;
    }
    if (rawMap.ky_nippo_tenure_rules_v1) {
      filtered.ky_nippo_tenure_rules_v1 = rawMap.ky_nippo_tenure_rules_v1;
    }
    if (rawMap.ky_nippo_statutory_policy_v1) {
      filtered.ky_nippo_statutory_policy_v1 = rawMap.ky_nippo_statutory_policy_v1;
    }
    if (rawMap.ky_nippo_debt_min_tenure_v1 !== undefined) {
      filtered.ky_nippo_debt_min_tenure_v1 = rawMap.ky_nippo_debt_min_tenure_v1;
    }
    if (Array.isArray(rawMap.ky_nippo_rate_change_rules_v1)) {
      filtered.ky_nippo_rate_change_rules_v1 = rawMap.ky_nippo_rate_change_rules_v1.filter(
        (r: any) => !r.targetPerson || r.targetPerson === "ALL" || r.targetPerson === myName
      );
    }
    if (Array.isArray(rawMap.ky_nippo_worker_adj_v1)) {
      // 個別調整は本人の金額計算用のみ渡し、管理メモは除外
      filtered.ky_nippo_worker_adj_v1 = rawMap.ky_nippo_worker_adj_v1
        .filter((a: any) => a.targetPerson === myName)
        .map((a: any) => ({ ...a, memo: "" }));
    }
    if (rawMap.ky_nippo_worker_hire_dates_v1 && myName && rawMap.ky_nippo_worker_hire_dates_v1[myName]) {
      filtered.ky_nippo_worker_hire_dates_v1 = {
        [myName]: rawMap.ky_nippo_worker_hire_dates_v1[myName],
      };
    }
    if (rawMap.ky_nippo_retired_users_v1 && myName && rawMap.ky_nippo_retired_users_v1[myName]) {
      filtered.ky_nippo_retired_users_v1 = {
        [myName]: rawMap.ky_nippo_retired_users_v1[myName],
      };
    }
    if (rawMap.ky_nippo_debt_balances_v1 && myName && rawMap.ky_nippo_debt_balances_v1[myName] !== undefined) {
      filtered.ky_nippo_debt_balances_v1 = {
        [myName]: rawMap.ky_nippo_debt_balances_v1[myName],
      };
    }
    if (rawMap.ky_nippo_debt_plans_v1 && myName && rawMap.ky_nippo_debt_plans_v1[myName]) {
      filtered.ky_nippo_debt_plans_v1 = {
        [myName]: rawMap.ky_nippo_debt_plans_v1[myName],
      };
    }
    if (Array.isArray(rawMap.ky_nippo_debt_repay_reports_v1)) {
      filtered.ky_nippo_debt_repay_reports_v1 = rawMap.ky_nippo_debt_repay_reports_v1.filter(
        (r: any) => r.personName === myName
      );
    }

    return NextResponse.json({ settings: filtered, isManager: false });
  } catch (err) {
    console.error("GET /api/admin-settings error:", err);
    return NextResponse.json({ error: "設定の取得に失敗しました" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const guard = await requireManager();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const entries: Record<string, any> =
      body.entries && typeof body.entries === "object"
        ? body.entries
        : body.key
        ? { [body.key]: body.value }
        : {};

    for (const [k, v] of Object.entries(entries)) {
      if (!ALLOWED_KEYS.has(k)) continue;
      await (prisma as any).adminSetting.upsert({
        where: { key: k },
        update: { valueJson: JSON.stringify(v) },
        create: { key: k, valueJson: JSON.stringify(v) },
      });
    }

    const changedKeys = Object.keys(entries).filter((k) => ALLOWED_KEYS.has(k));
      if (changedKeys.length > 0) {
        await recordAuditLog({
          actorId: guard.ctx.userId,
          actorName: guard.ctx.name,
          actorEmail: guard.ctx.email,
          action: "update_admin_settings",
          targetKey: changedKeys.join(", "),
          summary: `設定・単価・債務データを更新（${changedKeys.join(", ")}）`,
          detail: entries,
        });
      }
      return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PUT /api/admin-settings error:", err);
    return NextResponse.json({ error: "設定の保存に失敗しました" }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const guard = await requireAuth();
  if (guard.error) return guard.error;

  try {
    const body = await req.json();
    const myName = guard.ctx.name;
    if (!myName) {
      return NextResponse.json({ error: "ユーザー名が未設定です" }, { status: 400 });
    }

    if (body.action === "report_debt_repay") {
      const key = "ky_nippo_debt_repay_reports_v1";
      const row = await (prisma as any).adminSetting.findUnique({ where: { key } });
      const list = row ? safeParse(row.valueJson, []) : [];
      const entry = {
        id: "dr-" + Date.now(),
        personName: myName,
        mode: body.mode === "partial" ? "partial" : "full",
        amount: Math.max(0, Number(body.amount || 0)),
        memo: String(body.memo || "").trim().slice(0, 200),
        status: "pending",
        reportedAt: new Date().toISOString().slice(0, 10),
      };
      const next = [entry, ...(Array.isArray(list) ? list : [])];
      await (prisma as any).adminSetting.upsert({
        where: { key },
        update: { valueJson: JSON.stringify(next) },
        create: { key, valueJson: JSON.stringify(next) },
      });
      void sendExternalNotification({
        event: "debt_report",
        title: "債務入金の事前報告",
        body: `作業員：${myName}\n区分：${entry.mode === "full" ? "全額入金（基本）" : "一部入金"}\n金額：¥${entry.amount.toLocaleString()}${entry.memo ? `\nメモ：${entry.memo}` : ""}`,
      }).catch(() => {});
      return NextResponse.json({ ok: true, entry });
    }

    if (body.action === "consent_debt_half_weekly") {
      const key = "ky_nippo_debt_plans_v1";
      const row = await (prisma as any).adminSetting.findUnique({ where: { key } });
      const map = row ? safeParse(row.valueJson, {}) : {};
      const cur = map[myName] || {
        consentedHalfWeekly: false,
        trusted: false,
        planType: "lump_sum",
        fixedAmount: 10000,
        installmentCount: 6,
        prioritizeRegularAllowances: false,
        regularAllowanceNote: "職長・運転手手当を優先充当",
      };
      const consented = Boolean(body.consentedHalfWeekly);
      map[myName] = {
        ...cur,
        consentedHalfWeekly: consented,
        planType: consented ? "half_weekly" : "lump_sum",
      };
      await (prisma as any).adminSetting.upsert({
        where: { key },
        update: { valueJson: JSON.stringify(map) },
        create: { key, valueJson: JSON.stringify(map) },
      });
      void sendExternalNotification({
        event: "debt_report",
        title: "債務回収の同意ステータス変更",
        body: `作業員：${myName}\n状態：${consented ? "週払い半分回収に同意" : "不同意（一括請求）"}`,
      }).catch(() => {});
      return NextResponse.json({ ok: true });
    }

    if (body.action === "mark_retired_exported") {
      const key = "ky_nippo_retired_users_v1";
      const row = await (prisma as any).adminSetting.findUnique({ where: { key } });
      const map = row ? safeParse(row.valueJson, {}) : {};
      if (map[myName]) {
        map[myName] = { ...map[myName], exportedOnce: true };
        await (prisma as any).adminSetting.upsert({
          where: { key },
          update: { valueJson: JSON.stringify(map) },
          create: { key, valueJson: JSON.stringify(map) },
        });
      }
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "不正な操作です" }, { status: 400 });
  } catch (err) {
    console.error("PATCH /api/admin-settings error:", err);
    return NextResponse.json({ error: "更新に失敗しました" }, { status: 500 });
  }
}
