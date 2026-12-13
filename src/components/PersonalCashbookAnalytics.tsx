"use client";

import React, { useMemo, useState } from "react";

export interface CashbookItemLike {
  id?: string;
  date: string;
  type: "income" | "expense" | string;
  category: string;
  amount: number;
  memo?: string;
  note?: string;
}

interface Props {
  items: CashbookItemLike[];
  month: string; // "YYYY-MM"
}

const CHART_COLORS = [
  "#38bdf8", // sky
  "#fb7185", // rose
  "#a78bfa", // violet
  "#34d399", // emerald
  "#fbbf24", // amber
  "#f472b6", // pink
  "#60a5fa", // blue
  "#94a3b8", // slate
];

type TabKey = "line" | "pie" | "monthly" | "categoryTrend";

export default function PersonalCashbookAnalytics({ items, month }: Props) {
  const [scope, setScope] = useState<"month" | "all">("month");
  const [showCharts, setShowCharts] = useState<boolean>(false);
  const [chartTab, setChartTab] = useState<TabKey>("line");
  const [targetType, setTargetType] = useState<"expense" | "income">("expense");

  const allItems = useMemo(() => (Array.isArray(items) ? items : []), [items]);

  const filtered = useMemo(() => {
    if (scope === "all" || !month) return allItems;
    return allItems.filter((x) => String(x.date || "").startsWith(month));
  }, [allItems, month, scope]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const it of filtered) {
      const amt = Number(it.amount) || 0;
      if (it.type === "income") income += amt;
      else expense += amt;
    }
    return { income, expense, balance: income - expense };
  }, [filtered]);

  // 折れ線グラフ用（当月なら日別、全期間なら月別）
  const series = useMemo(() => {
    const map = new Map<string, { label: string; income: number; expense: number }>();
    for (const it of filtered) {
      const d = String(it.date || "");
      const key = scope === "month" ? d.slice(5, 10) : d.slice(0, 7);
      if (!key) continue;
      const cur = map.get(key) || { label: key, income: 0, expense: 0 };
      const amt = Number(it.amount) || 0;
      if (it.type === "income") cur.income += amt;
      else cur.expense += amt;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [filtered, scope]);

  // 円グラフ用（カテゴリ別集計）
  const pieData = useMemo(() => {
    const map = new Map<string, number>();
    for (const it of filtered) {
      if (it.type !== targetType) continue;
      const cat = it.category || "その他";
      map.set(cat, (map.get(cat) || 0) + (Number(it.amount) || 0));
    }
    const sorted = Array.from(map.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    const total = sorted.reduce((s, x) => s + x.amount, 0);
    return { items: sorted, total };
  }, [filtered, targetType]);

  // ① 月別収支表用（常に全期間から月ごとに集計）
  const monthlyRows = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    for (const it of allItems) {
      const m = String(it.date || "").slice(0, 7);
      if (!m) continue;
      const cur = map.get(m) || { month: m, income: 0, expense: 0 };
      const amt = Number(it.amount) || 0;
      if (it.type === "income") cur.income += amt;
      else cur.expense += amt;
      map.set(m, cur);
    }
    const sorted = Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
    let running = 0;
    return sorted.map((r) => {
      const balance = r.income - r.expense;
      running += balance;
      return { ...r, balance, cumulative: running };
    });
  }, [allItems]);

  // ② 月別×項目別 推移（表＆積み上げ棒グラフ用）
  const categoryTrend = useMemo(() => {
    const monthSet = new Set<string>();
    const catTotals = new Map<string, number>();
    const matrix = new Map<string, Map<string, number>>(); // cat -> (month -> amount)

    for (const it of allItems) {
      if (it.type !== targetType) continue;
      const m = String(it.date || "").slice(0, 7);
      if (!m) continue;
      const cat = it.category || "その他";
      const amt = Number(it.amount) || 0;

      monthSet.add(m);
      catTotals.set(cat, (catTotals.get(cat) || 0) + amt);
      if (!matrix.has(cat)) matrix.set(cat, new Map());
      const mMap = matrix.get(cat)!;
      mMap.set(m, (mMap.get(m) || 0) + amt);
    }

    const months = Array.from(monthSet).sort();
    const categories = Array.from(catTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([cat, total]) => ({
        category: cat,
        total,
        byMonth: months.map((m) => matrix.get(cat)?.get(m) || 0),
      }));

    const monthTotals = months.map((_, mi) =>
      categories.reduce((sum, c) => sum + c.byMonth[mi], 0)
    );
    const maxMonthTotal = Math.max(1, ...monthTotals);

    return { months, categories, monthTotals, maxMonthTotal };
  }, [allItems, targetType]);

  // CSV出力（Excel対応 BOM付きUTF-8）
  const handleExportCsv = () => {
    const header = ["日付", "区分", "カテゴリ", "金額", "メモ"];
    const rows = filtered
      .slice()
      .sort((a, b) => String(a.date).localeCompare(String(b.date)))
      .map((it) => [
        it.date || "",
        it.type === "income" ? "収入" : "支出",
        it.category || "",
        String(Number(it.amount) || 0),
        (it.memo ?? it.note ?? "").replace(/\r?\n/g, " "),
      ]);

    const csv = [header, ...rows]
      .map((cols) => cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cashbook_${scope === "month" ? month : "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 折れ線グラフSVG座標計算
  const lineSvg = useMemo(() => {
    const W = 520;
    const H = 180;
    const padX = 36;
    const padY = 20;
    const maxVal = Math.max(1, ...series.map((s) => Math.max(s.income, s.expense)));
    const stepX = series.length > 1 ? (W - padX * 2) / (series.length - 1) : 0;
    const toY = (v: number) => H - padY - (v / maxVal) * (H - padY * 2);
    const toX = (i: number) => (series.length > 1 ? padX + i * stepX : W / 2);

    const incPts = series.map((s, i) => `${toX(i)},${toY(s.income)}`).join(" ");
    const expPts = series.map((s, i) => `${toX(i)},${toY(s.expense)}`).join(" ");
    return { W, H, padX, padY, maxVal, toX, toY, incPts, expPts };
  }, [series]);

  return (
    <div className="my-4 rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-slate-100 p-4 shadow-lg border border-indigo-500/25">
      {/* ヘッダー＆オプションツールバー */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-full text-xs">
          <button
            type="button"
            onClick={() => setScope("month")}
            className={`px-3 py-1 rounded-full font-bold transition ${
              scope === "month" ? "bg-indigo-500 text-white shadow" : "text-slate-300 hover:text-white"
            }`}
          >
            {month || "当月"}
          </button>
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`px-3 py-1 rounded-full font-bold transition ${
              scope === "all" ? "bg-indigo-500 text-white shadow" : "text-slate-300 hover:text-white"
            }`}
          >
            全期間
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCharts((v) => !v)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition border ${
              showCharts
                ? "bg-sky-500/20 text-sky-200 border-sky-400/60"
                : "bg-white/10 text-slate-200 border-white/15 hover:bg-white/20"
            }`}
          >
            {showCharts ? "📊 分析・表を閉じる" : "📊 グラフ・月別表を開く"}
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/30 disabled:opacity-40 transition"
          >
            📥 CSV出力 ({filtered.length}件)
          </button>
        </div>
      </div>

      {/* クール＆カジュアル サマリーカード */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-white/5 border border-emerald-400/20 p-3">
          <div className="text-[11px] text-emerald-300 font-semibold">収入</div>
          <div className="text-base sm:text-lg font-extrabold tracking-tight text-white mt-0.5">
            ¥{summary.income.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white/5 border border-rose-400/20 p-3">
          <div className="text-[11px] text-rose-300 font-semibold">支出</div>
          <div className="text-base sm:text-lg font-extrabold tracking-tight text-white mt-0.5">
            ¥{summary.expense.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white/5 border border-sky-400/20 p-3">
          <div className="text-[11px] text-sky-300 font-semibold">収支バランス</div>
          <div
            className={`text-base sm:text-lg font-extrabold tracking-tight mt-0.5 ${
              summary.balance >= 0 ? "text-sky-300" : "text-rose-300"
            }`}
          >
            {summary.balance >= 0 ? "+" : ""}¥{summary.balance.toLocaleString()}
          </div>
        </div>
      </div>

      {/* オプション：グラフ＆月別表エリア */}
      {showCharts && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap gap-1.5 bg-white/10 p-1 rounded-2xl text-xs">
              <button
                type="button"
                onClick={() => setChartTab("line")}
                className={`px-3 py-1 rounded-full font-bold transition ${
                  chartTab === "line" ? "bg-sky-500 text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                📈 推移(折れ線)
              </button>
              <button
                type="button"
                onClick={() => setChartTab("pie")}
                className={`px-3 py-1 rounded-full font-bold transition ${
                  chartTab === "pie" ? "bg-pink-500 text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                🍩 内訳(円)
              </button>
              <button
                type="button"
                onClick={() => setChartTab("monthly")}
                className={`px-3 py-1 rounded-full font-bold transition ${
                  chartTab === "monthly" ? "bg-emerald-500 text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                📅 月別収支表
              </button>
              <button
                type="button"
                onClick={() => setChartTab("categoryTrend")}
                className={`px-3 py-1 rounded-full font-bold transition ${
                  chartTab === "categoryTrend" ? "bg-violet-500 text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                📊 月別×項目別推移
              </button>
            </div>

            {(chartTab === "pie" || chartTab === "categoryTrend") && (
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTargetType("expense")}
                  className={`px-2.5 py-1 rounded-full font-bold ${
                    targetType === "expense" ? "bg-rose-500 text-white" : "bg-white/10 text-slate-300"
                  }`}
                >
                  支出
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType("income")}
                  className={`px-2.5 py-1 rounded-full font-bold ${
                    targetType === "income" ? "bg-emerald-500 text-white" : "bg-white/10 text-slate-300"
                  }`}
                >
                  収入
                </button>
              </div>
            )}
          </div>

          {/* 1. 折れ線グラフ */}
          {chartTab === "line" && (
            series.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">表示するデータがありません</p>
            ) : (
              <div>
                <div className="flex items-center gap-4 text-[11px] text-slate-300 mb-2">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" /> 収入
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block" /> 支出
                  </span>
                  <span className="ml-auto text-slate-400">
                    最大: ¥{lineSvg.maxVal.toLocaleString()}
                  </span>
                </div>
                <svg viewBox={`0 0 ${lineSvg.W} ${lineSvg.H}`} className="w-full h-44 overflow-visible">
                  {[0.25, 0.5, 0.75, 1].map((r) => {
                    const y = lineSvg.H - lineSvg.padY - r * (lineSvg.H - lineSvg.padY * 2);
                    return (
                      <line
                        key={r}
                        x1={lineSvg.padX}
                        x2={lineSvg.W - lineSvg.padX}
                        y1={y}
                        y2={y}
                        stroke="rgba(255,255,255,0.08)"
                        strokeDasharray="3 3"
                      />
                    );
                  })}
                  {series.length > 1 && (
                    <>
                      <polyline fill="none" stroke="#34d399" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={lineSvg.incPts} />
                      <polyline fill="none" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={lineSvg.expPts} />
                    </>
                  )}
                  {series.map((s, i) => {
                    const x = lineSvg.toX(i);
                    return (
                      <g key={s.label}>
                        <circle cx={x} cy={lineSvg.toY(s.income)} r="3.5" fill="#34d399" />
                        <circle cx={x} cy={lineSvg.toY(s.expense)} r="3.5" fill="#fb7185" />
                        {(series.length <= 8 || i % Math.ceil(series.length / 6) === 0 || i === series.length - 1) && (
                          <text x={x} y={lineSvg.H - 4} textAnchor="middle" fontSize="10" fill="#94a3b8">
                            {s.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )
          )}

          {/* 2. 円グラフ */}
          {chartTab === "pie" && (
            pieData.total === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">表示するデータがありません</p>
            ) : (
              <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
                <div className="relative w-40 h-40 shrink-0">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    {(() => {
                      const R = 44;
                      const C = 2 * Math.PI * R;
                      let offset = 0;
                      return pieData.items.map((item, idx) => {
                        const ratio = item.amount / pieData.total;
                        const dash = ratio * C;
                        const el = (
                          <circle
                            key={item.category}
                            cx="60"
                            cy="60"
                            r={R}
                            fill="transparent"
                            stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                            strokeWidth="18"
                            strokeDasharray={`${dash} ${C - dash}`}
                            strokeDashoffset={-offset}
                          />
                        );
                        offset += dash;
                        return el;
                      });
                    })()}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-[10px] text-slate-400">
                      {targetType === "expense" ? "支出合計" : "収入合計"}
                    </span>
                    <span className="text-xs font-extrabold text-white">
                      ¥{pieData.total.toLocaleString()}
                    </span>
                  </div>
                </div>
                <div className="flex-1 w-full space-y-1.5">
                  {pieData.items.map((item, idx) => {
                    const pct = Math.round((item.amount / pieData.total) * 100);
                    return (
                      <div key={item.category} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          <span className="truncate text-slate-200">{item.category}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-white">¥{item.amount.toLocaleString()}</span>
                          <span className="text-[11px] text-slate-400 w-9 text-right">{pct}%</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}

          {/* 3. 月別収支表 */}
          {chartTab === "monthly" && (
            monthlyRows.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">月別データがありません</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-xs text-left">
                  <thead className="bg-white/10 text-slate-300">
                    <tr>
                      <th className="px-3 py-2">年月</th>
                      <th className="px-3 py-2 text-right">収入</th>
                      <th className="px-3 py-2 text-right">支出</th>
                      <th className="px-3 py-2 text-right">月間収支</th>
                      <th className="px-3 py-2 text-right">累計残高</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {monthlyRows.map((r) => (
                      <tr key={r.month} className="hover:bg-white/5">
                        <td className="px-3 py-2 font-mono font-bold text-slate-200">{r.month}</td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-300">
                          ¥{r.income.toLocaleString()}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-rose-300">
                          ¥{r.expense.toLocaleString()}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-mono font-bold ${
                            r.balance >= 0 ? "text-sky-300" : "text-rose-400"
                          }`}
                        >
                          {r.balance >= 0 ? "+" : ""}¥{r.balance.toLocaleString()}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {r.cumulative >= 0 ? "+" : ""}¥{r.cumulative.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* 4. 月別×項目別 推移（グラフ＋表） */}
          {chartTab === "categoryTrend" && (
            categoryTrend.months.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-6">表示するデータがありません</p>
            ) : (
              <div className="space-y-4">
                {/* 積み上げ棒グラフ */}
                <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                  <div className="flex flex-wrap gap-3 text-[11px] text-slate-300 mb-3">
                    {categoryTrend.categories.map((c, idx) => (
                      <span key={c.category} className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm inline-block"
                          style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                        />
                        {c.category}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-end gap-3 h-40 pt-4 overflow-x-auto">
                    {categoryTrend.months.map((m, mi) => {
                      const total = categoryTrend.monthTotals[mi];
                      const heightPct = Math.max(4, Math.round((total / categoryTrend.maxMonthTotal) * 100));
                      return (
                        <div key={m} className="flex flex-col items-center flex-1 min-w-[44px] h-full justify-end">
                          <div className="text-[10px] text-slate-400 mb-1 font-mono">
                            ¥{(total / 1000).toFixed(total >= 10000 ? 0 : 1)}k
                          </div>
                          <div
                            className="w-7 sm:w-9 rounded-t-md overflow-hidden flex flex-col-reverse bg-white/5"
                            style={{ height: `${heightPct}%` }}
                          >
                            {categoryTrend.categories.map((c, ci) => {
                              const val = c.byMonth[mi];
                              if (val <= 0) return null;
                              const segPct = (val / total) * 100;
                              return (
                                <div
                                  key={c.category}
                                  title={`${m} ${c.category}: ¥${val.toLocaleString()}`}
                                  style={{
                                    height: `${segPct}%`,
                                    backgroundColor: CHART_COLORS[ci % CHART_COLORS.length],
                                  }}
                                />
                              );
                            })}
                          </div>
                          <div className="text-[10px] text-slate-300 mt-1.5 font-mono">{m.slice(2)}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 月別×項目別 推移表 */}
                <div className="overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-white/10 text-slate-300">
                      <tr>
                        <th className="px-3 py-2 sticky left-0 bg-slate-900/95">項目</th>
                        {categoryTrend.months.map((m) => (
                          <th key={m} className="px-3 py-2 text-right font-mono whitespace-nowrap">
                            {m}
                          </th>
                        ))}
                        <th className="px-3 py-2 text-right whitespace-nowrap">合計</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {categoryTrend.categories.map((c, idx) => (
                        <tr key={c.category} className="hover:bg-white/5">
                          <td className="px-3 py-2 font-medium text-slate-200 whitespace-nowrap sticky left-0 bg-slate-900/95">
                            <span
                              className="inline-block w-2 h-2 rounded-full mr-1.5"
                              style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                            />
                            {c.category}
                          </td>
                          {c.byMonth.map((val, mi) => (
                            <td key={mi} className="px-3 py-2 text-right font-mono text-slate-300">
                              {val > 0 ? `¥${val.toLocaleString()}` : "-"}
                            </td>
                          ))}
                          <td className="px-3 py-2 text-right font-mono font-bold text-white">
                            ¥{c.total.toLocaleString()}
                          </td>
                        </tr>
                      ))}
                      <tr className="bg-white/10 font-bold text-white">
                        <td className="px-3 py-2 sticky left-0 bg-slate-800">月合計</td>
                        {categoryTrend.monthTotals.map((t, mi) => (
                          <td key={mi} className="px-3 py-2 text-right font-mono">
                            ¥{t.toLocaleString()}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right font-mono text-sky-300">
                          ¥{categoryTrend.monthTotals.reduce((a, b) => a + b, 0).toLocaleString()}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
