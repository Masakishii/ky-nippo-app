"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import HiyariHattoStudioEmbed from "@/components/HiyariHattoStudioEmbed";
import StudioCustomFormModule, { StudioFormSubmission } from "@/components/StudioCustomFormModule";

export type StudioColumnKey =
  | "date"
  | "customerName"
  | "siteName"
  | "workSummary"
  | "workerCount"
  | "overtimeHours"
  | "unitPrice"
  | "taxRateLabel"
  | "billingAmount"
  | "costAmount"
  | "grossProfit"
  | "profitMargin";

export interface StudioColumnConfig {
  key: StudioColumnKey;
  defaultLabel: string;
  label: string;
  visible: boolean;
  align: "left" | "center" | "right";
  widthPx?: number;
}

export interface ManualAdjustmentRow {
  id: string;
  date: string;
  customerName: string;
  siteName: string;
  description: string;
  taxCategory: "10" | "8" | "0";
  billingAmount: number;
  costAmount: number;
}

export interface CustomerProfile {
  customerName: string;
  closingDay: "end" | "20" | "25";
  safetyFeeRate: number; // 安全協力会費 (%) 例: 0.3
  fixedOffsetAmount: number; // 建退共・相殺控除額 (円)
  honorific: "御中" | "様";
  defaultPresetId?: string;
}

export interface StudioPreset {
  id: string;
  name: string;
  docTitle: string;
  greetingText: string;
  remarksText: string;
  closingDay: "end" | "20" | "25" | "custom";
  groupBy: "none" | "site" | "customer" | "date";
  pageBreakByGroup: boolean;
  includeCoverSheet: boolean;
  rowsPerPage: number;
  taxMode: "exclusive" | "inclusive" | "exempt";
  roundingMode: "floor" | "round" | "ceil";
  safetyFeeRate: number;
  fixedOffsetAmount: number;
  themeMode: "modern" | "monochrome_mincho";
  orientation: "landscape" | "portrait";
  invoiceRegNo: string;
  bankInfoText: string;
  showStampBoxes: boolean;
  columns: StudioColumnConfig[];
}

const DEFAULT_COLUMNS: StudioColumnConfig[] = [
  { key: "date", defaultLabel: "作業日", label: "作業日", visible: true, align: "left" },
  { key: "customerName", defaultLabel: "取引先名", label: "取引先名", visible: true, align: "left" },
  { key: "siteName", defaultLabel: "現場名", label: "現場名", visible: true, align: "left" },
  { key: "workSummary", defaultLabel: "作業内容・摘要", label: "作業内容・摘要", visible: true, align: "left" },
  { key: "workerCount", defaultLabel: "人工", label: "人工", visible: true, align: "right" },
  { key: "overtimeHours", defaultLabel: "残業(h)", label: "残業(h)", visible: true, align: "right" },
  { key: "unitPrice", defaultLabel: "基本単価", label: "基本単価", visible: true, align: "right" },
  { key: "taxRateLabel", defaultLabel: "税区分", label: "税区分", visible: true, align: "center" },
  { key: "billingAmount", defaultLabel: "請求金額", label: "請求金額", visible: true, align: "right" },
  { key: "costAmount", defaultLabel: "原価計", label: "原価計", visible: false, align: "right" },
  { key: "grossProfit", defaultLabel: "粗利額", label: "粗利額", visible: false, align: "right" },
  { key: "profitMargin", defaultLabel: "粗利率", label: "粗利率", visible: false, align: "right" },
];

function applyRounding(val: number, mode: "floor" | "round" | "ceil"): number {
  if (mode === "round") return Math.round(val);
  if (mode === "ceil") return Math.ceil(val);
  return Math.floor(val);
}

