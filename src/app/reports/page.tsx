"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BarChart3,
  Download,
  Printer,
  Save,
  Trash2,
  Plus,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface CustomReportTemplate {
  id: string;
  organizationId: string;
  name: string;
  periodType: "daily" | "weekly" | "monthly" | "range";
  groupBy: "detail" | "site" | "customer" | "worker";
  orientation: "portrait" | "landscape";
  columnsJson: string;
  customFieldsJson: string;
}

interface KyRecord {
  id: string;
  workDate: string;
  customerName: string;
  siteName: string;
  workerName: string;
  workSummary?: string;
  details?: { shift?: string; workContent?: string; hazard?: string; measure?: string }[];
  workersList?: { name: string; jobType?: string; overtimeHours?: number }[];
  carFee?: number;
  trainFee?: number;
  highwayFee?: number;
  parkingFee?: number;
  allowanceTotal?: number;
  materialFee?: number;
  leaseFee?: number;
  otherExpense?: number;
}

const AVAILABLE_COLUMNS = [
  { key: "workDate", label: "作業日" },
  { key: "customerName", label: "元請け・顧客名" },
  { key: "siteName", label: "現場名" },
  { key: "shiftType", label: "日勤/夜勤" },
  { key: "workContent", label: "作業内容" },
  { key: "workerCount", label: "人工(人数)" },
  { key: "workersText", label: "従事者名" },
  { key: "overtimeTotal", label: "残業合計(h)" },
  { key: "expenseTotal", label: "経費合計(円)" },
  { key: "kyHazards", label: "KY危険ポイント" },
  { key: "memo", label: "備考・メモ" },
];

const getTodayStr = () => new Date().toISOString().slice(0, 10);

