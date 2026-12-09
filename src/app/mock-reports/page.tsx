"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer, Plus, Trash2 } from "lucide-react";

type TabKey = "inspection" | "ledger" | "org" | "daily_card" | "cashbook";

interface LedgerItem {
  id: string;
  date: string;
  member: string;
  category: "deposit" | "debt";
  type: "in" | "out";
  amount: number;
  memo: string;
}

export default function MockReportsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("inspection");

  // 1. 作業検収書（横）モック状態
  const [inspection, setInspection] = useState({
    slipNo: "2026-1209-01",
    workDate: "2026-12-09",
    customerName: "東都プラント工業株式会社",
    siteName: "第一環境クリーンセンター",
    foremanName: "山田 太郎",
    workSummary: "第一ボイラー室 機器撤去・搬出補助および周辺養生作業",
    workers: [
      { name: "山田 太郎", jobType: "職長・土工", overtime: 1.5, checked: true },
      { name: "佐藤 健一", jobType: "土工", overtime: 1.0, checked: true },
      { name: "鈴木 誠", jobType: "土工", overtime: 0, checked: true },
    ],
    clientSign: "",
    companySign: "株式会社 サンプル工業",
  });

  // 2. 預り金・債務台帳 モック状態
  const [ledgerItems, setLedgerItems] = useState<LedgerItem[]>([
    { id: "l1", date: "2026-12-01", member: "佐藤 健一", category: "deposit", type: "in", amount: 20000, memo: "安全靴・装備預り" },
    { id: "l2", date: "2026-12-04", member: "鈴木 誠", category: "debt", type: "in", amount: 15000, memo: "交通費・昼食立替" },
    { id: "l3", date: "2026-12-07", member: "鈴木 誠", category: "debt", type: "out", amount: 5000, memo: "週払精算一部充当" },
  ]);
  const [newLedger, setNewLedger] = useState<{
    date: string;
    member: string;
    category: "deposit" | "debt";
    type: "in" | "out";
    amount: number;
    memo: string;
  }>({
    date: "2026-12-09",
    member: "佐藤 健一",
    category: "deposit",
    type: "in",
    amount: 5000,
    memo: "",
  });

  // 3. 組織・権限・現場 モック状態
  const [orgState, setOrgState] = useState({
    orgName: "株式会社 サンプル工業",
    branches: ["本社営業所（千葉）", "東京湾岸出張所"],
    sites: [
      { name: "第一環境クリーンセンター", customer: "東都プラント工業", roleRequired: "foreman" },
      { name: "湾岸物流センター新築", customer: "京浜建設", roleRequired: "sales" },
    ],
    roles: [
      { member: "山田 太郎", role: "master_admin", branch: "本社営業所（千葉）" },
      { member: "佐藤 健一", role: "foreman", branch: "東京湾岸出張所" },
      { member: "高橋 直樹", role: "report_only", branch: "本社営業所（千葉）" },
    ],
  });
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteCustomer, setNewSiteCustomer] = useState("");

  // 4. 日払いカード モック状態
  const [cardState, setCardState] = useState({
    cardNo: "4980-XXXX-XXXX-1024",
    holder: "佐藤 健一",
    txs: [
      { id: "c1", date: "2026-12-03", kind: "charge" as const, amount: 30000, label: "週払枠チャージ（上限3万円）" },
      { id: "c2", date: "2026-12-05", kind: "use" as const, amount: 10000, label: "ATM出金" },
      { id: "c3", date: "2026-12-08", kind: "use" as const, amount: 5000, label: "ATM出金" },
    ],
  });
  const [newCardTx, setNewCardTx] = useState<{
    date: string;
    kind: "charge" | "use";
    amount: number;
    label: "ATM出金" | string;
  }>({
    date: "2026-12-09",
    kind: "use",
    amount: 5000,
    label: "ATM出金",
  });

  // 5. 個人出納帳 モック状態
  const [cashbookItems, setCashbookItems] = useState([
    { id: "k1", date: "2026-12-01", kind: "income" as const, amount: 180000, memo: "給与・日当受取" },
    { id: "k2", date: "2026-12-03", kind: "expense" as const, amount: 12800, memo: "スーパー・食費" },
    { id: "k3", date: "2026-12-06", kind: "expense" as const, amount: 6400, memo: "ガソリン・高速" },
  ]);
  const [newCash, setNewCash] = useState<{
    date: string;
    kind: "income" | "expense";
    amount: number;
    memo: string;
  }>({
    date: "2026-12-09",
    kind: "expense",
    amount: 3000,
    memo: "",
  });

  const ledgerBalances = useMemo(() => {
    const map: Record<string, { deposit: number; debt: number }> = {};
    for (const item of ledgerItems) {
      if (!map[item.member]) map[item.member] = { deposit: 0, debt: 0 };
      const sign = item.type === "in" ? 1 : -1;
      if (item.category === "deposit") map[item.member].deposit += sign * item.amount;
      else map[item.member].debt += sign * item.amount;
    }
    return map;
  }, [ledgerItems]);

  const cardBalance = useMemo(() => {
    return cardState.txs.reduce(
      (sum, t) => sum + (t.kind === "charge" ? t.amount : -t.amount),
      0
    );
  }, [cardState.txs]);

  const cashbookSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const item of cashbookItems) {
      if (item.kind === "income") income += item.amount;
      else expense += item.amount;
    }
    return { income, expense, balance: income - expense };
  }, [cashbookItems]);

  const tabs: { key: TabKey; label: string }[] = [
    { key: "inspection", label: "作業検収書(横)" },
    { key: "ledger", label: "預り金・債務台帳" },
    { key: "org", label: "組織・権限・現場" },
    { key: "daily_card", label: "日払いカード" },
    { key: "cashbook", label: "個人出納帳" },
  ];

  return (
    <div className="min-h-screen bg-slate-100 p-4 md:p-6 text-slate-900">
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          .no-print { display: none !important; }
          .print-only-text { display: inline !important; }
          .print-hide-input { display: none !important; }
          body { background: #ffffff !important; }
          .print-card { box-shadow: none !important; border: 1px solid #cbd5e1 !important; }
        }
        @media screen {
          .print-only-text { display: none; }
        }
      `}</style>

      <div className="max-w-6xl mx-auto space-y-4">
        {/* 上部バー */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" /> トップへ戻る
            </Link>
            <div>
              <h1 className="text-base font-bold">5機能 編集＆印刷/PDF モック</h1>
              <p className="text-[11px] text-slate-500">
                入力・追加した内容がそのまま画面と印刷プレビューに反映されます
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
          >
            <Printer className="w-4 h-4" /> 印刷 / PDFとして保存する
          </button>
        </div>

        {/* 5機能タブ */}
        <div className="no-print grid grid-cols-2 sm:grid-cols-5 gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                activeTab === t.key
                  ? "bg-emerald-700 text-white border-emerald-700 shadow-sm"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 1. 作業検収書（横） */}
        {activeTab === "inspection" && (
          <div className="print-card bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-start justify-between border-b-2 border-slate-800 pb-3">
              <div>
                <h2 className="text-xl font-bold">作業検収書（横）</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  伝票No: {inspection.slipNo} ／ 作業日: {inspection.workDate}
                </p>
              </div>
              <div className="text-right text-xs text-slate-600 font-bold">
                {inspection.companySign}
              </div>
            </div>

            <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs">
              <label className="space-y-1">
                <span className="font-bold text-slate-600">発注元・顧客</span>
                <input
                  type="text"
                  value={inspection.customerName}
                  onChange={(e) => setInspection({ ...inspection, customerName: e.target.value })}
                  className="w-full px-2.5 py-1.5 border rounded bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">現場名</span>
                <input
                  type="text"
                  value={inspection.siteName}
                  onChange={(e) => setInspection({ ...inspection, siteName: e.target.value })}
                  className="w-full px-2.5 py-1.5 border rounded bg-white"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-slate-600">作業日</span>
                <input
                  type="date"
                  value={inspection.workDate}
                  onChange={(e) => setInspection({ ...inspection, workDate: e.target.value })}
                  className="w-full px-2.5 py-1.5 border rounded bg-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-200">
              <div><span className="text-slate-500 font-bold">発注元：</span><span className="font-bold">{inspection.customerName}</span></div>
              <div><span className="text-slate-500 font-bold">現場名：</span><span className="font-bold">{inspection.siteName}</span></div>
              <div><span className="text-slate-500 font-bold">職長：</span><span>{inspection.foremanName}</span></div>
            </div>

            <div className="text-xs space-y-1">
              <div className="font-bold text-slate-700">作業内容</div>
              <span className="print-only-text block p-2.5 border rounded">{inspection.workSummary}</span>
              <textarea
                rows={2}
                value={inspection.workSummary}
                onChange={(e) => setInspection({ ...inspection, workSummary: e.target.value })}
                className="print-hide-input w-full p-2.5 border rounded-lg text-xs"
              />
            </div>

            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">氏名</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">職種</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">残業</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-center">検収</th>
                </tr>
              </thead>
              <tbody>
                {inspection.workers.map((w, idx) => (
                  <tr key={idx}>
                    <td className="border border-slate-300 px-2 py-1.5">{w.name}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{w.jobType}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right">{w.overtime}h</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      <input
                        type="checkbox"
                        checked={w.checked}
                        onChange={(e) => {
                          const next = [...inspection.workers];
                          next[idx] = { ...next[idx], checked: e.target.checked };
                          setInspection({ ...inspection, workers: next });
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-1">
              <div className="border border-slate-300 rounded-lg p-3 h-20 flex flex-col justify-between">
                <span className="font-bold text-slate-600">発注元 検収サイン</span>
                <span className="print-only-text font-bold">{inspection.clientSign}</span>
                <input
                  type="text"
                  value={inspection.clientSign}
                  onChange={(e) => setInspection({ ...inspection, clientSign: e.target.value })}
                  placeholder="担当者名・印を入力（印刷時も反映）"
                  className="print-hide-input px-2 py-1 border rounded text-xs"
                />
              </div>
              <div className="border border-slate-300 rounded-lg p-3 h-20 flex flex-col justify-between">
                <span className="font-bold text-slate-600">施工会社</span>
                <span className="font-bold">{inspection.companySign}</span>
              </div>
            </div>
          </div>
        )}

        {/* 2. 預り金・債務台帳 */}
        {activeTab === "ledger" && (
          <div className="print-card bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-lg font-bold text-rose-900">預り金・債務残高台帳</h2>
              <span className="text-xs text-slate-500">{ledgerItems.length} 件</span>
            </div>

            <div className="no-print grid grid-cols-1 sm:grid-cols-6 gap-2 bg-rose-50/60 p-3 rounded-lg border border-rose-200 text-xs">
              <input
                type="date"
                value={newLedger.date}
                onChange={(e) => setNewLedger({ ...newLedger, date: e.target.value })}
                className="px-2 py-1.5 border rounded bg-white"
              />
              <input
                type="text"
                value={newLedger.member}
                onChange={(e) => setNewLedger({ ...newLedger, member: e.target.value })}
                placeholder="氏名"
                className="px-2 py-1.5 border rounded bg-white"
              />
              <select
                value={newLedger.category}
                onChange={(e) => setNewLedger({ ...newLedger, category: e.target.value as "deposit" | "debt" })}
                className="px-2 py-1.5 border rounded bg-white"
              >
                <option value="deposit">預り金</option>
                <option value="debt">債務</option>
              </select>
              <select
                value={newLedger.type}
                onChange={(e) => setNewLedger({ ...newLedger, type: e.target.value as "in" | "out" })}
                className="px-2 py-1.5 border rounded bg-white"
              >
                <option value="in">入金・発生 (+)</option>
                <option value="out">出金・返済 (-)</option>
              </select>
              <input
                type="number"
                value={newLedger.amount}
                onChange={(e) => setNewLedger({ ...newLedger, amount: Number(e.target.value) || 0 })}
                className="px-2 py-1.5 border rounded bg-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newLedger.member.trim() || newLedger.amount <= 0) return;
                  setLedgerItems((prev) => [{ ...newLedger, id: `l_${Date.now()}` }, ...prev]);
                  setNewLedger({ ...newLedger, memo: "" });
                }}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-rose-700 text-white font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> 追加
              </button>
              <input
                type="text"
                value={newLedger.memo}
                onChange={(e) => setNewLedger({ ...newLedger, memo: e.target.value })}
                placeholder="メモ・事由"
                className="sm:col-span-6 px-2.5 py-1.5 border rounded bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              {Object.entries(ledgerBalances).map(([member, bal]) => (
                <div key={member} className="p-3 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="font-bold">{member}</div>
                  <div className="text-emerald-700 mt-0.5">預り残高: ¥{bal.deposit.toLocaleString()}</div>
                  <div className="text-rose-700">債務残高: ¥{bal.debt.toLocaleString()}</div>
                </div>
              ))}
            </div>

            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">日付</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">氏名</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">区分</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">金額</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">メモ</th>
                  <th className="no-print border border-slate-300 px-2 py-1.5 text-center">操作</th>
                </tr>
              </thead>
              <tbody>
                {ledgerItems.map((item) => (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1.5">{item.date}</td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold">{item.member}</td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {item.category === "deposit" ? "預り金" : "債務"}（{item.type === "in" ? "+入/増" : "-出/減"}）
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                      {item.type === "out" ? "-" : "+"}¥{item.amount.toLocaleString()}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">{item.memo || "-"}</td>
                    <td className="no-print border border-slate-300 px-2 py-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => setLedgerItems((prev) => prev.filter((x) => x.id !== item.id))}
                        className="text-rose-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <Trash2 className="w-3 h-3" /> 削除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. 組織・権限・現場 */}
        {activeTab === "org" && (
          <div className="print-card bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h2 className="text-lg font-bold text-emerald-900">組織・権限・現場 一覧</h2>
              <span className="text-xs font-bold text-slate-600">{orgState.orgName}</span>
            </div>

            <div className="no-print flex flex-wrap gap-2 bg-emerald-50/60 p-3 rounded-lg border border-emerald-200 text-xs">
              <input
                type="text"
                value={newSiteName}
                onChange={(e) => setNewSiteName(e.target.value)}
                placeholder="追加する現場名"
                className="px-2.5 py-1.5 border rounded bg-white"
              />
              <input
                type="text"
                value={newSiteCustomer}
                onChange={(e) => setNewSiteCustomer(e.target.value)}
                placeholder="元請け・顧客名"
                className="px-2.5 py-1.5 border rounded bg-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSiteName.trim()) return;
                  setOrgState((prev) => ({
                    ...prev,
                    sites: [
                      ...prev.sites,
                      {
                        name: newSiteName.trim(),
                        customer: newSiteCustomer.trim() || "未設定",
                        roleRequired: "foreman",
                      },
                    ],
                  }));
                  setNewSiteName("");
                  setNewSiteCustomer("");
                }}
                className="px-3 py-1.5 rounded bg-emerald-700 text-white font-bold"
              >
                現場を追加
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="border border-slate-300 rounded-lg p-3 space-y-2">
                <div className="font-bold text-slate-800">営業所・現場</div>
                <div className="text-slate-600">営業所: {orgState.branches.join(" ／ ")}</div>
                <ul className="divide-y border-t">
                  {orgState.sites.map((s, i) => (
                    <li key={i} className="py-1.5 flex justify-between">
                      <span className="font-bold">{s.name}</span>
                      <span className="text-slate-500">{s.customer}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border border-slate-300 rounded-lg p-3 space-y-2">
                <div className="font-bold text-slate-800">メンバー権限ロール</div>
                <ul className="divide-y border-t">
                  {orgState.roles.map((r, i) => (
                    <li key={i} className="py-1.5 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold">{r.member}</span>{" "}
                        <span className="text-slate-500">({r.branch})</span>
                      </div>
                      <select
                        value={r.role}
                        onChange={(e) => {
                          const next = [...orgState.roles];
                          next[i] = { ...next[i], role: e.target.value };
                          setOrgState({ ...orgState, roles: next });
                        }}
                        className="px-2 py-1 border rounded bg-white text-xs"
                      >
                        <option value="master_admin">master_admin</option>
                        <option value="sub_admin">sub_admin</option>
                        <option value="sales">sales</option>
                        <option value="foreman">foreman</option>
                        <option value="worker">worker</option>
                        <option value="report_only">report_only</option>
                      </select>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* 4. 日払いカード */}
        {activeTab === "daily_card" && (
          <div className="print-card bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h2 className="text-lg font-bold text-amber-950">日払いカード 明細</h2>
                <p className="text-xs text-slate-500">
                  名義: {cardState.holder} ／ カード番号: {cardState.cardNo}
                </p>
              </div>
              <div className="text-right">
                <div className="text-[11px] text-slate-500">現在残高</div>
                <div className="text-xl font-bold text-slate-900">¥{cardBalance.toLocaleString()}</div>
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2 bg-amber-50/70 p-3 rounded-lg border border-amber-200 text-xs">
              <input
                type="date"
                value={newCardTx.date}
                onChange={(e) => setNewCardTx({ ...newCardTx, date: e.target.value })}
                className="px-2 py-1.5 border rounded bg-white"
              />
              <select
                value={newCardTx.kind}
                onChange={(e) => setNewCardTx({ ...newCardTx, kind: e.target.value as "charge" | "use" })}
                className="px-2 py-1.5 border rounded bg-white"
              >
                <option value="use">出金・利用 (-)</option>
                <option value="charge">チャージ (+)</option>
              </select>
              <input
                type="number"
                value={newCardTx.amount}
                onChange={(e) => setNewCardTx({ ...newCardTx, amount: Number(e.target.value) || 0 })}
                className="px-2 py-1.5 border rounded bg-white w-28"
              />
              <input
                type="text"
                value={newCardTx.label}
                onChange={(e) => setNewCardTx({ ...newCardTx, label: e.target.value })}
                placeholder="内容"
                className="px-2.5 py-1.5 border rounded bg-white flex-1"
              />
              <button
                type="button"
                onClick={() => {
                  if (newCardTx.amount <= 0) return;
                  setCardState((prev) => ({
                    ...prev,
                    txs: [{ ...newCardTx, id: `c_${Date.now()}` }, ...prev.txs],
                  }));
                }}
                className="px-3 py-1.5 rounded bg-slate-900 text-white font-bold"
              >
                反映
              </button>
            </div>

            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">日付</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">区分</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">内容</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">金額</th>
                </tr>
              </thead>
              <tbody>
                {cardState.txs.map((t) => (
                  <tr key={t.id}>
                    <td className="border border-slate-300 px-2 py-1.5">{t.date}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{t.kind === "charge" ? "チャージ" : "出金"}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{t.label}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                      {t.kind === "charge" ? "+" : "-"}¥{t.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. 個人出納帳 */}
        {activeTab === "cashbook" && (
          <div className="print-card bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h2 className="text-lg font-bold text-indigo-950">個人出納帳（私生活）</h2>
              <div className="flex gap-4 text-xs font-bold">
                <span className="text-emerald-700">収入: ¥{cashbookSummary.income.toLocaleString()}</span>
                <span className="text-rose-700">支出: ¥{cashbookSummary.expense.toLocaleString()}</span>
                <span className="text-indigo-900">残高: ¥{cashbookSummary.balance.toLocaleString()}</span>
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2 bg-indigo-50/70 p-3 rounded-lg border border-indigo-200 text-xs">
              <input
                type="date"
                value={newCash.date}
                onChange={(e) => setNewCash({ ...newCash, date: e.target.value })}
                className="px-2 py-1.5 border rounded bg-white"
              />
              <select
                value={newCash.kind}
                onChange={(e) => setNewCash({ ...newCash, kind: e.target.value as "income" | "expense" })}
                className="px-2 py-1.5 border rounded bg-white"
              >
                <option value="expense">支出 (-)</option>
                <option value="income">収入 (+)</option>
              </select>
              <input
                type="number"
                value={newCash.amount}
                onChange={(e) => setNewCash({ ...newCash, amount: Number(e.target.value) || 0 })}
                className="px-2 py-1.5 border rounded bg-white w-28"
              />
              <input
                type="text"
                value={newCash.memo}
                onChange={(e) => setNewCash({ ...newCash, memo: e.target.value })}
                placeholder="項目・メモ"
                className="px-2.5 py-1.5 border rounded bg-white flex-1"
              />
              <button
                type="button"
                onClick={() => {
                  if (newCash.amount <= 0) return;
                  setCashbookItems((prev) => [{ ...newCash, id: `k_${Date.now()}` }, ...prev]);
                  setNewCash({ ...newCash, memo: "" });
                }}
                className="px-3 py-1.5 rounded bg-indigo-600 text-white font-bold"
              >
                記録
              </button>
            </div>

            <table className="w-full text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-300 px-2 py-1.5 text-left">日付</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">区分</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-left">項目・メモ</th>
                  <th className="border border-slate-300 px-2 py-1.5 text-right">金額</th>
                </tr>
              </thead>
              <tbody>
                {cashbookItems.map((item) => (
                  <tr key={item.id}>
                    <td className="border border-slate-300 px-2 py-1.5">{item.date}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{item.kind === "income" ? "収入" : "支出"}</td>
                    <td className="border border-slate-300 px-2 py-1.5">{item.memo || "-"}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                      {item.kind === "income" ? "+" : "-"}¥{item.amount.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