export default function CustomReportStudio({
  records,
  reportMonth,
  orgName,
  postalCode,
  address,
  branches = [],
  initialView,
  initialViewTick,
}: {
  records: any[];
  reportMonth: string;
  orgName?: string;
  postalCode?: string;
  address?: string;
  branches?: any[];
  initialView?: "designer" | "custom_forms" | "hiyari_studio" | "archives";
  initialViewTick?: number;
}) {
  // 画面構成：左右2ペイン・スプリットモード & アーカイブ検索ビュー切替
  const [workspaceView, setWorkspaceView] = useState<"designer" | "custom_forms" | "hiyari_studio" | "archives">(initialView || "designer");
  useEffect(() => {
    if (initialView) setWorkspaceView(initialView);
  }, [initialView, initialViewTick]);
  const [attachedFormSub, setAttachedFormSub] = useState<StudioFormSubmission | null>(null);
  const [attachedFormMode, setAttachedFormMode] = useState<"standalone" | "append_to_report">("standalone");
  const [splitPaneMode, setSplitPaneMode] = useState<boolean>(true);
  const [previewZoom, setPreviewZoom] = useState<number>(100);
  const [fullScreenStudio, setFullScreenStudio] = useState<boolean>(false);
  const [activeControlTab, setActiveControlTab] = useState<
    "columns" | "design" | "grouping" | "adjust" | "publish_export"
  >("columns");

  // 1. カラム（ドラッグ＆ドロップ対応）＆プリセット
  const [columns, setColumns] = useState<StudioColumnConfig[]>(DEFAULT_COLUMNS);
  const dragColIdxRef = useRef<number | null>(null);
  const [presets, setPresets] = useState<StudioPreset[]>([]);
  const [presetNameInput, setPresetNameInput] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");

  // 2. 鏡（表紙）・デザイン・印影・インボイス・控除
  const [docNoInput, setDocNoInput] = useState<string>("");
  const [docTitle, setDocTitle] = useState<string>("作業検収書 兼 ご請求明細書");
  const [recipientName, setRecipientName] = useState<string>("");
  const [honorific, setHonorific] = useState<"御中" | "様">("御中");
  const [includeCoverSheet, setIncludeCoverSheet] = useState<boolean>(true);
  const [rowsPerPage, setRowsPerPage] = useState<number>(20);
  const [greetingText, setGreetingText] = useState<string>(
    "平素は格別のご高配を賜り、厚く御礼申し上げます。下記の通り作業実績をご報告・ご請求申し上げます。"
  );
  const [bankInfoText, setBankInfoText] = useState<string>("");
  const [remarksText, setRemarksText] = useState<string>("");
  const [invoiceRegNo, setInvoiceRegNo] = useState<string>("");
  const [taxMode, setTaxMode] = useState<"exclusive" | "inclusive" | "exempt">("exclusive");
  const [roundingMode, setRoundingMode] = useState<"floor" | "round" | "ceil">("floor");
  const [safetyFeeRate, setSafetyFeeRate] = useState<number>(0); // 安全協力会費率(%)
  const [safetyFeeLabel, setSafetyFeeLabel] = useState<string>("安全協力会費控除");
  const [fixedOffsetAmount, setFixedOffsetAmount] = useState<number>(0); // 相殺・建退共控除
  const [fixedOffsetLabel, setFixedOffsetLabel] = useState<string>("支給材・相殺控除");
  const [themeMode, setThemeMode] = useState<"modern" | "monochrome_mincho">("modern");
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [showStampBoxes, setShowStampBoxes] = useState<boolean>(true);
  const [logoDataUrl, setLogoDataUrl] = useState<string>("");
  const [sealDataUrl, setSealDataUrl] = useState<string>("");

  // 3. 締め日・取引先マスタ連動・グルーピング
  const [closingDay, setClosingDay] = useState<"end" | "20" | "25" | "custom">("end");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [filterKeyword, setFilterKeyword] = useState<string>("");
  const [selectedCustomerFilter, setSelectedCustomerFilter] = useState<string>("ALL");
  const [customerProfiles, setCustomerProfiles] = useState<Record<string, CustomerProfile>>({});
  const [filterBranchId, setFilterBranchId] = useState<string>("ALL");
  const [groupBy, setGroupBy] = useState<"none" | "site" | "customer" | "date">("none");
  const [pageBreakByGroup, setPageBreakByGroup] = useState<boolean>(false);

  // 4. インライン上書き・行ごとの複数税率・手動調整行
  const [inlineEditEnabled, setInlineEditEnabled] = useState<boolean>(false);
  const [cellOverrides, setCellOverrides] = useState<Record<string, Record<string, any>>>({});
  const [manualRows, setManualRows] = useState<ManualAdjustmentRow[]>([]);
  const [newAdjDesc, setNewAdjDesc] = useState<string>("諸経費 一式");
  const [newAdjTaxCat, setNewAdjTaxCat] = useState<"10" | "8" | "0">("10");
  const [newAdjBilling, setNewAdjBilling] = useState<string>("0");
  const [newAdjCost, setNewAdjCost] = useState<string>("0");

  // 5. 確定アーカイブ・電帳法検索・Web共有URL・電子サイン・Excelテンプレート
  const [archives, setArchives] = useState<any[]>([]);
  const [sharePasswordInput, setSharePasswordInput] = useState<string>("");
  const [issuingArchive, setIssuingArchive] = useState<boolean>(false);
  const [latestShareUrl, setLatestShareUrl] = useState<string>("");
  const [arcSearchPartner, setArcSearchPartner] = useState<string>("");
  const [arcSearchDateFrom, setArcSearchDateFrom] = useState<string>("");
  const [arcSearchDateTo, setArcSearchDateTo] = useState<string>("");
  const [arcSearchMinAmount, setArcSearchMinAmount] = useState<string>("");
  const [arcSearchMaxAmount, setArcSearchMaxAmount] = useState<string>("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const [signerName, setSignerName] = useState<string>("");
  const [signedAt, setSignedAt] = useState<string>("");
  const [signatureDataUrl, setSignatureDataUrl] = useState<string>("");

  // DB初期ロード（プリセット・印影・取引先プロファイル・発行アーカイブ）
  useEffect(() => {
    (async () => {
      try {
        const [setRes, arcRes] = await Promise.all([
          fetch("/api/admin-settings", { cache: "no-store" }),
          fetch("/api/report-studio/archives", { cache: "no-store" }),
        ]);
        if (setRes.ok) {
          const data = await setRes.json();
          const saved = data?.settings?.ky_nippo_report_studio_v1 || data?.ky_nippo_report_studio_v1;
          if (saved && typeof saved === "object") {
            if (Array.isArray(saved.presets)) setPresets(saved.presets);
            if (typeof saved.logoDataUrl === "string") setLogoDataUrl(saved.logoDataUrl);
            if (typeof saved.sealDataUrl === "string") setSealDataUrl(saved.sealDataUrl);
            if (typeof saved.invoiceRegNo === "string") setInvoiceRegNo(saved.invoiceRegNo);
            if (typeof saved.bankInfoText === "string") setBankInfoText(saved.bankInfoText);
          }
          const profs =
            data?.settings?.ky_nippo_customer_profiles_v1 || data?.ky_nippo_customer_profiles_v1;
          if (profs && typeof profs === "object") {
            setCustomerProfiles(profs);
          }
        }
        if (arcRes.ok) {
          const arcData = await arcRes.json();
          if (Array.isArray(arcData?.archives)) setArchives(arcData.archives);
        }
      } catch {}
    })();
  }, []);

  const persistStudioSettings = async (
    nextPresets = presets,
    nextLogo = logoDataUrl,
    nextSeal = sealDataUrl,
    nextRegNo = invoiceRegNo,
    nextBank = bankInfoText
  ) => {
    try {
      await fetch("/api/admin-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: {
            ky_nippo_report_studio_v1: {
              presets: nextPresets,
              logoDataUrl: nextLogo,
              sealDataUrl: nextSeal,
              invoiceRegNo: nextRegNo,
              bankInfoText: nextBank,
              updatedAt: new Date().toISOString(),
            },
          },
        }),
      });
    } catch {}
  };

  const persistCustomerProfile = async (custName: string) => {
    if (!custName || custName === "ALL") return;
    const next: Record<string, CustomerProfile> = {
      ...customerProfiles,
      [custName]: {
        customerName: custName,
        closingDay: closingDay === "custom" ? "end" : closingDay,
        safetyFeeRate,
        fixedOffsetAmount,
        honorific,
      },
    };
    setCustomerProfiles(next);
    try {
      await fetch("/api/admin-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: { ky_nippo_customer_profiles_v1: next },
        }),
      });
      setStatusMsg(`「${custName}」の取引条件（締め日・控除率）をマスタ保存しました`);
    } catch {}
  };

  // 日報データから取引先一覧を抽出
  const distinctCustomers = useMemo(() => {
    const set = new Set<string>();
    for (const r of Array.isArray(records) ? records : []) {
      const c = String(r?.customerName || "").trim();
      if (c) set.add(c);
    }
    return Array.from(set).sort();
  }, [records]);

  // 取引先選択時のプロファイル自動連動
  const handleSelectCustomer = (cust: string) => {
    setSelectedCustomerFilter(cust);
    if (cust !== "ALL") {
      setRecipientName(cust);
      const prof = customerProfiles[cust];
      if (prof) {
        setClosingDay(prof.closingDay);
        setSafetyFeeRate(Number(prof.safetyFeeRate || 0));
        setFixedOffsetAmount(Number(prof.fixedOffsetAmount || 0));
        setHonorific(prof.honorific || "御中");
        setStatusMsg(`「${cust}」の保存済み取引条件（${prof.closingDay === "end" ? "末" : prof.closingDay + "日"}締・協力会費${prof.safetyFeeRate}%）を自動適用しました`);
      }
    }
  };

  // 対象期間算出
  const dateRange = useMemo(() => {
    const base =
      reportMonth && /^\d{4}-\d{2}$/.test(reportMonth)
        ? reportMonth
        : new Date().toISOString().slice(0, 7);
    const [yStr, mStr] = base.split("-");
    const year = Number(yStr);
    const month = Number(mStr);
    const pad = (n: number) => String(n).padStart(2, "0");

    if (closingDay === "custom" && customStartDate && customEndDate) {
      return { start: customStartDate, end: customEndDate };
    }
    if (closingDay === "20" || closingDay === "25") {
      const dayNum = Number(closingDay);
      const prevDate = new Date(year, month - 2, dayNum + 1);
      return {
        start: `${prevDate.getFullYear()}-${pad(prevDate.getMonth() + 1)}-${pad(prevDate.getDate())}`,
        end: `${year}-${pad(month)}-${pad(dayNum)}`,
      };
    }
    const lastDay = new Date(year, month, 0).getDate();
    return {
      start: `${year}-${pad(month)}-01`,
      end: `${year}-${pad(month)}-${pad(lastDay)}`,
    };
  }, [reportMonth, closingDay, customStartDate, customEndDate]);

  // 明細行の正規化（行別税率10% / 8% / 非課税0% 対応）
  const normalizedRows = useMemo(() => {
    const baseList = (Array.isArray(records) ? records : [])
      .filter((r: any) => {
        const d = String(r.workDate || r.date || "").slice(0, 10);
        if (d && (d < dateRange.start || d > dateRange.end)) return false;
        if (selectedCustomerFilter !== "ALL" && String(r.customerName || "").trim() !== selectedCustomerFilter) {
          return false;
        }
        if (filterBranchId !== "ALL" && r.branchId && String(r.branchId) !== filterBranchId) {
          return false;
        }
        if (filterKeyword.trim()) {
          const q = filterKeyword.trim().toLowerCase();
          const hit = [r.customerName, r.siteName, r.workSummary, r.workerName].some((v) =>
            String(v || "").toLowerCase().includes(q)
          );
          if (!hit) return false;
        }
        return true;
      })
      .map((r: any, idx: number) => {
        const rowId = String(r.id || `rec_${idx}`);
        const ov = cellOverrides[rowId] || {};
        const workers = Array.isArray(r.workersList) ? r.workersList.filter((w: any) => w?.name) : [];
        const defaultCount = Math.max(workers.length, r.workerName ? 1 : 0, 1);
        const defaultOt = workers.reduce((s: number, w: any) => s + Number(w.overtimeHours || 0), 0);
        const unitPrice = Number(ov.unitPrice ?? r.unitPrice ?? 0);
        const workerCount = Number(ov.workerCount ?? defaultCount);
        const overtimeHours = Number(ov.overtimeHours ?? defaultOt);
        const taxCategory: "10" | "8" | "0" =
          ov.taxCategory || (taxMode === "exempt" ? "0" : "10");

        const defaultBilling =
          workers.length > 0
            ? workers.reduce((acc: number, w: any) => acc + Number(w.customUnitPrice ?? r.unitPrice ?? 0), 0)
            : unitPrice * workerCount;

        const laborCost =
          workers.length > 0
            ? workers.reduce((acc: number, w: any) => acc + Number(w.dailyWage || w.wage || 13000), 0)
            : workerCount * 13000;
        const expenses =
          Number(r.highwayFee || 0) +
          Number(r.materialFee || 0) +
          Number(r.leaseFee || 0) +
          Number(r.otherExpense || 0);

        const billingAmount = Number(ov.billingAmount ?? defaultBilling);
        const costAmount = Number(ov.costAmount ?? laborCost + expenses);
        const grossProfit = billingAmount - costAmount;
        const profitMargin = billingAmount !== 0 ? (grossProfit / billingAmount) * 100 : 0;

        return {
          id: rowId,
          isManual: false,
          date: String(ov.date ?? (r.workDate || r.date || "").slice(0, 10)),
          customerName: String(ov.customerName ?? (r.customerName || "未設定")),
          siteName: String(ov.siteName ?? (r.siteName || "未設定")),
          workSummary: String(ov.workSummary ?? (r.workSummary || r.workContent || "")),
          workerCount,
          overtimeHours,
          unitPrice,
          taxCategory,
          taxRateLabel: taxCategory === "10" ? "10%" : taxCategory === "8" ? "軽減8%" : "非課税/対象外",
          billingAmount,
          costAmount,
          grossProfit,
          profitMargin,
        };
      });

    const extraList = manualRows.map((m) => {
      const ov = cellOverrides[m.id] || {};
      const taxCategory: "10" | "8" | "0" = ov.taxCategory ?? m.taxCategory ?? "10";
      const billingAmount = Number(ov.billingAmount ?? m.billingAmount);
      const costAmount = Number(ov.costAmount ?? m.costAmount);
      const grossProfit = billingAmount - costAmount;
      const profitMargin = billingAmount !== 0 ? (grossProfit / billingAmount) * 100 : 0;
      return {
        id: m.id,
        isManual: true,
        date: String(ov.date ?? m.date),
        customerName: String(ov.customerName ?? m.customerName),
        siteName: String(ov.siteName ?? m.siteName),
        workSummary: String(ov.workSummary ?? m.description),
        workerCount: Number(ov.workerCount ?? 0),
        overtimeHours: Number(ov.overtimeHours ?? 0),
        unitPrice: Number(ov.unitPrice ?? billingAmount),
        taxCategory,
        taxRateLabel: taxCategory === "10" ? "10%" : taxCategory === "8" ? "軽減8%" : "非課税/対象外",
        billingAmount,
        costAmount,
        grossProfit,
        profitMargin,
      };
    });

    return [...baseList, ...extraList].sort((a, b) => a.date.localeCompare(b.date));
  }, [
    records,
    dateRange,
    selectedCustomerFilter,
    filterBranchId,
    filterKeyword,
    cellOverrides,
    manualRows,
    taxMode,
  ]);

  // インボイス制度準拠（税率ごとに1回のみ端数処理）＋ 建設業控除（安全協力会費・相殺）計算
  const totals = useMemo(() => {
    const base10 = normalizedRows
      .filter((r) => r.taxCategory === "10")
      .reduce((s, r) => s + r.billingAmount, 0);
    const base8 = normalizedRows
      .filter((r) => r.taxCategory === "8")
      .reduce((s, r) => s + r.billingAmount, 0);
    const base0 = normalizedRows
      .filter((r) => r.taxCategory === "0")
      .reduce((s, r) => s + r.billingAmount, 0);

    const subtotalBilling = base10 + base8 + base0;
    let tax10 = 0;
    let tax8 = 0;

    if (taxMode === "exclusive") {
      tax10 = applyRounding(base10 * 0.1, roundingMode);
      tax8 = applyRounding(base8 * 0.08, roundingMode);
    } else if (taxMode === "inclusive") {
      tax10 = applyRounding((base10 * 10) / 110, roundingMode);
      tax8 = applyRounding((base8 * 8) / 108, roundingMode);
    }

    const taxAmount = tax10 + tax8;
    const grossBeforeDeduction =
      taxMode === "exclusive" ? subtotalBilling + taxAmount : subtotalBilling;

    // 安全協力会費控除 & 固定相殺
    const safetyFeeAmount =
      safetyFeeRate > 0 ? applyRounding((subtotalBilling * safetyFeeRate) / 100, roundingMode) : 0;
    const deductionTotal = safetyFeeAmount + Number(fixedOffsetAmount || 0);
    const grandTotal = grossBeforeDeduction - deductionTotal;

    const totalCost = normalizedRows.reduce((s, r) => s + r.costAmount, 0);
    const totalWorkers = normalizedRows.reduce((s, r) => s + r.workerCount, 0);
    const totalOt = normalizedRows.reduce((s, r) => s + r.overtimeHours, 0);
    const grossProfit = subtotalBilling - deductionTotal - totalCost;
    const profitMargin = subtotalBilling !== 0 ? (grossProfit / subtotalBilling) * 100 : 0;

    return {
      base10,
      base8,
      base0,
      tax10,
      tax8,
      subtotalBilling,
      taxAmount,
      grossBeforeDeduction,
      safetyFeeAmount,
      deductionTotal,
      grandTotal,
      totalCost,
      grossProfit,
      profitMargin,
      totalWorkers,
      totalOt,
    };
  }, [normalizedRows, taxMode, roundingMode, safetyFeeRate, fixedOffsetAmount]);

  // グルーピング＆自動ページネーション（rowsPerPage単位でA4ページ分割）
  const paginatedPages = useMemo(() => {
    const perPage = Math.max(Number(rowsPerPage) || 20, 5);
    const sections: Array<{ groupTitle: string; rows: typeof normalizedRows }> = [];

    if (groupBy === "none") {
      sections.push({ groupTitle: "全明細", rows: normalizedRows });
    } else {
      const map = new Map<string, typeof normalizedRows>();
      for (const row of normalizedRows) {
        const key =
          groupBy === "site"
            ? row.siteName || "現場未設定"
            : groupBy === "customer"
            ? row.customerName || "取引先未設定"
            : row.date || "日付未設定";
        const arr = map.get(key) || [];
        arr.push(row);
        map.set(key, arr);
      }
      for (const [groupTitle, rows] of map.entries()) {
        sections.push({ groupTitle, rows });
      }
    }

    const pages: Array<{
      pageIndex: number;
      groupTitle: string;
      rows: typeof normalizedRows;
      isLastChunkOfGroup: boolean;
      groupTotals: { billing: number; cost: number; workers: number; ot: number };
    }> = [];

    for (const sec of sections) {
      const gt = {
        billing: sec.rows.reduce((s, r) => s + r.billingAmount, 0),
        cost: sec.rows.reduce((s, r) => s + r.costAmount, 0),
        workers: sec.rows.reduce((s, r) => s + r.workerCount, 0),
        ot: sec.rows.reduce((s, r) => s + r.overtimeHours, 0),
      };
      if (sec.rows.length === 0) {
        pages.push({
          pageIndex: pages.length + 1,
          groupTitle: sec.groupTitle,
          rows: [],
          isLastChunkOfGroup: true,
          groupTotals: gt,
        });
        continue;
      }
      for (let i = 0; i < sec.rows.length; i += perPage) {
        const slice = sec.rows.slice(i, i + perPage);
        pages.push({
          pageIndex: pages.length + 1,
          groupTitle: sec.groupTitle,
          rows: slice,
          isLastChunkOfGroup: i + perPage >= sec.rows.length,
          groupTotals: gt,
        });
      }
    }
    return pages;
  }, [normalizedRows, groupBy, rowsPerPage]);

  const visibleColumns = useMemo(() => columns.filter((c) => c.visible), [columns]);

  // ドラッグ＆ドロップ列並替
  const handleColDragStart = (idx: number) => {
    dragColIdxRef.current = idx;
  };
  const handleColDrop = (targetIdx: number) => {
    const fromIdx = dragColIdxRef.current;
    dragColIdxRef.current = null;
    if (fromIdx === null || fromIdx === targetIdx) return;
    setColumns((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
  };

  // プリセット保存・適用
  const handleSavePreset = async () => {
    const name = presetNameInput.trim();
    if (!name) return;
    const newPreset: StudioPreset = {
      id: "pst_" + Date.now(),
      name,
      docTitle,
      greetingText,
      remarksText,
      closingDay,
      groupBy,
      pageBreakByGroup,
      includeCoverSheet,
      rowsPerPage,
      taxMode,
      roundingMode,
      safetyFeeRate,
      fixedOffsetAmount,
      themeMode,
      orientation,
      invoiceRegNo,
      bankInfoText,
      showStampBoxes,
      columns,
    };
    const next = [newPreset, ...presets];
    setPresets(next);
    setPresetNameInput("");
    await persistStudioSettings(next);
    setStatusMsg(`プリセット「${name}」を保存しました`);
  };

  const handleApplyPreset = (p: StudioPreset) => {
    setDocTitle(p.docTitle);
    setGreetingText(p.greetingText);
    setRemarksText(p.remarksText || "");
    setClosingDay(p.closingDay);
    setGroupBy(p.groupBy);
    setPageBreakByGroup(Boolean(p.pageBreakByGroup));
    setIncludeCoverSheet(p.includeCoverSheet ?? true);
    setRowsPerPage(Number(p.rowsPerPage || 20));
    setTaxMode(p.taxMode);
    setRoundingMode(p.roundingMode);
    setSafetyFeeRate(Number(p.safetyFeeRate || 0));
    setFixedOffsetAmount(Number(p.fixedOffsetAmount || 0));
    setThemeMode(p.themeMode);
    setOrientation(p.orientation);
    setInvoiceRegNo(p.invoiceRegNo || "");
    setBankInfoText(p.bankInfoText || "");
    setShowStampBoxes(p.showStampBoxes);
    if (Array.isArray(p.columns) && p.columns.length > 0) setColumns(p.columns);
    setStatusMsg(`プリセット「${p.name}」を適用しました`);
  };

  // 画像アップロード
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, kind: "logo" | "seal") => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || "");
      if (kind === "logo") {
        setLogoDataUrl(result);
        await persistStudioSettings(presets, result, sealDataUrl, invoiceRegNo, bankInfoText);
      } else {
        setSealDataUrl(result);
        await persistStudioSettings(presets, logoDataUrl, result, invoiceRegNo, bankInfoText);
      }
      setStatusMsg(kind === "logo" ? "ロゴを保存しました" : "角印を保存しました");
    };
    reader.readAsDataURL(file);
  };

  // 本物のネイティブ Excel (.xlsx) 出力（ExcelJS）
  const handleExportNativeXlsx = async () => {
    try {
      const ExcelJSImport = await import("exceljs");
      const ExcelJS = (ExcelJSImport as any).default || ExcelJSImport;
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet("請求・検収明細書");

      // タイトル＆ヘッダー情報
      ws.mergeCells(1, 1, 1, Math.max(visibleColumns.length, 4));
      const titleCell = ws.getCell(1, 1);
      titleCell.value = `${docTitle} ${docNoInput ? `(${docNoInput})` : ""}`;
      titleCell.font = { size: 16, bold: true };

      ws.getCell(2, 1).value = `宛先: ${recipientName || "取引先"} ${honorific}`;
      ws.getCell(2, 1).font = { size: 12, bold: true };
      ws.getCell(3, 1).value = `対象期間: ${dateRange.start} 〜 ${dateRange.end} / 発行元: ${orgName || ""}`;
      if (invoiceRegNo) {
        ws.getCell(3, 4).value = `登録番号: ${invoiceRegNo}`;
      }

      ws.getCell(4, 1).value = "差引ご請求総額(税込)";
      ws.getCell(4, 2).value = totals.grandTotal;
      ws.getCell(4, 2).numFmt = "¥#,##0";
      ws.getCell(4, 2).font = { size: 13, bold: true };

      // テーブル見出し（6行目）
      const headerRowIdx = 6;
      const headerRow = ws.getRow(headerRowIdx);
      visibleColumns.forEach((col, i) => {
        const cell = headerRow.getCell(i + 1);
        cell.value = col.label;
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF1E293B" },
        };
        cell.border = {
          top: { style: "thin" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
        ws.getColumn(i + 1).width =
          col.key === "workSummary" ? 32 : col.key === "siteName" ? 22 : 15;
      });

      // 明細データ行
      normalizedRows.forEach((r, rIdx) => {
        const row = ws.getRow(headerRowIdx + 1 + rIdx);
        visibleColumns.forEach((col, cIdx) => {
          const cell = row.getCell(cIdx + 1);
          const raw = (r as any)[col.key];
          if (["unitPrice", "billingAmount", "costAmount", "grossProfit"].includes(col.key)) {
            cell.value = Number(raw || 0);
            cell.numFmt = "¥#,##0";
          } else if (col.key === "profitMargin") {
            cell.value = Number(raw || 0) / 100;
            cell.numFmt = "0.0%";
          } else if (["workerCount", "overtimeHours"].includes(col.key)) {
            cell.value = Number(raw || 0);
          } else {
            cell.value = String(raw ?? "");
          }
          cell.border = {
            top: { style: "thin" },
            left: { style: "thin" },
            bottom: { style: "thin" },
            right: { style: "thin" },
          };
        });
      });

      // SUM数式入り合計行
      const totalRowIdx = headerRowIdx + 1 + normalizedRows.length;
      const totalRow = ws.getRow(totalRowIdx);
      visibleColumns.forEach((col, cIdx) => {
        const cell = totalRow.getCell(cIdx + 1);
        const colLetter = ws.getColumn(cIdx + 1).letter;
        if (cIdx === 0) {
          cell.value = "合計";
        } else if (
          ["workerCount", "overtimeHours", "billingAmount", "costAmount", "grossProfit"].includes(
            col.key
          ) &&
          normalizedRows.length > 0
        ) {
          cell.value = {
            formula: `SUM(${colLetter}${headerRowIdx + 1}:${colLetter}${totalRowIdx - 1})`,
          };
          if (["billingAmount", "costAmount", "grossProfit"].includes(col.key)) {
            cell.numFmt = "¥#,##0";
          }
        }
        cell.font = { bold: true };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF1F5F9" },
        };
        cell.border = {
          top: { style: "double" },
          left: { style: "thin" },
          bottom: { style: "thin" },
          right: { style: "thin" },
        };
      });

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${docTitle}_${dateRange.end}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg("罫線・SUM数式付きの本物のExcel (.xlsx) を出力しました");
    } catch (err) {
      console.error(err);
      setStatusMsg("Excel(.xlsx)生成中にエラーが発生しました");
    }
  };

  // 元請け指定Excelテンプレート (.xlsx) へのタグ差し込み出力
  const handleFillCustomExcelTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const ExcelJSImport = await import("exceljs");
      const ExcelJS = (ExcelJSImport as any).default || ExcelJSImport;
      const wb = new ExcelJS.Workbook();
      const arrayBuf = await file.arrayBuffer();
      await wb.xlsx.load(arrayBuf);

      const headerTokens: Record<string, string | number> = {
        "{{docNo}}": docNoInput || `INV-${dateRange.end.slice(0, 7).replace("-", "")}`,
        "{{recipient}}": `${recipientName} ${honorific}`.trim(),
        "{{orgName}}": orgName || "",
        "{{invoiceRegNo}}": invoiceRegNo || "",
        "{{periodStart}}": dateRange.start,
        "{{periodEnd}}": dateRange.end,
        "{{subtotal}}": totals.subtotalBilling,
        "{{tax}}": totals.taxAmount,
        "{{deduction}}": totals.deductionTotal,
        "{{grandTotal}}": totals.grandTotal,
      };

      wb.eachSheet((ws: any) => {
        let templateRowNumber: number | null = null;
        ws.eachRow((row: any, rowNumber: number) => {
          row.eachCell((cell: any) => {
            if (typeof cell.value === "string") {
              if (cell.value.includes("{{row.")) {
                templateRowNumber = rowNumber;
              }
              let replaced: string | number = cell.value;
              for (const [tk, val] of Object.entries(headerTokens)) {
                if (typeof replaced === "string" && replaced === tk) {
                  replaced = val;
                } else if (typeof replaced === "string" && replaced.includes(tk)) {
                  replaced = replaced.split(tk).join(String(val));
                }
              }
              cell.value = replaced;
            }
          });
        });

        // 明細テンプレート行（{{row.date}}, {{row.siteName}}, {{row.workSummary}}, {{row.workerCount}}, {{row.billingAmount}}）展開
        if (templateRowNumber !== null) {
          const baseRow = ws.getRow(templateRowNumber);
          const colTemplates: Array<{ col: number; tpl: string }> = [];
          baseRow.eachCell((cell: any, colNumber: number) => {
            if (typeof cell.value === "string" && cell.value.includes("{{row.")) {
              colTemplates.push({ col: colNumber, tpl: cell.value });
            }
          });

          normalizedRows.forEach((item, idx) => {
            const targetRow = ws.getRow(templateRowNumber! + idx);
            for (const ct of colTemplates) {
              let v: any = ct.tpl;
              const mapObj: Record<string, any> = {
                "{{row.date}}": item.date,
                "{{row.customerName}}": item.customerName,
                "{{row.siteName}}": item.siteName,
                "{{row.workSummary}}": item.workSummary,
                "{{row.workerCount}}": item.workerCount,
                "{{row.overtimeHours}}": item.overtimeHours,
                "{{row.unitPrice}}": item.unitPrice,
                "{{row.billingAmount}}": item.billingAmount,
              };
              for (const [rk, rv] of Object.entries(mapObj)) {
                if (v === rk) v = rv;
                else if (typeof v === "string" && v.includes(rk)) v = v.split(rk).join(String(rv));
              }
              targetRow.getCell(ct.col).value = v;
            }
            targetRow.commit?.();
          });
        }
      });

      const outBuf = await wb.xlsx.writeBuffer();
      const blob = new Blob([outBuf], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `元請指定書式出力_${file.name}`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(`元請け指定テンプレート「${file.name}」へ自動差し込み出力しました`);
    } catch (err) {
      console.error(err);
      setStatusMsg("テンプレートExcel差し込みに失敗しました（.xlsx形式をご確認ください）");
    } finally {
      e.target.value = "";
    }
  };

  // 帳票発行確定（スナップショット凍結・自動採番・Web共有リンク生成）
  const handleIssueArchiveAndShare = async (status: "draft" | "issued") => {
    setIssuingArchive(true);
    try {
      const res = await fetch("/api/report-studio/archives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "issue",
          status,
          docNo: docNoInput.trim(),
          reportMonth,
          recipientName: recipientName || selectedCustomerFilter !== "ALL" ? selectedCustomerFilter : "取引先",
          docTitle,
          dateStart: dateRange.start,
          dateEnd: dateRange.end,
          grandTotal: totals.grandTotal,
          subtotal: totals.subtotalBilling,
          taxTotal: totals.taxAmount,
          deductionTotal: totals.deductionTotal,
          sharePassword: sharePasswordInput.trim(),
          snapshot: {
            orgName,
            postalCode,
            address,
            invoiceRegNo,
            sealDataUrl,
            logoDataUrl,
            bankInfoText,
            remarksText,
            columns,
            rows: normalizedRows,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data.archive) {
        setArchives(data.archives || []);
        setDocNoInput(data.archive.docNo);
        const shareUrl = `${window.location.origin}/share/invoice/${data.archive.shareToken}`;
        setLatestShareUrl(shareUrl);
        setStatusMsg(
          `文書番号「${data.archive.docNo}（第${data.archive.version}版）」として確定保存＆オンライン検収URLを発行しました`
        );
      } else {
        setStatusMsg(data.error || "アーカイブ保存に失敗しました");
      }
    } finally {
      setIssuingArchive(false);
    }
  };

  // 会計CSVエクスポート
  const handleExportAccountingCsv = (format: "freee" | "mf" | "yayoi") => {
    const escapeCell = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const download = (filename: string, rows: string[][]) => {
      const csv = "\uFEFF" + rows.map((r) => r.map(escapeCell).join(",")).join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    };

    if (format === "freee") {
      const header = ["収支区分", "管理番号", "発生日", "取引先", "勘定科目", "税区分", "金額", "備考"];
      const body = normalizedRows.map((r) => [
        "収入",
        docNoInput,
        r.date,
        r.customerName,
        "売上高",
        r.taxCategory === "0" ? "対象外" : r.taxCategory === "8" ? "課税売上8%(軽)" : "課税売上10%",
        String(
          taxMode === "exclusive"
            ? r.billingAmount +
                applyRounding(
                  r.billingAmount * (r.taxCategory === "10" ? 0.1 : r.taxCategory === "8" ? 0.08 : 0),
                  roundingMode
                )
            : r.billingAmount
        ),
        `${r.siteName} ${r.workSummary}`.trim(),
      ]);
      download(`freee取引_${dateRange.end}.csv`, [header, ...body]);
      return;
    }

    const header = ["取引日", "借方勘定科目", "借方金額", "貸方勘定科目", "貸方税区分", "貸方金額", "摘要"];
    const body = normalizedRows.map((r) => {
      const rate = r.taxCategory === "10" ? 0.1 : r.taxCategory === "8" ? 0.08 : 0;
      const gross =
        taxMode === "exclusive"
          ? r.billingAmount + applyRounding(r.billingAmount * rate, roundingMode)
          : r.billingAmount;
      return [
        r.date,
        "売掛金",
        String(gross),
        "売上高",
        r.taxCategory === "0" ? "対象外" : r.taxCategory === "8" ? "課対売8%軽" : "課対売10%",
        String(gross),
        `${docNoInput ? `[${docNoInput}] ` : ""}${r.customerName} / ${r.siteName} / ${r.workSummary}`,
      ];
    });
    download(`${format === "mf" ? "MF仕訳" : "弥生仕訳"}_${dateRange.end}.csv`, [header, ...body]);
  };

  // 手書きサイン処理
  const getCanvasPoint = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if (e.touches && e.touches[0]) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };
  const startSignDraw = (e: any) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };
  const moveSignDraw = (e: any) => {
    if (!isDrawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };
  const endSignDraw = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    if (canvasRef.current) {
      setSignatureDataUrl(canvasRef.current.toDataURL("image/png"));
      setSignedAt(new Date().toLocaleString("ja-JP"));
    }
  };
  const clearSignature = () => {
    const c = canvasRef.current;
    c?.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    setSignatureDataUrl("");
    setSignedAt("");
  };

  // 電帳法3要件（取引日・金額範囲・取引先）によるアーカイブ検索
  const filteredArchives = useMemo(() => {
    return archives.filter((a) => {
      if (
        arcSearchPartner.trim() &&
        !String(a.recipientName || "")
          .toLowerCase()
          .includes(arcSearchPartner.trim().toLowerCase()) &&
        !String(a.docNo || "").toLowerCase().includes(arcSearchPartner.trim().toLowerCase())
      ) {
        return false;
      }
      const d = String(a.dateEnd || a.issuedAt || "").slice(0, 10);
      if (arcSearchDateFrom && d < arcSearchDateFrom) return false;
      if (arcSearchDateTo && d > arcSearchDateTo) return false;
      const amt = Number(a.grandTotal || 0);
      if (arcSearchMinAmount !== "" && amt < Number(arcSearchMinAmount)) return false;
      if (arcSearchMaxAmount !== "" && amt > Number(arcSearchMaxAmount)) return false;
      return true;
    });
  }, [
    archives,
    arcSearchPartner,
    arcSearchDateFrom,
    arcSearchDateTo,
    arcSearchMinAmount,
    arcSearchMaxAmount,
  ]);

  const isMincho = themeMode === "monochrome_mincho";
  const totalSheetPages = paginatedPages.length + (includeCoverSheet ? 1 : 0);

  return (
    <div className={fullScreenStudio ? "fixed inset-0 z-50 bg-slate-100 overflow-y-auto p-4 sm:p-6 space-y-4" : "space-y-4"}>
      {/* 商用印刷用 @page スタイル（ブラウザ余白ズレ・URL印字抑制・A4向き固定） */}
      <style>{`
        @media print {
          @page {
            size: A4 ${orientation};
            margin: 10mm;
          }
          body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .studio-preview-zoom-wrapper {
            transform: none !important;
            width: 100% !important;
          }
        }
      `}</style>

      {/* 最上部モードバー（印刷時非表示） */}
      <div className="print:hidden bg-slate-950 text-white rounded-xl px-4 py-3 shadow-lg border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-gradient-to-r from-amber-400 to-orange-400 text-slate-950 text-xs font-extrabold px-2.5 py-0.5 rounded">
            COMMERCIAL EDITION
          </span>
          <h2 className="text-sm sm:text-base font-extrabold">
            カスタム帳票スタジオ（商用SaaSフルパッケージ）
          </h2>
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5 text-xs ml-2">
            <button
              type="button"
              onClick={() => setWorkspaceView("designer")}
              className={`px-3 py-1 rounded-md font-bold ${
                workspaceView === "designer" ? "bg-indigo-600 text-white" : "text-slate-300"
              }`}
            >
              帳票デザイナー
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView("custom_forms")}
              className={`px-3 py-1 rounded-md font-bold ${
                workspaceView === "custom_forms" ? "bg-emerald-600 text-white" : "text-amber-300 hover:text-white"
              }`}
            >
              📋 入力フォーム作成・送信
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView("hiyari_studio")}
              className={`px-3 py-1 rounded-md font-bold ${
                workspaceView === "hiyari_studio" ? "bg-rose-600 text-white" : "text-rose-300 hover:text-white"
              }`}
            >
              ⚠️ ヒヤリハット・豆図Pro
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView("archives")}
              className={`px-3 py-1 rounded-md font-bold ${
                workspaceView === "archives" ? "bg-indigo-600 text-white" : "text-slate-300"
              }`}
            >
              発行履歴・電帳法検索 ({archives.length})
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {workspaceView === "designer" && (
            <>
              <label className="inline-flex items-center gap-1.5 bg-slate-800 px-2.5 py-1.5 rounded cursor-pointer font-bold">
                <input
                  type="checkbox"
                  checked={splitPaneMode}
                  onChange={(e) => setSplitPaneMode(e.target.checked)}
                />
                <span>左右2ペイン表示</span>
              </label>
              <button
                type="button"
                onClick={() => setFullScreenStudio((v) => !v)}
                className={`px-2.5 py-1.5 rounded font-bold border ${
                  fullScreenStudio
                    ? "bg-amber-400 text-slate-950 border-amber-300"
                    : "bg-slate-800 text-slate-100 border-slate-600 hover:bg-slate-700"
                }`}
              >
                {fullScreenStudio ? "✕ 全画面を閉じる" : "⛶ 全画面モード"}
              </button>
              <div className="flex items-center gap-1 bg-slate-800 px-2 py-1 rounded">
                <span>倍率:</span>
                <select
                  value={previewZoom}
                  onChange={(e) => setPreviewZoom(Number(e.target.value))}
                  className="bg-slate-900 rounded px-1 py-0.5 font-mono"
                >
                  <option value={65}>65%</option>
                  <option value={75}>75%</option>
                  <option value={85}>85%</option>
                  <option value={100}>100%</option>
                  <option value={115}>115%</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleExportNativeXlsx}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-3 py-1.5 rounded shadow"
              >
                Excel (.xlsx) 出力
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-3 py-1.5 rounded shadow"
              >
                A4 PDF / 印刷 ({totalSheetPages}枚)
              </button>
            </>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="print:hidden bg-indigo-950 text-amber-200 border border-indigo-700 text-xs font-bold px-4 py-2 rounded-lg flex items-center justify-between">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg("")} className="text-slate-400">
            ×
          </button>
        </div>
      )}

      {/* =========================================================
       * ビューA：発行済みアーカイブ ＆ 電子帳簿保存法3要件検索・既読/承認管理
       * ========================================================= */}
      {workspaceView === "custom_forms" && (
        <StudioCustomFormModule
          records={records}
          branches={branches}
          orgName={orgName}
          postalCode={postalCode}
          address={address}
          logoDataUrl={logoDataUrl}
          sealDataUrl={sealDataUrl}
          onActiveSubmissionChange={(sub, mode) => {
            setAttachedFormSub(sub);
            setAttachedFormMode(mode);
          }}
        />
      )}

      {workspaceView === "hiyari_studio" && <HiyariHattoStudioEmbed />}

      {workspaceView === "archives" && (
        <div className="print:hidden bg-white rounded-xl border border-slate-300 p-5 shadow-sm space-y-4 text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-extrabold">
                発行済帳票アーカイブ（電子帳簿保存法 検索要件：取引日・取引金額・取引先 対応）
              </h3>
              <p className="text-xs text-slate-500">
                発行確定時点のスナップショットが凍結保存されています。共有URLの既読回数や元請けからの電子検収承認状況もリアルタイム追跡できます。
              </p>
            </div>
          </div>

          {/* 電帳法3要件フィルター */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
            <input
              type="text"
              value={arcSearchPartner}
              onChange={(e) => setArcSearchPartner(e.target.value)}
              placeholder="取引先名 / 文書番号で検索"
              className="border border-slate-300 rounded px-2.5 py-1.5 bg-white"
            />
            <input
              type="date"
              value={arcSearchDateFrom}
              onChange={(e) => setArcSearchDateFrom(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1.5 bg-white"
              title="取引日（開始）"
            />
            <input
              type="date"
              value={arcSearchDateTo}
              onChange={(e) => setArcSearchDateTo(e.target.value)}
              className="border border-slate-300 rounded px-2 py-1.5 bg-white"
              title="取引日（終了）"
            />
            <input
              type="number"
              value={arcSearchMinAmount}
              onChange={(e) => setArcSearchMinAmount(e.target.value)}
              placeholder="最小金額 (円)"
              className="border border-slate-300 rounded px-2.5 py-1.5 bg-white"
            />
            <input
              type="number"
              value={arcSearchMaxAmount}
              onChange={(e) => setArcSearchMaxAmount(e.target.value)}
              placeholder="最大金額 (円)"
              className="border border-slate-300 rounded px-2.5 py-1.5 bg-white"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="border border-slate-400 px-2.5 py-2 text-left">文書番号 / 版</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">ステータス</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">取引先名</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">対象期間</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-right">請求総額(税込)</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">既読・検収トラッキング</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center">共有ポータル / 操作</th>
                </tr>
              </thead>
              <tbody>
                {filteredArchives.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                      該当する発行済み帳票アーカイブはありません。
                    </td>
                  </tr>
                ) : (
                  filteredArchives.map((a) => {
                    const url =
                      typeof window !== "undefined"
                        ? `${window.location.origin}/share/invoice/${a.shareToken}`
                        : `/share/invoice/${a.shareToken}`;
                    return (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="border border-slate-300 px-2.5 py-2 font-mono font-bold">
                          {a.docNo}{" "}
                          <span className="text-[10px] bg-slate-200 px-1.5 py-0.5 rounded">
                            v{a.version}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                              a.status === "approved"
                                ? "bg-emerald-100 text-emerald-900"
                                : a.status === "paid"
                                ? "bg-sky-100 text-sky-900"
                                : a.status === "draft"
                                ? "bg-slate-200 text-slate-700"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {a.status === "approved"
                              ? "元請検収済"
                              : a.status === "paid"
                              ? "入金済"
                              : a.status === "draft"
                              ? "下書き"
                              : "発行確定(ロック)"}
                          </span>
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 font-bold">
                          {a.recipientName}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 font-mono">
                          {a.dateStart}〜{a.dateEnd}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-right font-mono font-bold">
                          ¥{Number(a.grandTotal || 0).toLocaleString()}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2">
                          {a.viewCount > 0 ? (
                            <div className="text-emerald-800 font-bold">
                              既読 {a.viewCount}回（初回:{" "}
                              {String(a.viewedAt || "").replace("T", " ").slice(5, 16)}）
                            </div>
                          ) : (
                            <span className="text-slate-400">未読</span>
                          )}
                          {a.approvedSigner && (
                            <div className="text-[11px] text-indigo-800 font-bold">
                              承認署名: {a.approvedSigner}
                            </div>
                          )}
                        </td>
                        <td className="border border-slate-300 px-2.5 py-2 text-center space-x-1">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(url);
                              setStatusMsg(`共有URLをコピーしました: ${url}`);
                            }}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2 py-1 rounded"
                          >
                            URLコピー
                          </button>
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block bg-slate-700 hover:bg-slate-800 text-white font-bold px-2 py-1 rounded"
                          >
                            開く
                          </a>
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

      {/* =========================================================
       * ビューB：左右2ペイン・リアルタイム帳票デザイナー＆プレビュー
       * ========================================================= */}
      {workspaceView === "designer" && (
        <div
          className={
            splitPaneMode
              ? "grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
              : "space-y-4"
          }
        >
          {/* 左ペイン：コントロールパネル（印刷時非表示） */}
          <div
            className={`print:hidden bg-slate-900 text-white rounded-xl p-4 shadow-md border border-slate-700 space-y-3 ${
              splitPaneMode ? "lg:col-span-4 lg:sticky lg:top-3 max-h-[88vh] overflow-y-auto" : ""
            }`}
          >
            {/* 高速プリセット＆取引先連動バー */}
            <div className="space-y-2 bg-slate-800/90 p-2.5 rounded-lg text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-300">取引先マスタ連動:</span>
                <select
                  value={selectedCustomerFilter}
                  onChange={(e) => handleSelectCustomer(e.target.value)}
                  className="bg-slate-950 border border-slate-600 rounded px-2 py-1 text-white font-bold flex-1"
                >
                  <option value="ALL">すべての取引先（全体集計）</option>
                  {distinctCustomers.map((c) => (
                    <option key={c} value={c}>
                      {c} {customerProfiles[c] ? "★条件登録済" : ""}
                    </option>
                  ))}
                </select>
                {selectedCustomerFilter !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => void persistCustomerProfile(selectedCustomerFilter)}
                    className="bg-indigo-600 hover:bg-indigo-500 px-2 py-1 rounded font-bold"
                    title="現在の締め日・安全協力会費率をこの取引先の標準として記憶します"
                  >
                    条件記憶
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDocTitle("作業検収書");
                    setIncludeCoverSheet(false);
                    setColumns((prev) =>
                      prev.map((c) => ({
                        ...c,
                        visible: ["date", "siteName", "workSummary", "workerCount", "overtimeHours"].includes(c.key),
                      }))
                    );
                  }}
                  className="bg-slate-700 hover:bg-indigo-600 px-2 py-1 rounded font-bold"
                >
                  検収用(金額なし)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDocTitle("御請求書 兼 作業検収内訳書");
                    setIncludeCoverSheet(true);
                    setColumns((prev) =>
                      prev.map((c) => ({
                        ...c,
                        visible: [
                          "date",
                          "siteName",
                          "workSummary",
                          "workerCount",
                          "overtimeHours",
                          "unitPrice",
                          "taxRateLabel",
                          "billingAmount",
                        ].includes(c.key),
                      }))
                    );
                  }}
                  className="bg-slate-700 hover:bg-indigo-600 px-2 py-1 rounded font-bold"
                >
                  鏡＋インボイス請求書
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDocTitle("社内用 現場別原価・粗利管理表");
                    setIncludeCoverSheet(false);
                    setColumns((prev) => prev.map((c) => ({ ...c, visible: true })));
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 px-2 py-1 rounded font-extrabold"
                >
                  社内粗利分析
                </button>
                {presets.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center bg-indigo-950 border border-indigo-400/40 rounded"
                  >
                    <button
                      type="button"
                      onClick={() => handleApplyPreset(p)}
                      className="px-2 py-0.5 font-bold hover:text-amber-300"
                    >
                      ★{p.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = presets.filter((x) => x.id !== p.id);
                        setPresets(next);
                        void persistStudioSettings(next);
                      }}
                      className="px-1 text-rose-300"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>

            {/* 5機能タブ */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 text-[11px]">
              {[
                { id: "columns", label: "① 列D&D並替・保存" },
                { id: "design", label: "② 鏡・印影・控除・税" },
                { id: "grouping", label: "③ 締め日・改頁行数" },
                { id: "adjust", label: "④ 直接編集・調整行" },
                { id: "publish_export", label: "⑤ 確定発行・Web共有・Excel" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveControlTab(t.id as any)}
                  className={`px-2 py-1.5 rounded font-bold text-left transition ${
                    activeControlTab === t.id
                      ? "bg-indigo-500 text-white shadow"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* タブ①：ドラッグ＆ドロップ列編集＆プリセット保存 */}
            {activeControlTab === "columns" && (
              <div className="space-y-2.5 text-xs">
                <div className="text-[11px] text-slate-300">
                  行をドラッグ＆ドロップして列順を自由に入れ替えできます。
                </div>
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                  {columns.map((col, idx) => (
                    <div
                      key={col.key}
                      draggable
                      onDragStart={() => handleColDragStart(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleColDrop(idx)}
                      className={`flex items-center gap-2 p-1.5 rounded border cursor-grab active:cursor-grabbing ${
                        col.visible
                          ? "bg-slate-800 border-indigo-400/40"
                          : "bg-slate-900/40 border-slate-800 opacity-55"
                      }`}
                    >
                      <span className="text-slate-400 select-none font-mono">⠿</span>
                      <input
                        type="checkbox"
                        checked={col.visible}
                        onChange={() =>
                          setColumns((prev) =>
                            prev.map((c) => (c.key === col.key ? { ...c, visible: !c.visible } : c))
                          )
                        }
                      />
                      <input
                        type="text"
                        value={col.label}
                        onChange={(e) =>
                          setColumns((prev) =>
                            prev.map((c) =>
                              c.key === col.key ? { ...c, label: e.target.value } : c
                            )
                          )
                        }
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-white flex-1"
                      />
                    </div>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="テンプレート名（例: 大成用20日締）"
                    className="flex-1 bg-slate-950 border border-slate-600 rounded px-2 py-1"
                  />
                  <button
                    type="button"
                    onClick={handleSavePreset}
                    className="bg-indigo-500 hover:bg-indigo-400 font-bold px-3 py-1 rounded"
                  >
                    保存
                  </button>
                </div>
              </div>
            )}

            {/* タブ②：表紙（鏡）・建設控除（安全協力会費）・インボイス・印影 */}
            {activeControlTab === "design" && (
              <div className="space-y-2.5 text-xs">
                <label className="flex items-center gap-2 bg-indigo-950/80 border border-indigo-500/40 p-2 rounded font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCoverSheet}
                    onChange={(e) => setIncludeCoverSheet(e.target.checked)}
                  />
                  <span>1枚目に「御請求書（鏡・表紙）」を自動添付する（2段構成）</span>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={docNoInput}
                    onChange={(e) => setDocNoInput(e.target.value)}
                    placeholder="文書番号 (空欄で自動採番)"
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    value={invoiceRegNo}
                    onChange={(e) => setInvoiceRegNo(e.target.value)}
                    placeholder="登録番号 T1234567890123"
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                </div>

                <input
                  type="text"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="帳票タイトル"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                />

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="提出先宛名（例: 株式会社〇〇建設）"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <select
                    value={honorific}
                    onChange={(e) => setHonorific(e.target.value as any)}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="御中">御中</option>
                    <option value="様">様</option>
                  </select>
                </div>

                {/* 建設業特有の控除（安全協力会費・相殺） */}
                <div className="bg-slate-800 p-2.5 rounded space-y-1.5">
                  <div className="font-bold text-indigo-300">建設業控除・相殺設定（鏡・合計に自動反映）</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={safetyFeeLabel}
                      onChange={(e) => setSafetyFeeLabel(e.target.value)}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.1"
                        value={safetyFeeRate}
                        onChange={(e) => setSafetyFeeRate(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right"
                      />
                      <span>%</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={fixedOffsetLabel}
                      onChange={(e) => setFixedOffsetLabel(e.target.value)}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        value={fixedOffsetAmount}
                        onChange={(e) => setFixedOffsetAmount(Number(e.target.value))}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right"
                      />
                      <span>円</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={taxMode}
                    onChange={(e) => setTaxMode(e.target.value as any)}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="exclusive">外税（インボイス税率別集計）</option>
                    <option value="inclusive">内税（税込表記）</option>
                    <option value="exempt">非課税</option>
                  </select>
                  <select
                    value={roundingMode}
                    onChange={(e) => setRoundingMode(e.target.value as any)}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="floor">端数: 切り捨て</option>
                    <option value="round">端数: 四捨五入</option>
                    <option value="ceil">端数: 切り上げ</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={themeMode}
                    onChange={(e) => setThemeMode(e.target.value as any)}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="modern">モダンカラー</option>
                    <option value="monochrome_mincho">白黒・明朝体（提出/FAX用）</option>
                  </select>
                  <select
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value as any)}
                    className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="landscape">A4横固定</option>
                    <option value="portrait">A4縦固定</option>
                  </select>
                </div>

                <textarea
                  rows={2}
                  value={bankInfoText}
                  onChange={(e) => setBankInfoText(e.target.value)}
                  onBlur={() => void persistStudioSettings()}
                  placeholder="お振込先口座（例: 〇〇銀行 △△支店 普通 1234567 カ）〇〇建設）"
                  className="w-full bg-slate-950 border border-slate-700 rounded p-2"
                />

                <div className="bg-slate-800 p-2 rounded space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span>ロゴ画像:</span>
                    <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, "logo")} className="text-[11px] max-w-[170px]" />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>角印(透過PNG):</span>
                    <input type="file" accept="image/*" onChange={(e) => handleImageUpload(e, "seal")} className="text-[11px] max-w-[170px]" />
                  </div>
                </div>
              </div>
            )}

            {/* タブ③：締め日・自動ページネーション行数・グルーピング */}
            {activeControlTab === "grouping" && (
              <div className="space-y-2.5 text-xs">
                <div className="bg-slate-800 p-2.5 rounded space-y-2">
                  <div className="font-bold text-indigo-300">締め日（{reportMonth}基準）</div>
                  <select
                    value={closingDay}
                    onChange={(e) => setClosingDay(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="end">末締め（1日〜末日）</option>
                    <option value="20">20日締め（前月21日〜当月20日）</option>
                    <option value="25">25日締め（前月26日〜当月25日）</option>
                    <option value="custom">カスタム期間指定</option>
                  </select>
                  {closingDay === "custom" && (
                    <div className="flex gap-1">
                      <input type="date" value={customStartDate} onChange={(e) => setCustomStartDate(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 flex-1" />
                      <input type="date" value={customEndDate} onChange={(e) => setCustomEndDate(e.target.value)} className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 flex-1" />
                    </div>
                  )}
                </div>

                <div className="bg-slate-800 p-2.5 rounded space-y-2">
                  <div className="font-bold text-indigo-300">A4複数ページ自動分割（ページネーション）</div>
                  <div className="flex items-center justify-between gap-2">
                    <span>1ページあたりの最大明細行数:</span>
                    <input
                      type="number"
                      min={5}
                      max={50}
                      value={rowsPerPage}
                      onChange={(e) => setRowsPerPage(Number(e.target.value))}
                      className="w-20 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right font-mono"
                    />
                  </div>
                  <select
                    value={groupBy}
                    onChange={(e) => setGroupBy(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="none">グルーピングなし</option>
                    <option value="site">現場別に小計・分割</option>
                    <option value="customer">取引先別に小計・分割</option>
                    <option value="date">日付別に小計・分割</option>
                  </select>
                </div>

                <input
                  type="text"
                  value={filterKeyword}
                  onChange={(e) => setFilterKeyword(e.target.value)}
                  placeholder="現場名・作業内容キーワード絞り込み..."
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5"
                />
              </div>
            )}

            {/* タブ④：インラインセル直接編集（複数税率切替可）＆調整行 */}
            {activeControlTab === "adjust" && (
              <div className="space-y-2.5 text-xs">
                <label className="flex items-center gap-2 bg-slate-800 p-2.5 rounded font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inlineEditEnabled}
                    onChange={(e) => setInlineEditEnabled(e.target.checked)}
                  />
                  <span>プレビュー上で文字・金額・税率(10%/8%/非課税)を直接変更</span>
                </label>

                <div className="bg-slate-800 p-2.5 rounded space-y-2">
                  <div className="font-bold text-indigo-300">手動調整行の追加（立替非課税・諸経費・値引）</div>
                  <input
                    type="text"
                    value={newAdjDesc}
                    onChange={(e) => setNewAdjDesc(e.target.value)}
                    placeholder="項目名（例: 立替駐車場代 / 出精値引き）"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <select
                      value={newAdjTaxCat}
                      onChange={(e) => setNewAdjTaxCat(e.target.value as any)}
                      className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1"
                    >
                      <option value="10">課税 10%</option>
                      <option value="8">軽減 8%</option>
                      <option value="0">非課税/対象外</option>
                    </select>
                    <input
                      type="number"
                      value={newAdjBilling}
                      onChange={(e) => setNewAdjBilling(e.target.value)}
                      placeholder="請求額"
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newAdjDesc.trim()) return;
                        setManualRows((prev) => [
                          ...prev,
                          {
                            id: "adj_" + Date.now(),
                            date: dateRange.end,
                            customerName: recipientName || "共通",
                            siteName: "調整項目",
                            description: newAdjDesc.trim(),
                            taxCategory: newAdjTaxCat,
                            billingAmount: Number(newAdjBilling || 0),
                            costAmount: Number(newAdjCost || 0),
                          },
                        ]);
                      }}
                      className="bg-indigo-500 hover:bg-indigo-400 font-bold rounded px-2 py-1"
                    >
                      ＋ 追加
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={remarksText}
                  onChange={(e) => setRemarksText(e.target.value)}
                  placeholder="特記事項・備考欄"
                  className="w-full bg-slate-950 border border-slate-700 rounded p-2"
                />
              </div>
            )}

            {/* タブ⑤：確定アーカイブ発行・オンライン共有URL・指定Excel差し込み・電子サイン */}
            {activeControlTab === "publish_export" && (
              <div className="space-y-3 text-xs">
                {/* 1. 帳票確定ロック＆Web検収URL発行 */}
                <div className="bg-indigo-950/90 border border-indigo-500/50 p-3 rounded-lg space-y-2">
                  <div className="font-extrabold text-amber-300">
                    帳票の発行確定（凍結保存）＆ 元請けオンライン検収URL発行
                  </div>
                  <input
                    type="text"
                    value={sharePasswordInput}
                    onChange={(e) => setSharePasswordInput(e.target.value)}
                    placeholder="共有URLの閲覧パスワード（任意・空欄でパスなし）"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={issuingArchive}
                      onClick={() => void handleIssueArchiveAndShare("issued")}
                      className="flex-1 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold py-1.5 px-2 rounded shadow"
                    >
                      発行確定 ＆ 共有URL作成
                    </button>
                    <button
                      type="button"
                      disabled={issuingArchive}
                      onClick={() => void handleIssueArchiveAndShare("draft")}
                      className="bg-slate-700 hover:bg-slate-600 font-bold py-1.5 px-2.5 rounded"
                    >
                      下書き保存
                    </button>
                  </div>
                  {latestShareUrl && (
                    <div className="bg-slate-950 border border-emerald-500/50 rounded p-2 space-y-1">
                      <div className="text-[11px] text-emerald-300 font-bold">
                        オンライン検収ポータルURLを発行しました:
                      </div>
                      <div className="flex gap-1">
                        <input
                          type="text"
                          readOnly
                          value={latestShareUrl}
                          className="flex-1 bg-slate-900 text-[11px] px-1.5 py-1 rounded font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(latestShareUrl);
                            setStatusMsg("共有URLをクリップボードにコピーしました");
                          }}
                          className="bg-emerald-600 px-2 py-1 rounded font-bold"
                        >
                          コピー
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. 元請け指定Excelテンプレート差し込み & ネイティブExcel / 会計CSV */}
                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">
                    元請け指定Excel（.xlsx）テンプレート自動流し込み
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Excel内のセルに <code className="text-amber-300">{"{{recipient}}"}</code>{" "}
                    <code className="text-amber-300">{"{{grandTotal}}"}</code> や明細行{" "}
                    <code className="text-amber-300">{"{{row.date}}"}</code>{" "}
                    <code className="text-amber-300">{"{{row.siteName}}"}</code>{" "}
                    <code className="text-amber-300">{"{{row.workerCount}}"}</code>{" "}
                    <code className="text-amber-300">{"{{row.billingAmount}}"}</code>{" "}
                    を書いた `.xlsx` を選択すると自動転記してダウンロードします。
                  </p>
                  <input
                    type="file"
                    accept=".xlsx"
                    onChange={handleFillCustomExcelTemplate}
                    className="text-[11px] w-full"
                  />
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleExportAccountingCsv("freee")}
                      className="bg-indigo-600 hover:bg-indigo-500 py-1.5 rounded font-bold"
                    >
                      freee CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportAccountingCsv("mf")}
                      className="bg-sky-600 hover:bg-sky-500 py-1.5 rounded font-bold"
                    >
                      MF仕訳CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportAccountingCsv("yayoi")}
                      className="bg-amber-600 hover:bg-amber-500 text-slate-950 py-1.5 rounded font-extrabold"
                    >
                      弥生CSV
                    </button>
                  </div>
                </div>

                {/* 3. 対面タブレット手書きサイン */}
                <div className="bg-slate-800 p-2.5 rounded-lg space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-indigo-300">対面タブレット手書き検収サイン</span>
                    <button type="button" onClick={clearSignature} className="text-rose-300 underline">
                      クリア
                    </button>
                  </div>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="現場監督ご署名"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <div className="bg-white rounded p-0.5">
                    <canvas
                      ref={canvasRef}
                      width={360}
                      height={90}
                      onMouseDown={startSignDraw}
                      onMouseMove={moveSignDraw}
                      onMouseUp={endSignDraw}
                      onMouseLeave={endSignDraw}
                      onTouchStart={startSignDraw}
                      onTouchMove={moveSignDraw}
                      onTouchEnd={endSignDraw}
                      className="w-full h-[85px] touch-none cursor-crosshair"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 右ペイン：A4実寸比率マルチページ・プレビュー（鏡＋自動改ページ内訳書） */}
          <div className={splitPaneMode ? "lg:col-span-8 overflow-x-auto" : ""}>
            <div
              className="studio-preview-zoom-wrapper space-y-6 origin-top-left transition-transform"
              style={
                previewZoom !== 100
                  ? {
                      transform: `scale(${previewZoom / 100})`,
                      width: `${10000 / previewZoom}%`,
                    }
                  : undefined
              }
            >
              {/* =================================================
               * 1枚目：御請求書（鏡・表紙シート）
               * ================================================= */}
              {includeCoverSheet && (
                <div
                  className={`bg-white text-slate-900 rounded-xl shadow-md border ${
                    isMincho ? "border-black font-serif" : "border-slate-300 font-sans"
                  } p-6 sm:p-10 mx-auto ${
                    orientation === "portrait" ? "max-w-[794px]" : "max-w-[1120px]"
                  }`}
                >
                  <div className="flex justify-between items-center text-[11px] text-slate-500 mb-2 font-mono">
                    <span>{docNoInput ? `No. ${docNoInput}` : "No. (発行時に自動採番)"}</span>
                    <span>1 / {totalSheetPages} ページ（鏡）</span>
                  </div>

                  <div
                    className={`text-center py-3 mb-6 border-y-2 ${
                      isMincho ? "border-black" : "border-indigo-950 bg-slate-50"
                    }`}
                  >
                    <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[0.25em]">
                      御 請 求 書
                    </h1>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                    <div className="space-y-3">
                      <div className="text-xl font-extrabold border-b-2 border-slate-800 pb-1 inline-block pr-8">
                        {recipientName ||
                          (selectedCustomerFilter !== "ALL" ? selectedCustomerFilter : "お取引先")}{" "}
                        {honorific}
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">{greetingText}</p>
                      <div className="text-xs font-bold text-slate-700">
                        対象期間:{" "}
                        <span className="font-mono">
                          {dateRange.start} 〜 {dateRange.end}
                        </span>
                      </div>

                      <div
                        className={`p-4 rounded-lg border-2 ${
                          isMincho ? "border-black" : "border-indigo-900 bg-indigo-50/40"
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-600">
                          差引ご請求金額（税込）
                        </div>
                        <div className="text-2xl sm:text-3xl font-extrabold font-mono pt-1">
                          ¥{totals.grandTotal.toLocaleString()} -
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end justify-between space-y-4">
                      <div className="relative flex items-start gap-3 text-right pr-5">
                        {logoDataUrl && (
                          <img src={logoDataUrl} alt="Logo" className="h-12 w-auto object-contain" />
                        )}
                        <div className="text-xs space-y-0.5">
                          <div className="text-base font-extrabold">{orgName || "自社名"}</div>
                          {postalCode && <div>〒{postalCode}</div>}
                          {address && <div>{address}</div>}
                          {invoiceRegNo && (
                            <div className="font-mono font-bold pt-0.5">
                              登録番号: {invoiceRegNo}
                            </div>
                          )}
                          <div>発行日: {new Date().toLocaleDateString("ja-JP")}</div>
                          {sealDataUrl && (
                            <img
                              src={sealDataUrl}
                              alt="角印"
                              className="w-16 h-16 object-contain opacity-85 absolute -right-1 -top-1 pointer-events-none"
                            />
                          )}
                        </div>
                      </div>

                      {showStampBoxes && (
                        <div className="flex items-center">
                          {["承認", "確認", "担当"].map((lb, i) => (
                            <div
                              key={lb}
                              className={`w-16 h-20 border border-slate-600 ${
                                i > 0 ? "-ml-px" : ""
                              } flex flex-col`}
                            >
                              <div className="text-[10px] text-center border-b border-slate-400 py-0.5 bg-slate-50 font-bold">
                                {lb}
                              </div>
                              <div className="flex-1" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 鏡のインボイス税率別・建設控除サマリー表 */}
                  <table className="w-full border-collapse border border-slate-500 text-xs mb-6">
                    <thead>
                      <tr className={isMincho ? "bg-slate-100" : "bg-slate-800 text-white"}>
                        <th className="border border-slate-500 px-3 py-2 text-left">内訳区分</th>
                        <th className="border border-slate-500 px-3 py-2 text-right">税抜対象額</th>
                        <th className="border border-slate-500 px-3 py-2 text-right">消費税額</th>
                        <th className="border border-slate-500 px-3 py-2 text-right">税込金額</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-400 px-3 py-2 font-bold">
                          10%標準課税対象（作業人工・諸経費等：{ normalizedRows.length }件）
                        </td>
                        <td className="border border-slate-400 px-3 py-2 text-right font-mono">
                          ¥{totals.base10.toLocaleString()}
                        </td>
                        <td className="border border-slate-400 px-3 py-2 text-right font-mono">
                          ¥{totals.tax10.toLocaleString()}
                        </td>
                        <td className="border border-slate-400 px-3 py-2 text-right font-mono font-bold">
                          ¥{(taxMode === "exclusive" ? totals.base10 + totals.tax10 : totals.base10).toLocaleString()}
                        </td>
                      </tr>
                      {totals.base8 !== 0 && (
                        <tr>
                          <td className="border border-slate-400 px-3 py-2 font-bold">
                            8%軽減税率対象
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono">
                            ¥{totals.base8.toLocaleString()}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono">
                            ¥{totals.tax8.toLocaleString()}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono font-bold">
                            ¥{(taxMode === "exclusive" ? totals.base8 + totals.tax8 : totals.base8).toLocaleString()}
                          </td>
                        </tr>
                      )}
                      {totals.base0 !== 0 && (
                        <tr>
                          <td className="border border-slate-400 px-3 py-2 font-bold">
                            非課税・立替金対象外
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono">
                            ¥{totals.base0.toLocaleString()}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono">¥0</td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono font-bold">
                            ¥{totals.base0.toLocaleString()}
                          </td>
                        </tr>
                      )}
                      {totals.safetyFeeAmount > 0 && (
                        <tr className="text-rose-800 bg-rose-50/40">
                          <td className="border border-slate-400 px-3 py-2 font-bold" colSpan={3}>
                            控除：{safetyFeeLabel}（{safetyFeeRate}%）
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono font-bold">
                            -¥{totals.safetyFeeAmount.toLocaleString()}
                          </td>
                        </tr>
                      )}
                      {Number(fixedOffsetAmount) > 0 && (
                        <tr className="text-rose-800 bg-rose-50/40">
                          <td className="border border-slate-400 px-3 py-2 font-bold" colSpan={3}>
                            控除：{fixedOffsetLabel}
                          </td>
                          <td className="border border-slate-400 px-3 py-2 text-right font-mono font-bold">
                            -¥{Number(fixedOffsetAmount).toLocaleString()}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    {bankInfoText && (
                      <div className="border border-slate-400 rounded p-3 bg-slate-50 whitespace-pre-wrap">
                        <div className="font-extrabold mb-1">【お振込先口座】</div>
                        {bankInfoText}
                      </div>
                    )}
                    {remarksText && (
                      <div className="border border-slate-400 rounded p-3 whitespace-pre-wrap">
                        <div className="font-extrabold mb-1">【備考・特記事項】</div>
                        {remarksText}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* =================================================
               * 2枚目以降：自動ページネーションされた内訳明細シート群
               * ================================================= */}
              {paginatedPages.map((pg, pIdx) => {
                const displayPageNum = pg.pageIndex + (includeCoverSheet ? 1 : 0);
                const isFinalSheet = pIdx === paginatedPages.length - 1;

                return (
                  <div
                    key={`${pg.groupTitle}_${pg.pageIndex}`}
                    style={
                      includeCoverSheet || pIdx > 0
                        ? { breakBefore: "page", pageBreakBefore: "always" }
                        : undefined
                    }
                    className={`bg-white text-slate-900 rounded-xl shadow-md border ${
                      isMincho ? "border-black font-serif" : "border-slate-300 font-sans"
                    } p-6 sm:p-8 mx-auto ${
                      orientation === "portrait" ? "max-w-[794px]" : "max-w-[1120px]"
                    }`}
                  >
                    {/* 各ページ共通リピートヘッダー */}
                    <div
                      className={`flex flex-wrap items-end justify-between gap-2 pb-2 mb-3 border-b-2 ${
                        isMincho ? "border-black" : "border-indigo-900"
                      }`}
                    >
                      <div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {docNoInput ? `文書番号: ${docNoInput}` : ""} / 対象期間: {dateRange.start} 〜{" "}
                          {dateRange.end}
                        </div>
                        <h2 className="text-lg sm:text-xl font-extrabold">
                          {includeCoverSheet ? `${docTitle}（内訳明細書）` : docTitle}
                          {groupBy !== "none" ? ` — ${pg.groupTitle}` : ""}
                        </h2>
                      </div>
                      <div className="text-right text-xs">
                        <div className="font-bold">{orgName || ""}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {displayPageNum} / {totalSheetPages} ページ
                        </div>
                      </div>
                    </div>

                    {/* 明細テーブル（全ページに見出し自動再印字） */}
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse border border-slate-400 text-xs">
                        <thead>
                          <tr className={isMincho ? "bg-slate-100" : "bg-slate-800 text-white"}>
                            {visibleColumns.map((col) => (
                              <th
                                key={col.key}
                                className={`border border-slate-400 px-2 py-1.5 font-bold ${
                                  col.align === "right"
                                    ? "text-right"
                                    : col.align === "center"
                                    ? "text-center"
                                    : "text-left"
                                }`}
                              >
                                {col.label}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {pg.rows.length === 0 ? (
                            <tr>
                              <td
                                colSpan={Math.max(visibleColumns.length, 1)}
                                className="border border-slate-300 px-3 py-8 text-center text-slate-400"
                              >
                                該当期間の明細データがありません。
                              </td>
                            </tr>
                          ) : (
                            pg.rows.map((row, rIdx) => (
                              <tr
                                key={row.id}
                                className={
                                  row.isManual
                                    ? "bg-amber-50/60"
                                    : rIdx % 2 === 1 && !isMincho
                                    ? "bg-slate-50/70"
                                    : ""
                                }
                              >
                                {visibleColumns.map((col) => {
                                  const rawVal = (row as any)[col.key];
                                  const isNumeric = [
                                    "workerCount",
                                    "overtimeHours",
                                    "unitPrice",
                                    "billingAmount",
                                    "costAmount",
                                    "grossProfit",
                                  ].includes(col.key);

                                  if (inlineEditEnabled && col.key === "taxRateLabel") {
                                    return (
                                      <td key={col.key} className="border border-slate-300 px-1 py-1 text-center">
                                        <select
                                          value={row.taxCategory}
                                          onChange={(e) =>
                                            setCellOverrides((prev) => ({
                                              ...prev,
                                              [row.id]: {
                                                ...(prev[row.id] || {}),
                                                taxCategory: e.target.value,
                                              },
                                            }))
                                          }
                                          className="bg-amber-50 border border-amber-400 rounded text-[11px] px-1 py-0.5"
                                        >
                                          <option value="10">10%</option>
                                          <option value="8">軽減8%</option>
                                          <option value="0">非課税</option>
                                        </select>
                                      </td>
                                    );
                                  }

                                  const editable =
                                    inlineEditEnabled &&
                                    col.key !== "grossProfit" &&
                                    col.key !== "profitMargin";

                                  let display = String(rawVal ?? "");
                                  if (
                                    ["unitPrice", "billingAmount", "costAmount", "grossProfit"].includes(
                                      col.key
                                    )
                                  ) {
                                    display = `¥${Number(rawVal || 0).toLocaleString()}`;
                                  } else if (col.key === "profitMargin") {
                                    display = `${Number(rawVal || 0).toFixed(1)}%`;
                                  }

                                  return (
                                    <td
                                      key={col.key}
                                      className={`border border-slate-300 px-2 py-1.5 ${
                                        col.align === "right"
                                          ? "text-right font-mono"
                                          : col.align === "center"
                                          ? "text-center"
                                          : "text-left"
                                      }`}
                                    >
                                      {editable ? (
                                        <input
                                          type={isNumeric ? "number" : "text"}
                                          value={rawVal}
                                          onChange={(e) =>
                                            setCellOverrides((prev) => ({
                                              ...prev,
                                              [row.id]: {
                                                ...(prev[row.id] || {}),
                                                [col.key]: isNumeric
                                                  ? Number(e.target.value)
                                                  : e.target.value,
                                              },
                                            }))
                                          }
                                          className={`w-full bg-amber-50 border border-amber-400 rounded px-1 py-0.5 text-xs ${
                                            isNumeric ? "text-right font-mono" : ""
                                          }`}
                                        />
                                      ) : (
                                        display
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))
                          )}

                          {/* グループ最終ページのみ小計行を表示、途中ページは「次頁へ続く」を表示 */}
                          {!pg.isLastChunkOfGroup ? (
                            <tr className="bg-slate-50 text-slate-500 italic">
                              <td
                                colSpan={Math.max(visibleColumns.length, 1)}
                                className="border border-slate-300 px-3 py-1.5 text-right"
                              >
                                ※ 次ページ（{displayPageNum + 1} / {totalSheetPages}）へ続く
                              </td>
                            </tr>
                          ) : (
                            pg.rows.length > 0 && (
                              <tr className="bg-slate-100 font-bold">
                                {visibleColumns.map((col, cIdx) => {
                                  if (cIdx === 0) {
                                    return (
                                      <td key={col.key} className="border border-slate-400 px-2 py-1.5">
                                        {groupBy === "none" ? "明細合計(税抜)" : `${pg.groupTitle} 小計`}
                                      </td>
                                    );
                                  }
                                  if (col.key === "workerCount") {
                                    return (
                                      <td key={col.key} className="border border-slate-400 px-2 py-1.5 text-right font-mono">
                                        {pg.groupTotals.workers}
                                      </td>
                                    );
                                  }
                                  if (col.key === "overtimeHours") {
                                    return (
                                      <td key={col.key} className="border border-slate-400 px-2 py-1.5 text-right font-mono">
                                        {pg.groupTotals.ot}
                                      </td>
                                    );
                                  }
                                  if (col.key === "billingAmount") {
                                    return (
                                      <td key={col.key} className="border border-slate-400 px-2 py-1.5 text-right font-mono">
                                        ¥{pg.groupTotals.billing.toLocaleString()}
                                      </td>
                                    );
                                  }
                                  if (col.key === "costAmount") {
                                    return (
                                      <td key={col.key} className="border border-slate-400 px-2 py-1.5 text-right font-mono">
                                        ¥{pg.groupTotals.cost.toLocaleString()}
                                      </td>
                                    );
                                  }
                                  if (col.key === "grossProfit") {
                                    return (
                                      <td key={col.key} className="border border-slate-400 px-2 py-1.5 text-right font-mono">
                                        ¥{(pg.groupTotals.billing - pg.groupTotals.cost).toLocaleString()}
                                      </td>
                                    );
                                  }
                                  return <td key={col.key} className="border border-slate-400 px-2 py-1.5" />;
                                })}
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* 付帯カスタムフォーム確認欄（append_to_report 選択時） */}
                    {isFinalSheet && attachedFormMode === "append_to_report" && attachedFormSub && (
                      <div className="mt-4 border border-slate-400 rounded p-3 text-xs space-y-2">
                        <div className="font-extrabold text-slate-800 border-b border-slate-300 pb-1 flex justify-between">
                          <span>【{attachedFormSub.formTitle}】</span>
                          <span className="font-normal text-[11px] text-slate-600">
                            記入: {attachedFormSub.submittedBy}（{attachedFormSub.submittedAt}）
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(attachedFormSub.fieldsSnapshot || []).map((f) => {
                            const v = attachedFormSub.values?.[f.id];
                            const disp = Array.isArray(v)
                              ? v.map((x) => "☑" + x).join("  ")
                              : typeof v === "boolean"
                              ? v
                                ? "☑ 確認済"
                                : "☐ 未確認"
                              : String(v ?? "");
                            return (
                              <div key={f.id} className={f.widthCols === 2 ? "sm:col-span-2" : ""}>
                                <span className="font-bold text-slate-700">{f.label}: </span>
                                <span>{disp || "-"}</span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 最終ページにのみ総合計・検収サイン・押印枠を表示 */}
                    {isFinalSheet && (
                      <div className="mt-5 pt-4 border-t border-slate-300 flex flex-wrap items-end justify-between gap-4 text-xs">
                        <div className="space-y-1">
                          {!includeCoverSheet && visibleColumns.some((c) => c.key === "billingAmount") && (
                            <div className="font-bold text-sm">
                              差引ご請求総額（税込）:{" "}
                              <span className="font-mono text-lg">
                                ¥{totals.grandTotal.toLocaleString()}
                              </span>{" "}
                              <span className="text-xs font-normal text-slate-600">
                                （税抜 ¥{totals.subtotalBilling.toLocaleString()} / 消費税 ¥
                                {totals.taxAmount.toLocaleString()}
                                {totals.deductionTotal > 0
                                  ? ` / 控除 -¥${totals.deductionTotal.toLocaleString()}`
                                  : ""}
                                ）
                              </span>
                            </div>
                          )}
                          {!includeCoverSheet && remarksText && (
                            <div className="text-slate-700 whitespace-pre-wrap pt-1">
                              備考: {remarksText}
                            </div>
                          )}
                        </div>

                        <div className="flex items-end gap-3">
                          {(signatureDataUrl || signerName) && (
                            <div className="border border-slate-500 rounded p-2 min-w-[180px]">
                              <div className="text-[10px] font-bold text-slate-600 border-b border-slate-300 pb-0.5 mb-1 flex justify-between">
                                <span>元請検収サイン</span>
                                {signedAt && <span className="font-mono">{signedAt}</span>}
                              </div>
                              {signatureDataUrl && (
                                <img
                                  src={signatureDataUrl}
                                  alt="サイン"
                                  className="h-12 mx-auto object-contain"
                                />
                              )}
                              {signerName && (
                                <div className="text-center font-bold">{signerName}</div>
                              )}
                            </div>
                          )}

                          {!includeCoverSheet && showStampBoxes && (
                            <div className="flex items-center">
                              {["承認", "確認", "担当"].map((lb, i) => (
                                <div
                                  key={lb}
                                  className={`w-14 h-18 border border-slate-500 ${
                                    i > 0 ? "-ml-px" : ""
                                  } flex flex-col`}
                                >
                                  <div className="text-[10px] text-center border-b border-slate-400 py-0.5 bg-slate-50 font-bold">
                                    {lb}
                                  </div>
                                  <div className="h-12" />
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
