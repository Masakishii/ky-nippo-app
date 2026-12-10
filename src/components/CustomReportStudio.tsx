"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

export type StudioColumnKey =
  | "date"
  | "customerName"
  | "siteName"
  | "workSummary"
  | "workerCount"
  | "overtimeHours"
  | "unitPrice"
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
}

export interface ManualAdjustmentRow {
  id: string;
  date: string;
  customerName: string;
  siteName: string;
  description: string;
  billingAmount: number;
  costAmount: number;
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
  taxMode: "exclusive" | "inclusive" | "exempt";
  roundingMode: "floor" | "round" | "ceil";
  themeMode: "modern" | "monochrome_mincho";
  orientation: "landscape" | "portrait";
  invoiceRegNo: string;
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
}: {
  records: any[];
  reportMonth: string;
  orgName?: string;
  postalCode?: string;
  address?: string;
  branches?: any[];
}) {
  const [studioOpen, setStudioOpen] = useState<boolean>(true);
  const [activeControlTab, setActiveControlTab] = useState<
    "columns" | "design" | "grouping" | "adjust" | "sign_export"
  >("columns");

  // 1. カラム＆プリセット
  const [columns, setColumns] = useState<StudioColumnConfig[]>(DEFAULT_COLUMNS);
  const [presets, setPresets] = useState<StudioPreset[]>([]);
  const [presetNameInput, setPresetNameInput] = useState<string>("");
  const [statusMsg, setStatusMsg] = useState<string>("");

  // 2. デザイン・印影・インボイス
  const [docTitle, setDocTitle] = useState<string>("作業検収書 兼 ご請求明細書");
  const [recipientName, setRecipientName] = useState<string>("");
  const [greetingText, setGreetingText] = useState<string>(
    "平素は格別のご高配を賜り、厚く御礼申し上げます。下記の通り作業実績をご報告・ご請求申し上げます。"
  );
  const [remarksText, setRemarksText] = useState<string>("");
  const [invoiceRegNo, setInvoiceRegNo] = useState<string>("");
  const [taxMode, setTaxMode] = useState<"exclusive" | "inclusive" | "exempt">("exclusive");
  const [roundingMode, setRoundingMode] = useState<"floor" | "round" | "ceil">("floor");
  const [themeMode, setThemeMode] = useState<"modern" | "monochrome_mincho">("modern");
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [showStampBoxes, setShowStampBoxes] = useState<boolean>(true);
  const [logoDataUrl, setLogoDataUrl] = useState<string>("");
  const [sealDataUrl, setSealDataUrl] = useState<string>("");

  // 3. 集計・締め日・グルーピング・フィルター
  const [closingDay, setClosingDay] = useState<"end" | "20" | "25" | "custom">("end");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [filterKeyword, setFilterKeyword] = useState<string>("");
  const [filterBranchId, setFilterBranchId] = useState<string>("ALL");
  const [groupBy, setGroupBy] = useState<"none" | "site" | "customer" | "date">("none");
  const [pageBreakByGroup, setPageBreakByGroup] = useState<boolean>(false);

  // 4. インライン上書き＆手動調整行
  const [inlineEditEnabled, setInlineEditEnabled] = useState<boolean>(false);
  const [cellOverrides, setCellOverrides] = useState<Record<string, Record<string, string | number>>>({});
  const [manualRows, setManualRows] = useState<ManualAdjustmentRow[]>([]);
  const [newAdjDesc, setNewAdjDesc] = useState<string>("諸経費 一式");
  const [newAdjBilling, setNewAdjBilling] = useState<string>("0");
  const [newAdjCost, setNewAdjCost] = useState<string>("0");

  // 5. 電子サインパッド
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const [signerName, setSignerName] = useState<string>("");
  const [signedAt, setSignedAt] = useState<string>("");
  const [signatureDataUrl, setSignatureDataUrl] = useState<string>("");

  // DBからプリセット・ロゴ・印影を読み込み
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin-settings", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const saved = data?.settings?.ky_nippo_report_studio_v1 || data?.ky_nippo_report_studio_v1;
        if (saved && typeof saved === "object") {
          if (Array.isArray(saved.presets)) setPresets(saved.presets);
          if (typeof saved.logoDataUrl === "string") setLogoDataUrl(saved.logoDataUrl);
          if (typeof saved.sealDataUrl === "string") setSealDataUrl(saved.sealDataUrl);
          if (typeof saved.invoiceRegNo === "string") setInvoiceRegNo(saved.invoiceRegNo);
        }
      } catch {}
    })();
  }, []);

  const persistStudioSettings = async (
    nextPresets: StudioPreset[],
    nextLogo = logoDataUrl,
    nextSeal = sealDataUrl,
    nextRegNo = invoiceRegNo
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
              updatedAt: new Date().toISOString(),
            },
          },
        }),
      });
    } catch {}
  };

  // 対象月＆締め日から期間を算出
  const dateRange = useMemo(() => {
    const base = reportMonth && /^\d{4}-\d{2}$/.test(reportMonth)
      ? reportMonth
      : new Date().toISOString().slice(0, 7);
    const [yStr, mStr] = base.split("-");
    const year = Number(yStr);
    const month = Number(mStr);

    if (closingDay === "custom" && customStartDate && customEndDate) {
      return { start: customStartDate, end: customEndDate };
    }
    if (closingDay === "20" || closingDay === "25") {
      const dayNum = Number(closingDay);
      const prevDate = new Date(year, month - 2, dayNum + 1);
      const pad = (n: number) => String(n).padStart(2, "0");
      const start = `${prevDate.getFullYear()}-${pad(prevDate.getMonth() + 1)}-${pad(prevDate.getDate())}`;
      const end = `${year}-${pad(month)}-${pad(dayNum)}`;
      return { start, end };
    }
    const lastDay = new Date(year, month, 0).getDate();
    const pad = (n: number) => String(n).padStart(2, "0");
    return {
      start: `${year}-${pad(month)}-01`,
      end: `${year}-${pad(month)}-${pad(lastDay)}`,
    };
  }, [reportMonth, closingDay, customStartDate, customEndDate]);

  // 明細行の正規化・原価/粗利計算・インライン上書き適用
  const normalizedRows = useMemo(() => {
    const baseList = (Array.isArray(records) ? records : [])
      .filter((r: any) => {
        const d = String(r.workDate || r.date || "").slice(0, 10);
        if (d && (d < dateRange.start || d > dateRange.end)) return false;
        if (filterBranchId !== "ALL" && r.branchId && String(r.branchId) !== filterBranchId) {
          return false;
        }
        if (filterKeyword.trim()) {
          const q = filterKeyword.trim().toLowerCase();
          const hit = [r.customerName, r.siteName, r.workSummary, r.workerName]
            .some((v) => String(v || "").toLowerCase().includes(q));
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
          billingAmount,
          costAmount,
          grossProfit,
          profitMargin,
        };
      });

    const extraList = manualRows.map((m) => {
      const ov = cellOverrides[m.id] || {};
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
        billingAmount,
        costAmount,
        grossProfit,
        profitMargin,
      };
    });

    return [...baseList, ...extraList].sort((a, b) => a.date.localeCompare(b.date));
  }, [records, dateRange, filterBranchId, filterKeyword, cellOverrides, manualRows]);

  // グルーピング処理
  const groupedSections = useMemo(() => {
    if (groupBy === "none") {
      return [{ groupTitle: "全明細", rows: normalizedRows }];
    }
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
    return Array.from(map.entries()).map(([groupTitle, rows]) => ({ groupTitle, rows }));
  }, [normalizedRows, groupBy]);

  // 総合計・消費税計算
  const totals = useMemo(() => {
    const subtotalBilling = normalizedRows.reduce((s, r) => s + r.billingAmount, 0);
    const totalCost = normalizedRows.reduce((s, r) => s + r.costAmount, 0);
    const totalWorkers = normalizedRows.reduce((s, r) => s + r.workerCount, 0);
    const totalOt = normalizedRows.reduce((s, r) => s + r.overtimeHours, 0);

    let taxAmount = 0;
    let grandTotal = subtotalBilling;
    if (taxMode === "exclusive") {
      taxAmount = applyRounding(subtotalBilling * 0.1, roundingMode);
      grandTotal = subtotalBilling + taxAmount;
    } else if (taxMode === "inclusive") {
      taxAmount = applyRounding((subtotalBilling * 10) / 110, roundingMode);
      grandTotal = subtotalBilling;
    }

    const grossProfit = subtotalBilling - totalCost;
    const profitMargin = subtotalBilling !== 0 ? (grossProfit / subtotalBilling) * 100 : 0;

    return {
      subtotalBilling,
      taxAmount,
      grandTotal,
      totalCost,
      grossProfit,
      profitMargin,
      totalWorkers,
      totalOt,
    };
  }, [normalizedRows, taxMode, roundingMode]);

  const visibleColumns = useMemo(() => columns.filter((c) => c.visible), [columns]);

  // カラム操作
  const toggleColumn = (key: StudioColumnKey) => {
    setColumns((prev) => prev.map((c) => (c.key === key ? { ...c, visible: !c.visible } : c)));
  };
  const renameColumn = (key: StudioColumnKey, label: string) => {
    setColumns((prev) => prev.map((c) => (c.key === key ? { ...c, label } : c)));
  };
  const moveColumn = (idx: number, dir: -1 | 1) => {
    setColumns((prev) => {
      const next = [...prev];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      const tmp = next[idx];
      next[idx] = next[target];
      next[target] = tmp;
      return next;
    });
  };

  // プリセット保存・適用・削除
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
      taxMode,
      roundingMode,
      themeMode,
      orientation,
      invoiceRegNo,
      showStampBoxes,
      columns,
    };
    const next = [newPreset, ...presets];
    setPresets(next);
    setPresetNameInput("");
    await persistStudioSettings(next);
    setStatusMsg(`プリセット「${name}」をDBに保存しました`);
  };

  const handleApplyPreset = (p: StudioPreset) => {
    setDocTitle(p.docTitle);
    setGreetingText(p.greetingText);
    setRemarksText(p.remarksText || "");
    setClosingDay(p.closingDay);
    setGroupBy(p.groupBy);
    setPageBreakByGroup(Boolean(p.pageBreakByGroup));
    setTaxMode(p.taxMode);
    setRoundingMode(p.roundingMode);
    setThemeMode(p.themeMode);
    setOrientation(p.orientation);
    setInvoiceRegNo(p.invoiceRegNo || "");
    setShowStampBoxes(p.showStampBoxes);
    if (Array.isArray(p.columns) && p.columns.length > 0) setColumns(p.columns);
    setStatusMsg(`プリセット「${p.name}」を適用しました`);
  };

  const handleDeletePreset = async (id: string) => {
    const next = presets.filter((p) => p.id !== id);
    setPresets(next);
    await persistStudioSettings(next);
  };

  // 画像アップロード（ロゴ・角印）
  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: "logo" | "seal"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const result = String(reader.result || "");
      if (kind === "logo") {
        setLogoDataUrl(result);
        await persistStudioSettings(presets, result, sealDataUrl, invoiceRegNo);
      } else {
        setSealDataUrl(result);
        await persistStudioSettings(presets, logoDataUrl, result, invoiceRegNo);
      }
      setStatusMsg(kind === "logo" ? "会社ロゴを保存しました" : "社印（角印）を保存しました");
    };
    reader.readAsDataURL(file);
  };

  // インラインセル編集
  const updateCellOverride = (rowId: string, field: string, value: string | number) => {
    setCellOverrides((prev) => ({
      ...prev,
      [rowId]: {
        ...(prev[rowId] || {}),
        [field]: value,
      },
    }));
  };

  // 手動調整行の追加
  const handleAddManualRow = () => {
    if (!newAdjDesc.trim()) return;
    const item: ManualAdjustmentRow = {
      id: "adj_" + Date.now(),
      date: dateRange.end,
      customerName: recipientName || "共通",
      siteName: "調整・諸経費",
      description: newAdjDesc.trim(),
      billingAmount: Number(newAdjBilling || 0),
      costAmount: Number(newAdjCost || 0),
    };
    setManualRows((prev) => [...prev, item]);
    setNewAdjDesc("諸経費 一式");
    setNewAdjBilling("0");
    setNewAdjCost("0");
  };

  // 手書き電子サインパッド描画処理
  const getCanvasPoint = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    const me = e as React.MouseEvent<HTMLCanvasElement>;
    return { x: me.clientX - rect.left, y: me.clientY - rect.top };
  };

  const startSignDraw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    isDrawingRef.current = true;
    const pt = getCanvasPoint(e);
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const moveSignDraw = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const endSignDraw = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas) {
      setSignatureDataUrl(canvas.toDataURL("image/png"));
      setSignedAt(new Date().toLocaleString("ja-JP"));
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl("");
    setSignedAt("");
  };

  // CSV / 会計ソフトエクスポート
  const downloadCsvFile = (filename: string, rows: string[][]) => {
    const escapeCell = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csvContent = "\uFEFF" + rows.map((r) => r.map(escapeCell).join(",")).join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCustomExcelCsv = () => {
    const header = visibleColumns.map((c) => c.label);
    const body = normalizedRows.map((row) =>
      visibleColumns.map((col) => {
        const v = (row as any)[col.key];
        if (col.key === "profitMargin") return `${Number(v).toFixed(1)}%`;
        return String(v ?? "");
      })
    );
    const footer = visibleColumns.map((col, i) => {
      if (i === 0) return "合計";
      if (col.key === "workerCount") return String(totals.totalWorkers);
      if (col.key === "overtimeHours") return String(totals.totalOt);
      if (col.key === "billingAmount") return String(totals.subtotalBilling);
      if (col.key === "costAmount") return String(totals.totalCost);
      if (col.key === "grossProfit") return String(totals.grossProfit);
      if (col.key === "profitMargin") return `${totals.profitMargin.toFixed(1)}%`;
      return "";
    });
    downloadCsvFile(`カスタム帳票_${dateRange.start}_${dateRange.end}.csv`, [header, ...body, footer]);
  };

  const handleExportAccountingCsv = (format: "freee" | "mf" | "yayoi") => {
    if (format === "freee") {
      const header = ["収支区分", "発生日", "取引先", "勘定科目", "税区分", "金額", "備考"];
      const body = normalizedRows.map((r) => [
        "収入",
        r.date,
        r.customerName,
        "売上高",
        taxMode === "exempt" ? "対象外" : "課税売上10%",
        String(
          taxMode === "exclusive"
            ? r.billingAmount + applyRounding(r.billingAmount * 0.1, roundingMode)
            : r.billingAmount
        ),
        `${r.siteName} ${r.workSummary}`.trim(),
      ]);
      downloadCsvFile(`freee取引インポート_${dateRange.end}.csv`, [header, ...body]);
      return;
    }
    const header = [
      "取引日",
      "借方勘定科目",
      "借方金額",
      "貸方勘定科目",
      "貸方税区分",
      "貸方金額",
      "摘要",
    ];
    const body = normalizedRows.map((r) => {
      const gross =
        taxMode === "exclusive"
          ? r.billingAmount + applyRounding(r.billingAmount * 0.1, roundingMode)
          : r.billingAmount;
      return [
        r.date,
        "売掛金",
        String(gross),
        "売上高",
        taxMode === "exempt" ? "対象外" : "課対売10%",
        String(gross),
        `${r.customerName} / ${r.siteName} / ${r.workSummary}`.trim(),
      ];
    });
    downloadCsvFile(
      `${format === "mf" ? "MFクラウド仕訳" : "弥生仕訳"}_${dateRange.end}.csv`,
      [header, ...body]
    );
  };

  const isMincho = themeMode === "monochrome_mincho";

  return (
    <div className="space-y-4">
      {/* 操作スタジオコントロールパネル（印刷時は非表示） */}
      <div className="print:hidden bg-slate-900 text-white rounded-xl p-4 shadow-md border border-slate-700 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="bg-amber-400 text-slate-950 text-xs font-extrabold px-2 py-0.5 rounded">
              PRO STUDIO
            </span>
            <h2 className="text-sm sm:text-base font-bold">
              カスタム帳票スタジオ（全機能フル装備版）
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {statusMsg && (
              <span className="text-xs bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 px-2 py-0.5 rounded">
                {statusMsg}
              </span>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-extrabold text-xs px-3 py-1.5 rounded shadow"
            >
              このまま印刷 / PDF出力
            </button>
            <button
              type="button"
              onClick={() => setStudioOpen((v) => !v)}
              className="bg-slate-700 hover:bg-slate-600 text-xs font-bold px-2.5 py-1.5 rounded"
            >
              {studioOpen ? "設定を閉じる ▲" : "スタジオ設定を開く ▼"}
            </button>
          </div>
        </div>

        {/* プリセットバー */}
        <div className="flex flex-wrap items-center gap-2 bg-slate-800/90 p-2 rounded-lg text-xs">
          <span className="font-bold text-slate-300">高速プリセット:</span>
          <button
            type="button"
            onClick={() => {
              setDocTitle("作業検収書");
              setColumns((prev) =>
                prev.map((c) => ({
                  ...c,
                  visible: ["date", "siteName", "workSummary", "workerCount", "overtimeHours"].includes(c.key),
                }))
              );
              setStatusMsg("「客先検収用（金額非表示）」に切り替えました");
            }}
            className="bg-slate-700 hover:bg-indigo-600 px-2.5 py-1 rounded font-bold"
          >
            客先検収用（金額なし）
          </button>
          <button
            type="button"
            onClick={() => {
              setDocTitle("御請求明細書");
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
                    "billingAmount",
                  ].includes(c.key),
                }))
              );
              setStatusMsg("「客先請求用（インボイス明細）」に切り替えました");
            }}
            className="bg-slate-700 hover:bg-indigo-600 px-2.5 py-1 rounded font-bold"
          >
            客先請求用（金額あり）
          </button>
          <button
            type="button"
            onClick={() => {
              setDocTitle("現場別 売上・原価・粗利管理表（社内用）");
              setColumns((prev) => prev.map((c) => ({ ...c, visible: true })));
              setStatusMsg("「社内経営・粗利分析用（全列表示）」に切り替えました");
            }}
            className="bg-amber-600 hover:bg-amber-500 text-slate-950 px-2.5 py-1 rounded font-extrabold"
          >
            社内粗利分析用（原価・粗利率つき）
          </button>

          {presets.map((p) => (
            <div key={p.id} className="inline-flex items-center bg-indigo-900/70 border border-indigo-400/40 rounded">
              <button
                type="button"
                onClick={() => handleApplyPreset(p)}
                className="px-2 py-1 font-bold hover:text-amber-300"
              >
                ★ {p.name}
              </button>
              <button
                type="button"
                onClick={() => handleDeletePreset(p.id)}
                className="px-1.5 py-1 text-rose-300 hover:text-rose-100 border-l border-indigo-400/30"
                title="削除"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        {studioOpen && (
          <div className="space-y-3 pt-1">
            {/* 5機能タブ */}
            <div className="flex flex-wrap gap-1.5 border-b border-slate-700 pb-2 text-xs">
              {[
                { id: "columns", label: "① 列のON/OFF・名称・保存" },
                { id: "design", label: "② ロゴ・角印・税/インボイス・配色" },
                { id: "grouping", label: "③ 締め日・現場別小計・改ページ" },
                { id: "adjust", label: "④ セル直接編集・諸経費/値引追加" },
                { id: "sign_export", label: "⑤ 手書き電子サイン・会計CSV出力" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveControlTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition ${
                    activeControlTab === t.id
                      ? "bg-indigo-500 text-white shadow"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* ① カラム＆プリセット保存 */}
            {activeControlTab === "columns" && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {columns.map((col, idx) => (
                    <div
                      key={col.key}
                      className={`flex items-center gap-1.5 p-2 rounded border ${
                        col.visible
                          ? "bg-slate-800 border-indigo-400/50"
                          : "bg-slate-900/50 border-slate-700 opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={col.visible}
                        onChange={() => toggleColumn(col.key)}
                        className="cursor-pointer"
                      />
                      <input
                        type="text"
                        value={col.label}
                        onChange={(e) => renameColumn(col.key, e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-white flex-1 min-w-0"
                      />
                      <button
                        type="button"
                        onClick={() => moveColumn(idx, -1)}
                        className="bg-slate-700 hover:bg-slate-600 px-1.5 py-0.5 rounded"
                        title="左へ移動"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        onClick={() => moveColumn(idx, 1)}
                        className="bg-slate-700 hover:bg-slate-600 px-1.5 py-0.5 rounded"
                        title="右へ移動"
                      >
                        →
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 bg-slate-800 p-2.5 rounded-lg">
                  <span className="font-bold">現在の設定を取引先別テンプレートとして保存:</span>
                  <input
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="例: 〇〇建設 20日締 検収用"
                    className="bg-slate-950 border border-slate-600 rounded px-2.5 py-1 text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSavePreset}
                    className="bg-indigo-500 hover:bg-indigo-400 text-white font-bold px-3 py-1 rounded"
                  >
                    DBにプリセット保存
                  </button>
                </div>
              </div>
            )}

            {/* ② デザイン・印影・インボイス */}
            {activeControlTab === "design" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">帳票タイトル・宛名・登録番号</div>
                  <input
                    type="text"
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="帳票タイトル"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="提出先宛名（例: 株式会社〇〇 御中）"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={invoiceRegNo}
                      onChange={(e) => setInvoiceRegNo(e.target.value)}
                      placeholder="適格請求書登録番号 (例: T1234567890123)"
                      className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void persistStudioSettings(presets, logoDataUrl, sealDataUrl, invoiceRegNo);
                        setStatusMsg("登録番号を保存しました");
                      }}
                      className="bg-indigo-600 px-2 py-1 rounded font-bold"
                    >
                      保存
                    </button>
                  </div>
                </div>

                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">消費税・端数・用紙テーマ</div>
                  <div className="flex gap-2">
                    <select
                      value={taxMode}
                      onChange={(e) => setTaxMode(e.target.value as any)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    >
                      <option value="exclusive">外税 (10%加算)</option>
                      <option value="inclusive">内税 (税込表記)</option>
                      <option value="exempt">税なし / 非課税</option>
                    </select>
                    <select
                      value={roundingMode}
                      onChange={(e) => setRoundingMode(e.target.value as any)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    >
                      <option value="floor">端数: 切り捨て</option>
                      <option value="round">端数: 四捨五入</option>
                      <option value="ceil">端数: 切り上げ</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <select
                      value={themeMode}
                      onChange={(e) => setThemeMode(e.target.value as any)}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    >
                      <option value="modern">カラー・ゴシック（標準）</option>
                      <option value="monochrome_mincho">白黒・明朝体（FAX/提出用）</option>
                    </select>
                    <select
                      value={orientation}
                      onChange={(e) => setOrientation(e.target.value as any)}
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    >
                      <option value="landscape">A4横向け</option>
                      <option value="portrait">A4縦向け</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={showStampBoxes}
                      onChange={(e) => setShowStampBoxes(e.target.checked)}
                    />
                    <span>3連押印枠（承認・確認・担当）を表示</span>
                  </label>
                </div>

                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">会社ロゴ・角印（透過PNG推奨）</div>
                  <div className="flex items-center justify-between gap-2">
                    <span>会社ロゴ:</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, "logo")}
                      className="text-[11px] max-w-[180px]"
                    />
                    {logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setLogoDataUrl("");
                          void persistStudioSettings(presets, "", sealDataUrl, invoiceRegNo);
                        }}
                        className="text-rose-300 underline"
                      >
                        解除
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>社印(角印):</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload(e, "seal")}
                      className="text-[11px] max-w-[180px]"
                    />
                    {sealDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setSealDataUrl("");
                          void persistStudioSettings(presets, logoDataUrl, "", invoiceRegNo);
                        }}
                        className="text-rose-300 underline"
                      >
                        解除
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ③ 締め日・グルーピング・フィルター */}
            {activeControlTab === "grouping" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">締め日・集計期間（{reportMonth}基準）</div>
                  <select
                    value={closingDay}
                    onChange={(e) => setClosingDay(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="end">末締め（当月1日〜末日）</option>
                    <option value="20">20日締め（前月21日〜当月20日）</option>
                    <option value="25">25日締め（前月26日〜当月25日）</option>
                    <option value="custom">期間を自由に指定</option>
                  </select>
                  {closingDay === "custom" && (
                    <div className="flex items-center gap-1">
                      <input
                        type="date"
                        value={customStartDate}
                        onChange={(e) => setCustomStartDate(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 flex-1"
                      />
                      <span>〜</span>
                      <input
                        type="date"
                        value={customEndDate}
                        onChange={(e) => setCustomEndDate(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded px-1.5 py-1 flex-1"
                      />
                    </div>
                  )}
                  <div className="text-[11px] text-slate-300">
                    対象期間: <span className="font-mono font-bold">{dateRange.start} 〜 {dateRange.end}</span>
                  </div>
                </div>

                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">絞り込みフィルター</div>
                  <input
                    type="text"
                    value={filterKeyword}
                    onChange={(e) => setFilterKeyword(e.target.value)}
                    placeholder="取引先・現場・作業内容で絞り込み..."
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  {branches.length > 0 && (
                    <select
                      value={filterBranchId}
                      onChange={(e) => setFilterBranchId(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    >
                      <option value="ALL">すべての営業所</option>
                      {branches.map((b: any) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">小計グルーピング＆改ページ印刷</div>
                  <select
                    value={groupBy}
                    onChange={(e) => setGroupBy(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  >
                    <option value="none">グルーピングなし（一覧明細）</option>
                    <option value="site">現場別に小計を自動挿入</option>
                    <option value="customer">取引先別に小計を自動挿入</option>
                    <option value="date">日付別に小計を自動挿入</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={pageBreakByGroup}
                      onChange={(e) => setPageBreakByGroup(e.target.checked)}
                    />
                    <span>グループごとに改ページして別紙印刷する</span>
                  </label>
                </div>
              </div>
            )}

            {/* ④ インライン編集＆手動調整行 */}
            {activeControlTab === "adjust" && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-800 p-2.5 rounded-lg">
                  <label className="inline-flex items-center gap-2 font-bold cursor-pointer text-amber-300">
                    <input
                      type="checkbox"
                      checked={inlineEditEnabled}
                      onChange={(e) => setInlineEditEnabled(e.target.checked)}
                    />
                    <span>
                      帳票プレビュー上の文字・金額を直接クリックして書き換える（元の日報DBは保護されます）
                    </span>
                  </label>
                  {Object.keys(cellOverrides).length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCellOverrides({})}
                      className="bg-rose-700 hover:bg-rose-600 px-2.5 py-1 rounded font-bold"
                    >
                      上書き編集をすべて元に戻す
                    </button>
                  )}
                </div>

                <div className="bg-slate-800 p-2.5 rounded-lg space-y-2">
                  <div className="font-bold text-indigo-300">
                    調整行の手動追加（諸経費一式・値引き・運搬費など）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={newAdjDesc}
                      onChange={(e) => setNewAdjDesc(e.target.value)}
                      placeholder="項目名（例: 諸経費 一式 / 出精値引き）"
                      className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded px-2 py-1"
                    />
                    <input
                      type="number"
                      value={newAdjBilling}
                      onChange={(e) => setNewAdjBilling(e.target.value)}
                      placeholder="請求額 (+または-)"
                      className="bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right"
                    />
                    <div className="flex gap-1">
                      <input
                        type="number"
                        value={newAdjCost}
                        onChange={(e) => setNewAdjCost(e.target.value)}
                        placeholder="原価"
                        className="w-24 bg-slate-950 border border-slate-700 rounded px-2 py-1 text-right"
                      />
                      <button
                        type="button"
                        onClick={handleAddManualRow}
                        className="flex-1 bg-indigo-500 hover:bg-indigo-400 font-bold px-2 py-1 rounded"
                      >
                        ＋ 行追加
                      </button>
                    </div>
                  </div>
                  {manualRows.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {manualRows.map((m) => (
                        <span
                          key={m.id}
                          className="inline-flex items-center gap-1.5 bg-slate-900 border border-slate-600 px-2 py-0.5 rounded"
                        >
                          <span>
                            {m.description} (¥{m.billingAmount.toLocaleString()})
                          </span>
                          <button
                            type="button"
                            onClick={() => setManualRows((prev) => prev.filter((x) => x.id !== m.id))}
                            className="text-rose-400 font-bold"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <textarea
                    rows={2}
                    value={greetingText}
                    onChange={(e) => setGreetingText(e.target.value)}
                    placeholder="挨拶文"
                    className="bg-slate-800 border border-slate-700 rounded p-2 text-xs"
                  />
                  <textarea
                    rows={2}
                    value={remarksText}
                    onChange={(e) => setRemarksText(e.target.value)}
                    placeholder="振込先口座・特記事項・備考欄（帳票下部に印字されます）"
                    className="bg-slate-800 border border-slate-700 rounded p-2 text-xs"
                  />
                </div>
              </div>
            )}

            {/* ⑤ 電子サイン＆CSV/会計出力 */}
            {activeControlTab === "sign_export" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-800 p-3 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-indigo-300">
                      タブレット・スマホ手書き電子検収サイン
                    </span>
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="text-rose-300 underline"
                    >
                      サインをクリア
                    </button>
                  </div>
                  <input
                    type="text"
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    placeholder="元請け確認者・監督ご署名（テキスト入力も可）"
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1"
                  />
                  <div className="bg-white rounded border-2 border-indigo-400 p-1">
                    <canvas
                      ref={canvasRef}
                      width={420}
                      height={110}
                      onMouseDown={startSignDraw}
                      onMouseMove={moveSignDraw}
                      onMouseUp={endSignDraw}
                      onMouseLeave={endSignDraw}
                      onTouchStart={startSignDraw}
                      onTouchMove={moveSignDraw}
                      onTouchEnd={endSignDraw}
                      className="w-full h-[100px] touch-none cursor-crosshair"
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">
                    ※ 指またはマウスでサインすると、下の帳票の「元請検収サイン欄」にリアルタイム反映されます。
                  </div>
                </div>

                <div className="bg-slate-800 p-3 rounded-lg space-y-2.5">
                  <div className="font-bold text-indigo-300">
                    Excel / 会計ソフト連携エクスポート
                  </div>
                  <p className="text-slate-300 text-[11px]">
                    現在表示中の列構成・並び順・上書き編集・手動調整行を反映したデータを出力します。
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleExportCustomExcelCsv}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2 px-3 rounded shadow"
                    >
                      Excel用カスタムCSV出力
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportAccountingCsv("freee")}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-2 px-3 rounded shadow"
                    >
                      freee会計 インポートCSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportAccountingCsv("mf")}
                      className="bg-sky-600 hover:bg-sky-500 text-white font-bold py-2 px-3 rounded shadow"
                    >
                      マネーフォワード仕訳CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportAccountingCsv("yayoi")}
                      className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-extrabold py-2 px-3 rounded shadow"
                    >
                      弥生会計 仕訳CSV
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =========================================================
       * 帳票プレビュー＆印刷シート本体
       * ========================================================= */}
      <div
        className={`bg-white text-slate-900 rounded-xl shadow-sm border ${
          isMincho ? "border-black font-serif" : "border-slate-300 font-sans"
        } p-5 sm:p-8 mx-auto ${
          orientation === "portrait" ? "max-w-[820px]" : "max-w-[1160px]"
        }`}
      >
        {groupedSections.map((section, secIdx) => {
          const secBilling = section.rows.reduce((s, r) => s + r.billingAmount, 0);
          const secCost = section.rows.reduce((s, r) => s + r.costAmount, 0);
          const secProfit = secBilling - secCost;
          const secWorkers = section.rows.reduce((s, r) => s + r.workerCount, 0);
          const secOt = section.rows.reduce((s, r) => s + r.overtimeHours, 0);

          return (
            <div
              key={section.groupTitle + secIdx}
              style={
                pageBreakByGroup && secIdx > 0
                  ? { breakBefore: "page", pageBreakBefore: "always", paddingTop: "1rem" }
                  : secIdx > 0
                  ? { marginTop: "2rem" }
                  : undefined
              }
            >
              {/* 1ページ目（または改ページ時）に帳票ヘッダーを表示 */}
              {(secIdx === 0 || pageBreakByGroup) && (
                <div className="mb-5 space-y-4">
                  <div
                    className={`flex flex-wrap items-start justify-between gap-4 pb-3 border-b-2 ${
                      isMincho ? "border-black" : "border-indigo-900"
                    }`}
                  >
                    <div className="space-y-1">
                      <h1 className="text-xl sm:text-2xl font-extrabold tracking-wide">
                        {docTitle}
                      </h1>
                      <div className="text-xs text-slate-600">
                        対象期間: <span className="font-mono">{dateRange.start}</span> 〜{" "}
                        <span className="font-mono">{dateRange.end}</span>
                      </div>
                      {(recipientName || (groupBy === "customer" && section.groupTitle)) && (
                        <div className="pt-2 text-base font-bold underline underline-offset-4">
                          {recipientName || `${section.groupTitle} 御中`}
                        </div>
                      )}
                      {greetingText && (
                        <p className="text-xs text-slate-700 max-w-xl pt-1 leading-relaxed">
                          {greetingText}
                        </p>
                      )}
                    </div>

                    {/* 発行元・ロゴ・角印重ね合わせ */}
                    <div className="relative flex items-start gap-3 text-right">
                      {logoDataUrl && (
                        <img
                          src={logoDataUrl}
                          alt="Logo"
                          className="h-12 w-auto object-contain"
                        />
                      )}
                      <div className="relative pr-4 text-xs space-y-0.5">
                        <div className="text-sm font-extrabold">
                          {orgName || "自社名未設定"}
                        </div>
                        {postalCode && <div>〒{postalCode}</div>}
                        {address && <div>{address}</div>}
                        {invoiceRegNo && (
                          <div className="font-mono text-[11px] font-bold pt-0.5">
                            登録番号: {invoiceRegNo}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500">
                          発行日: {new Date().toLocaleDateString("ja-JP")}
                        </div>
                        {sealDataUrl && (
                          <img
                            src={sealDataUrl}
                            alt="社印"
                            className="w-16 h-16 object-contain opacity-85 pointer-events-none absolute -right-2 -top-1"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* サマリー金額帯（請求金額列が表示ONのとき表示） */}
                  {visibleColumns.some((c) => c.key === "billingAmount") && secIdx === 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-300 rounded-lg px-4 py-2.5">
                      <div className="flex flex-wrap items-baseline gap-4">
                        <div>
                          <span className="text-xs font-bold text-slate-600 mr-2">
                            ご請求総額（{taxMode === "exempt" ? "非課税" : "税込"}）
                          </span>
                          <span className="text-xl sm:text-2xl font-extrabold font-mono">
                            ¥{totals.grandTotal.toLocaleString()} -
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 font-mono">
                          (税抜計: ¥{totals.subtotalBilling.toLocaleString()} / 消費税10%: ¥
                          {totals.taxAmount.toLocaleString()})
                        </div>
                      </div>
                      {visibleColumns.some((c) => c.key === "grossProfit") && (
                        <div className="text-xs font-bold bg-amber-50 border border-amber-300 text-amber-950 px-3 py-1 rounded">
                          原価計: ¥{totals.totalCost.toLocaleString()} ／ 粗利額: ¥
                          {totals.grossProfit.toLocaleString()} ({totals.profitMargin.toFixed(1)}%)
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* グループ見出し */}
              {groupBy !== "none" && (
                <div
                  className={`text-sm font-extrabold px-3 py-1.5 mb-1.5 rounded ${
                    isMincho
                      ? "border-l-4 border-black bg-slate-100"
                      : "border-l-4 border-indigo-700 bg-indigo-50 text-indigo-950"
                  }`}
                >
                  {groupBy === "site" ? "現場: " : groupBy === "customer" ? "取引先: " : "日付: "}
                  {section.groupTitle}（{section.rows.length}件）
                </div>
              )}

              {/* 明細テーブル */}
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
                    {section.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={Math.max(visibleColumns.length, 1)}
                          className="border border-slate-300 px-3 py-6 text-center text-slate-400"
                        >
                          該当期間の明細データがありません。上の「③ 締め日」または対象月をご確認ください。
                        </td>
                      </tr>
                    ) : (
                      section.rows.map((row, rIdx) => (
                        <tr
                          key={row.id}
                          className={
                            row.isManual
                              ? "bg-amber-50/50"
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
                            const editable =
                              inlineEditEnabled &&
                              col.key !== "grossProfit" &&
                              col.key !== "profitMargin";

                            let display: string = String(rawVal ?? "");
                            if (
                              col.key === "unitPrice" ||
                              col.key === "billingAmount" ||
                              col.key === "costAmount" ||
                              col.key === "grossProfit"
                            ) {
                              display = `¥${Number(rawVal || 0).toLocaleString()}`;
                            } else if (col.key === "profitMargin") {
                              display = `${Number(rawVal || 0).toFixed(1)}%`;
                            }

                            return (
                              <td
                                key={col.key}
                                className={`border border-slate-300 px-2 py-1.5 ${
                                  col.align === "right" ? "text-right font-mono" : "text-left"
                                } ${
                                  col.key === "grossProfit" && Number(rawVal) < 0
                                    ? "text-rose-700 font-bold"
                                    : ""
                                }`}
                              >
                                {editable ? (
                                  <input
                                    type={isNumeric ? "number" : "text"}
                                    value={rawVal}
                                    onChange={(e) =>
                                      updateCellOverride(
                                        row.id,
                                        col.key,
                                        isNumeric ? Number(e.target.value) : e.target.value
                                      )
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

                    {/* 小計行 */}
                    {section.rows.length > 0 && (
                      <tr className="bg-slate-100 font-bold">
                        {visibleColumns.map((col, cIdx) => {
                          if (cIdx === 0) {
                            return (
                              <td key={col.key} className="border border-slate-400 px-2 py-1.5">
                                {groupBy === "none" ? "合計" : "小計"}
                              </td>
                            );
                          }
                          if (col.key === "workerCount") {
                            return (
                              <td
                                key={col.key}
                                className="border border-slate-400 px-2 py-1.5 text-right font-mono"
                              >
                                {secWorkers}
                              </td>
                            );
                          }
                          if (col.key === "overtimeHours") {
                            return (
                              <td
                                key={col.key}
                                className="border border-slate-400 px-2 py-1.5 text-right font-mono"
                              >
                                {secOt}
                              </td>
                            );
                          }
                          if (col.key === "billingAmount") {
                            return (
                              <td
                                key={col.key}
                                className="border border-slate-400 px-2 py-1.5 text-right font-mono"
                              >
                                ¥{secBilling.toLocaleString()}
                              </td>
                            );
                          }
                          if (col.key === "costAmount") {
                            return (
                              <td
                                key={col.key}
                                className="border border-slate-400 px-2 py-1.5 text-right font-mono"
                              >
                                ¥{secCost.toLocaleString()}
                              </td>
                            );
                          }
                          if (col.key === "grossProfit") {
                            return (
                              <td
                                key={col.key}
                                className="border border-slate-400 px-2 py-1.5 text-right font-mono"
                              >
                                ¥{secProfit.toLocaleString()}
                              </td>
                            );
                          }
                          if (col.key === "profitMargin") {
                            const m = secBilling !== 0 ? (secProfit / secBilling) * 100 : 0;
                            return (
                              <td
                                key={col.key}
                                className="border border-slate-400 px-2 py-1.5 text-right font-mono"
                              >
                                {m.toFixed(1)}%
                              </td>
                            );
                          }
                          return <td key={col.key} className="border border-slate-400 px-2 py-1.5" />;
                        })}
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {/* フッター：備考・電子検収サイン・3連押印欄 */}
        <div className="mt-6 pt-4 border-t border-slate-300 flex flex-wrap items-end justify-between gap-4">
          <div className="flex-1 min-w-[240px] space-y-2 text-xs">
            {remarksText && (
              <div className="border border-slate-300 rounded p-2.5 whitespace-pre-wrap bg-slate-50/50">
                <div className="font-bold text-slate-700 mb-1">【備考・特記事項】</div>
                {remarksText}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-4">
            {/* 元請け電子検収サイン枠 */}
            {(signatureDataUrl || signerName) && (
              <div className="border border-slate-500 rounded p-2 min-w-[200px] text-xs">
                <div className="text-[10px] font-bold text-slate-600 border-b border-slate-300 pb-0.5 mb-1 flex justify-between">
                  <span>元請検収サイン</span>
                  {signedAt && <span className="font-mono">{signedAt}</span>}
                </div>
                {signatureDataUrl && (
                  <img
                    src={signatureDataUrl}
                    alt="電子サイン"
                    className="h-14 w-auto object-contain mx-auto"
                  />
                )}
                {signerName && (
                  <div className="text-center font-bold pt-0.5">{signerName}</div>
                )}
              </div>
            )}

            {/* 3連ハンコ枠 */}
            {showStampBoxes && (
              <div className="flex items-center">
                {["承認", "確認", "担当"].map((label, idx) => (
                  <div
                    key={label}
                    className={`w-16 h-20 border border-slate-500 ${
                      idx > 0 ? "-ml-px" : ""
                    } flex flex-col`}
                  >
                    <div className="text-[10px] text-center border-b border-slate-400 py-0.5 bg-slate-50 font-bold">
                      {label}
                    </div>
                    <div className="flex-1" />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
