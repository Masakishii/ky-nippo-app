"use client";

import React, { useEffect, useState, useMemo } from "react";
import {
  parseMemberProfile,
  buildPermissionsJsonWithProfile,
  calcAgeFromBirthDate,
  KENTAIKYO_METHOD_LABELS,
  CCUS_LEVEL_LABELS,
  CCUS_POSITION_LABELS,
  KentaikyoMethod,
  CcusCardLevel,
  CcusPosition,
} from "@/lib/memberProfile";

export interface SiteComplianceMeta {
  ccusSiteId: string;
  kentaikyoSupplyMode: "self" | "prime_supplied" | "exempt"; // 自社納付 | 元請現物支給 | 対象外
}

export interface KentaikyoCcusSettings {
  contractorNumber: string; // 建退共 共済契約者番号
  defaultStampUnit: number; // 掛金日額（既定320円）
  extraStampOver16h: boolean; // 1日16h(残業8h)以上で追加1日カウント
  ccusOperatorId: string; // CCUS事業者ID (14桁)
  ccusOperatorName: string; // CCUS事業者名
  siteMap: Record<string, SiteComplianceMeta>;
}

const DEFAULT_SETTINGS: KentaikyoCcusSettings = {
  contractorNumber: "",
  defaultStampUnit: 320,
  extraStampOver16h: true,
  ccusOperatorId: "",
  ccusOperatorName: "",
  siteMap: {},
};

type Props = {
  records: any[];
  members: any[];
  orgSites: any[];
  companyName: string;
  defaultMonth: string;
  onRefreshMembers: () => void;
  onShowToast: (msg: string) => void;
};