export default function CustomReportsPage() {
  const [organizationId, setOrganizationId] = useState<string>("default");
  const [records, setRecords] = useState<KyRecord[]>([]);
  const [templates, setTemplates] = useState<CustomReportTemplate[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [name, setName] = useState("月次 現場別集計シート");
  const [periodType, setPeriodType] = useState<"daily" | "weekly" | "monthly" | "range">("monthly");
  const [groupBy, setGroupBy] = useState<"detail" | "site" | "customer" | "worker">("detail");
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("landscape");
  const [columns, setColumns] = useState<string[]>([
    "workDate",
    "customerName",
    "siteName",
    "workContent",
    "workerCount",
    "overtimeTotal",
    "expenseTotal",
  ]);
  const [customFieldsText, setCustomFieldsText] = useState("");

  const [targetDate, setTargetDate] = useState(getTodayStr());
  const [targetMonth, setTargetMonth] = useState(getTodayStr().slice(0, 7));
  const [rangeStart, setRangeStart] = useState(getTodayStr().slice(0, 8) + "01");
  const [rangeEnd, setRangeEnd] = useState(getTodayStr());

  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchTemplates = useCallback(async (orgId: string) => {
    try {
      const res = await fetch(`/api/custom-reports?organizationId=${encodeURIComponent(orgId)}`);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setTemplates(list);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("organizationId");
    const fromStorage = localStorage.getItem("daiichi_org_id");
    const initialOrg = fromUrl || fromStorage || "default";
    setOrganizationId(initialOrg);

    (async () => {
      setLoading(true);
      try {
        const [recRes] = await Promise.all([
          fetch("/api/records"),
          fetchTemplates(initialOrg),
        ]);
        if (recRes.ok) {
          const data = await recRes.json();
          const list = Array.isArray(data) ? data : Array.isArray(data?.records) ? data.records : [];
          setRecords(list);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [fetchTemplates]);

  const customFields = useMemo(
    () =>
      customFieldsText
        .split(/[,、]/)
        .map((s) => s.trim())
        .filter(Boolean),
    [customFieldsText]
  );

  const handleSelectTemplate = (tpl: CustomReportTemplate) => {
    setSelectedId(tpl.id);
    setName(tpl.name);
    setPeriodType(tpl.periodType);
    setGroupBy(tpl.groupBy);
    setOrientation(tpl.orientation);
    try {
      const cols = JSON.parse(tpl.columnsJson || "[]");
      if (Array.isArray(cols) && cols.length > 0) setColumns(cols);
    } catch {}
    try {
      const cfs = JSON.parse(tpl.customFieldsJson || "[]");
      if (Array.isArray(cfs)) setCustomFieldsText(cfs.join(", "));
    } catch {}
    showToast(`「${tpl.name}」を読み込みました`);
  };

  const handleSaveTemplate = async () => {
    if (!name.trim()) {
      showToast("テンプレート名を入力してください", "err");
      return;
    }
    const payload = {
      id: selectedId || undefined,
      organizationId: organizationId || "default",
      name: name.trim(),
      periodType,
      groupBy,
      orientation,
      columns,
      customFields,
    };
    const res = await fetch("/api/custom-reports", {
      method: selectedId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const saved: CustomReportTemplate = await res.json();
      setTemplates((prev) =>
        selectedId ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev]
      );
      setSelectedId(saved.id);
      showToast(selectedId ? "テンプレートを上書き保存しました" : "テンプレートを新規保存しました");
    } else {
      showToast("保存に失敗しました", "err");
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!confirm("このテンプレートを削除しますか？")) return;
    const res = await fetch(`/api/custom-reports?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      if (selectedId === id) setSelectedId("");
      showToast("削除しました");
    }
  };

  const toggleColumn = (key: string) => {
    setColumns((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  // 期間フィルタリング
  const filteredRecords = useMemo(() => {
    return records
      .filter((r) => {
        const d = r.workDate || "";
        if (periodType === "daily") return d === targetDate;
        if (periodType === "monthly") return d.startsWith(targetMonth);
        if (periodType === "weekly") {
          const end = new Date(targetDate + "T00:00:00");
          const start = new Date(end);
          start.setDate(end.getDate() - 6);
          const startStr = start.toISOString().slice(0, 10);
          return d >= startStr && d <= targetDate;
        }
        return d >= rangeStart && d <= rangeEnd;
      })
      .sort((a, b) => (a.workDate || "").localeCompare(b.workDate || ""));
  }, [records, periodType, targetDate, targetMonth, rangeStart, rangeEnd]);

  const calcExpense = (r: KyRecord) =>
    Number(r.carFee || 0) +
    Number(r.trainFee || 0) +
    Number(r.highwayFee || 0) +
    Number(r.parkingFee || 0) +
    Number(r.allowanceTotal || 0) +
    Number(r.materialFee || 0) +
    Number(r.leaseFee || 0) +
    Number(r.otherExpense || 0);

  // 集計行の生成
  const tableRows = useMemo(() => {
    if (groupBy === "detail") {
      return filteredRecords.map((r) => {
        const wList = Array.isArray(r.workersList) ? r.workersList : [];
        const workerCount = Math.max(wList.length, 1);
        const overtimeTotal = wList.reduce((s, w) => s + Number(w.overtimeHours || 0), 0);
        return {
          workDate: r.workDate || "",
          customerName: r.customerName || "",
          siteName: r.siteName || "",
          shiftType: r.details?.[0]?.shift || "終日",
          workContent: r.workSummary || r.details?.[0]?.workContent || "",
          workerCount,
          workersText: wList.map((w) => w.name).filter(Boolean).join("・") || r.workerName || "",
          overtimeTotal,
          expenseTotal: calcExpense(r),
          kyHazards: r.details?.map((d) => d.hazard).filter(Boolean).join(" / ") || "",
          memo: "",
        };
      });
    }

    if (groupBy === "site" || groupBy === "customer") {
      const map = new Map<string, any>();
      filteredRecords.forEach((r) => {
        const key = groupBy === "site" ? `${r.customerName}__${r.siteName}` : r.customerName || "未設定";
        const wList = Array.isArray(r.workersList) ? r.workersList : [];
        const wc = Math.max(wList.length, 1);
        const ot = wList.reduce((s, w) => s + Number(w.overtimeHours || 0), 0);
        const exp = calcExpense(r);
        if (!map.has(key)) {
          map.set(key, {
            workDate: `${r.workDate}〜`,
            customerName: r.customerName || "",
            siteName: groupBy === "site" ? r.siteName || "" : "(全現場まとめ)",
            shiftType: "-",
            workContent: "期間集計",
            workerCount: 0,
            workersSet: new Set<string>(),
            overtimeTotal: 0,
            expenseTotal: 0,
            kyHazards: "-",
            memo: "",
            days: 0,
          });
        }
        const agg = map.get(key);
        agg.workerCount += wc;
        agg.overtimeTotal += ot;
        agg.expenseTotal += exp;
        agg.days += 1;
        wList.forEach((w) => w.name && agg.workersSet.add(w.name));
      });
      return Array.from(map.values()).map((a) => ({
        ...a,
        workDate: `計 ${a.days} 日`,
        workersText: Array.from(a.workersSet).join("・"),
      }));
    }

    // worker別集計
    const wMap = new Map<string, any>();
    filteredRecords.forEach((r) => {
      const wList =
        Array.isArray(r.workersList) && r.workersList.length > 0
          ? r.workersList
          : [{ name: r.workerName || "未設定", overtimeHours: 0 }];
      wList.forEach((w) => {
        const wName = w.name || "未設定";
        if (!wMap.has(wName)) {
          wMap.set(wName, {
            workDate: "",
            customerName: "-",
            siteName: "",
            sitesSet: new Set<string>(),
            shiftType: "-",
            workContent: "個人稼働集計",
            workerCount: 0,
            workersText: wName,
            overtimeTotal: 0,
            expenseTotal: 0,
            kyHazards: "-",
            memo: "",
          });
        }
        const agg = wMap.get(wName);
        agg.workerCount += 1;
        agg.overtimeTotal += Number(w.overtimeHours || 0);
        if (r.siteName) agg.sitesSet.add(r.siteName);
      });
    });
    return Array.from(wMap.values()).map((a) => ({
      ...a,
      workDate: `出勤 ${a.workerCount} 日`,
      siteName: Array.from(a.sitesSet).join(" / "),
    }));
  }, [filteredRecords, groupBy]);

  const totals = useMemo(
    () =>
      tableRows.reduce(
        (acc, row) => ({
          workers: acc.workers + Number(row.workerCount || 0),
          overtime: acc.overtime + Number(row.overtimeTotal || 0),
          expense: acc.expense + Number(row.expenseTotal || 0),
        }),
        { workers: 0, overtime: 0, expense: 0 }
      ),
    [tableRows]
  );

  const activeColDefs = AVAILABLE_COLUMNS.filter((c) => columns.includes(c.key));

  const handleExportCsv = () => {
    const headers = [...activeColDefs.map((c) => c.label), ...customFields];
    const rows = tableRows.map((row: any) => [
      ...activeColDefs.map((c) => String(row[c.key] ?? "")),
      ...customFields.map(() => ""),
    ]);
    const csv =
      "\uFEFF" +
      [headers, ...rows]
        .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name || "custom_report"}_${getTodayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSVをダウンロードしました");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      <style>{`
        @media print {
          @page { size: A4 ${orientation}; margin: 10mm; }
          .no-print { display: none !important; }
          body { background: white !important; }
        }
      `}</style>

      {toast && (
        <div
          className={`no-print fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-sm font-medium ${
            toast.type === "ok" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
          }`}
        >
          {toast.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-5">
        {/* ヘッダー */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg border border-slate-300 hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" />
              戻る
            </Link>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-violet-600" />
              <h1 className="text-xl font-bold">カスタム帳票スタジオ</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
            >
              <Download className="w-4 h-4" />
              Excel (CSV)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-bold bg-slate-800 hover:bg-slate-900 text-white rounded-lg"
            >
              <Printer className="w-4 h-4" />
              印刷 / PDF ({orientation === "landscape" ? "A4横" : "A4縦"})
            </button>
          </div>
        </div>

        {/* 設定パネル */}
        <div className="no-print bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
          {/* 保存済みテンプレート */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600">保存済みテンプレート:</span>
            <button
              type="button"
              onClick={() => {
                setSelectedId("");
                setName("新規カスタム帳票");
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-dashed border-slate-400 hover:bg-slate-100"
            >
              <Plus className="w-3 h-3" /> 新規作成
            </button>
            {templates.map((t) => (
              <div
                key={t.id}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border ${
                  selectedId === t.id
                    ? "bg-violet-600 text-white border-violet-600"
                    : "bg-slate-50 text-slate-700 border-slate-300"
                }`}
              >
                <button type="button" onClick={() => handleSelectTemplate(t)} className="font-medium">
                  {t.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteTemplate(t.id)}
                  className="opacity-70 hover:opacity-100 ml-1"
                  title="削除"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* 帳票条件 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">帳票・テンプレート名</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">集計期間タイプ</label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as any)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="daily">日次（1日）</option>
                <option value="weekly">週次（基準日まで7日間）</option>
                <option value="monthly">月次（1ヶ月）</option>
                <option value="range">任意期間指定</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">集計単位（グルーピング）</label>
              <select
                value={groupBy}
                onChange={(e) => setGroupBy(e.target.value as any)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="detail">明細一覧（1件ごと）</option>
                <option value="site">現場別まとめ</option>
                <option value="customer">顧客別まとめ</option>
                <option value="worker">作業員別まとめ</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">印刷用紙の向き</label>
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value as any)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="landscape">A4 横（ワイド表向け）</option>
                <option value="portrait">A4 縦</option>
              </select>
            </div>
          </div>

          {/* 期間入力 */}
          <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <span className="text-xs font-bold text-slate-600">対象期間:</span>
            {periodType === "monthly" && (
              <input
                type="month"
                value={targetMonth}
                onChange={(e) => setTargetMonth(e.target.value)}
                className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              />
            )}
            {(periodType === "daily" || periodType === "weekly") && (
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
              />
            )}
            {periodType === "range" && (
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <span className="text-xs">〜</span>
                <input
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>
            )}

            <div className="ml-auto flex items-center gap-2">
              <input
                type="text"
                value={customFieldsText}
                onChange={(e) => setCustomFieldsText(e.target.value)}
                placeholder="追加空欄列（例: 検印, 確認者）"
                className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white w-56"
              />
              <button
                type="button"
                onClick={handleSaveTemplate}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white rounded-lg"
              >
                <Save className="w-3.5 h-3.5" />
                {selectedId ? "テンプレ上書き保存" : "テンプレ保存"}
              </button>
            </div>
          </div>

          {/* 表示項目チェックボックス */}
          <div className="flex flex-wrap gap-2">
            {AVAILABLE_COLUMNS.map((col) => {
              const checked = columns.includes(col.key);
              return (
                <label
                  key={col.key}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer border ${
                    checked
                      ? "bg-violet-50 text-violet-900 border-violet-400"
                      : "bg-white text-slate-500 border-slate-200"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleColumn(col.key)}
                    className="accent-violet-600"
                  />
                  {col.label}
                </label>
              );
            })}
          </div>
        </div>

        {/* プレビュー・印刷シート */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex items-end justify-between border-b-2 border-slate-800 pb-2">
            <div>
              <h2 className="text-xl font-bold">{name || "カスタム集計帳票"}</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                対象件数: {tableRows.length} 行 ／ 延べ人工: {totals.workers} 名 ／ 残業計: {totals.overtime} h ／ 経費計: ¥{totals.expense.toLocaleString()}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500">
              出力日: {getTodayStr()}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse border border-slate-400">
              <thead>
                <tr className="bg-slate-100">
                  {activeColDefs.map((c) => (
                    <th key={c.key} className="border border-slate-400 px-2 py-2 text-left font-bold">
                      {c.label}
                    </th>
                  ))}
                  {customFields.map((cf, i) => (
                    <th key={i} className="border border-slate-400 px-2 py-2 text-center font-bold min-w-[70px]">
                      {cf}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={activeColDefs.length + customFields.length} className="py-8 text-center text-slate-400">
                      読み込み中...
                    </td>
                  </tr>
                ) : tableRows.length === 0 ? (
                  <tr>
                    <td colSpan={activeColDefs.length + customFields.length} className="py-8 text-center text-slate-400">
                      対象期間のデータがありません
                    </td>
                  </tr>
                ) : (
                  tableRows.map((row: any, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      {activeColDefs.map((c) => (
                        <td key={c.key} className="border border-slate-400 px-2 py-1.5">
                          {c.key === "expenseTotal"
                            ? `¥${Number(row[c.key] || 0).toLocaleString()}`
                            : c.key === "overtimeTotal"
                            ? `${row[c.key]}h`
                            : c.key === "workerCount"
                            ? `${row[c.key]}名`
                            : row[c.key]}
                        </td>
                      ))}
                      {customFields.map((_, i) => (
                        <td key={i} className="border border-slate-400 px-2 py-1.5" />
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