export default function KentaikyoCcusPanel({
  records,
  members,
  orgSites,
  companyName,
  defaultMonth,
  onRefreshMembers,
  onShowToast,
}: Props) {
  const [tab, setTab] = useState<"kentaikyo" | "ccus" | "registry" | "master">("kentaikyo");
  const [targetMonth, setTargetMonth] = useState<string>(() => {
    if (/^\d{4}-\d{2}$/.test(defaultMonth)) return defaultMonth;
    return new Date().toISOString().slice(0, 7);
  });
  const [settings, setSettings] = useState<KentaikyoCcusSettings>(DEFAULT_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, any>>({});

  useEffect(() => {
    fetch("/api/admin-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const raw = data?.settings?.ky_nippo_kentaikyo_ccus_settings_v1;
        if (raw && typeof raw === "object") {
          setSettings({
            contractorNumber: String(raw.contractorNumber || ""),
            defaultStampUnit: Number(raw.defaultStampUnit || 320),
            extraStampOver16h: raw.extraStampOver16h !== false,
            ccusOperatorId: String(raw.ccusOperatorId || ""),
            ccusOperatorName: String(raw.ccusOperatorName || companyName || ""),
            siteMap: raw.siteMap && typeof raw.siteMap === "object" ? raw.siteMap : {},
          });
        } else {
          setSettings((prev) => ({ ...prev, ccusOperatorName: prev.ccusOperatorName || companyName }));
        }
      })
      .catch(() => {});
  }, [companyName]);

  const handleSaveSettings = async (nextSettings: KentaikyoCcusSettings = settings) => {
    setSettings(nextSettings);
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "ky_nippo_kentaikyo_ccus_settings_v1",
          value: nextSettings,
        }),
      });
      if (res.ok) {
        onShowToast("建退共・CCUSの事業者・現場設定を保存しました");
      } else {
        onShowToast("設定の保存に失敗しました");
      }
    } catch {
      onShowToast("通信エラーが発生しました");
    } finally {
      setSavingSettings(false);
    }
  };

  // 全現場リスト（OrgSite + 日報に登場する現場名）
  const allSiteNames = useMemo(() => {
    const s = new Set<string>();
    (orgSites || []).forEach((os: any) => {
      if (os?.siteName) s.add(String(os.siteName).trim());
    });
    (records || []).forEach((r: any) => {
      if (r?.siteName) s.add(String(r.siteName).trim());
    });
    return Array.from(s).filter(Boolean).sort();
  }, [orgSites, records]);

  // 対象月のレコード抽出
  const monthRecords = useMemo(() => {
    return (records || [])
      .filter((r: any) => String(r.workDate || "").slice(0, 7) === targetMonth)
      .sort((a: any, b: any) => String(a.workDate).localeCompare(String(b.workDate)));
  }, [records, targetMonth]);

  // メンバー正規化マップ
  const memberByNormName = useMemo(() => {
    const map = new Map<string, any>();
    (members || []).forEach((m: any) => {
      const norm = String(m.name || "").replace(/\s+/g, "");
      if (norm) map.set(norm, m);
    });
    return map;
  }, [members]);

  // 建退共 月次集計データ
  const kentaikyoSummary = useMemo(() => {
    const [yStr, mStr] = targetMonth.split("-");
    const daysInMonth = new Date(Number(yStr || 2026), Number(mStr || 1), 0).getDate() || 31;

    type WorkerAcc = {
      member: any | null;
      name: string;
      enrolled: boolean;
      kentaikyoNumber: string;
      method: KentaikyoMethod;
      unitPrice: number;
      dayFlags: Record<number, { selfDays: number; primeDays: number; hours: number }>;
    };

    const accMap = new Map<string, WorkerAcc>();

    // まず登録済み加入対象メンバーを初期化
    (members || []).forEach((m: any) => {
      const pf = parseMemberProfile(m);
      const norm = String(m.name || "").replace(/\s+/g, "");
      if (!norm) return;
      accMap.set(norm, {
        member: m,
        name: m.name,
        enrolled: pf.kentaikyoEnrolled,
        kentaikyoNumber: pf.kentaikyoNumber,
        method: pf.kentaikyoMethod,
        unitPrice: pf.kentaikyoDailyUnit > 0 ? pf.kentaikyoDailyUnit : settings.defaultStampUnit || 320,
        dayFlags: {},
      });
    });

    // 日報から出面を集計（同日複数現場の重複は1日として合算、16h超オプション対応）
    monthRecords.forEach((r: any) => {
      const siteName = String(r.siteName || "").trim();
      const siteMeta = settings.siteMap[siteName] || { ccusSiteId: "", kentaikyoSupplyMode: "self" };
      if (siteMeta.kentaikyoSupplyMode === "exempt") return;

      const dayNum = Number(String(r.workDate || "").slice(8, 10));
      if (!dayNum || dayNum < 1 || dayNum > 31) return;

      const wList: any[] =
        Array.isArray(r.workersList) && r.workersList.length > 0
          ? r.workersList
          : r.workerName
          ? [{ name: r.workerName, jobType: r.jobType || "土工", overtimeHours: 0 }]
          : [];

      wList.forEach((w: any) => {
        const rawName = String(w.name || "").trim();
        const norm = rawName.replace(/\s+/g, "");
        if (!norm) return;

        let entry = accMap.get(norm);
        if (!entry) {
          const matched = memberByNormName.get(norm) || null;
          const pf = matched ? parseMemberProfile(matched) : null;
          entry = {
            member: matched,
            name: matched?.name || rawName,
            enrolled: pf ? pf.kentaikyoEnrolled : false,
            kentaikyoNumber: pf?.kentaikyoNumber || "",
            method: pf?.kentaikyoMethod || "electronic",
            unitPrice:
              pf && pf.kentaikyoDailyUnit > 0 ? pf.kentaikyoDailyUnit : settings.defaultStampUnit || 320,
            dayFlags: {},
          };
          accMap.set(norm, entry);
        }

        const cur = entry.dayFlags[dayNum] || { selfDays: 0, primeDays: 0, hours: 0 };
        const workHours = 8 + Number(w.overtimeHours || 0) + Number(w.lateNightHours || 0);
        cur.hours += workHours;
        const stampCount = settings.extraStampOver16h && cur.hours >= 16 ? 2 : 1;

        if (siteMeta.kentaikyoSupplyMode === "prime_supplied") {
          cur.primeDays = Math.max(cur.primeDays, stampCount);
        } else {
          cur.selfDays = Math.max(cur.selfDays, stampCount);
        }
        entry.dayFlags[dayNum] = cur;
      });
    });

    const rows = Array.from(accMap.values()).map((e) => {
      let selfStamps = 0;
      let primeStamps = 0;
      let workDays = 0;
      for (let d = 1; d <= daysInMonth; d++) {
        const df = e.dayFlags[d];
        if (df) {
          workDays += 1;
          selfStamps += df.selfDays;
          // 同日に自社と元請支給が重なった場合は自社分優先で調整
          if (df.selfDays === 0) {
            primeStamps += df.primeDays;
          }
        }
      }
      const totalStamps = selfStamps + primeStamps;
      const selfAmount = e.enrolled ? selfStamps * e.unitPrice : 0;
      const totalAmount = e.enrolled ? totalStamps * e.unitPrice : 0;
      return {
        ...e,
        workDays,
        selfStamps,
        primeStamps,
        totalStamps,
        selfAmount,
        totalAmount,
      };
    });

    return { daysInMonth, rows };
  }, [members, monthRecords, memberByNormName, settings, targetMonth]);

  // CCUS 就業履歴明細データ
  const ccusHistoryRows = useMemo(() => {
    const list: Array<{
      workDate: string;
      siteName: string;
      customerName: string;
      ccusSiteId: string;
      workerName: string;
      ccusId: string;
      cardLevel: CcusCardLevel;
      jobCategory: string;
      position: CcusPosition;
      kentaikyoLinked: boolean;
      kentaikyoEnrolled: boolean;
      overtimeHours: number;
      isNightShift: boolean;
      hasWarning: string;
    }> = [];

    monthRecords.forEach((r: any) => {
      const siteName = String(r.siteName || "").trim();
      const siteMeta = settings.siteMap[siteName] || { ccusSiteId: "", kentaikyoSupplyMode: "self" };
      const wList: any[] =
        Array.isArray(r.workersList) && r.workersList.length > 0
          ? r.workersList
          : r.workerName
          ? [{ name: r.workerName, jobType: r.jobType || "土工", overtimeHours: 0 }]
          : [];

      wList.forEach((w: any) => {
        const rawName = String(w.name || "").trim();
        const norm = rawName.replace(/\s+/g, "");
        if (!norm) return;
        const m = memberByNormName.get(norm);
        const pf = m ? parseMemberProfile(m) : null;
        const ccusId = String(m?.ccusId || "").trim();

        const warnings: string[] = [];
        if (!ccusId) warnings.push("技能者ID未登録");
        else if (ccusId.replace(/\D/g, "").length !== 14) warnings.push("技能者ID桁数確認(14桁)");
        if (!siteMeta.ccusSiteId) warnings.push("現場ID未設定");

        list.push({
          workDate: String(r.workDate || "").slice(0, 10),
          siteName,
          customerName: String(r.customerName || ""),
          ccusSiteId: siteMeta.ccusSiteId,
          workerName: m?.name || rawName,
          ccusId,
          cardLevel: pf?.ccusCardLevel || "",
          jobCategory: w.jobType || pf?.ccusJobCategory || "土工",
          position: pf?.ccusPosition || "worker",
          kentaikyoLinked: pf ? pf.ccusKentaikyoLinked : false,
          kentaikyoEnrolled: pf ? pf.kentaikyoEnrolled : false,
          overtimeHours: Number(w.overtimeHours || 0),
          isNightShift: Boolean(w.isNightShift),
          hasWarning: warnings.join(" / "),
        });
      });
    });

    return list;
  }, [monthRecords, memberByNormName, settings]);

  const downloadCsvFile = (filename: string, rows: string[][]) => {
    const csv =
      "\uFEFF" +
      rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ① 建退共 電子申請方式（就労実績報告）CSV出力
  const exportKentaikyoElectronicCsv = () => {
    const enrolledRows = kentaikyoSummary.rows.filter((r) => r.enrolled);
    if (enrolledRows.length === 0) {
      onShowToast("建退共の加入対象メンバーがいません（「登録・一括設定」タブから加入対象にチェックしてください）");
      return;
    }
    const dayHeaders = Array.from({ length: kentaikyoSummary.daysInMonth }, (_, i) => `${i + 1}日`);
    const header = [
      "対象年月",
      "共済契約者番号",
      "被共済者番号",
      "氏名",
      "納付方式",
      "実出勤日数",
      "自社納付ポイント(日)",
      "元請支給ポイント(日)",
      "合計ポイント(日)",
      "掛金日額(円)",
      "自社納付掛金額(円)",
      ...dayHeaders,
    ];
    const body = enrolledRows.map((r) => {
      const days = Array.from({ length: kentaikyoSummary.daysInMonth }, (_, i) => {
        const df = r.dayFlags[i + 1];
        if (!df) return "0";
        return String(df.selfDays || df.primeDays || 0);
      });
      return [
        targetMonth,
        settings.contractorNumber || "",
        r.kentaikyoNumber || "未登録",
        r.name,
        KENTAIKYO_METHOD_LABELS[r.method],
        String(r.workDays),
        String(r.selfStamps),
        String(r.primeStamps),
        String(r.totalStamps),
        String(r.unitPrice),
        String(r.selfAmount),
        ...days,
      ];
    });
    downloadCsvFile(`建退共_就労実績_電子申請CSV_${targetMonth}.csv`, [header, ...body]);
    onShowToast("建退共の月次就労実績・電子申請用CSVを出力しました");
  };

  // ② 建退共 共済証紙 貼付・受払管理簿CSV出力
  const exportKentaikyoStampLedgerCsv = () => {
    const enrolledRows = kentaikyoSummary.rows.filter((r) => r.enrolled);
    const header = [
      "対象年月",
      "氏名",
      "被共済者番号(手帳番号)",
      "納付方式",
      "証紙単価(円)",
      "自社貼付・納付枚数",
      "元請現物支給枚数",
      "当月合計枚数",
      "自社負担掛金額(円)",
      "当月掛金総額(円)",
    ];
    const body = enrolledRows.map((r) => [
      targetMonth,
      r.name,
      r.kentaikyoNumber || "",
      KENTAIKYO_METHOD_LABELS[r.method],
      String(r.unitPrice),
      String(r.selfStamps),
      String(r.primeStamps),
      String(r.totalStamps),
      String(r.selfAmount),
      String(r.totalAmount),
    ]);
    downloadCsvFile(`建退共_証紙受払貼付管理表_${targetMonth}.csv`, [header, ...body]);
    onShowToast("共済証紙の受払・貼付管理表CSVを出力しました");
  };

  // ③ CCUS 就業履歴一括登録CSV出力
  const exportCcusWorkHistoryCsv = () => {
    if (ccusHistoryRows.length === 0) {
      onShowToast("対象月の稼働記録がありません");
      return;
    }
    const header = [
      "就業年月日",
      "CCUS現場ID(14桁)",
      "現場名",
      "元請・顧客名",
      "CCUS事業者ID(14桁)",
      "事業者名",
      "CCUS技能者ID(14桁)",
      "技能者氏名",
      "カードレベル",
      "職種",
      "立場区分",
      "夜勤区分",
      "残業時間(h)",
      "建退共手帳所持",
      "建退共CCUS連携",
      "チェック状態",
    ];
    const body = ccusHistoryRows.map((row) => [
      row.workDate,
      row.ccusSiteId || "",
      row.siteName,
      row.customerName,
      settings.ccusOperatorId || "",
      settings.ccusOperatorName || companyName,
      row.ccusId || "",
      row.workerName,
      CCUS_LEVEL_LABELS[row.cardLevel]?.label || "未設定",
      row.jobCategory,
      CCUS_POSITION_LABELS[row.position],
      row.isNightShift ? "夜勤" : "日勤",
      String(row.overtimeHours),
      row.kentaikyoEnrolled ? "有" : "無",
      row.kentaikyoEnrolled && row.kentaikyoLinked ? "連携する(1)" : "対象外(0)",
      row.hasWarning || "OK",
    ]);
    downloadCsvFile(`CCUS_就業履歴データ_${targetMonth}.csv`, [header, ...body]);
    onShowToast("CCUS就業履歴CSVを出力しました");
  };

  // ④ 現場提出用 作業員名簿（CCUS・建退共・社会保険・資格・免許・緊急連絡先）CSV出力
  const exportGreenFileRosterCsv = () => {
    const activeMembers = (members || []).filter((m: any) => m.status !== "retired" && m.isActive !== false);
    const header = [
      "社員番号",
      "氏名",
      "生年月日",
      "年齢",
      "現住所",
      "携帯番号",
      "緊急連絡先氏名",
      "続柄",
      "緊急連絡先電話",
      "CCUS技能者ID",
      "CCUSレベル",
      "職種",
      "立場",
      "健康保険",
      "年金保険",
      "雇用保険",
      "建退共加入",
      "建退共被共済者番号",
      "建退共方式",
      "運転免許種別",
      "免許有効期限",
      "保有資格一覧",
    ];
    const body = activeMembers.map((m: any) => {
      const pf = parseMemberProfile(m);
      const age = calcAgeFromBirthDate(pf.birthDate);
      return [
        m.empNo || "",
        m.name || "",
        pf.birthDate || "",
        age !== null ? `${age}歳` : "",
        pf.address || "",
        m.phone || "",
        pf.emergencyName || "",
        pf.emergencyRelation || "",
        pf.emergencyPhone || m.emergencyPhone || "",
        m.ccusId || "",
        CCUS_LEVEL_LABELS[pf.ccusCardLevel]?.label || "未登録",
        pf.ccusJobCategory || "土工",
        CCUS_POSITION_LABELS[pf.ccusPosition],
        pf.healthInsType || "",
        pf.pensionType || "",
        pf.employmentInsType || "",
        pf.kentaikyoEnrolled ? "加入" : "未加入",
        pf.kentaikyoNumber || "",
        pf.kentaikyoEnrolled ? KENTAIKYO_METHOD_LABELS[pf.kentaikyoMethod] : "-",
        pf.hasDriverLicense ? pf.driverLicenseTypes.join("・") : "なし",
        pf.hasDriverLicense ? pf.driverLicenseExpiry : "",
        pf.qualifications || "",
      ];
    });
    downloadCsvFile(`作業員名簿_CCUS_建退共_社保一覧_${targetMonth}.csv`, [header, ...body]);
    onShowToast("グリーンファイル・現場提出用の作業員名簿CSVを出力しました");
  };

  // 作業員ごとの建退共・CCUS情報をクイック保存
  const getMemberDraft = (m: any) => {
    if (edits[m.id]) return edits[m.id];
    const pf = parseMemberProfile(m);
    return {
      ccusId: m.ccusId || "",
      ccusCardLevel: pf.ccusCardLevel,
      ccusJobCategory: pf.ccusJobCategory,
      ccusPosition: pf.ccusPosition,
      ccusKentaikyoLinked: pf.ccusKentaikyoLinked,
      kentaikyoEnrolled: pf.kentaikyoEnrolled,
      kentaikyoNumber: pf.kentaikyoNumber,
      kentaikyoMethod: pf.kentaikyoMethod,
      kentaikyoDailyUnit: pf.kentaikyoDailyUnit,
      healthInsType: pf.healthInsType,
      pensionType: pf.pensionType,
      employmentInsType: pf.employmentInsType,
    };
  };

  const updateDraft = (memberId: string, baseMember: any, patch: Record<string, any>) => {
    const current = getMemberDraft(baseMember);
    setEdits((prev) => ({
      ...prev,
      [memberId]: { ...current, ...patch },
    }));
  };

  const saveMemberCompliance = async (m: any) => {
    const draft = getMemberDraft(m);
    const existingPf = parseMemberProfile(m);
    const nextPf = {
      ...existingPf,
      ccusCardLevel: draft.ccusCardLevel as CcusCardLevel,
      ccusJobCategory: String(draft.ccusJobCategory || "土工"),
      ccusPosition: draft.ccusPosition as CcusPosition,
      ccusKentaikyoLinked: Boolean(draft.ccusKentaikyoLinked),
      kentaikyoEnrolled: Boolean(draft.kentaikyoEnrolled),
      kentaikyoNumber: String(draft.kentaikyoNumber || "").trim(),
      kentaikyoMethod: draft.kentaikyoMethod as KentaikyoMethod,
      kentaikyoDailyUnit: Math.max(0, Math.round(Number(draft.kentaikyoDailyUnit || 0))),
      healthInsType: String(draft.healthInsType || ""),
      pensionType: String(draft.pensionType || ""),
      employmentInsType: String(draft.employmentInsType || ""),
    };

    const permissionsJson = buildPermissionsJsonWithProfile(m.permissionsJson, nextPf);
    setSavingMemberId(m.id);
    try {
      const res = await fetch("/api/org/members", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...m,
          ccusId: String(draft.ccusId || "").trim(),
          permissionsJson,
        }),
      });
      if (!res.ok) throw new Error();
      setEdits((prev) => {
        const next = { ...prev };
        delete next[m.id];
        return next;
      });
      onRefreshMembers();
      onShowToast(`${m.name} の建退共・CCUS登録情報を保存しました`);
    } catch {
      onShowToast("メンバー情報の保存に失敗しました");
    } finally {
      setSavingMemberId(null);
    }
  };

  const enrolledSummaryRows = kentaikyoSummary.rows.filter((r) => r.enrolled);
  const totalSelfStamps = enrolledSummaryRows.reduce((s, r) => s + r.selfStamps, 0);
  const totalPrimeStamps = enrolledSummaryRows.reduce((s, r) => s + r.primeStamps, 0);
  const totalSelfCost = enrolledSummaryRows.reduce((s, r) => s + r.selfAmount, 0);

  return (
    <div className="bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-4 text-slate-900">
      {/* ヘッダー */}
      <div className="border-b-2 border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold bg-indigo-800 text-white px-2 py-0.5 rounded">
            電子申請・共済証紙320円・CCUS就業履歴CSV対応
          </span>
          <h2 className="text-lg font-bold tracking-wider mt-1">
            🏗️ 建退共（建設業退職金共済）＆ 建設キャリアアップ（CCUS）情報処理
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-bold text-slate-700">集計対象月：</label>
          <input
            type="month"
            value={targetMonth}
            onChange={(e) => setTargetMonth(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono font-bold border-2 border-slate-400 rounded-lg bg-white"
          />
          <button
            type="button"
            onClick={exportGreenFileRosterCsv}
            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
          >
            📋 作業員名簿(CCUS/建退共/社保)CSV
          </button>
        </div>
      </div>

      {/* サブタブ */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-2">
        {[
          { key: "kentaikyo", label: "① 建退共 月次実績・証紙/ポイント処理" },
          { key: "ccus", label: "② CCUS 就業履歴データ出力" },
          { key: "registry", label: "③ 作業員別 建退共・CCUS・社保 一括登録" },
          { key: "master", label: "④ 事業者ID・現場ID・掛金単価設定" },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as any)}
            className={`px-3 py-2 rounded-lg text-xs font-extrabold border transition ${
              tab === t.key
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* タブ①：建退共 月次実績・証紙/ポイント集計 */}
      {tab === "kentaikyo" && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200">
              <div className="text-[11px] text-indigo-800 font-bold">加入対象者数</div>
              <div className="text-lg font-extrabold text-indigo-950 font-mono">
                {enrolledSummaryRows.length} 名
              </div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-800 font-bold">自社納付 証紙/ポイント計</div>
              <div className="text-lg font-extrabold text-emerald-950 font-mono">
                {totalSelfStamps} 日分
              </div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-[11px] text-amber-800 font-bold">元請支給 証紙/ポイント計</div>
              <div className="text-lg font-extrabold text-amber-950 font-mono">
                {totalPrimeStamps} 日分
              </div>
            </div>
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200">
              <div className="text-[11px] text-rose-800 font-bold">
                当月 自社納付掛金計（基準{settings.defaultStampUnit}円）
              </div>
              <div className="text-lg font-extrabold text-rose-950 font-mono">
                ¥{totalSelfCost.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
            <p className="text-[11px] text-slate-600">
              ※作業検収書の出面から自動集計しています（同日複数現場は1日として自動重複除外／{settings.extraStampOver16h ? "1日16h以上で2日分カウントON" : "1日上限1枚固定"}）。
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={exportKentaikyoElectronicCsv}
                className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold"
              >
                ⬇️ 建退共 電子申請用(就労実績)CSV
              </button>
              <button
                type="button"
                onClick={exportKentaikyoStampLedgerCsv}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
              >
                ⬇️ 共済証紙 受払・貼付管理表CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">氏名</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">建退共区分</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">被共済者番号</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">納付方式</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">実出勤</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">自社納付(日)</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">元請支給(日)</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">日額単価</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">自社掛金額</th>
                </tr>
              </thead>
              <tbody>
                {kentaikyoSummary.rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="border border-slate-300 p-4 text-center text-slate-400">
                      対象月のデータがありません
                    </td>
                  </tr>
                ) : (
                  kentaikyoSummary.rows.map((r, idx) => (
                    <tr key={idx} className={r.enrolled ? "bg-white" : "bg-slate-50/70 text-slate-400"}>
                      <td className="border border-slate-300 px-2 py-1.5 font-bold text-slate-900">
                        {r.name}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center">
                        {r.enrolled ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            加入対象
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 text-[10px]">
                            対象外
                          </span>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 font-mono">
                        {r.enrolled ? (
                          r.kentaikyoNumber || (
                            <span className="text-rose-600 font-bold text-[10px]">番号未登録</span>
                          )
                        ) : (
                          "-"
                        )}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-[11px]">
                        {r.enrolled ? KENTAIKYO_METHOD_LABELS[r.method] : "-"}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {r.workDays}日
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                        {r.enrolled ? `${r.selfStamps}日` : "-"}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {r.enrolled && r.primeStamps > 0 ? `${r.primeStamps}日` : "-"}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono">
                        {r.enrolled ? `¥${r.unitPrice.toLocaleString()}` : "-"}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold text-indigo-900">
                        {r.enrolled ? `¥${r.selfAmount.toLocaleString()}` : "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* タブ②：CCUS 就業履歴データ出力 */}
      {tab === "ccus" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50/70 p-3 rounded-lg border border-blue-200">
            <div className="text-xs space-y-0.5">
              <div className="font-extrabold text-blue-950">
                CCUS事業者ID：{settings.ccusOperatorId || "未設定（「④ 事業者ID・現場ID設定」で登録）"} ／ 対象明細：{ccusHistoryRows.length} 件
              </div>
              <div className="text-[11px] text-blue-800">
                作業検収書の日報から技能者ごとの就業履歴を生成します。建退共連携ONの技能者はCCUS履歴から退職金ポイント充当データとしても利用できます。
              </div>
            </div>
            <button
              type="button"
              onClick={exportCcusWorkHistoryCsv}
              className="px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-extrabold"
            >
              ⬇️ CCUS 就業履歴一括登録CSVを出力
            </button>
          </div>

          <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead className="sticky top-0 bg-slate-100">
                <tr>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">就業日</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">現場名 / CCUS現場ID</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">技能者氏名</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">CCUS技能者ID</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">レベル</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">職種 / 立場</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">建退共連携</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">状態チェック</th>
                </tr>
              </thead>
              <tbody>
                {ccusHistoryRows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="border border-slate-300 p-4 text-center text-slate-400">
                      対象月の稼働履歴がありません
                    </td>
                  </tr>
                ) : (
                  ccusHistoryRows.map((row, i) => {
                    const lv = CCUS_LEVEL_LABELS[row.cardLevel] || CCUS_LEVEL_LABELS[""];
                    return (
                      <tr key={i} className="hover:bg-slate-50">
                        <td className="border border-slate-300 px-2 py-1.5 font-mono whitespace-nowrap">
                          {row.workDate}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5">
                          <div className="font-bold">{row.siteName}</div>
                          <div className="font-mono text-[10px] text-slate-500">
                            現場ID: {row.ccusSiteId || "未設定"}
                          </div>
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 font-bold">
                          {row.workerName}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 font-mono">
                          {row.ccusId || <span className="text-rose-600 font-bold">未登録</span>}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center">
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${lv.badge}`}>
                            {lv.label}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-[11px]">
                          {row.jobCategory} / {CCUS_POSITION_LABELS[row.position]}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center text-[11px]">
                          {row.kentaikyoEnrolled && row.kentaikyoLinked ? "連携ON" : "-"}
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-[11px]">
                          {row.hasWarning ? (
                            <span className="text-amber-800 bg-amber-50 border border-amber-300 px-1.5 py-0.5 rounded font-bold">
                              ⚠️ {row.hasWarning}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-bold">✓ OK</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* タブ③：作業員別 建退共・CCUS・社保 クイック一括登録 */}
      {tab === "registry" && (
        <div className="space-y-3">
          <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
            各作業員の **建退共（加入有無・被共済者番号・電子/証紙方式）** と **CCUS（14桁技能者ID・カード色レベル・職種・立場・社会保険）** をここで直接登録・更新できます（「メンバー・権限管理」画面とも自動同期されます）。
          </p>

          <div className="space-y-2.5">
            {(members || []).length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400 border border-dashed border-slate-300 rounded-lg">
                登録されているメンバーがいません。「メンバー・権限管理」からメンバーを追加してください。
              </div>
            ) : (
              (members || []).map((m: any) => {
                const d = getMemberDraft(m);
                const isDirty = Boolean(edits[m.id]);
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border space-y-2.5 ${
                      isDirty ? "bg-amber-50/40 border-amber-400" : "bg-slate-50/60 border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">{m.name}</span>
                        <span className="text-[11px] text-slate-500">
                          {m.affiliation === "partner" ? "協力会社" : "自社"}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={savingMemberId === m.id}
                        onClick={() => saveMemberCompliance(m)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${
                          isDirty
                            ? "bg-blue-600 hover:bg-blue-700 text-white"
                            : "bg-slate-800 hover:bg-slate-900 text-white"
                        }`}
                      >
                        {savingMemberId === m.id ? "保存中..." : "💾 この作業員の設定を保存"}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                      {/* 建退共 */}
                      <label className="flex items-center gap-2 p-2 rounded bg-white border border-slate-300 font-bold">
                        <input
                          type="checkbox"
                          checked={Boolean(d.kentaikyoEnrolled)}
                          onChange={(e) =>
                            updateDraft(m.id, m, { kentaikyoEnrolled: e.target.checked })
                          }
                          className="w-4 h-4 accent-indigo-700"
                        />
                        <span>建退共 加入対象</span>
                      </label>

                      <div>
                        <span className="block text-[10px] text-slate-500">建退共 被共済者番号(手帳番号)</span>
                        <input
                          type="text"
                          placeholder="例: 123-4567"
                          value={d.kentaikyoNumber}
                          onChange={(e) => updateDraft(m.id, m, { kentaikyoNumber: e.target.value })}
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs"
                        />
                      </div>

                      <div>
                        <span className="block text-[10px] text-slate-500">建退共 納付方式</span>
                        <select
                          value={d.kentaikyoMethod}
                          onChange={(e) => updateDraft(m.id, m, { kentaikyoMethod: e.target.value })}
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        >
                          <option value="electronic">電子申請(ポイント)</option>
                          <option value="stamp">共済証紙(手帳貼付)</option>
                        </select>
                      </div>

                      {/* CCUS */}
                      <div>
                        <span className="block text-[10px] text-slate-500">CCUS 技能者ID (14桁)</span>
                        <input
                          type="text"
                          placeholder="14桁の技能者ID"
                          value={d.ccusId}
                          onChange={(e) => updateDraft(m.id, m, { ccusId: e.target.value })}
                          className="w-full px-2 py-1 border border-blue-300 rounded bg-white font-mono text-xs"
                        />
                      </div>

                      <div>
                        <span className="block text-[10px] text-slate-500">CCUS カード色・レベル</span>
                        <select
                          value={d.ccusCardLevel}
                          onChange={(e) => updateDraft(m.id, m, { ccusCardLevel: e.target.value })}
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        >
                          <option value="">未登録</option>
                          <option value="level1_white">レベル1（白）</option>
                          <option value="level2_blue">レベル2（青）</option>
                          <option value="level3_silver">レベル3（銀）</option>
                          <option value="level4_gold">レベル4（金）</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 text-xs">
                      <div>
                        <span className="block text-[10px] text-slate-500">CCUS 技能職種</span>
                        <input
                          type="text"
                          value={d.ccusJobCategory}
                          onChange={(e) => updateDraft(m.id, m, { ccusJobCategory: e.target.value })}
                          placeholder="土工・鳶・解体等"
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                      </div>

                      <div>
                        <span className="block text-[10px] text-slate-500">CCUS 立場区分</span>
                        <select
                          value={d.ccusPosition}
                          onChange={(e) => updateDraft(m.id, m, { ccusPosition: e.target.value })}
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        >
                          <option value="worker">一般作業員</option>
                          <option value="foreman">職長・班長</option>
                          <option value="lead_engineer">主任・監理技術者</option>
                        </select>
                      </div>

                      <label className="flex items-center gap-1.5 p-2 rounded bg-white border border-slate-300 text-[11px] font-bold">
                        <input
                          type="checkbox"
                          checked={Boolean(d.ccusKentaikyoLinked)}
                          onChange={(e) =>
                            updateDraft(m.id, m, { ccusKentaikyoLinked: e.target.checked })
                          }
                          className="w-3.5 h-3.5 accent-blue-700"
                        />
                        <span>CCUS→建退共連携</span>
                      </label>

                      <div>
                        <span className="block text-[10px] text-slate-500">健康保険</span>
                        <input
                          type="text"
                          value={d.healthInsType}
                          onChange={(e) => updateDraft(m.id, m, { healthInsType: e.target.value })}
                          placeholder="協会けんぽ/建設国保"
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                      </div>

                      <div>
                        <span className="block text-[10px] text-slate-500">年金保険</span>
                        <input
                          type="text"
                          value={d.pensionType}
                          onChange={(e) => updateDraft(m.id, m, { pensionType: e.target.value })}
                          placeholder="厚生年金/国民年金"
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                      </div>

                      <div>
                        <span className="block text-[10px] text-slate-500">雇用保険</span>
                        <select
                          value={d.employmentInsType}
                          onChange={(e) =>
                            updateDraft(m.id, m, { employmentInsType: e.target.value })
                          }
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        >
                          <option value="加入">加入</option>
                          <option value="適用除外(一人親方・役員等)">適用除外(役員・親方等)</option>
                          <option value="未加入">未加入</option>
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* タブ④：事業者ID・現場別CCUS現場ID・建退共単価マスタ設定 */}
      {tab === "master" && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="font-extrabold text-xs text-slate-800">
              ■ 自社の建退共・CCUS 事業者基本情報
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-slate-600 font-bold mb-1">建退共 共済契約者番号</label>
                <input
                  type="text"
                  value={settings.contractorNumber}
                  onChange={(e) => setSettings({ ...settings, contractorNumber: e.target.value })}
                  placeholder="例: 13-123456"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">
                  共済証紙・ポイント日額（現行320円）
                </label>
                <input
                  type="number"
                  value={settings.defaultStampUnit}
                  onChange={(e) =>
                    setSettings({ ...settings, defaultStampUnit: Number(e.target.value) })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-right"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">CCUS 事業者ID（14桁）</label>
                <input
                  type="text"
                  value={settings.ccusOperatorId}
                  onChange={(e) => setSettings({ ...settings, ccusOperatorId: e.target.value })}
                  placeholder="14桁の事業者ID"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-600 font-bold mb-1">CCUS 登録事業者名</label>
                <input
                  type="text"
                  value={settings.ccusOperatorName}
                  onChange={(e) => setSettings({ ...settings, ccusOperatorName: e.target.value })}
                  placeholder={companyName}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.extraStampOver16h}
                onChange={(e) => setSettings({ ...settings, extraStampOver16h: e.target.checked })}
                className="w-4 h-4 accent-indigo-700"
              />
              <span>8時間を超える長時間労働（1日合計16時間以上）の場合、建退共規定に基づき2日分（2枚）として自動加算する</span>
            </label>
          </div>

          {/* 現場別のCCUS現場ID ＆ 建退共納付区分 */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="font-extrabold text-xs text-slate-800">
              ■ 現場別の CCUS現場ID（14桁）＆ 建退共証紙の納付区分（自社納付 ／ 元請現物支給 ／ 対象外）
            </div>
            {allSiteNames.length === 0 ? (
              <p className="text-xs text-slate-400">現場がまだ登録されていません。</p>
            ) : (
              <div className="space-y-1.5 max-h-80 overflow-y-auto">
                {allSiteNames.map((sName) => {
                  const meta = settings.siteMap[sName] || {
                    ccusSiteId: "",
                    kentaikyoSupplyMode: "self" as const,
                  };
                  return (
                    <div
                      key={sName}
                      className="p-2 rounded-lg bg-white border border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-2 items-center text-xs"
                    >
                      <div className="font-bold text-slate-800 truncate">{sName}</div>
                      <div>
                        <input
                          type="text"
                          placeholder="CCUS現場ID（14桁）"
                          value={meta.ccusSiteId}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              siteMap: {
                                ...settings.siteMap,
                                [sName]: { ...meta, ccusSiteId: e.target.value.trim() },
                              },
                            })
                          }
                          className="w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs"
                        />
                      </div>
                      <div>
                        <select
                          value={meta.kentaikyoSupplyMode}
                          onChange={(e) =>
                            setSettings({
                              ...settings,
                              siteMap: {
                                ...settings.siteMap,
                                [sName]: {
                                  ...meta,
                                  kentaikyoSupplyMode: e.target.value as SiteComplianceMeta["kentaikyoSupplyMode"],
                                },
                              },
                            })
                          }
                          className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs font-bold"
                        >
                          <option value="self">建退共：自社で納付・ポイント充当</option>
                          <option value="prime_supplied">建退共：元請から証紙・ポイント現物支給</option>
                          <option value="exempt">建退共：対象外現場</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => handleSaveSettings(settings)}
              className="px-5 py-2 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-extrabold"
            >
              {savingSettings ? "保存中..." : "💾 事業者・現場の建退共／CCUS設定を保存"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
