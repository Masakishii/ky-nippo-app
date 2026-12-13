"use client";
import VisibilityMatrixPanel, { DEFAULT_VISIBILITY_MATRIX, VisibilityPolicyMatrix, normalizeVisibilityPolicy, canUserAccessFeature } from "@/components/VisibilityMatrixPanel";
import { parseMemberProfile, HOUSING_TYPE_LABELS } from "@/lib/memberProfile";
import KentaikyoCcusPanel from "@/components/KentaikyoCcusPanel";
import PersonalCashbookAnalytics from "@/components/PersonalCashbookAnalytics";
import BranchAndVehicleManager from "@/components/BranchAndVehicleManager";
import CustomReportStudio from "@/components/CustomReportStudio";
import { calculateWorkAndNightHours } from "@/lib/timeCalc";
import { DEFAULT_BANK_CONFIG, buildZenginText, buildYayoiCsv, buildFreeeCsv, triggerTextDownload, type BankAccountsConfig, type TransferItem, type AccountingJournalEntry } from "@/lib/zenginAndAccounting";

import React, { useState, useEffect, useRef } from "react";
import {
  ClipboardCheck,
  FileText,
  History,
  Settings,
  Plus,
  Trash2,
  Copy,
  Star,
  Download,
  Printer,
  CheckCircle2,
  LogOut,
  UserX,
  Building2,
  PenTool,
  RotateCcw,
  Users,
  User,
  Calendar,
  Sparkles,
  Receipt,
  Truck,
  Loader2,
} from "lucide-react";

interface DetailItem {
  id: string;
  shift: string;
  location: string;
  workContent: string;
  hazard: string;
  probBefore: number;
  sevBefore: number;
  measure: string;
  probAfter: number;
  sevAfter: number;
  isFocus: boolean;
}

interface WorkerEntry {
  lateNightHours?: number;
  isNightShift?: boolean;
  allowancePoints?: number;
  customOvertimePrice?: number;
  customLateNightPrice?: number;
  customNightShiftPrice?: number;
  customAllowancePrice?: number;
  payDailyWage?: number;
  payOvertimeRate?: number;
  payLateNightRate?: number;
  payNightShiftRate?: number;
  payAllowanceUnit?: number;
  name: string;
  jobType: string;
  overtimeHours?: number;
  customUnitPrice?: number;
}

interface KyRecord {
  id: string;
  userId: string;
  slipNo: string;
  customerName: string;
  siteName: string;
  workDate: string;
  workerName: string;
  jobType: string;
  workSummary: string;
  temperature: string;
  checks: {
    procedure: boolean;
    site: boolean;
    equipment: boolean;
    health: boolean;
    breakfast: boolean;
  };
  details: DetailItem[];
  safetyGoal: string;
  workersList: WorkerEntry[];
  unitPrice: number;
  overtimeUnitPrice?: number;
  billingMode?: "team" | "individual";
  driverName: string;
  carFee: number;
  trainFee: number;
  highwayFee: number;
  parkingFee: number;
  allowanceTotal?: number;
  gasAmountLiters?: number;
  gasUnitPrice?: number;
  materialFee?: number;
  leaseFee?: number;
  otherExpense?: number;
  signatureDataUrl?: string | null;
  signedAt?: string | null;
}

interface SiteItem {
  id: string;
  siteName: string;
  customerName: string;
  defaultLocation: string;
  defaultUnitPrice: number;
  defaultOtPrice: number;
  defaultDriver: string;
  memo: string;
}

interface CardWithdrawRequest {
  id: string;
  date: string;
  workerName: string;
  amount: number;
  method: "現金渡し" | "振込受領" | "そのほか受領";
  note: string;
  received: boolean;
  loggedToCashbook?: boolean;
}

interface OrgPermissions {
  manageSites?: boolean;
  manageKy?: boolean;
  manageWorkers?: boolean;
  managePayout?: boolean;
  manageLedger?: boolean;
  viewBilling?: boolean;
}

interface CustomReportTemplateItem {
  id: string;
  organizationId: string;
  name: string;
  periodType: "daily" | "weekly" | "monthly" | "range";
  groupBy: "detail" | "site" | "customer" | "worker";
  orientation: "portrait" | "landscape";
  columnsJson: string;
  customFieldsJson: string;
}

interface OrgBranchItem {
  id: string;
  organizationId: string;
  name: string;
  branchType: "hq" | "branch" | "office";
}

interface OrgInfo {
  id: string;
  ownerUserId: string;
  name: string;
  accountType: "corporate" | "personal";
  inviteCode: string;
  region: string;
  defaultDailyWage: number;
  defaultOvertimeRate: number;
}

interface OrgMemberItem {
  id: string;
  organizationId: string;
  name: string;
  loginId: string;
  role: "master_admin" | "sub_admin" | "sales" | "foreman" | "sub_leader" | "worker" | "guest_helper" | "report_only";
  permissionsJson: string;
  dailyWage: number;
  dailyPayLimit: number;
  overtimeRate: number;
  allowanceRate: number;
  isActive: boolean;
}

interface OrgSiteItem {
  id: string;
  organizationId: string;
  customerName: string;
  siteName: string;
  billingUnitPrice: number;
  uniformDailyWage: number;
  memo: string;
}

interface LedgerEntry {
  id: string;
  userId: string;
  memberName: string;
  category: "deposit" | "debt";
  txType: "in" | "out";
  amount: number;
  txDate: string;
  memo: string;
}

interface PersonalCashItem {
  id: string;
  date: string;
  type: "income" | "expense";
  category: string;
  amount: number;
  memo: string;
}

interface CardWithdrawRequest {
  id: string;
  date: string;
  workerName: string;
  amount: number;
  method: "現金渡し" | "振込受領" | "そのほか受領";
  note: string;
  received: boolean;
  loggedToCashbook?: boolean;
}

interface KyTemplate {
  id: string;
  title: string;
  location: string;
  workContent: string;
  hazard: string;
  probBefore: number;
  sevBefore: number;
  measure: string;
  probAfter: number;
  sevAfter: number;
}

interface UserProfile {
  id: string;
  email: string;
  name: string;
  companyName: string;
  postalCode: string;
  address: string;
  defaultDriver: string;
  defaultJobType: string;
  managerPin?: string;
}

interface MemberItem {
  id: string;
  name: string;
  jobType: string;
  assignedSite: string;
  dailyWage: number;
  allowance: number;
}

const calcPriority = (score: number) => {
  if (score >= 6) return { label: "A", color: "bg-red-100 text-red-700 border-red-300" };
  if (score >= 3) return { label: "B", color: "bg-amber-100 text-amber-800 border-amber-300" };
  return { label: "C", color: "bg-emerald-100 text-emerald-700 border-emerald-300" };
};

const getTodayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const formatReiwaDate = (dateStr: string) => {
  if (!dateStr) return { rYear: "", month: "", day: "" };
  const [y, m, d] = dateStr.split("-").map(Number);
  const rYear = y >= 2019 ? y - 2018 : y;
  return { rYear: String(rYear), month: String(m), day: String(d) };
};

const generateSlipNo = () => String(Math.floor(10000000 + Math.random() * 90000000));

function SignaturePad({
  existingSignature,
  onSave,
  onClear,
  compact = false,
}: {
  existingSignature?: string | null;
  onSave: (dataUrl: string) => void;
  onClear: () => void;
  compact?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStrokes, setHasStrokes] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, [existingSignature]);

  const getCoords = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      return {
        x: (e.touches[0].clientX - rect.left) * scaleX,
        y: (e.touches[0].clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasStrokes(true);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStrokes(false);
    onClear();
  };

  const handleConfirm = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL("image/png"));
  };

  if (existingSignature) {
    return (
      <div className="border border-slate-400 bg-white p-1.5 text-center relative">
        <img
          src={existingSignature}
          alt="受領サイン"
          className={`${compact ? "h-12" : "h-16"} mx-auto object-contain`}
        />
        <button
          type="button"
          onClick={handleClear}
          className="no-print mt-1 inline-flex items-center gap-1 text-[10px] text-slate-500 hover:text-red-600 px-1.5 py-0.5 rounded bg-slate-100"
        >
          <RotateCcw className="w-2.5 h-2.5" /> 書き直す
        </button>
      </div>
    );
  }

  return (
    <div className="no-print space-y-1.5">
      <div className="relative border-2 border-dashed border-emerald-500 rounded bg-emerald-50/40 overflow-hidden touch-none">
        <canvas
          ref={canvasRef}
          width={320}
          height={compact ? 95 : 120}
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
          className={`w-full ${compact ? "h-20" : "h-24"} cursor-crosshair block`}
        />
        {!hasStrokes && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-emerald-700/60 text-xs font-medium">
            <PenTool className="w-3.5 h-3.5 mr-1" /> 指でサインしてください
          </div>
        )}
      </div>
      <div className="flex gap-1.5 justify-end">
        <button
          type="button"
          onClick={handleClear}
          className="px-2 py-1 text-[11px] text-slate-600 bg-slate-100 rounded hover:bg-slate-200"
        >
          クリア
        </button>
                  <button
          type="button"
          disabled={!hasStrokes}
          onClick={handleConfirm}
          className="px-2.5 py-1 text-[11px] font-bold text-white bg-emerald-600 rounded hover:bg-emerald-700 disabled:opacity-40"
        >
          サイン確定
        </button>
      </div>
    </div>
  );
}

export default function KyNippoApp() {

  // 個人出納帳（完全端末内保存）
  const [cashbookItems, setCashbookItems] = useState<PersonalCashItem[]>([]);
  const [cbDate, setCbDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [cbType, setCbType] = useState<"income" | "expense">("expense");
  const [cbCategory, setCbCategory] = useState<string>("食費");
  const [cbAmount, setCbAmount] = useState<number>(0);
  const [cbMemo, setCbMemo] = useState<string>("");
  const [cbMonth, setCbMonth] = useState<string>(new Date().toISOString().slice(0, 10).slice(0, 7));

  // バーチャル日払いカード ＆ 出金申請
  const [cardBalance, setCardBalance] = useState<number>(24000);
  const [cardWithdrawAmount, setCardWithdrawAmount] = useState<number>(5000);
  const [cardWithdrawMethod, setCardWithdrawMethod] = useState<"現金渡し" | "振込受領" | "そのほか受領">("現金渡し");
  const [cardTransferFee, setCardTransferFee] = useState<number>(0);
  const [cardFeeConfirmed, setCardFeeConfirmed] = useState<boolean>(false);
  const [orgDailyReceipts, setOrgDailyReceipts] = useState<any[]>([]);

  const fetchOrgDailyReceipts = async (orgIdOverride?: string) => {
    try {
      const oid = orgIdOverride || (orgInfo as any)?.id || "default";
      const res = await fetch(`/api/daily-pay?organizationId=${encodeURIComponent(oid)}`);
      if (res.ok) {
        setOrgDailyReceipts(await res.json());
      }
    } catch {}
  };
  const [cardWithdrawNote, setCardWithdrawNote] = useState<string>("");
  const [cardRequests, setCardRequests] = useState<CardWithdrawRequest[]>([]);

  // Discord Webhook（責任者モード限定）
  const [discordWebhookUrl, setDiscordWebhookUrl] = useState<string>("");
  const [sendingDiscord, setSendingDiscord] = useState<boolean>(false);

  // 月1必須ダウンロード・ゲート
  const [needsMonthlyBackup, setNeedsMonthlyBackup] = useState<boolean>(false);
  const [backupTargetMonth, setBackupTargetMonth] = useState<string>("");
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);

  // 第2弾：預り金・債務残高台帳（SQLite保存・責任者モード限定）
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  React.useEffect(() => { if (Array.isArray(ledgerEntries) && ledgerEntries.length > 0) persistLedgerToDb(ledgerEntries); }, [ledgerEntries]);
  const [ledgerMember, setLedgerMember] = useState<string>("");
  const [ledgerCategory, setLedgerCategory] = useState<"deposit" | "debt">("deposit");
  const [ledgerTxType, setLedgerTxType] = useState<"in" | "out">("in");
  const [ledgerAmount, setLedgerAmount] = useState<number>(0);
  const [ledgerDate, setLedgerDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [ledgerMemo, setLedgerMemo] = useState<string>("");

  const fetchLedgerEntries = async (uid?: string) => {
    try {
      const q = uid ? `?userId=${encodeURIComponent(uid)}` : "";
      const res = await fetch(`/api/ledger${q}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setLedgerEntries(data);
      }
    } catch {
      // ignore
    }
  };



  const handleAddLedgerEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetName = ledgerMember || members[0]?.name || currentUser?.name || "";
    if (!targetName || !ledgerAmount || ledgerAmount <= 0) {
      showToast("対象者と金額を入力してください");
      return;
    }
    const res = await fetch("/api/ledger", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: currentUser?.id || "default",
        memberName: targetName,
        category: ledgerCategory,
        txType: ledgerTxType,
        amount: Number(ledgerAmount),
        txDate: ledgerDate,
        memo: ledgerMemo.trim(),
      }),
    });
    if (res.ok) {
      const created = await res.json();
      setLedgerEntries((prev) => [created, ...prev]);
      setLedgerAmount(0);
      setLedgerMemo("");
      showToast("預り金・債務台帳に記録しました");
    } else {
      showToast("台帳の記録に失敗しました");
    }
  };

  const handleDeleteLedgerEntry = async (id: string) => {
    const res = await fetch(`/api/ledger?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setLedgerEntries((prev) => prev.filter((x) => x.id !== id));
      showToast("台帳から削除しました");
    }
  };


  const handleStartEditRecord = (rec: KyRecord) => {
    setEditingRecordId(rec.id);
    setWorkDate(rec.workDate || '');
    setCustomerName(rec.customerName || '');
    setSiteName(rec.siteName || '');
    setWorkersList(Array.isArray(rec.workersList) ? rec.workersList : []);
    setDetails(Array.isArray(rec.details) && rec.details.length > 0 ? rec.details : []);
    setActiveTab("input");
    window.scrollTo({ top: 0, behavior: "smooth" });
    showToast(`${rec.workDate}（${rec.siteName}）を編集モードで開きました`);
  };

  const handleCancelEditRecord = () => {
    setEditingRecordId(null);
    showToast("編集モードを解除しました");
  };


  useEffect(() => {
    try {
      const savedCb = localStorage.getItem("ky_nippo_personal_cashbook_v1");
      if (savedCb) setCashbookItems(JSON.parse(savedCb));

      const savedCard = localStorage.getItem("ky_nippo_daily_card_v1");
      if (savedCard) {
        const parsed = JSON.parse(savedCard);
        if (typeof parsed.balance === "number") setCardBalance(parsed.balance);
        if (Array.isArray(parsed.requests)) setCardRequests(parsed.requests);
      }

      const savedWebhook = localStorage.getItem("ky_nippo_discord_webhook");
      if (savedWebhook) setDiscordWebhookUrl(savedWebhook);

      const now = new Date();
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevYM = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
      setBackupTargetMonth(prevYM);
      const doneYM = localStorage.getItem("ky_nippo_monthly_backup_done");
      if (doneYM !== prevYM) {
        setNeedsMonthlyBackup(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveCardState = (nextBalance: number, nextRequests: CardWithdrawRequest[]) => {
      try {
        void fetch("/api/admin-settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entries: {
              ky_nippo_card_state_v1: {
                cardBalance: nextBalance,
                cardRequests: nextRequests,
                updatedAt: new Date().toISOString(),
              },
            },
          }),
        });
      } catch {}
    setCardBalance(nextBalance);
    setCardRequests(nextRequests);
    try {
      localStorage.setItem(
        "ky_nippo_daily_card_v1",
        JSON.stringify({ balance: nextBalance, requests: nextRequests })
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleChargeDailyCard = (amount: number) => {
    saveCardState(cardBalance + amount, cardRequests);
    showToast(`日払いカードに ¥${amount.toLocaleString()} をチャージしました`);
  };

  const handleRequestCardWithdraw = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(cardWithdrawAmount);
    if (!amt || amt < 1000) {
      showToast("出金申請は1,000円以上から入力してください");
      return;
    }
    if (amt > cardBalance) {
      showToast("カード残高が不足しています");
      return;
    }
    if (cardWithdrawMethod === "振込受領" && !cardFeeConfirmed) {
      showToast("振込受領の場合は「振込手数料は本人負担」の確認チェックを入れてください");
      return;
    }
    const newReq: CardWithdrawRequest = {
      id: String(Date.now()),
      date: new Date().toISOString().slice(0, 10),
      workerName: currentUser?.name || "作業員",
      amount: amt,
      method: cardWithdrawMethod,
      note: cardWithdrawNote.trim() || "カード出金申請",
      received: false,
      loggedToCashbook: false,
    };
    saveCardState(cardBalance - amt, [newReq, ...cardRequests]);
    setCardWithdrawNote("");
    
    fetch("/api/daily-pay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: (orgInfo as any)?.id || "default",
        workerName: currentUser?.name || "作業員",
        date: new Date().toISOString().slice(0, 10),
        amount: amt,
        method: cardWithdrawMethod,
        transferFee: cardWithdrawMethod === "振込受領" ? Number(cardTransferFee || 0) : 0,
        feeBorneConfirmed: cardWithdrawMethod === "振込受領" ? cardFeeConfirmed : true,
        memo: cardWithdrawNote.trim() || "カード出金申請",
        status: "申請中",
      }),
    })
      .then((r) => (r.ok ? fetchOrgDailyReceipts((orgInfo as any)?.id || "default") : null))
      .catch(() => {});
    setCardFeeConfirmed(false);
    setCardTransferFee(0);
    showToast(`¥${amt.toLocaleString()} の出金を申請しました（払い出し一覧へ連動済）`);
  };

  const handleToggleCardRequestReceived = (id: string, checked: boolean) => {
    const nextRequests = cardRequests.map((r) =>
      r.id === id ? { ...r, received: checked } : r
    );
    saveCardState(cardBalance, nextRequests);
  };

  const handleLogCardRequestToCashbook = (req: CardWithdrawRequest) => {
    if (req.loggedToCashbook) return;
    const newItem: PersonalCashItem = {
      id: String(Date.now()),
      date: req.date,
      type: "income",
      category: "日払い・週払い",
      amount: req.amount,
      memo: `カード出金（${req.note}）`,
    };
    const nextCb = [newItem, ...cashbookItems];
    setCashbookItems(nextCb);
    localStorage.setItem("ky_nippo_personal_cashbook_v1", JSON.stringify(nextCb));
    const nextRequests = cardRequests.map((r) =>
      r.id === req.id ? { ...r, loggedToCashbook: true } : r
    );
    saveCardState(cardBalance, nextRequests);
    showToast("個人出納帳の収入に記録しました");
  };

  const handleAddCashbookItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cbAmount || cbAmount <= 0) {
      showToast("金額を入力してください");
      return;
    }
    const newItem: PersonalCashItem = {
      id: String(Date.now()),
      date: cbDate,
      type: cbType,
      category: cbCategory,
      amount: Number(cbAmount),
      memo: cbMemo.trim(),
    };
    const next = [newItem, ...cashbookItems];
    setCashbookItems(next);
    localStorage.setItem("ky_nippo_personal_cashbook_v1", JSON.stringify(next));
    setCbAmount(0);
    setCbMemo("");
    showToast("個人出納帳に記録しました（端末内保存）");
  };

  const handleDeleteCashbookItem = (id: string) => {
    const next = cashbookItems.filter((it) => it.id !== id);
    setCashbookItems(next);
    localStorage.setItem("ky_nippo_personal_cashbook_v1", JSON.stringify(next));
    showToast("削除しました");
  };

  const handleDownloadMonthlyBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      targetMonth: backupTargetMonth,
      companyName: currentUser?.companyName || "",
      userName: currentUser?.name || "",
      records,
      sites,
      members,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ky_nippo_backup_${backupTargetMonth}.json`;
    a.click();
    URL.revokeObjectURL(url);
    localStorage.setItem("ky_nippo_monthly_backup_done", backupTargetMonth);
    setNeedsMonthlyBackup(false);
    showToast(`${backupTargetMonth}分のバックアップを保存しました`);
  };

  const handlePostKyToDiscord = async (rec: KyRecord) => {
    if (!discordWebhookUrl.trim()) {
      showToast("設定タブ（責任者モード）でDiscord Webhook URLを登録してください");
      return;
    }
    setSendingDiscord(true);
    try {
      const membersText = rec.workersList.map((w) => w.name).filter(Boolean).join("・") || rec.workerName;
      const content = [
        `🛡️ **【KY活動報告】${rec.workDate}**`,
        `・現場：${rec.siteName}（${rec.customerName}）`,
        `・班員：${membersText}`,
        `・作業内容：${(rec.details?.[0] as any)?.workContent || (rec.details?.[0] as any)?.content || (rec.details?.[0] as any)?.location || "現場作業"}`,
        `⚠️ **危険ポイント**：${(rec as any).kyHazards || (rec as any).hazardPoint || (rec as any).hazards || "特記事項なし"}`,
        `✅ **対策**：${(rec as any).kyMeasures || (rec as any).countermeasure || (rec as any).measures || "指差呼称・安全帯着用徹底"}`,
      ].join("\n");

      const res = await fetch("/api/discord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: discordWebhookUrl.trim(), content }),
      });
      if (res.ok) {
        showToast("DiscordへKY内容を投稿しました");
      } else {
        const d = await res.json();
        showToast(d.error || "Discord投稿に失敗しました");
      }
    } finally {
      setSendingDiscord(false);
    }
  };



  const [bootLoading, setBootLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  // カスタム帳票テンプレート（保存・日次/週次/月次集計・項目選別・CSV/印刷）
  const AVAILABLE_REPORT_COLUMNS = [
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

  const [customTemplates, setCustomTemplates] = useState<CustomReportTemplateItem[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [crName, setCrName] = useState<string>("月次 現場別集計シート");
  const [crPeriodType, setCrPeriodType] = useState<"daily" | "weekly" | "monthly" | "range">("monthly");
  const [crGroupBy, setCrGroupBy] = useState<"detail" | "site" | "customer" | "worker">("detail");
  const [crOrientation, setCrOrientation] = useState<"portrait" | "landscape">("landscape");
  const [crColumns, setCrColumns] = useState<string[]>([
    "workDate",
    "customerName",
    "siteName",
    "workContent",
    "workerCount",
    "overtimeTotal",
    "expenseTotal",
  ]);
  const [crCustomFieldsText, setCrCustomFieldsText] = useState<string>("");
  const [crTargetDate, setCrTargetDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [crTargetMonth, setCrTargetMonth] = useState<string>(new Date().toISOString().slice(0, 7));
  const [crRangeStart, setCrRangeStart] = useState<string>(new Date().toISOString().slice(0, 8) + "01");
  const [crRangeEnd, setCrRangeEnd] = useState<string>(new Date().toISOString().slice(0, 10));

  const fetchCustomTemplates = async (orgId: string) => {
    try {
      const res = await fetch(`/api/custom-reports?organizationId=${encodeURIComponent(orgId)}`);
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list)) setCustomTemplates(list);
      }
    } catch {
      // ignore
    }
  };



  const handleToggleCrColumn = (key: string) => {
    setCrColumns((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelectCustomTemplate = (tpl: CustomReportTemplateItem) => {
    setSelectedTemplateId(tpl.id);
    setCrName(tpl.name);
    setCrPeriodType(tpl.periodType);
    setCrGroupBy(tpl.groupBy);
    setCrOrientation(tpl.orientation);
    try {
      const cols = JSON.parse(tpl.columnsJson || "[]");
      if (Array.isArray(cols) && cols.length > 0) setCrColumns(cols);
    } catch {}
    try {
      const cfs = JSON.parse(tpl.customFieldsJson || "[]");
      if (Array.isArray(cfs)) setCrCustomFieldsText(cfs.join(", "));
    } catch {}
    handleChangePrintOrientation(tpl.orientation);
    showToast(`テンプレート「${tpl.name}」を読み込みました`);
  };

  const handleSaveCustomTemplate = async () => {
    if (!crName.trim()) {
      showToast("テンプレート名を入力してください");
      return;
    }
    const customFields = crCustomFieldsText
      .split(/[,、]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      id: selectedTemplateId || undefined,
      organizationId: orgInfo?.id || "default",
      name: crName.trim(),
      periodType: crPeriodType,
      groupBy: crGroupBy,
      orientation: crOrientation,
      columns: crColumns,
      customFields,
    };

    const res = await fetch("/api/custom-reports", {
      method: selectedTemplateId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const saved: CustomReportTemplateItem = await res.json();
      setCustomTemplates((prev) =>
        selectedTemplateId
          ? prev.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...prev]
      );
      setSelectedTemplateId(saved.id);
      showToast(selectedTemplateId ? "テンプレートを上書き保存しました" : "新しいテンプレートを保存しました");
    } else {
      showToast("テンプレートの保存に失敗しました");
    }
  };

  const handleDeleteCustomTemplate = async (id: string) => {
    const res = await fetch(`/api/custom-reports?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
      if (selectedTemplateId === id) setSelectedTemplateId("");
      showToast("テンプレートを削除しました");
    }
  };

  const [printOrientation, setPrintOrientation] = useState<"portrait" | "landscape">("portrait");

  useEffect(() => {
    try {
      const savedOrient = localStorage.getItem("ky_nippo_print_orientation");
      if (savedOrient === "landscape" || savedOrient === "portrait") {
        setPrintOrientation(savedOrient);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleChangePrintOrientation = (orient: "portrait" | "landscape") => {
    setPrintOrientation(orient);
    try {
      localStorage.setItem("ky_nippo_print_orientation", orient);
    } catch {
      // ignore
    }
    showToast(orient === "landscape" ? "印刷・PDF出力を「A4横」に設定しました" : "印刷・PDF出力を「A4縦」に設定しました");
  };

  // ステップA：組織・アカウント種別・権限・会社ごとの現場管理
  const [orgInfo, setOrgInfo] = useState<OrgInfo | null>(null);
  const [orgAdminSubTab, setOrgAdminSubTab] = useState<"org" | "kentaikyo_ccus">("org");

  useEffect(() => {
    if (orgInfo?.id) {
      fetchCustomTemplates(orgInfo.id);
    }
  }, [orgInfo?.id]);
  const [orgMembers, setOrgMembers] = useState<OrgMemberItem[]>([]);
  const [orgSites, setOrgSites] = useState<OrgSiteItem[]>([]);
  const [orgBranches, setOrgBranches] = useState<OrgBranchItem[]>([]);
  const [newBranchName, setNewBranchName] = useState<string>("");
  const [newBranchType, setNewBranchType] = useState<"hq" | "branch" | "office">("office");

  const [editingOrgMemberId, setEditingOrgMemberId] = useState<string | null>(null);
  const [omName, setOmName] = useState<string>("");
  const [omLoginId, setOmLoginId] = useState<string>("");
  const [omRole, setOmRole] = useState<"master_admin" | "sub_admin" | "sales" | "foreman" | "sub_leader" | "worker" | "guest_helper" | "report_only">("worker");
  const [omDailyWage, setOmDailyWage] = useState<number>(12000);
  const [omDailyPayLimit, setOmDailyPayLimit] = useState<number>(10000);
  const [omOvertimeRate, setOmOvertimeRate] = useState<number>(2000);
  const [omAllowanceRate, setOmAllowanceRate] = useState<number>(1000);
  const [omPerms, setOmPerms] = useState<OrgPermissions>({
    manageSites: true,
    manageKy: true,
    manageWorkers: false,
    managePayout: false,
    manageLedger: false,
    viewBilling: false,
  });

  const [osCustomer, setOsCustomer] = useState<string>("");
  const [osSiteName, setOsSiteName] = useState<string>("");
  const [osBillingPrice, setOsBillingPrice] = useState<number>(0);
  const [osUniformWage, setOsUniformWage] = useState<number>(0);
  const [osMemo, setOsMemo] = useState<string>("");

  const loadOrganizationData = async (uid: string, compName: string) => {
    try {
      const res = await fetch(`/api/org?ownerUserId=${encodeURIComponent(uid)}&companyName=${encodeURIComponent(compName)}`);
      if (!res.ok) return;
      const org: OrgInfo = await res.json();
      setOrgInfo(org);
      const [mRes, sRes, bRes] = await Promise.all([
        fetch(`/api/org/members?organizationId=${encodeURIComponent(org.id)}`),
        fetch(`/api/org/sites?organizationId=${encodeURIComponent(org.id)}`),
        fetch(`/api/org/branches?organizationId=${encodeURIComponent(org.id)}`),
      ]);
      if (mRes.ok) setOrgMembers(await mRes.json());
      if (sRes.ok) setOrgSites(await sRes.json());
      if (bRes.ok) setOrgBranches(await bRes.json());
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (currentUser?.id) {
      loadOrganizationData(currentUser.id, currentUser.companyName || "株式会社第一管理");
    }
  }, [currentUser?.id]);

  const handleSaveOrgInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgInfo) return;
    const res = await fetch("/api/org", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(orgInfo),
    });
    if (res.ok) {
      setOrgInfo(await res.json());
      showToast("組織・アカウント設定を保存しました");
    }
  };

  const applyRolePreset = (preset: "sales" | "foreman" | "accounting") => {
    setOmRole("sub_admin");
    if (preset === "sales") {
      setOmPerms({ manageSites: true, manageKy: true, manageWorkers: false, managePayout: true, manageLedger: false, viewBilling: true });
    } else if (preset === "foreman") {
      setOmPerms({ manageSites: true, manageKy: true, manageWorkers: false, managePayout: false, manageLedger: false, viewBilling: false });
    } else {
      setOmPerms({ manageSites: false, manageKy: false, manageWorkers: false, managePayout: true, manageLedger: true, viewBilling: true });
    }
  };

  const handleSaveOrgMember = (arg?: any) => {
    void arg;
    appendAuditLog("メンバー・権限更新", `ロール: ${String(typeof omRole !== "undefined" ? omRole : "worker")} / 氏名: ${String(typeof omName !== "undefined" ? omName : "")}`);
  };
  const __origHandleSaveOrgMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgInfo || !omName.trim()) {
      showToast("氏名を入力してください");
      return;
    }
    const payload = {
      id: editingOrgMemberId || undefined,
      organizationId: orgInfo.id,
      name: omName.trim(),
      loginId: omLoginId.trim(),
      role: omRole,
      permissions: omRole === "master_admin"
        ? { manageSites: true, manageKy: true, manageWorkers: true, managePayout: true, manageLedger: true, viewBilling: true }
        : omPerms,
      dailyWage: Number(omDailyWage || 0),
      dailyPayLimit: Number(omDailyPayLimit || 0),
      overtimeRate: Number(omOvertimeRate || 0),
      allowanceRate: Number(omAllowanceRate || 0),
      isActive: true,
    };
    const res = await fetch("/api/org/members", {
      method: editingOrgMemberId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const saved: OrgMemberItem = await res.json();
      setOrgMembers((prev) =>
        editingOrgMemberId ? prev.map((m) => (m.id === saved.id ? saved : m)) : [...prev, saved]
      );
      setEditingOrgMemberId(null);
      setOmName("");
      setOmLoginId("");
      showToast(editingOrgMemberId ? "メンバー情報を更新しました" : "メンバーアカウントを作成しました");
    }
  };

  const handleEditOrgMember = (m: OrgMemberItem) => {
    setEditingOrgMemberId(m.id);
    setOmName(m.name);
    setOmLoginId(m.loginId || "");
    setOmRole(m.role);
    setOmDailyWage(m.dailyWage);
    setOmDailyPayLimit(m.dailyPayLimit);
    setOmOvertimeRate(m.overtimeRate);
    setOmAllowanceRate(m.allowanceRate);
    try {
      setOmPerms(JSON.parse(m.permissionsJson || "{}"));
    } catch {
      setOmPerms({});
    }
  };

  const handleDeleteOrgMember = async (id: string) => {
    const res = await fetch(`/api/org/members?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setOrgMembers((prev) => prev.filter((m) => m.id !== id));
      showToast("メンバーを削除しました");
    }
  };

  const handleAddOrgSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgInfo || !osSiteName.trim()) {
      showToast("現場名を入力してください");
      return;
    }
    const res = await fetch("/api/org/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: orgInfo.id,
        customerName: osCustomer.trim(),
        siteName: osSiteName.trim(),
        billingUnitPrice: Number(osBillingPrice || 0),
        uniformDailyWage: Number(osUniformWage || 0),
        memo: osMemo.trim(),
      }),
    });
    if (res.ok) {
      const created: OrgSiteItem = await res.json();
      setOrgSites((prev) => [created, ...prev]);
      setOsCustomer("");
      setOsSiteName("");
      setOsBillingPrice(0);
      setOsUniformWage(0);
      setOsMemo("");
      showToast("会社共通の現場マスターに登録しました");
    }
  };

  const handleAddOrgBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgInfo || !newBranchName.trim()) {
      showToast("拠点名（例：市川営業所）を入力してください");
      return;
    }
    const res = await fetch("/api/org/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: orgInfo.id,
        name: newBranchName.trim(),
        branchType: newBranchType,
      }),
    });
    if (res.ok) {
      const created: OrgBranchItem = await res.json();
      setOrgBranches((prev) => [...prev, created]);
      setNewBranchName("");
      showToast(`拠点「${created.name}」を追加しました`);
    }
  };

  const handleDeleteOrgBranch = async (id: string) => {
    const res = await fetch(`/api/org/branches?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setOrgBranches((prev) => prev.filter((b) => b.id !== id));
      showToast("拠点を削除しました");
    }
  };

  const handleDeleteOrgSite = async (id: string) => {
    const res = await fetch(`/api/org/sites?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setOrgSites((prev) => prev.filter((s) => s.id !== id));
      showToast("現場マスターから削除しました");
    }
  };


  useEffect(() => {
    if (currentUser?.id) {
      fetchLedgerEntries(currentUser.id);
    }
  }, [currentUser?.id]);

  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [companyInput, setCompanyInput] = useState("");
  const [authError, setAuthError] = useState("");

  const [records, setRecords] = useState<KyRecord[]>([]);
  const [templates, setTemplates] = useState<KyTemplate[]>([]);
  const [sites, setSites] = useState<SiteItem[]>([]);
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteCustomer, setNewSiteCustomer] = useState("");
  const [newSiteLocation, setNewSiteLocation] = useState("");
  const [newSiteUnitPrice, setNewSiteUnitPrice] = useState<number>(0);
  const [newSiteOtPrice, setNewSiteOtPrice] = useState<number>(0);
  const [newSiteDriver, setNewSiteDriver] = useState("");
  const [newSiteMemo, setNewSiteMemo] = useState("");
  const [activeTab, setActiveTab] = useState<"input" | "history" | "report" | "settings">("input");
  const [toastMsg, setToastMsg] = useState("");

  // 入力フォーム状態
  const [customerName, setCustomerName] = useState("");
  const [siteName, setSiteName] = useState("");
  const [workDate, setWorkDate] = useState(getTodayStr());
  const [workerName, setWorkerName] = useState("");
  const [jobType, setJobType] = useState("土工");
  const [workSummary, setWorkSummary] = useState("");
  const [temperature, setTemperature] = useState("36.2");
  const [checks, setChecks] = useState({
    procedure: false,
    site: false,
    equipment: false,
    health: false,
    breakfast: false,
  });
  const [details, setDetails] = useState<DetailItem[]>([
    {
      id: "init-1",
      shift: "終日",
      location: "",
      workContent: "",
      hazard: "",
      probBefore: 3,
      sevBefore: 1,
      measure: "",
      probAfter: 1,
      sevAfter: 1,
      isFocus: true,
    },
  ]);
  const [safetyGoal, setSafetyGoal] = useState("周囲の確認よいか！周囲の確認よし！");

  // 検収書・請求オプション
  const [showSlipOptions, setShowSlipOptions] = useState(false);
  const [workersList, setWorkersList] = useState<WorkerEntry[]>([]);
  const [unitPrice, setUnitPrice] = useState<number>(0);
  const [overtimeUnitPrice, setOvertimeUnitPrice] = useState<number>(0);
  const [billingMode, setBillingMode] = useState<"team" | "individual">("team");
  const [batchOvertimeHours, setBatchOvertimeHours] = useState<number>(0);
  const [selectedIndividualIdx, setSelectedIndividualIdx] = useState<number>(0);
  const [driverName, setDriverName] = useState("");
  const [carFee, setCarFee] = useState<number>(0);
  const [trainFee, setTrainFee] = useState<number>(0);
  const [highwayFee, setHighwayFee] = useState<number>(0);
  const [parkingFee, setParkingFee] = useState<number>(0);
  const [personalDailyWage, setPersonalDailyWage] = useState<number>(0);
  const [personalOtUnitPrice, setPersonalOtUnitPrice] = useState<number>(0);
  const [skillPoints, setSkillPoints] = useState<number>(0);
  const [allowancePointUnitPrice, setAllowancePointUnitPrice] = useState<number>(500);
  const [billingPointUnitPrice, setBillingPointUnitPrice] = useState<number>(500);
  const [lateNightUnitPrice, setLateNightUnitPrice] = useState<number>(0);
  const [driverAllowance, setDriverAllowance] = useState<number>(0);
  const [lodgingFeePerDay, setLodgingFeePerDay] = useState<number>(3000);
  const [selectedPersonalWorker, setSelectedPersonalWorker] = useState<string>("");
  const [personalDailyAdvance, setPersonalDailyAdvance] = useState<number>(0);
  const [personalHeldAmount, setPersonalHeldAmount] = useState<number>(16000);
  const [payoutRounding1000, setPayoutRounding1000] = useState<boolean>(true);
  const [payoutMethodMap, setPayoutMethodMap] = useState<Record<string, "現金渡し" | "振込受領" | "そのほか受領">>({});
  const [payoutTypeMap, setPayoutTypeMap] = useState<Record<string, "日払い" | "週払い" | "日払＋週払" | "清算額">>({});
  const [payoutAmountMap, setPayoutAmountMap] = useState<Record<string, number>>({});
  const [payoutCheckedMap, setPayoutCheckedMap] = useState<Record<string, boolean>>({});
  const [payoutSheetTab, setPayoutSheetTab] = useState<"daily" | "weekly_settlement">("weekly_settlement");
  const [dailyPayoutDate, setDailyPayoutDate] = useState<string>(getTodayStr());
  const [extraPayouts, setExtraPayouts] = useState<
    {
      id: string;
      sheet: "daily" | "weekly_settlement";
      name: string;
      payType: "日払い" | "週払い" | "清算額" | "手当清算";
      amount: number;
      method: "現金渡し" | "振込受領" | "そのほか受領";
      note: string;
      received: boolean;
    }[]
  >([]);
  const [extraName, setExtraName] = useState<string>("");
  const [extraAmount, setExtraAmount] = useState<number>(0);
  const [extraNote, setExtraNote] = useState<string>("");
  const [nightShiftPrice, setNightShiftPrice] = useState<number>(0);
  const [workedDayAndNight, setWorkedDayAndNight] = useState<boolean>(false);
  const [weeklyRefDate, setWeeklyRefDate] = useState<string>(getTodayStr());
  const [allowanceTotal, setAllowanceTotal] = useState<number>(0);
  const [gasInputMode, setGasInputMode] = useState<"amount" | "liters">("liters");
  const [gasAmountLiters, setGasAmountLiters] = useState<number>(0);
  const [gasUnitPrice, setGasUnitPrice] = useState<number>(170);
  const [materialFee, setMaterialFee] = useState<number>(0);
  const [leaseFee, setLeaseFee] = useState<number>(0);
  const [otherExpense, setOtherExpense] = useState<number>(0);

  const [isManagerMode, setIsManagerMode] = useState<boolean>(false);
  const [visibilityPolicy, setVisibilityPolicy] = useState<VisibilityPolicyMatrix>(DEFAULT_VISIBILITY_MATRIX);
  const [showVisibilityPanel, setShowVisibilityPanel] = useState<boolean>(false);
  const [savingVisibilityPolicy, setSavingVisibilityPolicy] = useState<boolean>(false);

  useEffect(() => {
    fetch("/api/admin-settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const pup = data?.settings?.ky_nippo_point_unit_policy_v1;
        if (pup && typeof pup === "object") {
          if (typeof pup.payUnit === "number") setAllowancePointUnitPrice(pup.payUnit);
          if (typeof pup.billUnit === "number") setBillingPointUnitPrice(pup.billUnit);
        }
        const vp = data?.settings?.ky_nippo_visibility_policy_v1;
        if (vp && typeof vp === "object") {
          setVisibilityPolicy(normalizeVisibilityPolicy(vp));
        }
      })
      .catch(() => {});
  }, [currentUser?.id]);

  const savePointUnitPolicy = async (payUnit: number, billUnit: number) => {
    setAllowancePointUnitPrice(payUnit);
    setBillingPointUnitPrice(billUnit);
    try {
      const res = await fetch("/api/admin-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "ky_nippo_point_unit_policy_v1",
          value: { payUnit, billUnit },
        }),
      });
      if (res.ok) showToast(`手当ポイント単価（支払:${payUnit}円 / 請求:${billUnit}円）を保存しました`);
    } catch {}
  };

  // 共通計算ヘルパー（請求側・支払側）
  const calcRecordBilling = (r: any) => {
    const wList: any[] = Array.isArray(r.workersList) && r.workersList.length > 0 ? r.workersList : [{}];
    let baseAmt = 0;
    let totalOt = 0;
    let otAmt = 0;
    let totalLateHrs = 0;
    let lateAmt = 0;
    let totalPts = 0;
    let ptAmt = 0;
    const defNight = Number((r as any).nightShiftPrice || r.unitPrice || 0);
    wList.forEach((w: any) => {
      const wBase = w.isNightShift
        ? (w.customNightShiftPrice ?? (defNight || w.customUnitPrice || r.unitPrice || 0))
        : (r.billingMode === "individual" ? (w.customUnitPrice ?? r.unitPrice ?? 0) : (r.unitPrice || 0));
      baseAmt += Number(wBase || 0);

      const oh = Number(w.overtimeHours || 0);
      const oRate = Number(w.customOvertimePrice ?? r.overtimeUnitPrice ?? 0);
      totalOt += oh;
      otAmt += Math.round(oh * oRate);

      const lh = Number(w.lateNightHours || 0);
      const lRate = Number(w.customLateNightPrice ?? (r as any).lateNightUnitPrice ?? Math.round(oRate * 0.25));
      totalLateHrs += lh;
      lateAmt += Math.round(lh * lRate);

      const pts = Number(w.allowancePoints || 0);
      const pRate = Number(w.customAllowancePrice ?? billingPointUnitPrice ?? 500);
      totalPts += pts;
      ptAmt += Math.round(pts * pRate);
    });
    return { qty: wList.length, baseAmt, totalOt, otAmt, totalLateHrs, lateAmt, totalPts, ptAmt };
  };

  const calcWorkerPayForRecord = (r: any, wEntry: any, fallbackDailyWage: number, fallbackOtRate?: number) => {
    const rawBase = wEntry?.isNightShift
      ? (wEntry?.payNightShiftRate ?? wEntry?.payDailyWage ?? fallbackDailyWage)
      : (wEntry?.payDailyWage ?? fallbackDailyWage);
    const baseWage = Number(rawBase || 0);
    const otHrs = wEntry
      ? Number(wEntry.overtimeHours || 0)
      : Array.isArray(r.workersList)
      ? r.workersList.reduce((acc: number, w: any) => acc + Number(w.overtimeHours || 0), 0)
      : 0;
    const defaultOt =
      fallbackOtRate && fallbackOtRate > 0
        ? fallbackOtRate
        : Number(r.overtimeUnitPrice || 0) > 0
        ? Number(r.overtimeUnitPrice)
        : baseWage > 0
        ? Math.round((baseWage / 8) * 1.25)
        : 0;
    const otRate = Number(wEntry?.payOvertimeRate ?? defaultOt);
    const otPay = Math.round(otHrs * otRate);

    const lateHrs = wEntry
      ? Number(wEntry.lateNightHours || 0)
      : Array.isArray(r.workersList)
      ? r.workersList.reduce((acc: number, w: any) => acc + Number(w.lateNightHours || 0), 0)
      : 0;
    const lateRate = Number(
      wEntry?.payLateNightRate ?? (baseWage > 0 ? Math.round((baseWage / 8) * 0.25) : 0)
    );
    const latePay = Math.round(lateHrs * lateRate);

    const pts = wEntry
      ? Number(wEntry.allowancePoints || 0)
      : Array.isArray(r.workersList)
      ? r.workersList.reduce((acc: number, w: any) => acc + Number(w.allowancePoints || 0), 0)
      : 0;
    const ptUnit = Number(wEntry?.payAllowanceUnit ?? allowancePointUnitPrice ?? 500);
    const ptPay = Math.round(pts * ptUnit);

    return { baseWage, otHrs, otPay, lateHrs, latePay, pts, ptPay };
  };

  const saveVisibilityPolicy = async (nextPolicy: typeof visibilityPolicy) => {
    setVisibilityPolicy(nextPolicy);
    setSavingVisibilityPolicy(true);
    try {
      const res = await fetch("/api/admin-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "ky_nippo_visibility_policy_v1",
          value: nextPolicy,
        }),
      });
      if (res.ok) {
        showToast("管理者限定の表示絞り込み設定を保存しました");
      } else {
        showToast("設定の保存に失敗しました（管理者権限が必要です）");
      }
    } catch {
      showToast("通信エラーが発生しました");
    } finally {
      setSavingVisibilityPolicy(false);
    }
  };
  useEffect(() => {
    try {
      localStorage.setItem("ky_nippo_manager_mode", isManagerMode ? "1" : "0");
    } catch {}
  }, [isManagerMode]);
  const [showPinModal, setShowPinModal] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>("");
  const [editManagerPin, setEditManagerPin] = useState<string>("1234");

  const [members, setMembers] = useState<MemberItem[]>([]);
  const [newMemberName, setNewMemberName] = useState<string>("");
  const [newMemberJobType, setNewMemberJobType] = useState<string>("土工");
  const [newMemberSite, setNewMemberSite] = useState<string>("");
  const [newMemberWage, setNewMemberWage] = useState<number>(0);
  const [newMemberAllowance, setNewMemberAllowance] = useState<number>(0);

  const [showCopyModal, setShowCopyModal] = useState(false);
  const [showTplModalForIdx, setShowTplModalForIdx] = useState<number | null>(null);

  const [filterSite, setFilterSite] = useState("ALL");
  const [filterMonth, setFilterMonth] = useState("ALL");

const [inspMockHeader, setInspMockHeader] = useState<any>({
    customer: "株式会社 〇〇建設 御中",
    siteName: "〇〇現場 定期・作業検収",
    note: "上記の通り作業を完了し、検収をお願い申し上げます。",
  });
  const [inspMockRows, setInspMockRows] = useState<any[]>([
    { id: "r1", date: "1日", work: "現場作業一式", workers: 3, unitPrice: 18000, memo: "" },
  ]);
      const [rateChangeRules, setRateChangeRules] = useState<
    Array<{
      id: string;
      targetPerson: string;
      effectiveDate: string;
      dailyWage: number | null;
      lodgingFeePerDay: number | null;
      overtimeUnitPrice: number | null;
      memo: string;
    }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("ky_nippo_rate_change_rules_v1");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const updateRateChangeRules = (next: typeof rateChangeRules) => {
    setRateChangeRules(next);
    try { localStorage.setItem("ky_nippo_rate_change_rules_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_rate_change_rules_v1", next); } catch {}
  };

  const [adminDashTab, setAdminDashTab] = useState<"baseup" | "statutory" | "dorm" | "general" | "debt_reimburse">("baseup");
    const [tenureRules, setTenureRules] = useState<
    Array<{ id: string; years: number; amountDelta: number; memo: string }>
  >(() => {
    const def = [
      { id: "tn-1", years: 1, amountDelta: 500, memo: "勤続1年昇給" },
      { id: "tn-3", years: 3, amountDelta: 500, memo: "勤続3年昇給" },
    ];
    if (typeof window === "undefined") return def;
    try {
      const s = localStorage.getItem("ky_nippo_tenure_rules_v1");
      return s ? JSON.parse(s) : def;
    } catch {
      return def;
    }
  });
  const [newTenureRule, setNewTenureRule] = useState({ years: "1", amountDelta: "500", memo: "" });
  const updateTenureRules = (next: typeof tenureRules) => {
    setTenureRules(next);
    try { localStorage.setItem("ky_nippo_tenure_rules_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_tenure_rules_v1", next); } catch {}
  };

  const [workerHireDates, setWorkerHireDates] = useState<Record<string, string>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const s = localStorage.getItem("ky_nippo_worker_hire_dates_v1");
      return s ? JSON.parse(s) : {};
    } catch {
      return {};
    }
  });
  const [newHireEntry, setNewHireEntry] = useState({ name: "", hireDate: "" });
  const updateWorkerHireDates = (next: typeof workerHireDates) => {
    setWorkerHireDates(next);
    try { localStorage.setItem("ky_nippo_worker_hire_dates_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_worker_hire_dates_v1", next); } catch {}
  };

  const calcTenureBonus = (personName: string, dateStr: string) => {
    if (!personName || !dateStr || !Array.isArray(tenureRules) || tenureRules.length === 0) return 0;
    const hireDate = workerHireDates[personName];
    if (!hireDate) return 0;
    const ds = String(dateStr).slice(0, 10);
    if (ds < hireDate) return 0;
    const h = new Date(hireDate + "T00:00:00");
    const t = new Date(ds + "T00:00:00");
    if (isNaN(h.getTime()) || isNaN(t.getTime())) return 0;
    let completedYears = t.getFullYear() - h.getFullYear();
    const mDiff = t.getMonth() - h.getMonth();
    if (mDiff < 0 || (mDiff === 0 && t.getDate() < h.getDate())) {
      completedYears -= 1;
    }
    if (completedYears <= 0) return 0;
    return tenureRules
      .filter((r) => Number(r.years) > 0 && completedYears >= Number(r.years))
      .reduce((sum, r) => sum + Number(r.amountDelta || 0), 0);
  };

    const [debtMinTenureYears, setDebtMinTenureYears] = useState<number>(() => {
    if (typeof window === "undefined") return 1;
    try {
      const s = localStorage.getItem("ky_nippo_debt_min_tenure_v1");
      return s ? Math.max(1, Number(s)) : 1;
    } catch {
      return 1;
    }
  });
  const updateDebtMinTenureYears = (yrs: number) => {
    const v = Math.max(1, Number(yrs || 1));
    setDebtMinTenureYears(v);
    try { localStorage.setItem("ky_nippo_debt_min_tenure_v1", String(v)); syncAdminSettingToDb("ky_nippo_debt_min_tenure_v1", v); } catch {}
  };

  const [debtPlans, setDebtPlans] = useState<
    Record<
      string,
      {
        consentedHalfWeekly: boolean;
        trusted: boolean;
        planType: "half_weekly" | "lump_sum" | "installment" | "fixed";
        fixedAmount: number;
        installmentCount: number;
        prioritizeRegularAllowances: boolean;
        regularAllowanceNote: string;
        settledByRetirement?: boolean;
        depositBalance?: number;
        depositPurpose?: "general" | "medical_emergency";
        longTermApproved?: boolean;
        graceUntil?: string;
        graceReason?: string;
      }
    >
  >(() => {
    if (typeof window === "undefined") return {};
    try {
      const s = localStorage.getItem("ky_nippo_debt_plans_v1");
      return s ? JSON.parse(s) : {};
    } catch {
      return {};
    }
  });
  const updateDebtPlan = (
    name: string,
    patch: Partial<{
      consentedHalfWeekly: boolean;
      trusted: boolean;
      planType: "half_weekly" | "lump_sum" | "installment" | "fixed";
      fixedAmount: number;
      installmentCount: number;
      prioritizeRegularAllowances: boolean;
      regularAllowanceNote: string;
      settledByRetirement?: boolean;
      depositBalance?: number;
      depositPurpose?: "general" | "medical_emergency";
      longTermApproved?: boolean;
      graceUntil?: string;
      graceReason?: string;
    }>
  ) => {
    setDebtPlans((prev) => {
      const cur = prev[name] || {
        consentedHalfWeekly: false,
        trusted: false,
        planType: "lump_sum" as const,
        fixedAmount: 10000,
        installmentCount: 6,
        prioritizeRegularAllowances: false,
        regularAllowanceNote: "職長・運転手手当を優先充当",
      };
      const next = { ...prev, [name]: { ...cur, ...patch } };
      try { localStorage.setItem("ky_nippo_debt_plans_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_debt_plans_v1", next); } catch {}
      return next;
    });
  };

  const getWorkerTenureYears = (personName: string) => {
    const hireDate = (workerHireDates || {})[personName];
    if (!hireDate) return 0;
    const h = new Date(hireDate + "T00:00:00");
    const t = new Date();
    if (isNaN(h.getTime())) return 0;
    let yrs = t.getFullYear() - h.getFullYear();
    const mDiff = t.getMonth() - h.getMonth();
    if (mDiff < 0 || (mDiff === 0 && t.getDate() < h.getDate())) yrs -= 1;
    return Math.max(0, yrs);
  };

  const syncAdminSettingToDb = (key: string, value: any) => {
    fetch("/api/admin-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    }).catch(() => {});
  };

  const [externalNotifyCfg, setExternalNotifyCfg] = useState({
    enabled: false,
    discordWebhookUrl: "",
    lineChannelAccessToken: "",
    lineToId: "",
    mailWebhookUrl: "",
    notifyDebtReport: true,
    notifyDailyPay: true,
    notifyBoardChange: true,
  });
  const [notifyTestMsg, setNotifyTestMsg] = useState("");
  const updateExternalNotifyCfg = (patch: Partial<typeof externalNotifyCfg>) => {
    setExternalNotifyCfg((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem("ky_nippo_external_notify_v1", JSON.stringify(next)); } catch {}
      syncAdminSettingToDb("ky_nippo_external_notify_v1", next);
      return next;
    });
  };

  const [bankAccountsCfg, setBankAccountsCfg] = useState<BankAccountsConfig>(() => {
    if (typeof window === "undefined") return DEFAULT_BANK_CONFIG;
    try {
      const s = localStorage.getItem("ky_nippo_bank_accounts_v1");
      return s ? { ...DEFAULT_BANK_CONFIG, ...JSON.parse(s) } : DEFAULT_BANK_CONFIG;
    } catch {
      return DEFAULT_BANK_CONFIG;
    }
  });
  const [bankEditWorker, setBankEditWorker] = useState("");
  const updateBankAccountsCfg = (next: BankAccountsConfig) => {
    setBankAccountsCfg(next);
    try { localStorage.setItem("ky_nippo_bank_accounts_v1", JSON.stringify(next)); } catch {}
    syncAdminSettingToDb("ky_nippo_bank_accounts_v1", next);
  };

  const [shiftStartTime, setShiftStartTime] = useState("08:00");
  const [shiftEndTime, setShiftEndTime] = useState("17:00");
  const [shiftBreakMin, setShiftBreakMin] = useState("60");
  const [calculatedNightHours, setCalculatedNightHours] = useState(0);
  const [gpsStatusMsg, setGpsStatusMsg] = useState("");
  const [gpsStamps, setGpsStamps] = useState<Array<any>>([]);

  const fetchGpsStamps = async () => {
    try {
      const res = await fetch("/api/attendance", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.stamps)) setGpsStamps(data.stamps);
    } catch {}
  };

  const handleGpsStamp = (stampType: "check_in" | "check_out") => {
    setGpsStatusMsg("GPS位置情報を取得中...");
    const currentSite =
      (typeof siteName !== "undefined" && siteName) || "現場";
    const currentWorker =
      (typeof workerName !== "undefined" && workerName) ||
      (typeof (currentUser as any)?.name !== "undefined" && (currentUser as any)?.name) ||
      "作業員";

    const sendStamp = async (lat: number | null, lng: number | null, acc: number | null) => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      try {
        const res = await fetch("/api/attendance", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            stampType,
            siteName: currentSite,
            workerName: currentWorker,
            timeHHMM: hhmm,
            latitude: lat,
            longitude: lng,
            accuracyM: acc,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setGpsStatusMsg("打刻エラー: " + (data.error || res.status));
          return;
        }
        if (stampType === "check_in") {
          setShiftStartTime(hhmm);
        } else {
          setShiftEndTime(hhmm);
        }
        setGpsStatusMsg(
          `${stampType === "check_in" ? "入場" : "退場"}打刻完了（${hhmm}）${
            lat !== null && lng !== null ? ` / GPS: ${lat.toFixed(5)}, ${lng.toFixed(5)}` : " / 位置情報なし"
          }`
        );
        await fetchGpsStamps();
      } catch {
        setGpsStatusMsg("通信エラーが発生しました");
      }
    };

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void sendStamp(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        },
        () => {
          void sendStamp(null, null, null);
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      void sendStamp(null, null, null);
    }
  };

  const [auditLogsList, setAuditLogsList] = useState<Array<any>>([]);
  const fetchAuditLogs = async () => {
    try {
      const res = await fetch("/api/audit-logs", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data?.logs)) setAuditLogsList(data.logs);
    } catch {}
  };

  const [csvImportType, setCsvImportType] = useState<"members" | "sites">("members");
  const [csvImportText, setCsvImportText] = useState("");
  const [csvImportStatus, setCsvImportStatus] = useState("");

  const downloadCsvTemplate = (kind: "members" | "sites") => {
    const sample =
      kind === "members"
        ? "\uFEFF氏名,社員番号,営業所名,役割,所属区分,日当,日払い上限,残業単価,手当単価,電話,緊急連絡先,CCUS_ID,ログインID\n山田 太郎,1001,本社,worker,employee,13000,10000,2200,1000,090-1111-2222,090-3333-4444,,yamada\n"
        : "\uFEFF現場名,顧客・元請名,請求単価,統一人工日当,メモ\n香取 道路改良,香取建設,22000,13000,朝礼8:00\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = kind === "members" ? "template_members.csv" : "template_sites.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRunCsvImport = async () => {
    if (!csvImportText.trim()) {
      setCsvImportStatus("CSVファイルを選択するか、CSVテキストを入力してください。");
      return;
    }
    setCsvImportStatus("インポート中...");
    try {
      const orgId =
        (typeof (currentUser as any)?.organizationId !== "undefined" && (currentUser as any)?.organizationId) ||
        (typeof currentUser !== "undefined" && (currentUser as any)?.organizationId) ||
        "default";
      const res = await fetch("/api/org/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: csvImportType,
          organizationId: orgId,
          csvText: csvImportText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCsvImportStatus("エラー: " + (data.error || res.status));
        return;
      }
      const errNote = Array.isArray(data.errors) && data.errors.length > 0 ? `（注意: ${data.errors.join(" / ")}）` : "";
      setCsvImportStatus(`完了：${data.importedCount}件を登録しました。${errNote}`);
      setCsvImportText("");
    } catch {
      setCsvImportStatus("通信エラーが発生しました。");
    }
  };

  const [boardSyncMsg, setBoardSyncMsg] = useState("");

  const persistLedgerToDb = (entries: unknown) => {
    try {
      void fetch("/api/admin-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entries: {
            ky_nippo_ledger_entries_v1: entries,
          },
        }),
      });
    } catch {}
  };

  const handleApplyBoardSyncToNippo = async () => {
    setBoardSyncMsg("配置盤データを確認中...");
    try {
      const res = await fetch("/api/admin-settings", { cache: "no-store" });
      if (!res.ok) {
        setBoardSyncMsg("配置データの取得に失敗しました");
        return;
      }
      const data = await res.json();
      const syncObj = data?.settings?.ky_nippo_board_sync_v1 || data?.ky_nippo_board_sync_v1;
      const syncedWorkers = Array.isArray(syncObj?.workersList) ? syncObj.workersList : [];
      if (syncedWorkers.length > 0 && typeof setWorkersList === "function") {
        setWorkersList(syncedWorkers);
      }
      setBoardSyncMsg(
        syncObj?.syncedAt
          ? `配置盤と連携しました（最終同期: ${String(syncObj.syncedAt).replace("T", " ").slice(0, 16)}）`
          : "配置盤の最新状態と連携しました（/board で配置を保存すると作業員名簿も自動転記されます）"
      );
    } catch {
      setBoardSyncMsg("通信エラーが発生しました");
    }
  };

    const [showProStudio, setShowProStudio] = useState<boolean>(false);
  const [proStudioInitialView, setProStudioInitialView] = useState<"designer" | "custom_forms" | "hiyari_studio" | "archives">("designer");
  const [proStudioTick, setProStudioTick] = useState<number>(0);
const [studioFilterQuery, setStudioFilterQuery] = useState("");
  const [studioShowStampBox, setStudioShowStampBox] = useState(true);

  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; at: string; actor: string; action: string; detail: string }>>([]);

  const appendAuditLog = (action: string, detail: string) => {
    const actor = String((currentUser as any)?.name || (currentUser as any)?.email || "管理者");
    const entry = {
      id: "aud_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      at: new Date().toLocaleString("ja-JP"),
      actor,
      action,
      detail,
    };
    setAuditLogs((prev) => {
      const next = [entry, ...(Array.isArray(prev) ? prev : [])].slice(0, 200);
      try {
        void fetch("/api/admin-settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entries: {
              ky_nippo_audit_logs_v1: next,
            },
          }),
        });
      } catch {}
      return next;
    });
  };

const [debtBalances, setDebtBalances] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const s = localStorage.getItem("ky_nippo_debt_balances_v1");
      return s ? JSON.parse(s) : {};
    } catch {
      return {};
    }
  });
  const [newDebtEntry, setNewDebtEntry] = useState({ name: "", amount: "" });
  const updateDebtBalances = (next: Record<string, number>) => {
    setDebtBalances(next);
    try { localStorage.setItem("ky_nippo_debt_balances_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_debt_balances_v1", next); } catch {}
  };

  const [debtRepayReports, setDebtRepayReports] = useState<
    Array<{
      id: string;
      personName: string;
      mode: "full" | "partial";
      amount: number;
      memo: string;
      status: "pending" | "processed";
      reportedAt: string;
      processedAt?: string;
    }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const s = localStorage.getItem("ky_nippo_debt_repay_reports_v1");
      return s ? JSON.parse(s) : [];
    } catch {
      return [];
    }
  });
  const [myDebtReportMode, setMyDebtReportMode] = useState<"full" | "partial">("full");
  const [myDebtPartialAmt, setMyDebtPartialAmt] = useState("");
  const [myDebtReportMemo, setMyDebtReportMemo] = useState("");
  const updateDebtRepayReports = (next: typeof debtRepayReports) => {
    setDebtRepayReports(next);
    try { localStorage.setItem("ky_nippo_debt_repay_reports_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_debt_repay_reports_v1", next); } catch {}
  };

  const [reimburseCash1000Option, setReimburseCash1000Option] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("ky_nippo_reimburse_cash1000_v1") === "1";
    } catch {
      return false;
    }
  });
  const updateReimburseCash1000Option = (val: boolean) => {
    setReimburseCash1000Option(val);
    try { localStorage.setItem("ky_nippo_reimburse_cash1000_v1", val ? "1" : "0"); syncAdminSettingToDb("ky_nippo_reimburse_cash1000_v1", val ? "1" : "0"); } catch {}
  };

  const [materialReimbursements, setMaterialReimbursements] = useState<
    Array<{
      id: string;
      personName: string;
      date: string;
      item: string;
      amount: number;
      timing: "settlement_day" | "immediate";
      status: "unpaid" | "paid";
      paidAmount?: number;
      carryOverAmount?: number;
      paidMethod?: string;
    }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const s = localStorage.getItem("ky_nippo_material_reimburse_v1");
      return s ? JSON.parse(s) : [];
    } catch {
      return [];
    }
  });
  const [newMatReimburse, setNewMatReimburse] = useState<{
    personName: string;
    date: string;
    item: string;
    amount: string;
    timing: "settlement_day" | "immediate";
  }>({
    personName: "",
    date: new Date().toISOString().slice(0, 10),
    item: "",
    amount: "",
    timing: "settlement_day",
  });
  const updateMaterialReimbursements = (next: typeof materialReimbursements) => {
    setMaterialReimbursements(next);
    try { localStorage.setItem("ky_nippo_material_reimburse_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_material_reimburse_v1", next); } catch {}
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin-settings", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const s = data?.settings || {};
        if (!active) return;

        if (s.ky_nippo_rate_change_rules_v1) setRateChangeRules(s.ky_nippo_rate_change_rules_v1);
        if (s.ky_nippo_baseup_rules_v1) setBaseUpRules(s.ky_nippo_baseup_rules_v1);
        if (s.ky_nippo_worker_adj_v1) setWorkerAdjustments(s.ky_nippo_worker_adj_v1);
        if (s.ky_nippo_statutory_policy_v1) setStatutoryPolicy((prev) => ({ ...prev, ...s.ky_nippo_statutory_policy_v1 }));
        if (s.ky_nippo_retired_users_v1) setRetiredUsers(s.ky_nippo_retired_users_v1);
        if (s.ky_nippo_tenure_rules_v1) setTenureRules(s.ky_nippo_tenure_rules_v1);
        if (s.ky_nippo_worker_hire_dates_v1) setWorkerHireDates(s.ky_nippo_worker_hire_dates_v1);
        if (s.ky_nippo_debt_balances_v1) setDebtBalances(s.ky_nippo_debt_balances_v1);
        if (s.ky_nippo_debt_repay_reports_v1) setDebtRepayReports(s.ky_nippo_debt_repay_reports_v1);
        if (s.ky_nippo_reimburse_cash1000_v1 !== undefined) {
          setReimburseCash1000Option(s.ky_nippo_reimburse_cash1000_v1 === "1" || s.ky_nippo_reimburse_cash1000_v1 === true);
        }
        if (s.ky_nippo_material_reimburse_v1) setMaterialReimbursements(s.ky_nippo_material_reimburse_v1);
        if (s.ky_nippo_debt_min_tenure_v1 !== undefined) {
          setDebtMinTenureYears(Math.max(1, Number(s.ky_nippo_debt_min_tenure_v1 || 1)));
        }
        if (s.ky_nippo_debt_plans_v1) setDebtPlans(s.ky_nippo_debt_plans_v1);
        if (s.ky_nippo_bank_accounts_v1) setBankAccountsCfg((prev) => ({ ...prev, ...s.ky_nippo_bank_accounts_v1 }));
        if (s.ky_nippo_external_notify_v1) setExternalNotifyCfg((prev) => ({ ...prev, ...s.ky_nippo_external_notify_v1 }));

        // 管理者の初回アクセス時：DBが空でlocalStorageに既存設定があれば自動でDBへ移行
        if (data?.isManager && Object.keys(s).length === 0) {
          const migrateKeys = [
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
          ];
          const entries: Record<string, any> = {};
          for (const k of migrateKeys) {
            try {
              const raw = localStorage.getItem(k);
              if (raw !== null) {
                try { entries[k] = JSON.parse(raw); } catch { entries[k] = raw; }
              }
            } catch {}
          }
          if (Object.keys(entries).length > 0) {
            fetch("/api/admin-settings", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ entries }),
            }).catch(() => {});
          }
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, []);

const [baseUpRules, setBaseUpRules] = useState<
    Array<{ id: string; effectiveDate: string; amountDelta: number; memo: string }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const s = localStorage.getItem("ky_nippo_baseup_rules_v1");
      return s ? JSON.parse(s) : [];
    } catch {
      return [];
    }
  });
  const [newBaseUp, setNewBaseUp] = useState({ effectiveDate: "", amountDelta: "500", memo: "" });
  const updateBaseUpRules = (next: typeof baseUpRules) => {
    setBaseUpRules(next);
    try { localStorage.setItem("ky_nippo_baseup_rules_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_baseup_rules_v1", next); } catch {}
  };

  const [workerAdjustments, setWorkerAdjustments] = useState<
    Array<{ id: string; targetPerson: string; effectiveDate: string; amountDelta: number; memo: string }>
  >(() => {
    if (typeof window === "undefined") return [];
    try {
      const s = localStorage.getItem("ky_nippo_worker_adj_v1");
      return s ? JSON.parse(s) : [];
    } catch {
      return [];
    }
  });
  const [newWorkerAdj, setNewWorkerAdj] = useState({ targetPerson: "", effectiveDate: "", amountDelta: "0", memo: "" });
  const updateWorkerAdjustments = (next: typeof workerAdjustments) => {
    setWorkerAdjustments(next);
    try { localStorage.setItem("ky_nippo_worker_adj_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_worker_adj_v1", next); } catch {}
  };

  const [statutoryPolicy, setStatutoryPolicy] = useState<{
    nightCustomUnitPrice: number | null;
    sundayHolidaySkillBonusEnabled: boolean;
    sundayHolidaySkillPoints: number;
    specialSkillPeriods: Array<{ id: string; name: string; startDate: string; endDate: string }>;
    customHolidays: string[];
  }>(() => {
    const def = {
      nightCustomUnitPrice: null,
      sundayHolidaySkillBonusEnabled: true,
      sundayHolidaySkillPoints: 1,
      specialSkillPeriods: [
        { id: "sp-gw", name: "GW特定期間", startDate: "2026-05-01", endDate: "2026-05-06" },
        { id: "sp-obon", name: "お盆特定期間", startDate: "2026-08-13", endDate: "2026-08-16" },
      ],
      customHolidays: [
        "2026-01-01","2026-01-12","2026-02-11","2026-02-23","2026-03-20",
        "2026-04-29","2026-05-03","2026-05-04","2026-05-05","2026-05-06",
        "2026-07-20","2026-08-11","2026-09-21","2026-09-22","2026-09-23",
        "2026-10-12","2026-11-03","2026-11-23",
      ],
    };
    if (typeof window === "undefined") return def;
    try {
      const s = localStorage.getItem("ky_nippo_statutory_policy_v1");
      return s ? { ...def, ...JSON.parse(s) } : def;
    } catch {
      return def;
    }
  });
  const [newSpecialSkillPeriod, setNewSpecialSkillPeriod] = useState({ name: "", startDate: "", endDate: "" });
  const updateStatutoryPolicy = (next: typeof statutoryPolicy) => {
    setStatutoryPolicy(next);
    try { localStorage.setItem("ky_nippo_statutory_policy_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_statutory_policy_v1", next); } catch {}
  };

  const [retiredUsers, setRetiredUsers] = useState<
    Record<string, { retiredDate: string; exportedOnce?: boolean }>
  >(() => {
    if (typeof window === "undefined") return {};
    try {
      const s = localStorage.getItem("ky_nippo_retired_users_v1");
      return s ? JSON.parse(s) : {};
    } catch {
      return {};
    }
  });
  const [newRetireEntry, setNewRetireEntry] = useState({ name: "", retiredDate: "" });
  const updateRetiredUsers = (next: typeof retiredUsers) => {
    setRetiredUsers(next);
    try { localStorage.setItem("ky_nippo_retired_users_v1", JSON.stringify(next)); syncAdminSettingToDb("ky_nippo_retired_users_v1", next); } catch {}
  };

const [dormPolicy, setDormPolicy] = useState<any>(() => {
    const def = {
      chargeNonWorkDays: true,
      specialHolidays: [
        { id: "gw", name: "GW特別連休", startDate: "2026-05-03", endDate: "2026-05-06", lodgingDiscountPerDay: 500, dailyWageBonus: 0 },
        { id: "obon", name: "お盆特別連休", startDate: "2026-08-13", endDate: "2026-08-16", lodgingDiscountPerDay: 500, dailyWageBonus: 0 },
        { id: "newyear", name: "年末年始連休", startDate: "2026-12-30", endDate: "2027-01-03", lodgingDiscountPerDay: 1000, dailyWageBonus: 2000 },
      ],
    };
    if (typeof window === "undefined") return def;
    try {
      const saved = localStorage.getItem("ky_nippo_dorm_policy_v1");
      return saved ? JSON.parse(saved) : def;
    } catch {
      return def;
    }
  });
  const [newHolidayRule, setNewHolidayRule] = useState<any>({
    name: "",
    startDate: "",
    endDate: "",
    lodgingDiscountPerDay: 500,
    dailyWageBonus: 0,
  });
  const updateDormPolicy = (next: any) => {
    setDormPolicy(next);
    try {
      localStorage.setItem("ky_nippo_dorm_policy_v1", JSON.stringify(next));
    } catch {}
  };

  const salary36MonthsList = (() => {
    const list: string[] = [];
    const now = new Date();
    for (let i = 0; i < 36; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
    }
    return list;
  })();
  const [selectedSalaryDownloadMonth, setSelectedSalaryDownloadMonth] = useState<string>(
    salary36MonthsList[0] || new Date().toISOString().slice(0, 7)
  );
  const downloadSalary36MonthsCsv = (personName: string, singleMonth?: string) => {
    const targetMonths = singleMonth ? [singleMonth] : salary36MonthsList;
    const header = ["対象年月", "氏名", "出勤日数", "基本給計", "残業代計", "手当計", "総支給計", "控除計(寮費・社宅・日払等)", "差引支給額"];
    const rows: string[][] = [header];

    const matchedM = (members || []).find((m: any) => m.name === personName);
    const matchedOrgM = (orgMembers || []).find(
      (m: any) => (m.name || "").replace(/\s+/g, "") === (personName || "").replace(/\s+/g, "")
    );
    const csvMemberProfile = matchedOrgM ? parseMemberProfile(matchedOrgM) : null;

    targetMonths.forEach((ym) => {
      const monthRecs = (records || []).filter((r: any) => {
        const ds = String(r.workDate || "").slice(0, 7);
        if (ds !== ym) return false;
        if (!personName || personName === "ALL") return true;
        return (
          r.workerName === personName ||
          (Array.isArray(r.workersList) && r.workersList.some((w: any) => w.name === personName))
        );
      });

      let sumBasic = 0;
      let sumOt = 0;
      let sumAllow = 0;
      let sumDeduct = 0;
      const workedDates = new Set<string>();

      monthRecs.forEach((r: any) => {
        const ds = String(r.workDate || "").slice(0, 10);
        workedDates.add(ds);
        const wEntry = Array.isArray(r.workersList) ? r.workersList.find((w: any) => w.name === personName) : null;
        const fallbackBase =
          Number(matchedM?.dailyWage || 0) ||
          Number(matchedOrgM?.dailyWage || 0) ||
          Number(r.unitPrice || 0) ||
          Number(personalDailyWage || 0);
        const wp = calcWorkerPayForRecord(r, wEntry, fallbackBase, Number(matchedOrgM?.overtimeRate || 0));
        const baseWage = wp.baseWage;
        const otPay = wp.otPay + wp.latePay;
        const skillPay = Number(r.skillPoints || 0) * allowancePointUnitPrice + wp.ptPay;
        const drvPay = Number(r.driverAllowance || 0) + Number(r.carFee || 0);
        const otherAllow = Number(r.allowanceTotal || 0) + Number(matchedM?.allowance || matchedOrgM?.allowanceRate || 0);
        const dailyLodgingForCsv =
          csvMemberProfile && csvMemberProfile.housingType !== "dorm"
            ? 0
            : Number(lodgingFeePerDay || 0);
        const deduct =
          dailyLodgingForCsv +
          Number(r.trainFee || 0) +
          Number(r.highwayFee || 0) +
          Number(r.parkingFee || 0);

        sumBasic += baseWage;
        sumOt += otPay;
        sumAllow += skillPay + drvPay + otherAllow;
        sumDeduct += deduct;
      });

      if (workedDates.size > 0) {
        if (csvMemberProfile?.housingType === "company_housing") {
          sumDeduct += Number(csvMemberProfile.companyHousingMonthlyDeduction || 0);
        } else if (personName === "ALL") {
          (orgMembers || []).forEach((om: any) => {
            const pf = parseMemberProfile(om);
            if (pf.housingType === "company_housing" && pf.companyHousingMonthlyDeduction > 0) {
              const worked = monthRecs.some(
                (mr: any) =>
                  mr.workerName === om.name ||
                  (Array.isArray(mr.workersList) && mr.workersList.some((w: any) => w.name === om.name))
              );
              if (worked) sumDeduct += Number(pf.companyHousingMonthlyDeduction || 0);
            }
          });
        }
      }

      const grossPay = sumBasic + sumOt + sumAllow;
      const netPay = grossPay - sumDeduct;
      rows.push([
        ym,
        personName === "ALL" ? "全体" : personName,
        String(workedDates.size),
        String(sumBasic),
        String(sumOt),
        String(sumAllow),
        String(grossPay),
        String(sumDeduct),
        String(netPay),
      ]);
    });

    const csv = "\uFEFF" + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const suffix = singleMonth ? singleMonth : "36months";
    a.download = `給与明細_${personName === "ALL" ? "全体" : personName}_${suffix}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

const [reportFormat, setReportFormat] = useState<
    "slip" | "invoice" | "payout_list" | "pay_statement" | "personal_pay" | "cashbook" | "daily_card" | "ledger" | "org_admin" | "inspection_landscape" | "custom_report" | "ky_single" | "team" | "monthly"
  >("slip");

  useEffect(() => {
    if ((reportFormat as string) === "daily_card") {
      fetchOrgDailyReceipts((orgInfo as any)?.id || "default");
    }
  }, [reportFormat, orgInfo]);
  const [selectedRecordId, setSelectedRecordId] = useState<string>("");
  const [reportMonth, setReportMonth] = useState<string>(getTodayStr().slice(0, 7));
  const [reportSiteForMonthly, setReportSiteForMonthly] = useState<string>("ALL");

  const [editCompanyName, setEditCompanyName] = useState("");
  const [editPostalCode, setEditPostalCode] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editDefaultDriver, setEditDefaultDriver] = useState("");

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  };

  const fetchUserData = async () => {
    const [recRes, tplRes, siteRes, memRes] = await Promise.all([
      fetch("/api/records"),
      fetch("/api/templates"),
      fetch("/api/sites"),
      fetch("/api/members"),
    ]);
    if (recRes.ok) {
      const { records: loadedRecs } = await recRes.json();
      setRecords(loadedRecs);
      if (loadedRecs.length > 0) {
        setSelectedRecordId(loadedRecs[0].id);
      }
    }
    if (tplRes.ok) {
      const { templates: loadedTpls } = await tplRes.json();
      setTemplates(loadedTpls);
    }
    if (siteRes.ok) {
      const { sites: loadedSites } = await siteRes.json();
      setSites(loadedSites);
    }
    if (memRes.ok) {
      const { members: loadedMembers } = await memRes.json();
      setMembers(loadedMembers);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/me");
        if (res.ok) {
          const { user } = await res.json();
          if (user) {
            setCurrentUser(user);
            await fetchUserData();
          }
        }
      } finally {
        setBootLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (currentUser) {
      setWorkerName(currentUser.name);
      setJobType(currentUser.defaultJobType || "土工");
      setDriverName(currentUser.defaultDriver || "");
      setWorkersList([
        {
          name: currentUser.name.replace(/\s+/g, ""),
          jobType: currentUser.defaultJobType || "土工",
          overtimeHours: 0,
        },
      ]);
      setEditCompanyName(currentUser.companyName || "");
      setEditPostalCode(currentUser.postalCode || "");
      setEditAddress(currentUser.address || "");
      setEditDefaultDriver(currentUser.defaultDriver || "");
      setEditManagerPin(currentUser.managerPin || "1234");
      setEditManagerPin(currentUser.managerPin || "1234");
    }
  }, [currentUser]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: authMode,
          email: emailInput,
          password: passwordInput,
          name: nameInput,
          companyName: companyInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "認証に失敗しました");
        return;
      }
      setCurrentUser(data.user);
      await fetchUserData();
      if (authMode === "register") {
        showToast("新規アカウントをDBに作成しました");
      }
    } finally {
      setSubmitting(false);
    }
  };

  
  const isDemoUser = currentUser?.email === "demo@example.com";
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isDemoUser) {
      document.cookie = "ky_demo_mode=1; path=/; SameSite=Lax";
    } else {
      document.cookie = "ky_demo_mode=; path=/; max-age=0; SameSite=Lax";
    }
  }, [isDemoUser]);

  useEffect(() => {
    if (!isDemoUser || typeof window === "undefined") return;
    const handleDemoCleanup = () => {
      try {
        const blob = new Blob([JSON.stringify({ action: "demo_cleanup" })], {
          type: "application/json",
        });
        navigator.sendBeacon("/api/auth", blob);
        sessionStorage.clear();
      } catch {
        // ignore
      }
    };
    window.addEventListener("pagehide", handleDemoCleanup);
    return () => window.removeEventListener("pagehide", handleDemoCleanup);
  }, [isDemoUser]);

  const handleDemoLogin = async () => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "demo" }),
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        await fetchUserData();
        showToast("デモアカウントでDB接続しました");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setCurrentUser(null);
    setRecords([]);
    setTemplates([]);
  };

  const handleSaveProfile = async () => {
    const res = await fetch("/api/me", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyName: editCompanyName,
        postalCode: editPostalCode,
        address: editAddress,
        defaultDriver: editDefaultDriver,
        managerPin: editManagerPin,
      }),
    });
    if (res.ok) {
      const { user } = await res.json();
      setCurrentUser(user);
      showToast("自社情報をVPSのデータベースに保存しました");
    }
  };

  const handleDeleteAccount = async () => {
    


  if (!currentUser) return;
    if (
      !window.confirm(
        `アカウント（${currentUser.email}）と、VPSに保存された全てのKY・検収書データを完全に物理削除しますか？`
      )
    ) {
      return;
    }
    const res = await fetch("/api/auth", { method: "DELETE" });
    if (res.ok) {
      setCurrentUser(null);
      setRecords([]);
      setTemplates([]);
      setEmailInput("");
      setPasswordInput("");
    }
  };

  const handleCopyFromRecord = (rec: KyRecord) => {
    setCustomerName(rec.customerName);
    setSiteName(rec.siteName);
    setJobType(rec.jobType);
    setWorkSummary(rec.workSummary);
    setSafetyGoal("");
    setDetails(
      rec.details.length > 0
        ? [
            Object.fromEntries(
              Object.entries(rec.details[0]).map(([k, v]) => [
                k,
                k === "id" ? `copy-${Date.now()}-0` : typeof v === "string" ? "" : v,
              ])
            ) as (typeof rec.details)[0],
          ]
        : []
    );
    setWorkersList(
      rec.workersList.length > 0
        ? rec.workersList.map((w) => ({ ...w }))
        : [{ name: workerName, jobType: rec.jobType, overtimeHours: 0 }]
    );
    setUnitPrice(rec.unitPrice);
    setOvertimeUnitPrice(rec.overtimeUnitPrice || 0);
    setBillingMode(rec.billingMode || "team");
    setDriverName(rec.driverName);
    setCarFee(rec.carFee);
    setTrainFee(rec.trainFee);
    setHighwayFee(rec.highwayFee);
    setParkingFee(rec.parkingFee);
    setAllowanceTotal(rec.allowanceTotal || 0);
    setGasAmountLiters(rec.gasAmountLiters || 0);
    setGasUnitPrice(rec.gasUnitPrice || 170);
    setMaterialFee(rec.materialFee || 0);
    setLeaseFee(rec.leaseFee || 0);
    setOtherExpense(rec.otherExpense || 0);

    setWorkDate(getTodayStr());
    setTemperature("");
    setChecks({
      procedure: false,
      site: false,
      equipment: false,
      health: false,
      breakfast: false,
    });
    setShowCopyModal(false);
    showToast("前回の現場・作業員・経費をコピーしました（日付・体調・KY内容はリセット済み）");
  };

  const handleApplyTemplate = (tpl: KyTemplate) => {
    if (showTplModalForIdx === null) return;
    const updated = [...details];
    updated[showTplModalForIdx] = {
      ...updated[showTplModalForIdx],
      location: tpl.location,
      workContent: tpl.workContent,
      hazard: tpl.hazard,
      probBefore: tpl.probBefore,
      sevBefore: tpl.sevBefore,
      measure: tpl.measure,
      probAfter: tpl.probAfter,
      sevAfter: tpl.sevAfter,
    };
    setDetails(updated);
    setShowTplModalForIdx(null);
    showToast(`テンプレート「${tpl.title}」を挿入しました`);
  };

  const handleSaveAsTemplate = async (d: DetailItem) => {
    if (!d.hazard || !d.measure) {
      showToast("危険予知と対策を入力してから登録してください");
      return;
    }
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: d.workContent ? d.workContent.slice(0, 18) : d.hazard.slice(0, 18),
        location: d.location,
        workContent: d.workContent,
        hazard: d.hazard,
        probBefore: d.probBefore,
        sevBefore: d.sevBefore,
        measure: d.measure,
        probAfter: d.probAfter,
        sevAfter: d.sevAfter,
      }),
    });
    if (res.ok) {
      const { template } = await res.json();
      setTemplates([template, ...templates]);
      showToast("マイテンプレートをDBに保存しました！");
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    const res = await fetch(`/api/templates?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setTemplates(templates.filter((t) => t.id !== id));
      showToast("テンプレートを削除しました");
    }
  };

  const handleSelectSiteMaster = (siteId: string) => {
    const found = sites.find((s) => s.id === siteId);
    if (!found) return;
    setCustomerName(found.customerName);
    setSiteName(found.siteName);
    if (found.defaultLocation) {
      setDetails((prev) =>
        prev.map((d, idx) => (idx === 0 ? { ...d, location: found.defaultLocation } : d))
      );
    }
    if (found.defaultUnitPrice > 0) setUnitPrice(found.defaultUnitPrice);
    if (found.defaultOtPrice > 0) setOvertimeUnitPrice(found.defaultOtPrice);
    if (found.defaultDriver) setDriverName(found.defaultDriver);
    showToast(`現場「${found.siteName}」を反映しました`);
  };

  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiteName.trim() || !newSiteCustomer.trim()) {
      showToast("現場名と顧客名を入力してください");
      return;
    }
    const res = await fetch("/api/sites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        siteName: newSiteName,
        customerName: newSiteCustomer,
        defaultLocation: newSiteLocation,
        defaultUnitPrice: newSiteUnitPrice,
        defaultOtPrice: newSiteOtPrice,
        defaultDriver: newSiteDriver,
        memo: newSiteMemo,
      }),
    });
    if (res.ok) {
      const { site } = await res.json();
      setSites([site, ...sites]);
      setNewSiteName("");
      setNewSiteCustomer("");
      setNewSiteLocation("");
      setNewSiteUnitPrice(0);
      setNewSiteOtPrice(0);
      setNewSiteDriver("");
      setNewSiteMemo("");
      showToast(`現場「${site.siteName}」を登録しました`);
    }
  };

  const handleDeleteSite = async (siteId: string, name: string) => {
    if (!window.confirm(`完了した現場「${name}」を現場一覧から削除しますか？（過去の記録データは残ります）`)) return;
    const res = await fetch(`/api/sites/${siteId}`, { method: "DELETE" });
    if (res.ok) {
      setSites(sites.filter((s) => s.id !== siteId));
      showToast("現場一覧から削除しました");
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberName.trim()) {
      showToast("メンバー氏名を入力してください");
      return;
    }
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newMemberName,
        jobType: newMemberJobType,
        assignedSite: newMemberSite,
        dailyWage: newMemberWage,
        allowance: newMemberAllowance,
      }),
    });
    if (res.ok) {
      const { member } = await res.json();
      setMembers([...members, member]);
      setNewMemberName("");
      setNewMemberSite("");
      setNewMemberWage(0);
      setNewMemberAllowance(0);
      showToast(`メンバー「${member.name}」を追加しました`);
    }
  };

  const handleUpdateMemberSite = async (memberId: string, assignedSite: string) => {
    const res = await fetch(`/api/members/${memberId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignedSite }),
    });
    if (res.ok) {
      const { member } = await res.json();
      setMembers(members.map((m) => (m.id === memberId ? member : m)));
      showToast("担当現場を更新しました");
    }
  };

  const handleDeleteMember = async (memberId: string, name: string) => {
    if (!window.confirm(`メンバー「${name}」を名簿から削除（異動・退職処理）しますか？`)) return;
    const res = await fetch(`/api/members/${memberId}`, { method: "DELETE" });
    if (res.ok) {
      setMembers(members.filter((m) => m.id !== memberId));
      showToast("名簿から削除しました");
    }
  };

  const handleUnlockManagerMode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSwitchManagerMode) {
      setShowPinModal(false);
      setPinInput("");
      showToast("会社指定の管理者以外は責任者モードに切り替えできません");
      return;
    }
    const correctPin = currentUser?.managerPin || "1234";
    if (pinInput === correctPin) {
      setIsManagerMode(true);
      setShowPinModal(false);
      setPinInput("");
      showToast("責任者モードに切り替えました");
    } else {
      showToast("PIN番号が一致しません");
    }
  };

  function getWeeklyPayRange(baseDateStr: string) {
  const ref = baseDateStr ? new Date(baseDateStr + "T00:00:00") : new Date();
  const day = ref.getDay(); // 0:日, 1:月, 2:火, ..., 6:土
  const diffToMon = day === 0 ? -6 : 1 - day;
  const thisMonday = new Date(ref);
  thisMonday.setDate(ref.getDate() + diffToMon);

  const prevTuesday = new Date(thisMonday);
  prevTuesday.setDate(thisMonday.getDate() - 6);

  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;

  return {
    startStr: fmt(prevTuesday),
    endStr: fmt(thisMonday),
    label: `前週火曜(${fmt(prevTuesday)}) 〜 当週月曜(${fmt(thisMonday)})`,
  };
}

const getSpecialPayCycle = (yearMonth: string) => {
  const [y, m] = yearMonth.split("-").map(Number);
  // 16日以降で最初の月曜日を探す
  let closingDate = new Date(y, m - 1, 16);
  while (closingDate.getDay() !== 1) {
    closingDate.setDate(closingDate.getDate() + 1);
  }
  // 支払日は締め日と同じ週の土曜日（月曜+5日）
  const payDate = new Date(closingDate);
  payDate.setDate(closingDate.getDate() + 5);

  // 前月の締め日翌日を期間開始日とする
  const prevYM = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const [py, pm] = prevYM.split("-").map(Number);
  let prevClosing = new Date(py, pm - 1, 16);
  while (prevClosing.getDay() !== 1) {
    prevClosing.setDate(prevClosing.getDate() + 1);
  }
  const startDate = new Date(prevClosing);
  startDate.setDate(prevClosing.getDate() + 1);

  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;

  return {
    startStr: fmt(startDate),
    endStr: fmt(closingDate),
    payStr: fmt(payDate),
    label: `${m}月度（${fmt(startDate)} 〜 ${fmt(closingDate)}月曜締 / ${fmt(payDate)}土払）`,
  };
};

const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName || !siteName) {
      showToast("顧客名と現場名は必須です");
      return;
    }
    setSubmitting(true);
    try {
      const cleanWorkers = workersList.filter((w) => w.name.trim() !== "");
      const payload = {
        slipNo: generateSlipNo(),
        customerName,
        siteName,
        workDate,
        workerName,
        jobType,
        workSummary,
        temperature: temperature || "未検温",
        checks,
        details,
        safetyGoal,
        workersList:
          cleanWorkers.length > 0
            ? cleanWorkers
            : [{ name: workerName.replace(/\s+/g, ""), jobType, overtimeHours: 0 }],
        unitPrice,
        overtimeUnitPrice,
        billingMode,
        driverName,
        carFee,
        trainFee,
        highwayFee,
        parkingFee,
        allowanceTotal,
        gasAmountLiters,
        gasUnitPrice,
        materialFee,
        leaseFee,
        otherExpense,
      };
      const res = await fetch(editingRecordId ? `/api/records/${editingRecordId}` : "/api/records", {
        method: editingRecordId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const { record } = await res.json();
        setRecords([record, ...records]);
        setSelectedRecordId(record.id);
        setSelectedIndividualIdx(0);
        setActiveTab("report");
        setReportFormat("slip");
        showToast("VPSデータベースに保存しました！");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecord = async (recId: string) => {
    if (!window.confirm("このKY・作業検収書の記録を削除しますか？（元に戻せません）")) return;
    const res = await fetch(`/api/records/${recId}`, { method: "DELETE" });
    if (res.ok) {
      const next = records.filter((r) => r.id !== recId);
      setRecords(next);
      if (selectedRecordId === recId) {
        setSelectedRecordId(next[0]?.id || "");
      }
      showToast("記録を削除しました");
    }
  };

  const handleExportCsv = (targetList: KyRecord[]) => {
    if (targetList.length === 0) {
      showToast("出力するデータがありません");
      return;
    }
    const headers = [
      "対象年月",
      "作業日",
      "伝票番号",
      "顧客名",
      "現場名",
      "請求区分",
      "人工数",
      "作業員・稼働内訳",
      "基本単価",
      "基本人工代(夜勤反映)",
      "合計残業(h)",
      "残業単価",
      "残業代",
      "合計深夜(h)",
      "深夜加算代",
      "手当ポイント(pt)",
      "手当計(pt加算込)",
      "車代/ガソリン",
      "電車代",
      "高速代",
      "駐車場代",
      "材料代",
      "リース代",
      "その他諸経費",
      "交通・諸経費計",
      "請求小計",
      "運転者名",
      "受領サイン",
    ];

    let sumQty = 0;
    let sumBase = 0;
    let sumOtHrs = 0;
    let sumOtAmt = 0;
    let sumLateHrs = 0;
    let sumLateAmt = 0;
    let sumPts = 0;
    let sumAllowance = 0;
    let sumCar = 0;
    let sumTrain = 0;
    let sumHighway = 0;
    let sumParking = 0;
    let sumMaterial = 0;
    let sumLease = 0;
    let sumOther = 0;
    let sumExp = 0;
    let sumTotal = 0;

    const rows: string[][] = targetList.map((r) => {
      const bc = calcRecordBilling(r);
      const qty = bc.qty;
      const baseAmt = bc.baseAmt;
      const totalOt = bc.totalOt;
      const otAmt = bc.otAmt;
      const totalLateHrs = bc.totalLateHrs;
      const lateAmt = bc.lateAmt;
      const totalPts = bc.totalPts;
      const allowance = Number(r.allowanceTotal || 0) + bc.ptAmt;
      const car = Number(r.carFee || 0);
      const train = Number(r.trainFee || 0);
      const highway = Number(r.highwayFee || 0);
      const parking = Number(r.parkingFee || 0);
      const material = Number(r.materialFee || 0);
      const lease = Number(r.leaseFee || 0);
      const other = Number(r.otherExpense || 0);
      const expAmt = allowance + car + train + highway + parking + material + lease + other;
      const subtotal = baseAmt + otAmt + lateAmt + expAmt;

      sumQty += qty;
      sumBase += baseAmt;
      sumOtHrs += totalOt;
      sumOtAmt += otAmt;
      sumLateHrs += totalLateHrs;
      sumLateAmt += lateAmt;
      sumPts += totalPts;
      sumAllowance += allowance;
      sumCar += car;
      sumTrain += train;
      sumHighway += highway;
      sumParking += parking;
      sumMaterial += material;
      sumLease += lease;
      sumOther += other;
      sumExp += expAmt;
      sumTotal += subtotal;

      const workersStr = r.workersList
        .map((w) => `${w.name}(${w.jobType}${w.isNightShift ? "/夜勤" : ""}${w.overtimeHours ? `/残${w.overtimeHours}h` : ""}${w.lateNightHours ? `/深${w.lateNightHours}h` : ""}${w.allowancePoints ? `/手${w.allowancePoints}pt` : ""})`)
        .join(" / ");

      return [
        r.workDate.slice(0, 7),
        r.workDate,
        r.slipNo,
        r.customerName,
        r.siteName,
        r.billingMode === "individual" ? "個別請求" : "班別請求",
        String(qty),
        workersStr,
        String(r.unitPrice || 0),
        String(baseAmt),
        String(totalOt),
        String(r.overtimeUnitPrice || 0),
        String(otAmt),
        String(totalLateHrs),
        String(lateAmt),
        String(totalPts),
        String(allowance),
        String(car),
        String(train),
        String(highway),
        String(parking),
        String(material),
        String(lease),
        String(other),
        String(expAmt),
        String(subtotal),
        r.driverName || "",
        r.signatureDataUrl ? "受領済" : "未受領",
      ];
    });

    const totalRow = [
      "合計",
      "",
      "",
      "",
      "",
      "",
      String(sumQty),
      "",
      "",
      String(sumBase),
      String(sumOtHrs),
      "",
      String(sumOtAmt),
      String(sumLateHrs),
      String(sumLateAmt),
      String(sumPts),
      String(sumAllowance),
      String(sumCar),
      String(sumTrain),
      String(sumHighway),
      String(sumParking),
      String(sumMaterial),
      String(sumLease),
      String(sumOther),
      String(sumExp),
      String(sumTotal),
      "",
      "",
    ];

    const csvContent =
      "\uFEFF" +
      [headers, ...rows, totalRow]
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `請求集計_内訳_${getTodayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("集計・内訳入りのCSVをダウンロードしました");
  };

  const handleSaveSignature = async (recId: string, dataUrl: string) => {
    const res = await fetch(`/api/records/${recId}/signature`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signatureDataUrl: dataUrl }),
    });
    if (res.ok) {
      const { record } = await res.json();
      setRecords(records.map((r) => (r.id === recId ? record : r)));
      showToast("受領サインをVPSデータベースに保存しました！");
    }
  };

  const handleClearSignature = async (recId: string) => {
    const res = await fetch(`/api/records/${recId}/signature`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ signatureDataUrl: null }),
    });
    if (res.ok) {
      const { record } = await res.json();
      setRecords(records.map((r) => (r.id === recId ? record : r)));
    }
  };

  // 権限ロール判定（OrgMember / 組織オーナー基準）
  const matchedOrgMember = orgMembers.find(
    (m) =>
      (currentUser?.email && m.loginId?.toLowerCase() === currentUser.email.toLowerCase()) ||
      (currentUser?.name && m.name === currentUser.name)
  );
  const isOrgOwner = Boolean(
    orgInfo?.ownerUserId && currentUser?.id && orgInfo.ownerUserId === currentUser.id
  );
  const currentOrgRole = isOrgOwner
    ? "master_admin"
    : matchedOrgMember?.role ||
      (!orgInfo && currentUser && (currentUser as any).role !== "worker" ? "master_admin" : "worker");

  const ROLE_BADGE_MAP: Record<string, string> = {
    master_admin: "管理者",
    sub_admin: "副管理者",
    sales: "営業担当",
    foreman: "職長",
    sub_leader: "サブリーダー",
    worker: "作業員",
    guest_helper: "応援",
    report_only: "帳票単体",
  };
  const currentRoleLabel = ROLE_BADGE_MAP[currentOrgRole] || currentOrgRole;
  const isStrictAdmin = currentOrgRole === "master_admin";
  const canAccessAdmin = currentOrgRole === "master_admin" || currentOrgRole === "sub_admin";
  const canSwitchManagerMode = canAccessAdmin;

  useEffect(() => {
    if (!currentUser) return;
    if (!canSwitchManagerMode) {
      if (isManagerMode) setIsManagerMode(false);
      if (showPinModal) setShowPinModal(false);
      if (["invoice", "payout_list", "pay_statement", "ledger", "org_admin"].includes(reportFormat)) {
        setReportFormat("slip");
      }
    } else {
      // 会社指定の管理者でログインした場合は標準で管理者モードを有効化（手動で作業員モードへ切替も可能）
      const savedMode = typeof window !== "undefined" ? localStorage.getItem("ky_nippo_manager_mode") : null;
      if (savedMode !== "0") {
        setIsManagerMode(true);
      }
    }
  }, [currentUser?.id, orgInfo?.id, currentOrgRole, canSwitchManagerMode]);
  const userIdsForPolicy = [currentUser?.email || "", currentUser?.name || "", matchedOrgMember?.loginId || ""];
  const canAccessRoles = canUserAccessFeature(visibilityPolicy, "roles", currentOrgRole, userIdsForPolicy);
  const canAccessUnitPrices = canUserAccessFeature(visibilityPolicy, "unitPrices", currentOrgRole, userIdsForPolicy);
  const canAccessLedger = canUserAccessFeature(visibilityPolicy, "ledger", currentOrgRole, userIdsForPolicy);
  const canAccessBilling = canUserAccessFeature(visibilityPolicy, "billing", currentOrgRole, userIdsForPolicy);
  const canAccessBoard = canUserAccessFeature(visibilityPolicy, "board", currentOrgRole, userIdsForPolicy);
  const isReportOnlyRole = currentOrgRole === "report_only";

  useEffect(() => {
    if (isReportOnlyRole) {
      setActiveTab("report");
      setReportFormat("custom_report");
    }
  }, [isReportOnlyRole]);

  if (bootLoading) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
      </div>
    );
  }

  // --- ログイン・新規登録画面 ---
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">

          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-center space-y-1.5">
            <div className="text-xs font-extrabold text-emerald-900">
              🏢 法人・自営業者（営業所・複数名管理）の方はこちら
            </div>
            <a
              href="/register"
              className="block w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-extrabold rounded-xl shadow-sm"
            >
              ➕ 法人・自営業者／個人の新規登録はこちら
            </a>
          </div>

          <div className="bg-emerald-600 text-white p-6 text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/20 mb-3">
              <ClipboardCheck className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold tracking-wide">KY活動記録 ＆ 作業検収書</h1>
            <p className="text-emerald-100 text-xs mt-1">
              VPS SQLite直結（アカウント別データ完全分離）
            </p>
          </div>

          <div className="p-6">
            <button
              type="button"
              disabled={submitting}
              onClick={handleDemoLogin}
              className="w-full mb-5 py-3 px-4 bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-500 text-emerald-800 font-bold rounded-xl flex items-center justify-center gap-2 transition"
            >
              <Sparkles className="w-5 h-5 text-emerald-600" />
              デモアカウントで体験する
            </button>

            <div className="flex border-b border-slate-200 mb-5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                className={`flex-1 pb-2.5 text-sm font-bold border-b-2 transition ${
                  authMode === "login"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-400"
                }`}
              >
                ログイン
              </button>
                  <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
                className={`flex-1 pb-2.5 text-sm font-bold border-b-2 transition ${
                  authMode === "register"
                    ? "border-emerald-600 text-emerald-700"
                    : "border-transparent text-slate-400"
                }`}
              >
                新規登録
              </button>
            </div>

            <form onSubmit={handleAuth} className="space-y-4">
              {authMode === "register" && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      作業員氏名（あなたのお名前）
                    </label>
                    <input
                      type="text"
                      placeholder="例：山田 太郎"
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      自社名（検収書の右上に出ます）
                    </label>
                    <input
                      type="text"
                      placeholder="例：株式会社 サンプル工業"
                      value={companyInput}
                      onChange={(e) => setCompanyInput(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  メールアドレス
                </label>
                <input
                  type="email"
                  required
                  placeholder="example@mail.com"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  パスワード
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              {authError && (
                <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg font-medium">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-sm transition disabled:opacity-50"
              >
                {submitting
                  ? "処理中..."
                  : authMode === "login"
                  ? "ログインする"
                  : "新規登録して始める"}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const uniqueCustomers = Array.from(new Set(records.map((r) => r.customerName)));
  const uniqueSites = Array.from(new Set(records.map((r) => r.siteName)));
  const uniqueMonths = Array.from(new Set(records.map((r) => r.workDate.slice(0, 7))));

  const filteredRecords = records.filter((r) => {
    if (filterSite !== "ALL" && r.siteName !== filterSite) return false;
    if (filterMonth !== "ALL" && !r.workDate.startsWith(filterMonth)) return false;
    return true;
  });

  const targetRecord = records.find((r) => r.id === selectedRecordId) || records[0];

  const teamRecords = targetRecord
    ? records.filter(
        (r) =>
          r.workDate === targetRecord.workDate &&
          r.customerName === targetRecord.customerName &&
          r.siteName === targetRecord.siteName
      )
    : [];

  const monthlyRecords = records.filter((r) => {
    if (!r.workDate.startsWith(reportMonth)) return false;
    if (reportSiteForMonthly !== "ALL" && r.siteName !== reportSiteForMonthly) return false;
    return true;
  });

  const reiwa = targetRecord
    ? formatReiwaDate(targetRecord.workDate)
    : { rYear: "", month: "", day: "" };
  const workerSlots: (WorkerEntry | null)[] = Array.from({ length: 8 }, (_, idx) => {
    if (!targetRecord) return null;
    return targetRecord.workersList[idx] || null;
  });

  const isIndividualMode = targetRecord?.billingMode === "individual";
  const activeWorker =
    isIndividualMode && targetRecord
      ? targetRecord.workersList[selectedIndividualIdx] ||
        targetRecord.workersList[0] || {
          name: targetRecord.workerName,
          jobType: targetRecord.jobType,
          overtimeHours: 0,
        }
      : null;

  const totalQuantity = targetRecord
    ? isIndividualMode
      ? 1
      : Math.max(targetRecord.workersList.length, 1)
    : 1;

  const totalOvertimeHours = targetRecord
    ? isIndividualMode
      ? Number(activeWorker?.overtimeHours || 0)
      : targetRecord.workersList.reduce((sum, w) => sum + Number(w.overtimeHours || 0), 0)
    : 0;

  return (
    <div className="min-h-screen bg-slate-100 pb-24 font-sans text-slate-800">
      <style>{`
        @media print {
          body { background: white !important; }
          .no-print { display: none !important; }
          .print-sheet {
            box-shadow: none !important;
            border: none !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
          }
        }
      `}</style>

      {toastMsg && (
        <div className="no-print fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 whitespace-nowrap">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {toastMsg}
        </div>
      )}

      <header className="no-print sticky top-0 z-30 bg-emerald-600 text-white px-4 py-3 shadow-sm flex items-center justify-between">
        <div>
          <h1 className="text-base font-bold leading-tight">KY活動記録 ＆ 作業検収書</h1>
          <p className="text-[11px] text-emerald-100">
            {currentUser.companyName} / {currentUser.name} <span className="ml-1 px-1.5 py-0.5 rounded bg-emerald-700 text-[10px] font-bold">{currentRoleLabel}</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {canSwitchManagerMode && (
            isManagerMode ? (
              <button
                type="button"
                onClick={() => {
                  setIsManagerMode(false);
                  try { localStorage.setItem("ky_nippo_manager_mode", "0"); } catch {}
                  if (["invoice", "payout_list", "pay_statement", "ledger", "org_admin"].includes(reportFormat)) {
                    setReportFormat("slip");
                  }
                  showToast("作業員入力モード（請求単価非表示）に切り替えました");
                }}
                className="text-[11px] bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold px-2.5 py-1.5 rounded-lg"
              >
                作業員モードへ
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                className="text-[11px] bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold px-2.5 py-1.5 rounded-lg"
              >
                🔒 責任者モードへ戻る
              </button>
            )
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="text-xs bg-emerald-700 hover:bg-emerald-800 px-2.5 py-1.5 rounded-lg flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" /> ログアウト
          </button>
        </div>
      </header>

      {needsMonthlyBackup && currentUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border-2 border-amber-400 space-y-3">
            <div className="inline-flex items-center gap-1.5 bg-amber-100 text-amber-900 text-xs font-bold px-2.5 py-1 rounded-full">
              ⚠️ 月1回の必須バックアップ
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {backupTargetMonth}分のデータを端末に保存してください
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              データ保全ルール（全体3年・KY4年保存）に基づき、月に1回バックアップファイルを端末へダウンロードしてから先へ進む仕組みになっています。
            </p>
            <button
              type="button"
              onClick={handleDownloadMonthlyBackup}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-md"
            >
              📥 {backupTargetMonth}分をダウンロードして進む
            </button>
          </div>
        </div>
      )}

      <main className={`${activeTab === "report" ? "max-w-[1680px]" : "max-w-3xl"} mx-auto p-3 sm:p-5 transition-all`}>
        {editingRecordId && (
          <div className="no-print mb-3 bg-amber-50 border-2 border-amber-400 rounded-xl p-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-900">
              ✏️ 日報・KYを編集中（保存すると上書き更新されます）
            </span>
            <button
              type="button"
              onClick={handleCancelEditRecord}
              className="px-2.5 py-1 bg-white border border-amber-400 text-amber-900 text-[11px] font-bold rounded-lg"
            >
              キャンセル
            </button>
          </div>
        )}
        {/* ================= 1. KY・日報入力タブ ================= */}
        {activeTab === "input" && (
          <form onSubmit={handleSaveRecord} className="space-y-4">
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-emerald-900">朝の入力を10秒で完了</p>
                <p className="text-[11px] text-emerald-700">同じ現場なら前回データを複製できます</p>
              </div>
              <button
                type="button"
                disabled={records.length === 0}
                onClick={() => setShowCopyModal(true)}
                className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold px-3 py-2 rounded-lg flex items-center gap-1.5 shadow-sm"
              >
                <Copy className="w-3.5 h-3.5" /> 前回コピー
              </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="bg-slate-50 px-3.5 py-2 border-b border-slate-200 font-bold text-xs text-slate-700">
                1. 基本情報（顧客・現場・体調）
              </div>
              <div className="p-3.5 space-y-3">
                {sites.length > 0 && (
                  <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      登録済み現場から選択（顧客・場所・単価を自動反映）
                    </label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) handleSelectSiteMaster(e.target.value);
                      }}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium"
                    >
                      <option value="">-- 現場を選択して入力欄に反映 --</option>
                      {sites.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.siteName}（{s.customerName}）
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-emerald-700 mb-1">
                    顧客名（得意先） *
                  </label>
                  <input
                    type="text"
                    list="customer-list"
                    required
                    placeholder="例：東都プラント工業（株）"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:border-emerald-500 focus:outline-none"
                  />
                  <datalist id="customer-list">
                    {uniqueCustomers.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-bold text-emerald-700 mb-1">
                    現場名 *
                  </label>
                  <input
                    type="text"
                    list="site-list"
                    required
                    placeholder="例：第一環境クリーンセンター"
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:border-emerald-500 focus:outline-none"
                  />
                  <datalist id="site-list">
                    {uniqueSites.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">作業日</label>
                    <input
                      type="date"
                      value={workDate}
                      onChange={(e) => setWorkDate(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">体温 (℃)</label>
                    <select
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="">-- 未検温 --</option>
                      {[
                        "35.8",
                        "35.9",
                        "36.0",
                        "36.1",
                        "36.2",
                        "36.3",
                        "36.4",
                        "36.5",
                        "36.6",
                        "36.7",
                        "36.8",
                        "37.0",
                      ].map((t) => (
                        <option key={t} value={t}>
                          {t} ℃
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">作業員名</label>
                    <input
                      type="text"
                      value={workerName}
                      onChange={(e) => setWorkerName(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">職種</label>
                    <input
                      type="text"
                      value={jobType}
                      onChange={(e) => setJobType(e.target.value)}
                      placeholder="例：土工・解体工"
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    本日の作業内容（概要）
                  </label>
                  <input
                    type="text"
                    placeholder="例：ボイラー周辺 機器解体・搬出補助"
                    value={workSummary}
                    onChange={(e) => setWorkSummary(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>

                <div className="pt-1">
                  <span className="block text-xs font-bold text-slate-600 mb-1.5">
                    始業前健康・確認チェック
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { key: "procedure", label: "手順確認" },
                      { key: "site", label: "現場確認" },
                      { key: "equipment", label: "設備確認" },
                      { key: "health", label: "体調良" },
                      { key: "breakfast", label: "朝食" },
                    ].map((item) => {
                      const k = item.key as keyof typeof checks;
                      return (
                        <label
                          key={item.key}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold cursor-pointer select-none ${
                            checks[k]
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 text-slate-600 border-slate-300"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checks[k]}
                            onChange={(e) => setChecks({ ...checks, [k]: e.target.checked })}
                            className="hidden"
                          />
                          {item.label}
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* 危険予知明細リスト */}
            <div className="space-y-3">
              {details.map((d, idx) => {
                const scoreBefore = d.probBefore * d.sevBefore;
                const prioBefore = calcPriority(scoreBefore);
                const scoreAfter = d.probAfter * d.sevAfter;
                const prioAfter = calcPriority(scoreAfter);

                return (
                  <div
                    key={d.id}
                    className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden"
                  >
                    <div className="bg-emerald-600 text-white px-3.5 py-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold">明細_{idx + 1}</span>
                        <label className="inline-flex items-center gap-1 text-xs bg-emerald-700 px-2 py-0.5 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={d.isFocus}
                            onChange={(e) => {
                              const next = [...details];
                              next[idx].isFocus = e.target.checked;
                              setDetails(next);
                            }}
                          />
                          重点
                        </label>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={templates.length === 0}
                          onClick={() => setShowTplModalForIdx(idx)}
                          className="text-[11px] bg-white text-emerald-800 font-bold px-2 py-1 rounded flex items-center gap-1 disabled:opacity-50"
                        >
                          <FileText className="w-3 h-3" /> テンプレ挿入
                        </button>
                  <button
                          type="button"
                          onClick={() => handleSaveAsTemplate(d)}
                          className="text-[11px] bg-amber-400 text-slate-900 font-bold px-2 py-1 rounded flex items-center gap-0.5"
                        >
                          <Star className="w-3 h-3" /> 保存
                        </button>
                        {details.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setDetails(details.filter((_, i) => i !== idx))}
                            className="p-1 text-emerald-100 hover:text-white"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="p-3.5 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                            シフト
                          </label>
                          <select
                            value={d.shift}
                            onChange={(e) => {
                              const next = [...details];
                              next[idx].shift = e.target.value;
                              setDetails(next);
                            }}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                          >
                            <option value="終日">終日</option>
                            <option value="午前">午前</option>
                            <option value="午後">午後</option>
                            <option value="夜間">夜間</option>
                            <option value="日勤＋夜勤">日勤＋夜勤（両方）</option>
                          </select>
                        </div>
                        <div className="col-span-2">
                          <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                            作業場所 / 対象物 / 変化点
                          </label>
                          <input
                            type="text"
                            placeholder="例：第一ボイラー室・架台周辺"
                            value={d.location}
                            onChange={(e) => {
                              const next = [...details];
                              next[idx].location = e.target.value;
                              setDetails(next);
                            }}
                            className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-emerald-700 mb-1">
                          作業内容
                        </label>
                        <input
                          type="text"
                          placeholder="例：手作業（手元・手運び・解体）中の手元作業時"
                          value={d.workContent}
                          onChange={(e) => {
                            const next = [...details];
                            next[idx].workContent = e.target.value;
                            setDetails(next);
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                        />
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-700">危険予知</span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded border ${prioBefore.color}`}
                          >
                            評価: {scoreBefore} / 優先: {prioBefore.label}
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          placeholder="どんな危険が潜んでいるか"
                          value={d.hazard}
                          onChange={(e) => {
                            const next = [...details];
                            next[idx].hazard = e.target.value;
                            setDetails(next);
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="bg-emerald-600 text-white text-[11px] font-bold px-2 py-1 rounded">
                              可能性
                            </span>
                            <select
                              value={d.probBefore}
                              onChange={(e) => {
                                const next = [...details];
                                next[idx].probBefore = Number(e.target.value);
                                setDetails(next);
                              }}
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                            >
                              {[1, 2, 3, 4].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="bg-emerald-600 text-white text-[11px] font-bold px-2 py-1 rounded">
                              重大性
                            </span>
                            <select
                              value={d.sevBefore}
                              onChange={(e) => {
                                const next = [...details];
                                next[idx].sevBefore = Number(e.target.value);
                                setDetails(next);
                              }}
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                            >
                              {[1, 2, 3, 4].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-emerald-700">対策</span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded border ${prioAfter.color}`}
                          >
                            評価: {scoreAfter} / 優先: {prioAfter.label}
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          placeholder="具体的な安全対策"
                          value={d.measure}
                          onChange={(e) => {
                            const next = [...details];
                            next[idx].measure = e.target.value;
                            setDetails(next);
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="bg-emerald-600 text-white text-[11px] font-bold px-2 py-1 rounded">
                              可能性
                            </span>
                            <select
                              value={d.probAfter}
                              onChange={(e) => {
                                const next = [...details];
                                next[idx].probAfter = Number(e.target.value);
                                setDetails(next);
                              }}
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                            >
                              {[1, 2, 3, 4].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="bg-emerald-600 text-white text-[11px] font-bold px-2 py-1 rounded">
                              重大性
                            </span>
                            <select
                              value={d.sevAfter}
                              onChange={(e) => {
                                const next = [...details];
                                next[idx].sevAfter = Number(e.target.value);
                                setDetails(next);
                              }}
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                            >
                              {[1, 2, 3, 4].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setDetails([
                    ...details,
                    {
                      id: `d-${Date.now()}`,
                      shift: "終日",
                      location: "",
                      workContent: "",
                      hazard: "",
                      probBefore: 3,
                      sevBefore: 1,
                      measure: "",
                      probAfter: 1,
                      sevAfter: 1,
                      isFocus: false,
                    },
                  ])
                }
                className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-400 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> 作業明細追加
              </button>
            </div>

            {/* 作業時間・請求単価・交通費オプション */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSlipOptions(!showSlipOptions)}
                className="w-full bg-slate-50 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-700"
              >
                <span className="flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  3. 作業時間・請求単価・交通費（検収書は時間のみ／請求書で金額計算）
                </span>
                <span className="text-emerald-600">{showSlipOptions ? "▲ 閉じる" : "▼ 開く"}</span>
              </button>

              {showSlipOptions && (
                <div className="p-3.5 space-y-3 border-t border-slate-200">
                  <div className="bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900">請求・残業集計方式</span>
                      <div className="flex rounded-lg overflow-hidden border border-emerald-600 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setBillingMode("team")}
                          className={`px-2.5 py-1 ${
                            billingMode === "team"
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-emerald-700"
                          }`}
                        >
                          班別請求（一括）
                        </button>
                  <button
                          type="button"
                          onClick={() => setBillingMode("individual")}
                          className={`px-2.5 py-1 ${
                            billingMode === "individual"
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-emerald-700"
                          }`}
                        >
                          個別請求（個人別）
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-600 font-bold shrink-0">全員一括残業:</span>
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        value={batchOvertimeHours || ""}
                        placeholder="例: 2"
                        onChange={(e) => setBatchOvertimeHours(Number(e.target.value))}
                        className="w-20 px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                      />
                      <span className="text-slate-500">時間</span>
                      <button
                        type="button"
                        onClick={() => {
                          setWorkersList(
                            workersList.map((w) => ({ ...w, overtimeHours: batchOvertimeHours }))
                          );
                          showToast(`全員の残業を ${batchOvertimeHours}h にセットしました`);
                        }}
                        className="ml-auto bg-emerald-600 text-white font-bold px-2.5 py-1 rounded text-[11px]"
                      >
                        全員に反映
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-600">
                        作業員名簿 ＆ 個人別残業時間(h)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setWorkersList([
                            ...workersList,
                            { name: "", jobType: jobType || "土工", overtimeHours: 0 },
                          ])
                        }
                        className="text-[11px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300"
                      >
                        ＋ 作業員追加
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {workersList.map((w, i) => (
                        <div
                          key={i}
                          className="space-y-1 bg-slate-50 p-2 rounded border border-slate-200"
                        >
                          <div className="flex gap-1.5 items-center">
                            <input
                              type="text"
                              placeholder="氏名（例：山田太郎）"
                              value={w.name}
                              onChange={(e) => {
                                const next = [...workersList];
                                next[i].name = e.target.value;
                                setWorkersList(next);
                              }}
                              className="flex-1 px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                            />
                            <input
                              type="text"
                              placeholder="職種"
                              value={w.jobType}
                              onChange={(e) => {
                                const next = [...workersList];
                                next[i].jobType = e.target.value;
                                setWorkersList(next);
                              }}
                              className="w-16 px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                            />
                            <div className="flex items-center gap-1 shrink-0">
                              <span className="text-[10px] font-bold text-amber-700">残業</span>
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                placeholder="0"
                                value={w.overtimeHours || ""}
                                onChange={(e) => {
                                  const next = [...workersList];
                                  next[i].overtimeHours = Number(e.target.value);
                                  setWorkersList(next);
                                }}
                                className="w-14 px-1.5 py-1 border border-amber-400 rounded text-xs bg-white text-right font-mono"
                              />
                              <span className="text-[10px] text-slate-500">h</span>
                            </div>
                            {workersList.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setWorkersList(workersList.filter((_, idx) => idx !== i))
                                }
                                className="px-1 text-slate-400 hover:text-red-500"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          {billingMode === "individual" && (
                            <div className="flex items-center justify-end gap-1.5 text-[11px]">
                              <span className="text-slate-500">
                                個人別基本単価(請求書用/空欄で共通単価):
                              </span>
                              <input
                                type="number"
                                placeholder={String(unitPrice || 0)}
                                value={w.customUnitPrice ?? ""}
                                onChange={(e) => {
                                  const next = [...workersList];
                                  next[i].customUnitPrice =
                                    e.target.value === "" ? undefined : Number(e.target.value);
                                  setWorkersList(next);
                                }}
                                className="w-24 px-2 py-0.5 border border-slate-300 rounded bg-white text-right font-mono"
                              />
                              <span className="text-slate-500">円</span>
                            </div>
                          )}
                          {/* 深夜時間(0.25h刻み)・夜勤区分・手当ポイント数 */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-200/80 text-[11px]">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-indigo-700">深夜</span>
                              <input
                                type="number"
                                step="0.25"
                                min="0"
                                placeholder="0"
                                value={w.lateNightHours || ""}
                                onChange={(e) => {
                                  const next = [...workersList];
                                  next[i].lateNightHours = Number(e.target.value);
                                  setWorkersList(next);
                                }}
                                className="w-14 px-1.5 py-0.5 border border-indigo-300 rounded text-xs bg-white text-right font-mono"
                              />
                              <span className="text-[10px] text-slate-500">h</span>
                            </div>
                            <label className="flex items-center gap-1 cursor-pointer select-none px-1.5 py-0.5 rounded bg-white border border-slate-300">
                              <input
                                type="checkbox"
                                checked={Boolean(w.isNightShift)}
                                onChange={(e) => {
                                  const next = [...workersList];
                                  next[i].isNightShift = e.target.checked;
                                  setWorkersList(next);
                                }}
                                className="w-3.5 h-3.5 accent-indigo-700"
                              />
                              <span className="text-[10px] font-bold text-slate-700">夜勤</span>
                            </label>
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-emerald-700">手当</span>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                placeholder="0"
                                value={w.allowancePoints || ""}
                                onChange={(e) => {
                                  const next = [...workersList];
                                  next[i].allowancePoints = Number(e.target.value);
                                  setWorkersList(next);
                                }}
                                className="w-14 px-1.5 py-0.5 border border-emerald-300 rounded text-xs bg-white text-right font-mono"
                              />
                              <span className="text-[10px] text-slate-500">pt</span>
                            </div>
                          </div>

                          {/* 管理者・単価権限のみ：個人別の請求単価 ＆ 支払単価オーバーライド */}
                          {isManagerMode && canAccessUnitPrices && (
                            <details className="pt-1 border-t border-slate-200/80">
                              <summary className="cursor-pointer text-[10px] font-bold text-blue-700 select-none hover:underline">
                                💴 個人別の請求単価・支払単価を設定（任意・空欄は共通/既定値）
                              </summary>
                              <div className="mt-1.5 p-2 rounded bg-white border border-blue-200 space-y-2 text-[10px]">
                                {/* 相手現場への請求単価 */}
                                <div className="space-y-1">
                                  <div className="font-extrabold text-blue-900">
                                    ■ 相手現場への請求単価（円）
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                                    <label className="block">
                                      <span className="text-slate-500">基本単価</span>
                                      <input
                                        type="number"
                                        placeholder={String(unitPrice || 0)}
                                        value={w.customUnitPrice ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].customUnitPrice =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-slate-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">残業/h</span>
                                      <input
                                        type="number"
                                        placeholder="共通"
                                        value={w.customOvertimePrice ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].customOvertimePrice =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-slate-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">深夜加算/h</span>
                                      <input
                                        type="number"
                                        placeholder="0"
                                        value={w.customLateNightPrice ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].customLateNightPrice =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-slate-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">夜勤単価</span>
                                      <input
                                        type="number"
                                        placeholder="共通"
                                        value={w.customNightShiftPrice ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].customNightShiftPrice =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-slate-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">手当/pt</span>
                                      <input
                                        type="number"
                                        placeholder="0"
                                        value={w.customAllowancePrice ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].customAllowancePrice =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-slate-300 rounded text-right font-mono"
                                      />
                                    </label>
                                  </div>
                                </div>

                                {/* 作業員への支払単価 */}
                                <div className="space-y-1 pt-1 border-t border-slate-200">
                                  <div className="flex items-center justify-between">
                                    <span className="font-extrabold text-emerald-900">
                                      ■ 作業員への支払単価（円）
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const matched = orgMembers.find(
                                          (m) =>
                                            m.name.replace(/\s+/g, "") ===
                                            (w.name || "").replace(/\s+/g, "")
                                        );
                                        if (!matched) {
                                          showToast("一致するメンバーが組織名簿に見つかりません");
                                          return;
                                        }
                                        const next = [...workersList];
                                        next[i].payDailyWage = matched.dailyWage ?? next[i].payDailyWage;
                                        next[i].payOvertimeRate = matched.overtimeRate ?? next[i].payOvertimeRate;
                                        next[i].payAllowanceUnit = matched.allowanceRate ?? next[i].payAllowanceUnit;
                                        setWorkersList(next);
                                        showToast(`${matched.name} の登録単価を反映しました`);
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200"
                                    >
                                      名簿単価を反映
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                                    <label className="block">
                                      <span className="text-slate-500">個人日当</span>
                                      <input
                                        type="number"
                                        placeholder="既定"
                                        value={w.payDailyWage ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].payDailyWage =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-emerald-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">残業/h</span>
                                      <input
                                        type="number"
                                        placeholder="既定"
                                        value={w.payOvertimeRate ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].payOvertimeRate =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-emerald-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">深夜加算/h</span>
                                      <input
                                        type="number"
                                        placeholder="0"
                                        value={w.payLateNightRate ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].payLateNightRate =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-emerald-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">夜勤単価</span>
                                      <input
                                        type="number"
                                        placeholder="既定"
                                        value={w.payNightShiftRate ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].payNightShiftRate =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-emerald-300 rounded text-right font-mono"
                                      />
                                    </label>
                                    <label className="block">
                                      <span className="text-slate-500">手当/pt</span>
                                      <input
                                        type="number"
                                        placeholder="既定"
                                        value={w.payAllowanceUnit ?? ""}
                                        onChange={(e) => {
                                          const next = [...workersList];
                                          next[i].payAllowanceUnit =
                                            e.target.value === "" ? undefined : Number(e.target.value);
                                          setWorkersList(next);
                                        }}
                                        className="w-full px-1.5 py-0.5 border border-emerald-300 rounded text-right font-mono"
                                      />
                                    </label>
                                  </div>
                                </div>
                              </div>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        日勤基本単価
                      </label>
                      <input
                        type="number"
                        value={unitPrice || ""}
                        placeholder="0"
                        onChange={(e) => setUnitPrice(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-indigo-800 mb-1">
                        夜勤単価
                      </label>
                      <input
                        type="number"
                        value={nightShiftPrice || ""}
                        placeholder="0"
                        onChange={(e) => setNightShiftPrice(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-indigo-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-amber-800 mb-1">
                        残業単価（円/1h）
                      </label>
                      <input
                        type="number"
                        value={overtimeUnitPrice || ""}
                        placeholder="0"
                        onChange={(e) => setOvertimeUnitPrice(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-amber-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-indigo-700 mb-1">
                        深夜加算（円/1h）
                      </label>
                      <input
                        type="number"
                        value={lateNightUnitPrice || ""}
                        placeholder="0"
                        onChange={(e) => setLateNightUnitPrice(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-indigo-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        運転者名
                      </label>
                      <input
                        type="text"
                        placeholder="1234 山田"
                        value={driverName}
                        onChange={(e) => setDriverName(e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                  </div>

                  {isManagerMode && canAccessUnitPrices && (
                    <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="font-extrabold text-emerald-900">⚙️ 会社の手当1pt単価設定：</span>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-600">支払用</span>
                        <input
                          type="number"
                          value={allowancePointUnitPrice}
                          onChange={(e) => setAllowancePointUnitPrice(Number(e.target.value))}
                          className="w-20 px-1.5 py-0.5 border border-emerald-400 rounded bg-white text-right font-mono"
                        />
                        <span>円/pt</span>
                      </label>
                      <label className="flex items-center gap-1">
                        <span className="text-slate-600">請求用</span>
                        <input
                          type="number"
                          value={billingPointUnitPrice}
                          onChange={(e) => setBillingPointUnitPrice(Number(e.target.value))}
                          className="w-20 px-1.5 py-0.5 border border-blue-400 rounded bg-white text-right font-mono"
                        />
                        <span>円/pt</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => savePointUnitPolicy(allowancePointUnitPrice, billingPointUnitPrice)}
                        className="ml-auto px-2.5 py-1 rounded bg-emerald-700 text-white font-bold hover:bg-emerald-800"
                      >
                        会社既定として保存
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-4 gap-1.5">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        車代(課)
                      </label>
                      <input
                        type="number"
                        value={carFee || ""}
                        placeholder="0"
                        onChange={(e) => setCarFee(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        電車代(非)
                      </label>
                      <input
                        type="number"
                        value={trainFee || ""}
                        placeholder="0"
                        onChange={(e) => setTrainFee(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        高速代(非)
                      </label>
                      <input
                        type="number"
                        value={highwayFee || ""}
                        placeholder="0"
                        onChange={(e) => setHighwayFee(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">
                        駐車場代(非)
                      </label>
                      <input
                        type="number"
                        value={parkingFee || ""}
                        placeholder="0"
                        onChange={(e) => setParkingFee(Number(e.target.value))}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                      />
                    </div>
                  </div>

                  {/* 個人受取（日当・残業代・手当）＆ 経費（作業員・責任者共通で確認・入力可能） */}
                  <div className="bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-emerald-950">
                          個人の受取内訳（日当・残業代・手当）＆ 経費
                        </span>
                        <label className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-900 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded cursor-pointer">
                          <input
                            type="checkbox"
                            checked={workedDayAndNight}
                            onChange={(e) => setWorkedDayAndNight(e.target.checked)}
                          />
                          本日 日勤＋夜勤両方出勤
                        </label>
                      </div>
                      <div className="flex rounded border border-slate-300 overflow-hidden text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={() => setGasInputMode("liters")}
                          className={`px-2 py-0.5 ${gasInputMode === "liters" ? "bg-slate-800 text-white" : "bg-white text-slate-600"}`}
                        >
                          給油量(L)計算
                        </button>
                  <button
                          type="button"
                          onClick={() => setGasInputMode("amount")}
                          className={`px-2 py-0.5 ${gasInputMode === "amount" ? "bg-slate-800 text-white" : "bg-white text-slate-600"}`}
                        >
                          車代・金額直接
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">
                          個人日当(円)
                        </label>
                        <input
                          type="number"
                          value={personalDailyWage || ""}
                          placeholder="0"
                          onChange={(e) => setPersonalDailyWage(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-amber-800 mb-1">
                          個人残業単価/h
                        </label>
                        <input
                          type="number"
                          value={personalOtUnitPrice || ""}
                          placeholder="0"
                          onChange={(e) => setPersonalOtUnitPrice(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-amber-300 rounded text-xs bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 mb-1">
                          資格・役職手当
                        </label>
                        <input
                          type="number"
                          value={allowanceTotal || ""}
                          placeholder="0"
                          onChange={(e) => setAllowanceTotal(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono"
                        />
                      </div>
                    </div>

                    {(() => {
                      const myNameClean = workerName.replace(/\s+/g, "");
                      const matchedWorker =
                        workersList.find((w) => w.name.replace(/\s+/g, "") === myNameClean) ||
                        workersList[0];
                      const myOtHrs = Number(matchedWorker?.overtimeHours || 0);
                      const effOtRate =
                        personalOtUnitPrice > 0
                          ? personalOtUnitPrice
                          : personalDailyWage > 0
                          ? Math.round((personalDailyWage / 8) * 1.25)
                          : 0;
                      const myOtPay = Math.round(myOtHrs * effOtRate);
                      const shiftAdd = workedDayAndNight ? (nightShiftPrice || 0) : 0;
                      const myTakeHome = (personalDailyWage || 0) + shiftAdd + myOtPay + (allowanceTotal || 0);
                      return (
                        <div className="bg-white border border-emerald-200 rounded-lg px-2.5 py-2 flex items-center justify-between text-xs">
                          <div className="text-[11px] text-slate-600">
                            <span>日当 ¥{(personalDailyWage || 0).toLocaleString()}</span>
                            <span className="mx-1.5">+</span>
                            <span>
                              残業({myOtHrs}h) ¥{myOtPay.toLocaleString()}
                            </span>
                            <span className="mx-1.5">+</span>
                            <span>手当 ¥{(allowanceTotal || 0).toLocaleString()}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[10px] text-emerald-700 font-bold block">
                              本日の受取目安
                            </span>
                            <span className="font-bold font-mono text-sm text-emerald-900">
                              ¥{myTakeHome.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 gap-2">

                      {gasInputMode === "liters" ? (
                        <div className="grid grid-cols-2 gap-1">
                          <div>
                            <label className="block text-[10px] font-bold text-amber-800 mb-1">
                              給油量 (L)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              value={gasAmountLiters || ""}
                              placeholder="0"
                              onChange={(e) => {
                                const liters = Number(e.target.value);
                                setGasAmountLiters(liters);
                                setCarFee(Math.round(liters * (gasUnitPrice || 0)));
                              }}
                              className="w-full px-1.5 py-1.5 border border-amber-300 rounded text-xs bg-white font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">
                              単価(円/L)
                            </label>
                            <input
                              type="number"
                              value={gasUnitPrice || ""}
                              placeholder="170"
                              onChange={(e) => {
                                const price = Number(e.target.value);
                                setGasUnitPrice(price);
                                setCarFee(Math.round((gasAmountLiters || 0) * price));
                              }}
                              className="w-full px-1.5 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono"
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[10px] font-bold text-slate-600 mb-1">
                            ガソリン/車代 反映額(円)
                          </label>
                          <input
                            type="number"
                            value={carFee || ""}
                            placeholder="0"
                            onChange={(e) => setCarFee(Number(e.target.value))}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white font-mono"
                          />
                        </div>
                      )}
                    </div>

                    {gasInputMode === "liters" && gasAmountLiters > 0 && (
                      <p className="text-[10px] text-amber-900 font-medium">
                        給油 {gasAmountLiters}L × {gasUnitPrice}円 ＝ 車代/ガソリン代 ¥{carFee.toLocaleString()}
                      </p>
                    )}

                    <div className="grid grid-cols-3 gap-1.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          材料代
                        </label>
                        <input
                          type="number"
                          value={materialFee || ""}
                          placeholder="0"
                          onChange={(e) => setMaterialFee(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          リース代
                        </label>
                        <input
                          type="number"
                          value={leaseFee || ""}
                          placeholder="0"
                          onChange={(e) => setLeaseFee(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">
                          その他諸経費
                        </label>
                        <input
                          type="number"
                          value={otherExpense || ""}
                          placeholder="0"
                          onChange={(e) => setOtherExpense(Number(e.target.value))}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 法人間請求単価は責任者モードのみ表示（作業員には非表示） */}
                  {!isManagerMode && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-[11px] text-amber-900">
                      ※法人間の請求単価・請求金額は責任者モード限定です（作業員入力モードでは非表示）。
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3.5 space-y-3">
              <div>
                <label className="block text-xs font-bold text-emerald-700 mb-1">
                  最重点安全目標
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setSafetyGoal(e.target.value);
                  }}
                  className="w-full px-3 py-2 mb-2 border border-emerald-300 bg-emerald-50/50 rounded-lg text-sm font-medium text-slate-700"
                >
                  <option value="">-- 定番の安全目標から選択（任意） --</option>
                  <option value="墜落・転落災害ゼロ（安全帯・フルハーネス完全使用）">墜落・転落災害ゼロ（安全帯・フルハーネス完全使用）</option>
                  <option value="挟まれ・巻き込まれ災害ゼロ（合図・確認の徹底）">挟まれ・巻き込まれ災害ゼロ（合図・確認の徹底）</option>
                  <option value="飛来・落下災害ゼロ（上下作業禁止・立入禁止措置）">飛来・落下災害ゼロ（上下作業禁止・立入禁止措置）</option>
                  <option value="重機・車両接触災害ゼロ（誘導員配置・旋回範囲立入禁止）">重機・車両接触災害ゼロ（誘導員配置・旋回範囲立入禁止）</option>
                  <option value="感電・火傷・火災災害ゼロ（検電・火花養生・消火器確認）">感電・火傷・火災災害ゼロ（検電・火花養生・消火器確認）</option>
                  <option value="転倒・つまずき災害ゼロ（通路確保・整理整頓の徹底）">転倒・つまずき災害ゼロ（通路確保・整理整頓の徹底）</option>
                  <option value="熱中症・体調不良ゼロ（こまめな水分補給と休憩）">熱中症・体調不良ゼロ（こまめな水分補給と休憩）</option>
                  <option value="第三者・公衆災害ゼロ（歩行者優先・区画養生の徹底）">第三者・公衆災害ゼロ（歩行者優先・区画養生の徹底）</option>
                  <option value="交通労働災害ゼロ（制限速度遵守・バック時誘導徹底）">交通労働災害ゼロ（制限速度遵守・バック時誘導徹底）</option>
                  <option value="指差呼称・KY活動の徹底で本日も無事故・無災害！">指差呼称・KY活動の徹底で本日も無事故・無災害！</option>
                </select>
                <input
                  type="text"
                  value={safetyGoal}
                  onChange={(e) => setSafetyGoal(e.target.value)}
                  placeholder="上から選択、または自由入力"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm shadow-md transition disabled:opacity-50"
              >
                {submitting ? "VPSに保存中..." : "記録をDBに保存して作業検収書を開く"}
              </button>
            </div>
          </form>
        )}

        {/* ================= 2. 記録一覧・CSVタブ ================= */}
        {activeTab === "history" && (
          <div className="space-y-3">
            <div className="bg-white p-3.5 rounded-xl shadow-sm border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">
                  記録一覧（全 {filteredRecords.length} 件）
                </h2>
                {isManagerMode && (
                  <button
                    type="button"
                    onClick={() => handleExportCsv(filteredRecords)}
                    className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV出力(金額計算済)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={filterSite}
                  onChange={(e) => setFilterSite(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value="ALL">すべての現場</option>
                  {uniqueSites.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={filterMonth}
                  onChange={(e) => setFilterMonth(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                >
                  <option value="ALL">すべての月</option>
                  {uniqueMonths.map((m) => (
                    <option key={m} value={m}>
                      {m}月分
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="bg-white p-6 rounded-xl text-center text-xs text-slate-400 border border-slate-200">
                記録がありません。「KY・日報入力」から作成してください。
              </div>
            ) : (
              filteredRecords.map((rec) => {
                const otSum = rec.workersList.reduce(
                  (s, w) => s + Number(w.overtimeHours || 0),
                  0
                );
                return (
                  <div
                    key={rec.id}
                    className="bg-white p-3.5 rounded-xl shadow-sm border border-slate-200 space-y-2"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                            {rec.workDate}
                          </span>
                          <span className="text-[11px] text-slate-400">No.{rec.slipNo}</span>
                          <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                            {rec.billingMode === "individual" ? "個別" : "班別"}
                          </span>
                          {otSum > 0 && (
                            <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">
                              残業 {otSum}h
                            </span>
                          )}
                          {rec.signatureDataUrl ? (
                            <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                              受領印済
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                              未受領
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mt-1">{rec.siteName}</h3>
                        <p className="text-xs text-slate-500">
                          顧客: {rec.customerName} ／ 人工: {Math.max(rec.workersList.length, 1)}名
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex justify-between items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(rec.id)}
                        className="text-xs text-red-600 hover:bg-red-50 font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> 削除
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRecordId(rec.id);
                            setSelectedIndividualIdx(0);
                            setReportFormat("slip");
                            setActiveTab("report");
                          }}
                          className="text-xs bg-emerald-600 text-white font-bold px-2.5 py-1.5 rounded-lg flex items-center gap-1"
                        >
                          <Receipt className="w-3.5 h-3.5" /> 作業検収書を開く
                        </button>
                  <button
                          type="button"
                          onClick={() => {
                            setSelectedRecordId(rec.id);
                            setReportFormat("ky_single");
                            setActiveTab("report");
                          }}
                          className="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2.5 py-1.5 rounded-lg"
                        >
                          KY記録表
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ================= 3. 帳票・サイン・請求出力タブ ================= */}
        {activeTab === "report" && (
          <div className="space-y-3">
            <div className="no-print bg-white p-3 rounded-xl shadow-sm border border-slate-200 space-y-2.5">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setReportFormat("slip")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "slip"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" /> 作業検収書(時間)
                </button>
                  <button
                  type="button"
                  onClick={() => setReportFormat("personal_pay")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "personal_pay"
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200"
                  }`}
                >
                  <User className="w-3.5 h-3.5" /> 個人受取(日当/残業/手当)
                </button>
                <button
                  type="button"
                  onClick={() => setReportFormat("cashbook")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "cashbook"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-indigo-50 text-indigo-800 border-indigo-200"
                  }`}
                >
                  💰 個人出納帳(私生活)
                </button>
                <button
                  type="button"
                  onClick={() => setReportFormat("daily_card")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "daily_card"
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-amber-50 text-amber-900 border-amber-300"
                  }`}
                >
                  💳 日払いカード
                </button>
              {isManagerMode && (
                <button
                  type="button"
                  onClick={() => setReportFormat("admin_dashboard" as any)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                    (reportFormat as string) === "admin_dashboard"
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-200"
                  }`}
                >
                  管理者ダッシュボード
                </button>
              )}
                <button
                  type="button"
                  onClick={() => setReportFormat("inspection_landscape")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "inspection_landscape"
                      ? "bg-sky-700 text-white border-sky-700"
                      : "bg-sky-50 text-sky-900 border-sky-300"
                  }`}
                >
                  📄 作業検収書(横)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportFormat("inspection_landscape");
                    setProStudioInitialView("designer");
                    setProStudioTick((n) => n + 1);
                    setShowProStudio(true);
                  }}
                  className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border bg-violet-50 text-violet-900 border-violet-300 hover:bg-violet-100"
                >
                  📊 カスタム帳票スタジオ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportFormat("inspection_landscape");
                    setProStudioInitialView("custom_forms");
                    setProStudioTick((n) => n + 1);
                    setShowProStudio(true);
                  }}
                  className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-emerald-50 text-emerald-950 border-emerald-400 hover:bg-emerald-100 shadow-xs"
                >
                  📋 フォーム入力・点検
                </button>
                {isDemoUser && (
                  <div className="col-span-full py-2 px-3 rounded-lg bg-slate-100 border border-slate-300 text-slate-600 text-[11px] font-bold text-center">
                    🔒 サンプルアカウントでは「KY活動記録 ＆ 作業検収書」のみご利用いただけます
                  </div>
                )}
                {!isDemoUser && (
                  <>
                <a href="/kouban" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-amber-100 text-amber-950 border-amber-500 hover:bg-amber-200 shadow-xs">🏗️ 工番・現場統括ハブ</a>
                <a href="/logmemo" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-cyan-50 text-cyan-950 border-cyan-400 hover:bg-cyan-100 shadow-xs">🧠 LogMemo(AIメモ)</a>
                <a href="/sticky-board" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-yellow-50 text-yellow-950 border-yellow-400 hover:bg-yellow-100 shadow-xs">📌 現場付箋ボード</a>
                <a href="/genba-suite?app=health" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-emerald-50 text-emerald-950 border-emerald-400 hover:bg-emerald-100 shadow-xs">🩺 健康確認メモ</a>
                <a href="/genba-suite?app=fieldnote" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-teal-50 text-teal-950 border-teal-400 hover:bg-teal-100 shadow-xs">📓 現場測量・野帳</a>
                <a href="/genba-suite?app=photo_ledger" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-orange-50 text-orange-950 border-orange-400 hover:bg-orange-100 shadow-xs">📷 工事写真台帳</a>
                <a href="/genba-suite?app=mamezu_cad" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-sky-50 text-sky-950 border-sky-400 hover:bg-sky-100 shadow-xs">📏 豆図Pro(旧CAD)</a>
                <a href="/settings/storage" className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-indigo-50 text-indigo-950 border-indigo-400 hover:bg-indigo-100 shadow-xs">☁️ 外部保存設定</a>
                <a
                  href="/hiyari"
                  className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border bg-rose-50 text-rose-950 border-rose-400 hover:bg-rose-100 shadow-xs"
                >
                  ⚠️ ヒヤリハット・豆図
                </a>
                  </>
                )}
                {!isDemoUser && canAccessBoard && (
                  <a
                    href="/board"
                    className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border bg-teal-50 text-teal-900 border-teal-300 hover:bg-teal-100"
                  >
                    🗂️ {canAccessBilling && isManagerMode ? "縦札配置盤(全社)" : "縦札配置盤(自現場)"}
                  </a>
                )}
                {isManagerMode && canAccessRoles && (
                  <a
                    href={orgInfo?.id ? `/members?organizationId=${encodeURIComponent(orgInfo.id)}` : "/members"}
                    className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border bg-blue-50 text-blue-900 border-blue-300 hover:bg-blue-100"
                  >
                    👥 メンバー・権限管理
                  </a>
                )}
                {!isDemoUser && isManagerMode && isStrictAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowVisibilityPanel((v) => !v)}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 border ${
                      showVisibilityPanel
                        ? "bg-slate-800 text-white border-slate-800"
                        : "bg-slate-100 text-slate-800 border-slate-400 hover:bg-slate-200"
                    }`}
                  >
                    🔒 表示項目の絞り込み
                  </button>
                )}
                {!isDemoUser && isManagerMode && isStrictAdmin && showVisibilityPanel && (
                  <VisibilityMatrixPanel
                    policy={visibilityPolicy}
                    members={orgMembers}
                    saving={savingVisibilityPolicy}
                    onSave={saveVisibilityPolicy}
                  />
                )}
                <a
                  href="/register"
                  className="py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100"
                >
                  ➕ 新規法人・個人登録
                </a>
                {isManagerMode && canAccessLedger && (
                  <button
                    type="button"
                    onClick={() => setReportFormat("ledger")}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                      reportFormat === "ledger"
                        ? "bg-rose-700 text-white border-rose-700"
                        : "bg-rose-50 text-rose-900 border-rose-300"
                    }`}
                  >
                    📒 預り金・債務台帳
                  </button>
                )}
                {isManagerMode && canAccessAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setOrgAdminSubTab("kentaikyo_ccus");
                      setReportFormat("org_admin");
                    }}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                      reportFormat === "org_admin" && orgAdminSubTab === "kentaikyo_ccus"
                        ? "bg-indigo-700 text-white border-indigo-700"
                        : "bg-indigo-50 text-indigo-900 border-indigo-300 hover:bg-indigo-100"
                    }`}
                  >
                    🏗️ 建退共・CCUS処理
                  </button>
                )}
                {isManagerMode && canAccessUnitPrices && (
                  <button
                    type="button"
                    onClick={() => { setOrgAdminSubTab("org"); setReportFormat("org_admin"); }}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                      reportFormat === "org_admin"
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-emerald-50 text-emerald-900 border-emerald-300"
                    }`}
                  >
                    🏢 組織・権限・現場
                  </button>
                )}
                {isManagerMode && canAccessAdmin && (
                  <button
                    type="button"
                    onClick={() => setReportFormat("pay_statement")}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                      reportFormat === "pay_statement"
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-100 text-slate-800 border-slate-300"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" /> 支払明細書(精算)
                  </button>
                )}
                {isManagerMode && canAccessBilling && (
                  <button
                    type="button"
                    onClick={() => setReportFormat("invoice")}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                      reportFormat === "invoice"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" /> 請求書明細(金額)
                  </button>
                )}
                {isManagerMode && canAccessAdmin && (
                  <button
                    type="button"
                    onClick={() => setReportFormat("payout_list")}
                    className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                      reportFormat === "payout_list"
                        ? "bg-emerald-800 text-white border-emerald-800"
                        : "bg-emerald-50 text-emerald-900 border-emerald-300"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" /> 払い出し一覧表
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReportFormat("ky_single")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "ky_single"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  <User className="w-3.5 h-3.5" /> KY記録表(個人)
                </button>
                  <button
                  type="button"
                  onClick={() => setReportFormat("team")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "team"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  <Users className="w-3.5 h-3.5" /> 班まとめ日報
                </button>
                  <button
                  type="button"
                  onClick={() => setReportFormat("monthly")}
                  className={`py-2 px-2 min-w-0 leading-tight text-center rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border ${
                    reportFormat === "monthly"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-600 border-slate-200"
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" /> 月間実績一覧
                </button>
              </div>

              {reportFormat !== "monthly" && reportFormat !== "invoice" && reportFormat !== "payout_list" && reportFormat !== "personal_pay" && reportFormat !== "pay_statement" && reportFormat !== "cashbook" && reportFormat !== "daily_card" && reportFormat !== "ledger" && reportFormat !== "org_admin" && reportFormat !== "custom_report" ? (
                <select
                  value={targetRecord?.id || ""}
                  onChange={(e) => {
                    setSelectedRecordId(e.target.value);
                    setSelectedIndividualIdx(0);
                  }}
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white font-medium"
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.workDate} ｜ {r.customerName}（{r.siteName}）
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="month"
                    value={reportMonth}
                    onChange={(e) => setReportMonth(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                  />
                  <select
                    value={reportSiteForMonthly}
                    onChange={(e) => setReportSiteForMonthly(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="ALL">全現場まとめ</option>
                    {uniqueSites.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> 印刷 / PDFとして保存する
              </button>
            </div>

            {!targetRecord && reportFormat !== "monthly" && reportFormat !== "invoice" && reportFormat !== "payout_list" && reportFormat !== "personal_pay" && reportFormat !== "pay_statement" && reportFormat !== "cashbook" && reportFormat !== "daily_card" && reportFormat !== "ledger" && reportFormat !== "org_admin" && reportFormat !== "custom_report" && (
              <div className="bg-white p-6 rounded-xl text-center text-xs text-slate-400 border border-slate-200">
                表示できる帳票データがありません
              </div>
            )}

            {/* 書式①：作業検収書（時間・人工ベース専用：金額非表示） */}
            {reportFormat === "slip" && targetRecord && (
              <div className="space-y-2">
                {isIndividualMode && (
                  <div className="no-print bg-amber-50 border border-amber-300 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-900">
                      個別モード（作業員別検収書）:
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {targetRecord.workersList.map((w, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedIndividualIdx(idx)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                            selectedIndividualIdx === idx
                              ? "bg-amber-600 text-white border-amber-600"
                              : "bg-white text-amber-900 border-amber-300"
                          }`}
                        >
                          {w.name}（残{w.overtimeHours || 0}h）
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="print-sheet bg-white p-4 sm:p-6 rounded-xl shadow-sm border-2 border-slate-400 text-slate-900">
                {/* 過去36か月 支払明細ダウンロード */}
                <div className="no-print bg-sky-50/70 border border-sky-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-sky-950">過去36か月分 支払明細ダウンロード（CSV）</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={selectedSalaryDownloadMonth}
                      onChange={(e) => setSelectedSalaryDownloadMonth(e.target.value)}
                      className="border border-sky-300 rounded px-2 py-1 bg-white text-xs"
                    >
                      {salary36MonthsList.map((ym) => (
                        <option key={ym} value={ym}>{ym}月分</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => downloadSalary36MonthsCsv("ALL", selectedSalaryDownloadMonth)}
                      className="bg-sky-700 hover:bg-sky-800 text-white font-bold px-2.5 py-1 rounded"
                    >
                      選択月をダウンロード
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSalary36MonthsCsv("ALL")}
                      className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-2.5 py-1 rounded"
                    >
                      36か月分を一括ダウンロード
                    </button>
                  </div>
                </div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="border-2 border-slate-700 px-2 py-0.5 text-xs font-bold tracking-widest">
                      社 ・ 請
                    </div>
                    <div className="text-center flex-1">
                      <h2 className="text-lg sm:text-xl font-bold tracking-[0.25em] border-b border-slate-400 inline-block pb-0.5 px-3">
                        作業検収書
                      </h2>
                      <div className="text-[10px] text-slate-500 mt-0.5">（当社控）</div>
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-mono font-bold text-slate-700 tracking-wider">
                        {targetRecord.slipNo}
                      </div>
                      <div className="mt-1 font-medium">
                        <span className="border-b border-slate-400 px-1.5">{reiwa.rYear}</span> 年{" "}
                        <span className="border-b border-slate-400 px-1.5">{reiwa.month}</span> 月{" "}
                        <span className="border-b border-slate-400 px-1.5">{reiwa.day}</span> 日
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-end mb-3">
                    <div className="col-span-7 space-y-2">
                      <div className="border-b border-slate-600 pb-0.5 flex items-baseline justify-between">
                        <span className="text-sm sm:text-base font-bold">
                          {targetRecord.customerName}
                        </span>
                        <span className="text-xs font-bold ml-2">様</span>
                      </div>
                      <div className="border-b border-slate-600 pb-0.5 flex items-baseline gap-2">
                        <span className="text-[11px] text-slate-600 shrink-0">現場名</span>
                        <span className="text-sm sm:text-base font-bold">
                          {targetRecord.siteName}
                        </span>
                      </div>
                    </div>
                    <div className="col-span-5 text-right text-[10px] leading-relaxed">
                      <div className="text-slate-600">{currentUser.postalCode}</div>
                      <div className="text-slate-600">{currentUser.address}</div>
                      <div className="text-xs sm:text-sm font-bold tracking-wider mt-0.5">
                        {currentUser.companyName}
                      </div>
                    </div>
                  </div>

                  <table className="w-full border-collapse border-2 border-slate-700 text-xs mb-2.5">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-700">
                        <th className="border-r border-slate-600 py-1.5 px-2 text-center tracking-[0.4em] w-[62%]">
                          作業内容
                        </th>
                        <th className="border-r border-slate-600 py-1.5 px-1 text-center w-[11%]">
                          数量
                        </th>
                        <th className="border-r border-slate-600 py-1.5 px-1 text-center w-[13%]">
                          単価
                        </th>
                        <th className="py-1.5 px-1 text-center w-[14%]">金額</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b border-dotted border-slate-400 h-7">
                        <td className="border-r border-slate-600 px-2 font-medium">
                          {isIndividualMode && activeWorker
                            ? `${targetRecord.workSummary || "現場作業"}【${activeWorker.name}】`
                            : targetRecord.workSummary ||
                              targetRecord.details[0]?.workContent ||
                              "現場作業一式"}
                        </td>
                        <td className="border-r border-slate-600 px-1 text-center font-mono">
                          {totalQuantity}
                        </td>
                        <td className="border-r border-slate-600 px-1 text-right font-mono"></td>
                        <td className="px-1 text-right font-mono"></td>
                      </tr>

                      <tr className="border-b border-dotted border-slate-400 h-6">
                        <td className="border-r border-slate-600 px-2 text-[11px] font-medium text-slate-800">
                          {totalOvertimeHours > 0
                            ? `残業作業（${
                                isIndividualMode && activeWorker ? activeWorker.name : "班合計"
                              } ${totalOvertimeHours}時間）`
                            : targetRecord.details[0]?.location
                            ? `（場所：${targetRecord.details[0].location}）`
                            : ""}
                        </td>
                        <td className="border-r border-slate-600 px-1 text-center font-mono text-[11px]">
                          {totalOvertimeHours > 0 ? `${totalOvertimeHours}h` : ""}
                        </td>
                        <td className="border-r border-slate-600 px-1 text-right font-mono text-[11px]"></td>
                        <td className="px-1 text-right font-mono text-[11px]"></td>
                      </tr>

                      {[0, 1].map((rowIdx) => (
                        <tr key={rowIdx} className="border-b border-dotted border-slate-400 h-6">
                          <td className="border-r border-slate-600 px-2 text-[11px] text-slate-700">
                            {rowIdx === 0 &&
                            totalOvertimeHours > 0 &&
                            targetRecord.details[0]?.location
                              ? `（場所：${targetRecord.details[0].location}）`
                              : ""}
                          </td>
                          <td className="border-r border-slate-600"></td>
                          <td className="border-r border-slate-600"></td>
                          <td></td>
                        </tr>
                      ))}

                      <tr className="border-b border-dotted border-slate-400 h-7">
                        <td className="border-r border-slate-600 p-0">
                          <div className="grid grid-cols-4 divide-x divide-dotted divide-slate-400 h-full items-center text-[10px] sm:text-[11px]">
                            {(isIndividualMode && activeWorker
                              ? [activeWorker, null, null, null]
                              : workerSlots.slice(0, 4)
                            ).map((w, i) => (
                              <div key={i} className="px-1 truncate font-medium">
                                {w
                                  ? `${w.name} (${w.jobType})${
                                      w.overtimeHours ? ` 残${w.overtimeHours}h` : ""
                                    }`
                                  : ""}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="border-r border-slate-600"></td>
                        <td className="border-r border-slate-600"></td>
                        <td></td>
                      </tr>

                      <tr className="border-b border-dotted border-slate-400 h-7">
                        <td className="border-r border-slate-600 p-0">
                          <div className="grid grid-cols-4 divide-x divide-dotted divide-slate-400 h-full items-center text-[10px] sm:text-[11px]">
                            {(isIndividualMode
                              ? [null, null, null, null]
                              : workerSlots.slice(4, 8)
                            ).map((w, i) => (
                              <div key={i} className="px-1 truncate font-medium">
                                {w
                                  ? `${w.name} (${w.jobType})${
                                      w.overtimeHours ? ` 残${w.overtimeHours}h` : ""
                                    }`
                                  : ""}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="border-r border-slate-600"></td>
                        <td className="border-r border-slate-600"></td>
                        <td></td>
                      </tr>

                      <tr className="border-b border-slate-600 h-6">
                        <td className="border-r border-slate-600"></td>
                        <td className="border-r border-slate-600"></td>
                        <td className="border-r border-slate-600"></td>
                        <td></td>
                      </tr>

                      <tr className="h-7 bg-slate-50/70 font-bold">
                        <td className="border-r border-slate-600 px-2 text-right">
                          計 {totalOvertimeHours > 0 ? `（残業計 ${totalOvertimeHours}h）` : ""}
                        </td>
                        <td className="border-r border-slate-600 px-1 text-center font-mono text-sm">
                          {totalQuantity}
                        </td>
                        <td className="border-r border-slate-600"></td>
                        <td className="px-1 text-right font-mono"></td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="grid grid-cols-12 gap-2 items-stretch">
                    <div className="col-span-8">
                      <table className="w-full h-full border-collapse border-2 border-slate-700 text-[10px]">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-600">
                            <th className="border-r border-slate-600 py-1 px-1 w-[28%]">運転者名</th>
                            <th className="border-r border-slate-600 py-1 px-0.5 w-[18%]">車代(課)</th>
                            <th className="border-r border-slate-600 py-1 px-0.5 w-[18%]">電車代(非)</th>
                            <th className="border-r border-slate-600 py-1 px-0.5 w-[18%]">高速代(非)</th>
                            <th className="py-1 px-0.5 w-[18%]">駐車場代(非)</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr className="h-14 text-center align-top">
                            <td className="border-r border-slate-600 p-1 font-bold text-[11px]">
                              {targetRecord.driverName}
                            </td>
                            <td className="border-r border-slate-600 p-1 font-mono">
                              {targetRecord.carFee > 0 ? targetRecord.carFee.toLocaleString() : ""}
                            </td>
                            <td className="border-r border-slate-600 p-1 font-mono">
                              {targetRecord.trainFee > 0 ? targetRecord.trainFee.toLocaleString() : ""}
                            </td>
                            <td className="border-r border-slate-600 p-1 font-mono">
                              {targetRecord.highwayFee > 0
                                ? targetRecord.highwayFee.toLocaleString()
                                : ""}
                            </td>
                            <td className="p-1 font-mono">
                              {targetRecord.parkingFee > 0
                                ? targetRecord.parkingFee.toLocaleString()
                                : ""}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="col-span-4 border-2 border-slate-700 flex flex-col">
                      <div className="bg-slate-100 border-b border-slate-600 py-1 text-center text-[10px] font-bold tracking-[0.3em]">
                        受領印
                      </div>
                      <div className="flex-1 p-1 flex flex-col justify-center">
                        <SignaturePad
                          compact
                          existingSignature={targetRecord.signatureDataUrl}
                          onSave={(url) => handleSaveSignature(targetRecord.id, url)}
                          onClear={() => handleClearSignature(targetRecord.id)}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 書式⑤：請求書明細（金額ベース集計） */}
            {reportFormat === "invoice" && (() => {
              const invStats = monthlyRecords.reduce(
                (acc, mr) => {
                  const bc = calcRecordBilling(mr);
                  const base = bc.baseAmt;
                  const otHrs = bc.totalOt + bc.totalLateHrs;
                  const ot = bc.otAmt + bc.lateAmt;
                  const exp =
                    (mr.allowanceTotal || 0) +
                    bc.ptAmt +
                    (mr.carFee || 0) +
                    (mr.trainFee || 0) +
                    (mr.highwayFee || 0) +
                    (mr.parkingFee || 0) +
                    (mr.materialFee || 0) +
                    (mr.leaseFee || 0) +
                    (mr.otherExpense || 0);
                  acc.base += base;
                  acc.ot += ot;
                  acc.otHrs += otHrs;
                  acc.exp += exp;
                  acc.total += base + ot + exp;
                  return acc;
                },
                { base: 0, ot: 0, otHrs: 0, exp: 0, total: 0 }
              );

              return (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-slate-300 space-y-4">
                <div className="border-b-2 border-slate-800 pb-2 flex items-end justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold bg-blue-700 text-white px-2 py-0.5 rounded">
                      請求書ベース金額集計
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      作業請求明細一覧表（{reportMonth}月分）
                    </h2>
                    <p className="text-xs text-slate-600">
                      対象現場：{reportSiteForMonthly === "ALL" ? "全現場" : reportSiteForMonthly}
                    </p>
                  </div>
                  <div className="text-right text-xs space-y-1">
                    <p className="font-bold">{currentUser.companyName}</p>
                    <p className="text-slate-500">
                      受領済：{monthlyRecords.filter((r) => r.signatureDataUrl).length} /{" "}
                      {monthlyRecords.length} 件
                    </p>
                    {monthlyRecords.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleExportCsv(monthlyRecords)}
                        className="no-print inline-flex items-center gap-1 bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded"
                      >
                        <Download className="w-3 h-3" /> この月をCSV出力
                      </button>
                    )}
                  </div>
                </div>

                {monthlyRecords.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                      <div className="text-[10px] text-slate-500">基本人工代計</div>
                      <div className="font-bold font-mono text-slate-900 mt-0.5">
                        ¥{invStats.base.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-2">
                      <div className="text-[10px] text-amber-800">残業代計 ({invStats.otHrs}h)</div>
                      <div className="font-bold font-mono text-amber-900 mt-0.5">
                        ¥{invStats.ot.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                      <div className="text-[10px] text-slate-500">手当・交通・諸経費</div>
                      <div className="font-bold font-mono text-slate-900 mt-0.5">
                        ¥{invStats.exp.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
                      <div className="text-[10px] text-blue-800 font-bold">月間請求合計</div>
                      <div className="font-bold font-mono text-blue-950 text-sm mt-0.5">
                        ¥{invStats.total.toLocaleString()}
                      </div>
                    </div>
                  </div>
                )}

                <table className="w-full border-collapse border border-slate-400 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-1.5 py-1.5 text-left">日付 / 現場</th>
                      <th className="border border-slate-400 px-1 py-1.5 text-center">区分</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-right">基本人工代</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-right">残業代</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-right">交通・経費</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-right">請求小計</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyRecords.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="border border-slate-400 p-4 text-center text-slate-400"
                        >
                          該当月の記録がありません
                        </td>
                      </tr>
                    ) : (
                      monthlyRecords.map((mr) => {
                        const qty = Math.max(mr.workersList.length, 1);
                        const bc = calcRecordBilling(mr);
                        const base = bc.baseAmt;
                        const otHrs = bc.totalOt;
                        const ot = bc.otAmt + bc.lateAmt;
                        const totalAllowWithPt = (mr.allowanceTotal || 0) + bc.ptAmt;
                        const expItems = [
                          bc.lateAmt ? `深夜¥${bc.lateAmt.toLocaleString()}` : "",
                          totalAllowWithPt ? `手当¥${totalAllowWithPt.toLocaleString()}` : "",
                          mr.carFee ? `車/燃¥${mr.carFee.toLocaleString()}` : "",
                          mr.trainFee ? `電¥${mr.trainFee.toLocaleString()}` : "",
                          mr.highwayFee ? `高¥${mr.highwayFee.toLocaleString()}` : "",
                          mr.parkingFee ? `駐¥${mr.parkingFee.toLocaleString()}` : "",
                          mr.materialFee ? `材¥${mr.materialFee.toLocaleString()}` : "",
                          mr.leaseFee ? `リ¥${mr.leaseFee.toLocaleString()}` : "",
                          mr.otherExpense ? `他¥${mr.otherExpense.toLocaleString()}` : "",
                        ].filter(Boolean);
                        const exp =
                          totalAllowWithPt +
                          (mr.carFee || 0) +
                          (mr.trainFee || 0) +
                          (mr.highwayFee || 0) +
                          (mr.parkingFee || 0) +
                          (mr.materialFee || 0) +
                          (mr.leaseFee || 0) +
                          (mr.otherExpense || 0);
                        const sub = base + ot + exp;
                        return (
                          <tr key={mr.id}>
                            <td className="border border-slate-400 px-1.5 py-1.5">
                              <div className="font-bold">
                                {mr.workDate} {mr.siteName}
                              </div>
                              <div className="text-[10px] text-slate-500">{mr.customerName}</div>
                            </td>
                            <td className="border border-slate-400 px-1 py-1.5 text-center">
                              {mr.billingMode === "individual" ? "個別" : "班別"}
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono">
                              ¥{base.toLocaleString()}
                              <div className="text-[9px] text-slate-500">({qty}人工)</div>
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono">
                              ¥{ot.toLocaleString()}
                              <div className="text-[9px] text-slate-500">({otHrs}h)</div>
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono">
                              ¥{exp.toLocaleString()}
                              {expItems.length > 0 && (
                                <div className="text-[9px] text-slate-500 font-sans">
                                  {expItems.join(" / ")}
                                </div>
                              )}
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono font-bold">
                              ¥{sub.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {monthlyRecords.length > 0 && (
                    <tfoot>
                      <tr className="bg-blue-50 font-bold text-xs">
                        <td colSpan={5} className="border border-slate-400 px-2 py-2 text-right">
                          請求合計金額（基本＋残業＋手当/交通/諸経費）
                        </td>
                        <td className="border border-slate-400 px-1.5 py-2 text-right font-mono text-blue-900">
                          ¥{invStats.total.toLocaleString()}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
              );
            })()}

            
            {/* 書式⑥：個人受取明細（各々の仮・日々残高計算） */}
            
            {reportFormat === "inspection_landscape" && (
              <div className="print:hidden mb-3 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-900 to-indigo-950 text-white px-4 py-2.5 rounded-xl shadow">
                <div className="text-xs sm:text-sm font-bold flex items-center gap-2">
                  <span className="bg-amber-400 text-slate-950 text-[11px] font-extrabold px-2 py-0.5 rounded">NEW</span>
                  <span>カスタム帳票スタジオ（列変更・プリセット・角印・締め日小計・直接編集・電子サイン・会計CSV）</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProStudio((v) => !v)}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs px-3 py-1.5 rounded-lg shadow"
                >
                  {showProStudio ? "標準の検収書ビューに戻す" : "カスタム帳票スタジオを開く"}
                </button>
              </div>
            )}
            {reportFormat === "inspection_landscape" && showProStudio && (
              <CustomReportStudio
                records={records}
                reportMonth={reportMonth}
                orgName={orgInfo?.name || editCompanyName}
                postalCode={editPostalCode}
                address={editAddress}
                branches={orgBranches}
                initialView={proStudioInitialView}
                initialViewTick={proStudioTick}
              />
            )}
            {reportFormat === "inspection_landscape" && !showProStudio && (
              <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-800">帳票スタジオ絞り込み:</span>
                    <input
                      type="text"
                      value={studioFilterQuery}
                      onChange={(e) => setStudioFilterQuery(e.target.value)}
                      placeholder="顧客・現場名・作業内容で検索..."
                      className="border border-slate-300 rounded px-2 py-1 bg-white text-xs"
                    />
                    {studioFilterQuery && (
                      <button
                        type="button"
                        onClick={() => setStudioFilterQuery("")}
                        className="text-[11px] underline text-slate-600"
                      >
                        クリア
                      </button>
                    )}
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={studioShowStampBox}
                      onChange={(e) => setStudioShowStampBox(e.target.checked)}
                    />
                    社印・確認欄を表示
                  </label>
                </div>
                <div className="border-b-2 border-slate-800 pb-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">
                      横型帳票ビュー
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      作業検収書（横・{reportMonth}）
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    対象件数：{records.length}件
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 px-2 py-1.5 text-left">日付</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">顧客・元請</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">現場名</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">作業内容</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">請求単価</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="border border-slate-400 px-3 py-4 text-center text-slate-400">
                            表示対象の日報データがありません。
                          </td>
                        </tr>
                      ) : (
                        records.map((r: any) => (
                          <tr key={r.id}>
                            <td className="border border-slate-400 px-2 py-1 font-mono">{r.workDate}</td>
                            <td className="border border-slate-400 px-2 py-1">{r.customerName || "-"}</td>
                            <td className="border border-slate-400 px-2 py-1 font-bold">{r.siteName || "-"}</td>
                            <td className="border border-slate-400 px-2 py-1">{r.workSummary || "-"}</td>
                            <td className="border border-slate-400 px-2 py-1 text-right font-mono">
                              ¥{Number(r.unitPrice || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {reportFormat === "cashbook" && (
              <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                <div className="border-b-2 border-slate-800 pb-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold bg-indigo-800 text-white px-2 py-0.5 rounded">
                      出納帳ビュー
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      個人出納帳（私生活・{reportMonth}）
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    対象名義：{((currentUser as any)?.name || "") || "全員"}
                  </span>
                </div>
                <div className="print:hidden">
                  <PersonalCashbookAnalytics
                    month={reportMonth}
                    items={records.flatMap((r: any) => {
                      const inc = Number(r.unitPrice || 0) + Number(r.allowanceTotal || 0);
                      const exp = Number(r.trainFee || 0) + Number(r.highwayFee || 0) + Number(r.parkingFee || 0);
                      const out: any[] = [];
                      if (inc > 0) out.push({ id: r.id + "-inc", date: r.workDate || "", type: "income", category: r.siteName || "稼働収入", amount: inc, memo: r.workSummary || "" });
                      if (exp > 0) out.push({ id: r.id + "-exp", date: r.workDate || "", type: "expense", category: "交通・経費", amount: exp, memo: r.siteName || "" });
                      return out;
                    })}
                  />
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 px-2 py-1.5 text-left">日付</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">項目・現場</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">収入・支給</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">支出・控除</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((r: any) => {
                        const income = Number(r.unitPrice || 0) + Number(r.allowanceTotal || 0);
                        const expense = Number(r.trainFee || 0) + Number(r.highwayFee || 0) + Number(r.parkingFee || 0);
                        return (
                          <tr key={r.id}>
                            <td className="border border-slate-400 px-2 py-1 font-mono">{r.workDate}</td>
                            <td className="border border-slate-400 px-2 py-1">{r.siteName || r.workSummary || "-"}</td>
                            <td className="border border-slate-400 px-2 py-1 text-right font-mono text-emerald-800">
                              ¥{income.toLocaleString()}
                            </td>
                            <td className="border border-slate-400 px-2 py-1 text-right font-mono text-rose-800">
                              ¥{expense.toLocaleString()}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {reportFormat === "daily_card" && (
              <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                <div className="border-b-2 border-slate-800 pb-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold bg-amber-800 text-white px-2 py-0.5 rounded">
                      日払いカードビュー
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      日払いカード明細（{reportMonth}）
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    対象名義：{((currentUser as any)?.name || "") || "全員"}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 px-2 py-1.5 text-left">日付</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">現場名</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-left">担当</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">日当目安</th>
                      </tr>
                    </thead>
                    <tbody>
                      {records.map((r: any) => (
                        <tr key={r.id}>
                          <td className="border border-slate-400 px-2 py-1 font-mono">{r.workDate}</td>
                          <td className="border border-slate-400 px-2 py-1 font-bold">{r.siteName || "-"}</td>
                          <td className="border border-slate-400 px-2 py-1">{r.workerName || ((currentUser as any)?.name || "") || "-"}</td>
                          <td className="border border-slate-400 px-2 py-1 text-right font-mono">
                            ¥{Number(r.unitPrice || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {reportFormat === "ledger" && (
              <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                <div className="border-b-2 border-slate-800 pb-2 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold bg-rose-800 text-white px-2 py-0.5 rounded">
                      預り金・債務台帳ビュー
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      預り金・債務残高台帳
                    </h2>
                  </div>
                  <span className="text-xs font-bold text-slate-600">
                    登録人員：{Object.keys(debtBalances || {}).length}名
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 px-2 py-1.5 text-left">氏名</th>
                        <th className="border border-slate-400 px-2 py-1.5 text-right">債務残高</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(debtBalances || {}).length === 0 ? (
                        <tr>
                          <td colSpan={2} className="border border-slate-400 px-3 py-4 text-center text-slate-400">
                            登録済みの債務残高データはありません。
                          </td>
                        </tr>
                      ) : (
                        Object.entries(debtBalances || {}).map(([person, bal]) => (
                          <tr key={person}>
                            <td className="border border-slate-400 px-2 py-1 font-bold">{person}</td>
                            <td className="border border-slate-400 px-2 py-1 text-right font-mono font-bold text-rose-800">
                              ¥{Number(bal || 0).toLocaleString()}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            
            {studioShowStampBox && (reportFormat === "inspection_landscape" || reportFormat === "cashbook" || reportFormat === "daily_card") && (
              <div className="print-sheet bg-white px-4 py-3 rounded-xl border border-slate-300 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-800">
                <div className="font-bold">
                  帳票合計（請求単価ベース）：
                  <span className="font-mono text-sm text-indigo-900 ml-1">
                    ¥
                    {records
                      .filter((r: any) => {
                        if (!studioFilterQuery.trim()) return true;
                        const q = studioFilterQuery.trim().toLowerCase();
                        return [r.customerName, r.siteName, r.workSummary]
                          .some((v) => String(v || "").toLowerCase().includes(q));
                      })
                      .reduce((sum: number, r: any) => sum + Number(r.unitPrice || 0), 0)
                      .toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-16 h-16 border border-slate-500 rounded flex flex-col items-center justify-center text-[10px] text-slate-600">
                    <span>承認</span>
                  </div>
                  <div className="w-16 h-16 border border-slate-500 rounded flex flex-col items-center justify-center text-[10px] text-slate-600">
                    <span>確認</span>
                  </div>
                  <div className="w-16 h-16 border border-slate-500 rounded flex flex-col items-center justify-center text-[10px] text-slate-600">
                    <span>担当</span>
                  </div>
                </div>
              </div>
            )}

{reportFormat === "org_admin" && (
              <div className="no-print mb-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setOrgAdminSubTab("org")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-extrabold border ${
                    orgAdminSubTab === "org"
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  🏢 組織・拠点・現場マスタ
                </button>
                <button
                  type="button"
                  onClick={() => setOrgAdminSubTab("kentaikyo_ccus")}
                  className={`px-3.5 py-2 rounded-lg text-xs font-extrabold border ${
                    orgAdminSubTab === "kentaikyo_ccus"
                      ? "bg-indigo-700 text-white border-indigo-700"
                      : "bg-white text-indigo-900 border-indigo-300 hover:bg-indigo-50"
                  }`}
                >
                  🏗️ 建退共（証紙・電子ポイント）＆ CCUS（就業履歴・登録）
                </button>
              </div>
            )}
            {reportFormat === "org_admin" && orgAdminSubTab === "kentaikyo_ccus" && (
              <div className="mb-4">
                <KentaikyoCcusPanel
                  records={records}
                  members={orgMembers}
                  orgSites={orgSites}
                  companyName={orgInfo?.name || currentUser.companyName}
                  defaultMonth={String(reportMonth || "")}
                  onRefreshMembers={() => {
                    if (!orgInfo?.id) return;
                    fetch(`/api/org/members?organizationId=${encodeURIComponent(orgInfo.id)}`)
                      .then((r) => (r.ok ? r.json() : null))
                      .then((list) => {
                        if (Array.isArray(list)) setOrgMembers(list);
                      })
                      .catch(() => {});
                  }}
                  onShowToast={showToast}
                />
              </div>
            )}
            {reportFormat === "org_admin" && (
              <div className="mb-4">
                <BranchAndVehicleManager
                  organizationId={orgInfo?.id}
                  onChanged={() => {
                    void (async () => {
                      try {
                        const q = orgInfo?.id ? `?organizationId=${encodeURIComponent(orgInfo.id)}` : "";
                        const res = await fetch(`/api/org/branches${q}`, { cache: "no-store" });
                        if (res.ok) {
                          const list = await res.json();
                          if (Array.isArray(list)) setOrgBranches(list);
                        }
                      } catch {}
                    })();
                  }}
                />
              </div>
            )}
            {reportFormat === "org_admin" && (
              <div className="bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                <div className="border-b-2 border-slate-800 pb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">
                      組織・権限・現場管理
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      組織マスタ・CSV一括インポート
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <a
                      href="/branches"
                      className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1.5 rounded"
                    >
                      営業所管理画面（/branches）
                    </a>
                    <a
                      href="/members"
                      className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-3 py-1.5 rounded"
                    >
                      メンバー・権限管理（/members）
                    </a>
                  </div>
                </div>

                <div className="bg-sky-50/70 border border-sky-200 rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sky-950">名簿・現場 CSV一括インポート</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={csvImportType}
                        onChange={(e) => setCsvImportType(e.target.value as "members" | "sites")}
                        className="border border-slate-300 rounded px-2 py-1 bg-white font-bold"
                      >
                        <option value="members">名簿CSV（作業員・スタッフ）</option>
                        <option value="sites">現場CSV（現場・請求単価）</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => downloadCsvTemplate("members")}
                        className="bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-bold px-2.5 py-1 rounded"
                      >
                        名簿テンプレDL
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadCsvTemplate("sites")}
                        className="bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-bold px-2.5 py-1 rounded"
                      >
                        現場テンプレDL
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setCsvImportText(String(reader.result || ""));
                        reader.readAsText(file);
                      }}
                      className="text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handleRunCsvImport}
                      className="bg-sky-700 hover:bg-sky-800 text-white font-bold px-3 py-1 rounded"
                    >
                      CSVを一括登録する
                    </button>
                    {csvImportStatus && <span className="font-bold text-sky-900">{csvImportStatus}</span>}
                  </div>
                  <textarea
                    rows={3}
                    value={csvImportText}
                    onChange={(e) => setCsvImportText(e.target.value)}
                    placeholder="CSVファイルをアップロードするか、CSV行を直接貼り付けてください..."
                    className="w-full border border-slate-300 rounded p-2 bg-white font-mono text-[11px]"
                  />
                </div>
              </div>
            )}

            {reportFormat === "org_admin" && (
              <div className="bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-4 text-slate-900">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 border-l-4 border-rose-700 pl-2 mb-2">
                    退職者アーカイブ（ログイン遮断・配置盤除外済み）
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-300 text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 px-2 py-1 text-left">氏名</th>
                          <th className="border border-slate-300 px-2 py-1 text-left">役割</th>
                          <th className="border border-slate-300 px-2 py-1 text-left">ステータス</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(orgMembers || []).filter((m: any) => m.status === "retired" || m.isActive === false).length === 0 ? (
                          <tr>
                            <td colSpan={3} className="border border-slate-300 px-3 py-2 text-center text-slate-400">
                              退職アーカイブ対象のメンバーはありません。
                            </td>
                          </tr>
                        ) : (
                          (orgMembers || [])
                            .filter((m: any) => m.status === "retired" || m.isActive === false)
                            .map((m: any, i: number) => (
                              <tr key={m.id || i}>
                                <td className="border border-slate-300 px-2 py-1 font-bold">{m.name}</td>
                                <td className="border border-slate-300 px-2 py-1">{m.role || "-"}</td>
                                <td className="border border-slate-300 px-2 py-1 text-rose-700 font-bold">retired（遮断・除外済）</td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 border-l-4 border-slate-700 pl-2 mb-2">
                    操作監査ログ（直近履歴）
                  </h3>
                  <div className="overflow-x-auto max-h-60 overflow-y-auto">
                    <table className="w-full border-collapse border border-slate-300 text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-300 px-2 py-1 text-left">日時</th>
                          <th className="border border-slate-300 px-2 py-1 text-left">実行者</th>
                          <th className="border border-slate-300 px-2 py-1 text-left">種別</th>
                          <th className="border border-slate-300 px-2 py-1 text-left">詳細</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogs.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="border border-slate-300 px-3 py-2 text-center text-slate-400">
                              記録された操作監査ログはまだありません。
                            </td>
                          </tr>
                        ) : (
                          auditLogs.map((log) => (
                            <tr key={log.id}>
                              <td className="border border-slate-300 px-2 py-1 font-mono whitespace-nowrap">{log.at}</td>
                              <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{log.actor}</td>
                              <td className="border border-slate-300 px-2 py-1 font-bold whitespace-nowrap">{log.action}</td>
                              <td className="border border-slate-300 px-2 py-1">{log.detail}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

{reportFormat === "personal_pay" && (() => {
              const cycle = getSpecialPayCycle(reportMonth);
              const workerOptions: string[] = Array.from(
                new Set([
                  currentUser.name,
                  ...members.map((m) => m.name),
                  ...records.flatMap((r) => r.workersList.map((w) => w.name)),
                ].filter(Boolean))
              );
              const targetPerson = selectedPersonalWorker || currentUser.name;
              const matchedMember = members.find((m) => m.name === ((currentUser as any)?.name || ""));

              const periodRecs = records
                .filter(
                  (r) =>
                    r.workDate >= cycle.startStr &&
                    r.workDate <= cycle.endStr &&
                    (r.workersList.some((w) => w.name === ((currentUser as any)?.name || "")) || r.workerName === ((currentUser as any)?.name || ""))
                )
                .sort((a, b) => a.workDate.localeCompare(b.workDate));

              let runningBalance = 0;
              let sumEarn = 0;
              let sumDeduct = 0;

              const dailyRows = periodRecs.map((r) => {
                const wEntry = r.workersList.find((w) => w.name === ((currentUser as any)?.name || ""));
                const wp = calcWorkerPayForRecord(r, wEntry, matchedMember?.dailyWage || personalDailyWage || 0, personalOtUnitPrice);
                const otHrs = wp.otHrs;
                const baseWage = wp.baseWage;
                const otPay = wp.otPay + wp.latePay;
                const allow = Number(matchedMember?.allowance || 0) + Number(r.allowanceTotal || 0) + wp.ptPay;
                const matchedOrgSelf = orgMembers.find(
                  (m) =>
                    (currentUser?.email && m.loginId?.toLowerCase() === currentUser.email.toLowerCase()) ||
                    m.name.replace(/\s+/g, "") === (((currentUser as any)?.name || "") as string).replace(/\s+/g, "")
                );
                const selfProf = matchedOrgSelf ? parseMemberProfile(matchedOrgSelf) : null;
                const selfDailyLodging =
                  selfProf && selfProf.housingType !== "dorm" ? 0 : Number(lodgingFeePerDay || 0);
                const earn = baseWage + otPay + allow;
                const deduct = selfDailyLodging + Number(personalDailyAdvance || 0);

                runningBalance += earn - deduct;
                sumEarn += earn;
                sumDeduct += deduct;

                return {
                  id: r.id,
                  workDate: r.workDate,
                  siteName: r.siteName,
                  baseWage,
                  otHrs,
                  otPay,
                  allow,
                  earn,
                  deduct,
                  balance: runningBalance,
                };
              });

              return (
                <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border border-emerald-300 space-y-3">
                {/* 本人向け：債務残高の事前報告通知バナー */}
                {(() => {
                  const myBal = Number(debtBalances[((currentUser as any)?.name || "")] || 0);
                  if (myBal <= 0) return null;
                  const myPending = debtRepayReports.find(
                    (r) => r.personName === ((currentUser as any)?.name || "") && r.status === "pending"
                  );
                  return (
                    <div className="no-print bg-rose-50 border-2 border-rose-400 rounded-lg p-3 space-y-2 text-xs">
                      <div className="font-bold text-rose-900">
                        【通知】債務残高（¥{myBal.toLocaleString()}）の入金事前報告のお願い
                      </div>
                      {(() => {
                        const myTenure = getWorkerTenureYears(((currentUser as any)?.name || ""));
                        const myPlan = debtPlans[((currentUser as any)?.name || "")];
                        const eligibleInstallment = (myTenure >= debtMinTenureYears && Boolean(myPlan?.trusted)) || Boolean(myPlan?.longTermApproved);
                        return (
                          <div className="space-y-1 text-slate-700">
                            <p>
                              基本請求は<strong>週払いの半分を回収（本人同意が必要）</strong>となります。同意いただけない場合は<strong>一括請求</strong>となります。また、退職時に未収がある場合は<strong>退職清算金で相殺処理</strong>されます。
                            </p>
                            {eligibleInstallment && (
                              <p className="text-indigo-800 font-bold">
                                ※ {myPlan?.longTermApproved ? "預け入れ（預り金）実績による長期回収許可対象" : `勤続${myTenure}年（信用対象）`}のため、分割払い／定額払い（長期回収含む）も選択可能です。職長・運転手等の定期手当がある場合は、その手当が優先的に返済へ充当されます。
                              </p>
                            )}
                            {myPlan?.graceUntil && (
                              <p className="bg-sky-50 border border-sky-300 rounded px-2 py-1 text-sky-900 font-bold">
                                【返済猶予・期間延長中】延長期限：{myPlan.graceUntil} まで
                                {myPlan.graceReason ? `（理由：${myPlan.graceReason}）` : ""}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-3 pt-1">
                              <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={Boolean(myPlan?.consentedHalfWeekly)}
                                  onChange={(e) =>
                                    {
                                      updateDebtPlan(((currentUser as any)?.name || ""), {
                                        consentedHalfWeekly: e.target.checked,
                                        planType: e.target.checked ? "half_weekly" : "lump_sum",
                                      });
                                      fetch("/api/admin-settings", {
                                        method: "PATCH",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({
                                          action: "consent_debt_half_weekly",
                                          consentedHalfWeekly: e.target.checked,
                                        }),
                                      }).catch(() => {});
                                    }
                                  }
                                />
                                <span className={myPlan?.consentedHalfWeekly ? "text-emerald-800" : "text-rose-700"}>
                                  {myPlan?.consentedHalfWeekly
                                    ? "週払いの半分回収に同意済み"
                                    : "週払いの半分回収に同意する（未同意の場合は一括請求）"}
                                </span>
                              </label>
                            </div>
                          </div>
                        );
                      })()}
                      {myPending ? (
                        <div className="bg-white border border-emerald-300 rounded px-2.5 py-1.5 text-emerald-800 font-bold">
                          事前報告済み：{myPending.mode === "full" ? "全額入金（基本）" : `一部入金（¥${Number(myPending.amount).toLocaleString()}）`}
                          {myPending.memo ? ` ／ ${myPending.memo}` : ""}（管理者の入金処理待ち）
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={myDebtReportMode}
                            onChange={(e) => setMyDebtReportMode(e.target.value as "full" | "partial")}
                            className="border border-rose-300 rounded px-2 py-1 bg-white font-bold"
                          >
                            <option value="full">全額入金（基本：¥{myBal.toLocaleString()}）</option>
                            <option value="partial">一部入金（金額を指定）</option>
                          </select>
                          {myDebtReportMode === "partial" && (
                            <input
                              type="number"
                              min={1}
                              max={myBal}
                              value={myDebtPartialAmt}
                              onChange={(e) => setMyDebtPartialAmt(e.target.value)}
                              placeholder="一部入金額(円)"
                              className="border border-rose-300 rounded px-2 py-1 bg-white w-32 text-right"
                            />
                          )}
                          <input
                            type="text"
                            value={myDebtReportMemo}
                            onChange={(e) => setMyDebtReportMemo(e.target.value)}
                            placeholder="連絡事項（任意）"
                            className="border border-rose-300 rounded px-2 py-1 bg-white flex-1 min-w-[140px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const amt = myDebtReportMode === "full" ? myBal : Number(myDebtPartialAmt || 0);
                              if (amt <= 0) return;
                              updateDebtRepayReports([
                                {
                                  id: "dr-" + Date.now(),
                                  personName: ((currentUser as any)?.name || ""),
                                  mode: myDebtReportMode,
                                  amount: amt,
                                  memo: myDebtReportMemo.trim(),
                                  status: "pending",
                                  reportedAt: new Date().toISOString().slice(0, 10),
                                },
                                ...debtRepayReports,
                              ]);
                              fetch("/api/admin-settings", {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "report_debt_repay",
                                  mode: myDebtReportMode,
                                  amount: amt,
                                  memo: myDebtReportMemo.trim(),
                                }),
                              }).catch(() => {});
                              setMyDebtPartialAmt("");
                              setMyDebtReportMemo("");
                            }}
                            className="bg-rose-700 hover:bg-rose-800 text-white font-bold px-3 py-1 rounded"
                          >
                            管理者へ事前報告する
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })()}
                {/* 過去36か月 給与明細ダウンロード */}
                <div className="no-print bg-emerald-50/70 border border-emerald-200 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-950">過去36か月分 給与明細ダウンロード（CSV）</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={selectedSalaryDownloadMonth}
                      onChange={(e) => setSelectedSalaryDownloadMonth(e.target.value)}
                      className="border border-emerald-300 rounded px-2 py-1 bg-white text-xs"
                    >
                      {salary36MonthsList.map((ym) => (
                        <option key={ym} value={ym}>{ym}月分</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => downloadSalary36MonthsCsv(((currentUser as any)?.name || ""), selectedSalaryDownloadMonth)}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2.5 py-1 rounded"
                    >
                      選択月をダウンロード
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSalary36MonthsCsv(((currentUser as any)?.name || ""))}
                      className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-2.5 py-1 rounded"
                    >
                      36か月分を一括ダウンロード
                    </button>
                  </div>
                </div>
                  <div className="border-b-2 border-emerald-700 pb-2 flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <span className="text-[10px] font-bold bg-emerald-700 text-white px-2 py-0.5 rounded">
                        個人用・仮の日々残高シミュレーター
                      </span>
                      <h2 className="text-lg font-bold tracking-wider mt-1">
                        仮・日々残高計算（{reportMonth}月度）
                      </h2>
                      <p className="text-[11px] text-slate-600">
                        期間：{cycle.startStr} 〜 {cycle.endStr}（支払目安：{cycle.payStr}）
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-emerald-800 block">現在の仮・累計残高</span>
                      <span className="text-lg font-bold font-mono text-emerald-900">
                        ¥{runningBalance.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {/* 名前選択・仮計算条件（作業員モードでも自分の条件で試算可能） */}
                  <div className="no-print grid grid-cols-2 sm:grid-cols-4 gap-2 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-200 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">対象者</label>
                      <select
                        value={((currentUser as any)?.name || "")}
                        onChange={(e) => setSelectedPersonalWorker(e.target.value)}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white text-xs font-bold"
                      >
                        {workerOptions.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">仮・日当(円)</label>
                      <input
                        type="number"
                        value={matchedMember?.dailyWage || personalDailyWage || ""}
                        placeholder="12000"
                        onChange={(e) => setPersonalDailyWage(Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">寮費/日(円)</label>
                      <input
                        type="number"
                        value={lodgingFeePerDay || ""}
                        placeholder="3000"
                        onChange={(e) => setLodgingFeePerDay(Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">日払い/日(円)</label>
                      <input
                        type="number"
                        value={personalDailyAdvance || ""}
                        placeholder="0"
                        onChange={(e) => setPersonalDailyAdvance(Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2">
                      <div className="text-[10px] text-slate-500">仮・支給計</div>
                      <div className="font-bold font-mono text-slate-900 mt-0.5">
                        ¥{sumEarn.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-red-50/70 border border-red-200 rounded-lg p-2">
                      <div className="text-[10px] text-red-800">仮・控除計(寮費/日払)</div>
                      <div className="font-bold font-mono text-red-900 mt-0.5">
                        ▲¥{sumDeduct.toLocaleString()}
                      </div>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2">
                      <div className="text-[10px] text-emerald-800 font-bold">仮・手残り残高</div>
                      <div className="font-bold font-mono text-emerald-950 mt-0.5">
                        ¥{runningBalance.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-400 text-[11px]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-400 px-1.5 py-1.5 text-left">日付 / 現場</th>
                          <th className="border border-slate-400 px-1.5 py-1.5 text-right">日当＋残業＋手当</th>
                          <th className="border border-slate-400 px-1.5 py-1.5 text-right">寮費・日払</th>
                          <th className="border border-slate-400 px-1.5 py-1.5 text-right bg-emerald-50">仮・累計残高</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyRows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="border border-slate-400 p-4 text-center text-slate-400">
                              該当期間の稼働記録がありません（日当を入れると試算されます）
                            </td>
                          </tr>
                        ) : (
                          dailyRows.map((row) => (
                            <tr key={row.id}>
                              <td className="border border-slate-400 px-1.5 py-1.5">
                                <div className="font-bold">{row.workDate.slice(5)} {row.siteName}</div>
                                {row.otHrs > 0 && (
                                  <div className="text-[9px] text-amber-700">残業 {row.otHrs}h</div>
                                )}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono">
                                ¥{row.earn.toLocaleString()}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono text-red-700">
                                {row.deduct > 0 ? `▲¥${row.deduct.toLocaleString()}` : "-"}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono font-bold bg-emerald-50/40">
                                ¥{row.balance.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        )}
                        {(() => {
                          const so = orgMembers.find(
                            (m) =>
                              (currentUser?.email && m.loginId?.toLowerCase() === currentUser.email.toLowerCase()) ||
                              m.name.replace(/\s+/g, "") === (((currentUser as any)?.name || "") as string).replace(/\s+/g, "")
                          );
                          const pf = so ? parseMemberProfile(so) : null;
                          const hd = pf?.housingType === "company_housing" ? Number(pf.companyHousingMonthlyDeduction || 0) : 0;
                          if (hd <= 0) return null;
                          return (
                            <tr className="bg-amber-50/70">
                              <td className="border border-slate-400 px-1.5 py-1.5 font-bold text-amber-950">
                                🏠 社宅月額控除（月次清算分）
                              </td>
                              <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono">-</td>
                              <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono font-bold text-red-700">
                                ▲¥{hd.toLocaleString()}
                              </td>
                              <td className="border border-slate-400 px-1.5 py-1.5 text-right font-mono font-bold bg-emerald-50/40">
                                ¥{runningBalance.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })()}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    ※本画面は個人の目安計算用です。実際の確定支給額・週払い控除・預り金などは会社発行の支払明細書が正となります。
                  </p>
                </div>
              );
            })()}

            
            {/* 書式⑦：個人支払明細書（特殊締めサイクル・1,000円単位精算・預り金・社宅月額控除対応） */}
            {reportFormat === "pay_statement" && isManagerMode && (() => {
              const cycle = getSpecialPayCycle(reportMonth);
              const stmtTargetName = selectedPersonalWorker || "";
              const stmtNorm = (stmtTargetName || currentUser.name || "").replace(/\s+/g, "");
              const stmtOrgMember = orgMembers.find(
                (m) =>
                  m.name.replace(/\s+/g, "") === stmtNorm ||
                  (!stmtTargetName && currentUser?.email && m.loginId?.toLowerCase() === currentUser.email.toLowerCase())
              );
              const stmtProfile = stmtOrgMember ? parseMemberProfile(stmtOrgMember) : null;
              const stmtHousingType = stmtProfile?.housingType || "dorm";
              const stmtCompanyHousingDeduct =
                stmtHousingType === "company_housing"
                  ? Number(stmtProfile?.companyHousingMonthlyDeduction || 0)
                  : 0;

              const periodRecs = records
                .filter((r) => {
                  if (r.workDate < cycle.startStr || r.workDate > cycle.endStr) return false;
                  if (!stmtTargetName) return true;
                  return (
                    (r.workerName || "").replace(/\s+/g, "") === stmtNorm ||
                    r.workersList.some((w) => (w.name || "").replace(/\s+/g, "") === stmtNorm)
                  );
                })
                .sort((a, b) => a.workDate.localeCompare(b.workDate));

              let totalBasic = 0;
              let totalSkill = 0;
              let totalDriver = 0;
              let totalOvertime = 0;
              let totalOtherAllow = 0;
              let totalLodging = 0;
              let totalWeeklyPaid = 0;

              const rows = periodRecs.map((r) => {
                const wFirst = stmtTargetName
                  ? r.workersList.find((w) => (w.name || "").replace(/\s+/g, "") === stmtNorm) || r.workersList?.[0]
                  : r.workersList?.[0];
                const wp = calcWorkerPayForRecord(
                  r,
                  wFirst,
                  Number(stmtOrgMember?.dailyWage || r.unitPrice || 0),
                  Number(stmtOrgMember?.overtimeRate || r.overtimeUnitPrice || 0)
                );
                const basic = wp.baseWage;
                const allPts = r.workersList.reduce((acc, w) => acc + Number(w.allowancePoints || 0), 0);
                const ptBonus = r.workersList.reduce(
                  (acc, w) => acc + Math.round(Number(w.allowancePoints || 0) * Number(w.payAllowanceUnit ?? allowancePointUnitPrice ?? 500)),
                  0
                );
                const skill = Number(skillPoints || 0) * allowancePointUnitPrice + ptBonus;
                const drv = Number(driverAllowance || 0) + Number(r.carFee || 0);
                const otHrs = r.workersList.reduce((s, w) => s + Number(w.overtimeHours || 0), 0);
                const otRate =
                  r.overtimeUnitPrice && r.overtimeUnitPrice > 0
                    ? r.overtimeUnitPrice
                    : basic > 0
                    ? Math.round((basic / 8) * 1.25)
                    : 0;
                const lateTotal = r.workersList.reduce(
                  (acc, w) =>
                    acc +
                    Math.round(
                      Number(w.lateNightHours || 0) *
                        Number(w.payLateNightRate ?? (basic > 0 ? Math.round((basic / 8) * 0.25) : 0))
                    ),
                  0
                );
                const ot = Math.round(otHrs * otRate) + lateTotal;
                const other = Number(r.allowanceTotal || 0) + (allPts ? 0 : 0);
                const paySum = basic + skill + drv + ot + other;

                const lodging = stmtHousingType === "dorm" ? Number(lodgingFeePerDay || 0) : 0;
                const weekly = Number(r.trainFee || 0) + Number(r.highwayFee || 0) + Number(r.parkingFee || 0);
                const deductSum = lodging + weekly;

                totalBasic += basic;
                totalSkill += skill;
                totalDriver += drv;
                totalOvertime += ot;
                totalOtherAllow += other;
                totalLodging += lodging;
                totalWeeklyPaid += weekly;

                return {
                  id: r.id,
                  workDate: r.workDate,
                  siteName: r.siteName,
                  basic,
                  skill,
                  drv,
                  ot,
                  other,
                  paySum,
                  lodging,
                  weekly,
                  deductSum,
                  netDelta: paySum - deductSum,
                };
              });

              // 現場に出ない日の寮費徴収＆特別連休オプション（寮費減額／日当増加）
              let dormNonWorkDays = 0;
              let dormNonWorkLodging = 0;
              let dormHolidayDiscountTotal = 0;
              let dormHolidayWageBonusTotal = 0;
              const feePerDay = stmtHousingType === "dorm" ? Number(lodgingFeePerDay || 0) : 0;
              const workedDateSet = new Set(periodRecs.map((r: any) => String(r.workDate || "").slice(0, 10)));
              const holidays: any[] = Array.isArray(dormPolicy?.specialHolidays) ? dormPolicy.specialHolidays : [];

              // 対象年月の判定（reportMonth が YYYY-MM または 月番号のどちらでも対応）
              const rmStr = String(reportMonth || "");
              let targetYear = new Date().getFullYear();
              let targetMonthNum = new Date().getMonth() + 1;
              if (/^\d{4}-\d{2}/.test(rmStr)) {
                targetYear = Number(rmStr.slice(0, 4));
                targetMonthNum = Number(rmStr.slice(5, 7));
              } else if (Number(rmStr) >= 1 && Number(rmStr) <= 12) {
                targetMonthNum = Number(rmStr);
              }
              const daysInMonth = new Date(targetYear, targetMonthNum, 0).getDate();

              for (let d = 1; d <= daysInMonth; d++) {
                const ds = `${targetYear}-${String(targetMonthNum).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
                const matchedHoliday = holidays.find((h: any) => h.startDate && h.endDate && ds >= h.startDate && ds <= h.endDate);
                if (workedDateSet.has(ds)) {
                  if (matchedHoliday && Number(matchedHoliday.dailyWageBonus || 0) > 0) {
                    dormHolidayWageBonusTotal += Number(matchedHoliday.dailyWageBonus || 0);
                  }
                } else if (dormPolicy?.chargeNonWorkDays && feePerDay > 0) {
                  dormNonWorkDays += 1;
                  const disc = matchedHoliday ? Math.min(feePerDay, Math.max(0, Number(matchedHoliday.lodgingDiscountPerDay || 0))) : 0;
                  dormHolidayDiscountTotal += disc;
                  dormNonWorkLodging += Math.max(0, feePerDay - disc);
                }
              }

              totalOtherAllow += dormHolidayWageBonusTotal;
              totalLodging += dormNonWorkLodging + stmtCompanyHousingDeduct;

              const gross支給計 = totalBasic + totalSkill + totalDriver + totalOvertime + totalOtherAllow;
              const gross控除計 = totalLodging + totalWeeklyPaid;
              const closingBalance = gross支給計 - gross控除計;
              const payoutAmount = payoutRounding1000
                ? Math.max(0, Math.floor(closingBalance / 1000) * 1000)
                : Math.max(0, closingBalance);
              const carryOverBalance = closingBalance - payoutAmount;

              let running = 0;
              const rowsWithBalance = rows.map((row) => {
                running += row.netDelta;
                return { ...row, runningBalance: running };
              });

              return (
                <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                  <div className="border-b-2 border-slate-800 pb-2 flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">
                        特殊サイクル・1,000円単位精算対応
                      </span>
                      <h2 className="text-lg font-bold tracking-wider mt-1">
                        支払明細書【{cycle.endStr}】
                      </h2>
                      <p className="text-[11px] text-slate-600">
                        氏名：<span className="font-bold text-slate-900">{stmtOrgMember?.name || stmtTargetName || currentUser.name}</span>
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-[10px] font-bold">
                          {HOUSING_TYPE_LABELS[stmtHousingType]}
                          {stmtHousingType === "company_housing" && `（社宅月額控除: ¥${stmtCompanyHousingDeduct.toLocaleString()}）`}
                        </span>
                        {" "}／ 集計期間：{cycle.startStr} 〜 {cycle.endStr} ／ 支払日：{cycle.payStr}
                      </p>
                    </div>
                    <div className="text-right text-[11px]">
                      <p className="font-bold">{currentUser.companyName}</p>
                      <p className="text-slate-500">作成日：{getTodayStr()}</p>
                      <label className="no-print inline-flex items-center gap-1 mt-1 font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={payoutRounding1000}
                          onChange={(e) => setPayoutRounding1000(e.target.checked)}
                        />
                        5,000円単位(週払) / 1,000円単位(清算)
                      </label>
                    </div>
                  </div>

                  <div className="no-print flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-blue-50/70 border border-blue-200 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-blue-950">👤 清算書の対象作業員：</span>
                      <select
                        value={selectedPersonalWorker}
                        onChange={(e) => setSelectedPersonalWorker(e.target.value)}
                        className="px-2.5 py-1 border border-blue-300 rounded bg-white font-bold text-xs"
                      >
                        <option value="">全体 / ログイン本人（{currentUser.name}）</option>
                        {orgMembers.map((om) => {
                          const pf = parseMemberProfile(om);
                          const tag =
                            pf.housingType === "company_housing"
                              ? `社宅:控除¥${pf.companyHousingMonthlyDeduction.toLocaleString()}/月`
                              : HOUSING_TYPE_LABELS[pf.housingType];
                          return (
                            <option key={om.id} value={om.name}>
                              {om.name}（{tag}）
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    {stmtHousingType === "company_housing" ? (
                      <span className="font-extrabold text-rose-700 bg-white px-2.5 py-1 rounded border border-rose-300">
                        🏠 社宅月額控除 ▲¥{stmtCompanyHousingDeduct.toLocaleString()} を控除計へ自動反映中（日額寮費0円）
                      </span>
                    ) : stmtHousingType === "commuter" ? (
                      <span className="font-bold text-sky-800 bg-white px-2.5 py-1 rounded border border-sky-200">
                        🚃 通勤者のため寮費・社宅控除なし（¥0）
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-600">
                        🏢 寮区分：日額寮費（¥{Number(lodgingFeePerDay || 0).toLocaleString()}/日）を適用中
                      </span>
                    )}
                  </div>

                                    <div className="no-print grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        技能・手当ポイント({allowancePointUnitPrice}円/pt)
                      </label>
                      <input
                        type="number"
                        value={skillPoints || ""}
                        placeholder="0"
                        onChange={(e) => setSkillPoints(Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        宿泊費(寮費/日額){dormPolicy?.chargeNonWorkDays ? `（全日徴収: 休${dormNonWorkDays}日分含 / 連休減額-¥${dormHolidayDiscountTotal.toLocaleString()} / 連休日当増+¥${dormHolidayWageBonusTotal.toLocaleString()}）` : ""}
                      </label>
                      <input
                        type="number"
                        value={lodgingFeePerDay || ""}
                        placeholder="3000"
                        onChange={(e) => setLodgingFeePerDay(Number(e.target.value))}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-amber-900 mb-0.5">
                        個人預かり金(メモ)
                      </label>
                      <input
                        type="number"
                        value={personalHeldAmount || ""}
                        placeholder="16000"
                        onChange={(e) => setPersonalHeldAmount(Number(e.target.value))}
                        className="w-full px-2 py-1 border border-amber-300 rounded bg-white font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-600 text-[10px]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-600 px-1 py-1 text-left">日</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">基本</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">技能(500円)</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">運転</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">時間外</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">その他</th>
                          <th className="border border-slate-600 px-1 py-1 text-right bg-slate-200/60">支給計</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">宿泊費</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">週払/他</th>
                          <th className="border border-slate-600 px-1 py-1 text-right">累計残金</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rowsWithBalance.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="border border-slate-600 p-4 text-center text-slate-400">
                              この締め期間（{cycle.startStr} 〜 {cycle.endStr}）の記録がありません
                            </td>
                          </tr>
                        ) : (
                          rowsWithBalance.map((row) => (
                            <tr key={row.id}>
                              <td className="border border-slate-600 px-1 py-1 whitespace-nowrap font-medium">
                                {row.workDate.slice(5)}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono">
                                {row.basic ? row.basic.toLocaleString() : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono">
                                {row.skill ? row.skill.toLocaleString() : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono">
                                {row.drv ? row.drv.toLocaleString() : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono">
                                {row.ot ? row.ot.toLocaleString() : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono">
                                {row.other ? row.other.toLocaleString() : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono font-bold bg-slate-50">
                                {row.paySum ? row.paySum.toLocaleString() : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono text-red-700">
                                {row.lodging ? `▲${row.lodging.toLocaleString()}` : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono text-red-700">
                                {row.weekly ? `▲${row.weekly.toLocaleString()}` : ""}
                              </td>
                              <td className="border border-slate-600 px-1 py-1 text-right font-mono font-bold">
                                {row.runningBalance.toLocaleString()}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {rowsWithBalance.length > 0 && (
                        <tfoot>
                          <tr className="bg-slate-100 font-bold">
                            <td className="border border-slate-600 px-1 py-1.5">合計</td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {totalBasic.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {totalSkill.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {totalDriver.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {totalOvertime.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {totalOtherAllow.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {gross支給計.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono text-red-700">
                              ▲{totalLodging.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono text-red-700">
                              ▲{totalWeeklyPaid.toLocaleString()}
                            </td>
                            <td className="border border-slate-600 px-1 py-1.5 text-right font-mono">
                              {closingBalance.toLocaleString()}
                            </td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                    <div className="bg-slate-50 border border-slate-300 rounded p-2">
                      <span className="text-[10px] text-slate-500 block">締め残高（差引）</span>
                      <span className="font-bold font-mono text-sm">
                        ¥{closingBalance.toLocaleString()}
                      </span>
                    </div>
                    <div className="bg-emerald-50 border border-emerald-300 rounded p-2">
                      <span className="text-[10px] text-emerald-800 font-bold block">
                        今回払い出し額（{payoutRounding1000 ? "1,000円単位" : "全額"}）
                      </span>
                      <span className="font-bold font-mono text-sm text-emerald-950">
                        ¥{payoutAmount.toLocaleString()}
                      </span>
                      {payoutRounding1000 && (
                        <span className="text-[10px] text-slate-600 block">
                          翌期持ち越し端数：¥{carryOverBalance.toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div className="bg-amber-50 border border-amber-300 rounded p-2">
                      <span className="text-[10px] text-amber-900 font-bold block">
                        個人預かり金（使いすぎ防止メモ）
                      </span>
                      <span className="font-bold font-mono text-sm text-amber-950">
                        ¥{(personalHeldAmount || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-amber-800 block">
                        ※給与精算とは別枠の個人預かり
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}

            
            {/* 会社管理用 払い出し一覧表（日払い受領表 ＆ 週払い・清算受領表／臨時追加・手当清算対応） */}
            {reportFormat === "payout_list" && isManagerMode && (() => {
              const cycle = getSpecialPayCycle(reportMonth);
              const weeklyRange = getWeeklyPayRange(weeklyRefDate);
              const candidateNames: string[] = Array.from(
                new Set([
                  ...members.map((m) => m.name),
                  ...monthlyRecords.flatMap((r) => r.workersList.map((w) => w.name)),
                  currentUser.name,
                ].filter(Boolean))
              );

              const baseItems = candidateNames.map((personName, idx) => {
                const matchedMember = members.find((m) => m.name === personName);
                const savedType = payoutTypeMap[personName] || "清算額";

                const targetRecs =
                  payoutSheetTab === "daily"
                    ? records.filter(
                        (r) =>
                          r.workDate === dailyPayoutDate &&
                          (r.workersList.some((w) => w.name === personName) || r.workerName === personName)
                      )
                    : (savedType === "週払い" || savedType === "日払＋週払")
                    ? records.filter(
                        (r) =>
                          r.workDate >= weeklyRange.startStr &&
                          r.workDate <= weeklyRange.endStr &&
                          (r.workersList.some((w) => w.name === personName) || r.workerName === personName)
                      )
                    : monthlyRecords.filter(
                        (r) =>
                          r.workersList.some((w) => w.name === personName) || r.workerName === personName
                      );

                let sumBase = 0;
                let sumOtExclAllowance = 0;
                let sumAllowOnly = 0;
                let sumDeduct = 0;

                targetRecs.forEach((r) => {
                  const wEntry = r.workersList.find((w) => w.name === personName);
                  const fallbackBase =
                    r.billingMode === "individual"
                      ? (wEntry?.customUnitPrice ?? r.unitPrice ?? matchedMember?.dailyWage ?? 0)
                      : (matchedMember?.dailyWage || r.unitPrice || 0);
                  const wp = calcWorkerPayForRecord(r, wEntry, fallbackBase, Number(r.overtimeUnitPrice || 0));
                  const base = wp.baseWage;
                  const ot = wp.otPay + wp.latePay;
                  const allow = Number(matchedMember?.allowance || 0) + Number(r.allowanceTotal || 0) + wp.ptPay;
                  sumBase += base;
                  sumOtExclAllowance += ot;
                  sumAllowOnly += allow;
                  sumDeduct += Number(r.trainFee || 0) + Number(r.highwayFee || 0) + Number(r.parkingFee || 0);
                });

                // 週払いは「前週火曜〜当週月曜」の「手当を除いた残高」がベース
                const payoutOrgM = orgMembers.find(
                  (m) => m.name.replace(/\s+/g, "") === (personName || "").replace(/\s+/g, "")
                );
                const payoutProf = payoutOrgM ? parseMemberProfile(payoutOrgM) : null;
                const payoutCompanyHousingDeduct =
                  payoutProf?.housingType === "company_housing"
                    ? Number(payoutProf.companyHousingMonthlyDeduction || 0)
                    : 0;
                const weeklyBalanceExclAllowance = Math.max(0, sumBase + sumOtExclAllowance - sumDeduct);
                const rawNet =
                  payoutSheetTab === "daily"
                    ? Math.max(0, sumBase)
                    : savedType === "日払い"
                    ? Math.max(0, sumOtExclAllowance + sumAllowOnly)
                    : (savedType === "週払い" || savedType === "日払＋週払")
                    ? weeklyBalanceExclAllowance
                    : Math.max(
                        0,
                        sumBase + sumOtExclAllowance + sumAllowOnly - sumDeduct - payoutCompanyHousingDeduct
                      );

                const defaultPayout =
                  payoutSheetTab === "daily"
                    ? Math.floor(rawNet / 1000) * 1000
                    : (savedType === "週払い" || savedType === "日払＋週払")
                    ? Math.min(30000, Math.floor(weeklyBalanceExclAllowance / 5000) * 5000)
                    : payoutRounding1000
                    ? Math.floor(rawNet / 1000) * 1000
                    : rawNet;

                const rowKey = `${payoutSheetTab}::${personName}`;
                const amount =
                  payoutAmountMap[rowKey] !== undefined ? payoutAmountMap[rowKey] : defaultPayout;
                const method = payoutMethodMap[rowKey] || "現金渡し";
                const received = Boolean(payoutCheckedMap[rowKey]);
                const displayType =
                  payoutSheetTab === "daily"
                    ? "日払い"
                    : savedType === "日払い"
                    ? "手当清算(日払者)"
                    : savedType;

                return {
                  key: `${rowKey}-${idx}`,
                  rowKey,
                  name: personName,
                  savedType,
                  displayType,
                  amount,
                  method,
                  received,
                  shiftCount: targetRecs.length,
                  isExtra: false,
                  note: savedType === "日払い" && payoutSheetTab === "weekly_settlement" ? "日払い者の手当清算分" : savedType === "日払＋週払" ? "日払い・週払い併用" : "",
                };
              });

              // タブに応じた基本表示（日払い表は日払い設定者＋当日稼働者、週払/清算表は全員）
              const filteredBase =
                payoutSheetTab === "daily"
                  ? baseItems.filter((it) => it.savedType === "日払い" || it.savedType === "日払＋週払" || it.shiftCount > 0)
                  : baseItems;

              const currentExtras = extraPayouts.filter((ex) => ex.sheet === payoutSheetTab);
              const dailyCardReqs =
                payoutSheetTab === "daily"
                  ? cardRequests.filter((cr) => cr.date === dailyPayoutDate)
                  : [];

              const totalPayout =
                filteredBase.reduce((s, i) => s + Number(i.amount || 0), 0) +
                currentExtras.reduce((s, i) => s + Number(i.amount || 0), 0) +
                dailyCardReqs.reduce((s, i) => s + Number(i.amount || 0), 0);

              const totalCount = filteredBase.length + currentExtras.length + dailyCardReqs.length;
              const receivedCount =
                filteredBase.filter((i) => i.received).length +
                currentExtras.filter((i) => i.received).length +
                dailyCardReqs.filter((i) => i.received).length;

              const cashSum =
                filteredBase.filter((i) => i.method === "現金渡し").reduce((s, i) => s + i.amount, 0) +
                currentExtras.filter((i) => i.method === "現金渡し").reduce((s, i) => s + i.amount, 0) +
                dailyCardReqs.filter((i) => i.method === "現金渡し").reduce((s, i) => s + i.amount, 0);

              const bankSum =
                filteredBase.filter((i) => i.method === "振込受領").reduce((s, i) => s + i.amount, 0) +
                currentExtras.filter((i) => i.method === "振込受領").reduce((s, i) => s + i.amount, 0) +
                dailyCardReqs.filter((i) => i.method === "振込受領").reduce((s, i) => s + i.amount, 0);

              const handleAddExtraPayout = (e: React.FormEvent) => {
                e.preventDefault();
                if (!extraName.trim() || extraAmount <= 0) {
                  showToast("氏名と臨時払い出し金額を入力してください");
                  return;
                }
                setExtraPayouts([
                  ...extraPayouts,
                  {
                    id: String(Date.now()),
                    sheet: payoutSheetTab,
                    name: extraName.trim(),
                    payType: payoutSheetTab === "daily" ? "日払い" : "週払い",
                    amount: Number(extraAmount),
                    method: "現金渡し",
                    note: extraNote.trim() || "臨時対応",
                    received: false,
                  },
                ]);
                setExtraName("");
                setExtraAmount(0);
                setExtraNote("");
                showToast("臨時の払い出し行を追加しました");
              };

              const exportExcelCsv = () => {
                const sheetLabel = payoutSheetTab === "daily" ? `日払い受領表_${dailyPayoutDate}` : `週払い清算受領表_${reportMonth}`;
                const headers = ["種別", "名前", "支払い区別", "払い出し金額", "受領方法", "受領チェック", "備考"];
                const rows = [
                  ...filteredBase.map((it) => [
                    payoutSheetTab === "daily" ? dailyPayoutDate : reportMonth,
                    it.name,
                    it.displayType,
                    String(it.amount),
                    it.method,
                    it.received ? "受領済" : "未受領",
                    it.note,
                  ]),
                  ...currentExtras.map((ex) => [
                    payoutSheetTab === "daily" ? dailyPayoutDate : reportMonth,
                    ex.name,
                    `臨時(${ex.payType})`,
                    String(ex.amount),
                    ex.method,
                    ex.received ? "受領済" : "未受領",
                    ex.note,
                  ]),
                ];
                rows.push(["合計", "", "", String(totalPayout), "", `${receivedCount}/${totalCount}名済`, ""]);
                const csv =
                  "\uFEFF" +
                  [headers, ...rows]
                    .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
                    .join("\n");
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `${sheetLabel}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                showToast("Excel用CSVファイルをダウンロードしました");
              };

              return (
                <div className="print-sheet bg-white p-4 sm:p-5 rounded-xl shadow-sm border-2 border-slate-800 space-y-3 text-slate-900">
                  <div className="no-print flex rounded-lg border border-slate-300 overflow-hidden text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setPayoutSheetTab("daily")}
                      className={`flex-1 py-2 ${payoutSheetTab === "daily" ? "bg-amber-600 text-white" : "bg-slate-50 text-slate-700"}`}
                    >
                      ① 日払い受領表（日別・臨時日払）
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayoutSheetTab("weekly_settlement")}
                      className={`flex-1 py-2 ${payoutSheetTab === "weekly_settlement" ? "bg-emerald-800 text-white" : "bg-slate-50 text-slate-700"}`}
                    >
                      ② 週払い・清算受領表（5,000円/1,000円・手当清算）
                    </button>
                  </div>

                  <div className="border-b-2 border-slate-800 pb-2 flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <span className="text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">
                        {payoutSheetTab === "daily" ? "日払い受領管理表" : "週払い・清算受領管理表（株式会社第一管理基準）"}
                      </span>
                      <h2 className="text-lg font-bold tracking-wider mt-1">
                        {payoutSheetTab === "daily"
                          ? `日払い受領一覧表（${dailyPayoutDate}）`
                          : `週払い・清算 払い出し一覧表（${reportMonth}月度）`}
                      </h2>
                      <p className="text-[11px] text-slate-600">
                        {payoutSheetTab === "daily"
                          ? "※日払い者の手当関係は清算日に受領。月払い者の臨時日払いも下から追加可能。"
                          : `精算：${cycle.startStr}〜${cycle.endStr} ／ 週払(手当除残高・5,000円単位・上限3万円)：${weeklyRange.label}`}
                      </p>
                    </div>
                    <div className="text-right space-y-1">
                      <div className="text-[10px] text-slate-500">
                        払い出し総額（受領済 {receivedCount}/{totalCount}名）
                      </div>
                      <div className="text-base font-bold font-mono text-emerald-900">
                        ¥{totalPayout.toLocaleString()}
                      </div>
                      <div className="no-print flex items-center gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={exportExcelCsv}
                          className="inline-flex items-center gap-1 bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold px-2.5 py-1 rounded"
                        >
                          <Download className="w-3 h-3" /> Excel(CSV)
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold px-2.5 py-1 rounded"
                        >
                          <Printer className="w-3 h-3" /> PDF出力
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="no-print bg-slate-50 border border-slate-200 rounded-lg p-2 flex items-center justify-between gap-2 text-xs">
                    {payoutSheetTab === "daily" ? (
                      <>
                        <span className="font-bold text-slate-700">日払い対象日:</span>
                        <input
                          type="date"
                          value={dailyPayoutDate}
                          onChange={(e) => setDailyPayoutDate(e.target.value)}
                          className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                      </>
                    ) : (
                      <>
                        <span className="font-bold text-slate-700">週払い基準日（前週火曜〜当週月曜）:</span>
                        <input
                          type="date"
                          value={weeklyRefDate}
                          onChange={(e) => setWeeklyRefDate(e.target.value)}
                          className="px-2 py-1 border border-slate-300 rounded bg-white text-xs"
                        />
                      </>
                    )}
                  </div>

                  {/* 臨時払い出し追加（月払い者が臨時で日払い・週払いを受けるとき用） */}
                  <form onSubmit={handleAddExtraPayout} className="no-print bg-amber-50/70 border border-amber-200 rounded-lg p-2 flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-bold text-amber-900 text-[11px]">＋ 臨時払い出し追加:</span>
                    <input
                      type="text"
                      placeholder="氏名（例：月払い者の臨時）"
                      value={extraName}
                      onChange={(e) => setExtraName(e.target.value)}
                      className="px-2 py-1 border border-amber-300 rounded bg-white text-xs w-36"
                    />
                    <input
                      type="number"
                      placeholder="金額(円)"
                      value={extraAmount || ""}
                      onChange={(e) => setExtraAmount(Number(e.target.value))}
                      className="px-2 py-1 border border-amber-300 rounded bg-white text-xs w-24 font-mono"
                    />
                    <input
                      type="text"
                      placeholder="備考（臨時日払・手当など）"
                      value={extraNote}
                      onChange={(e) => setExtraNote(e.target.value)}
                      className="px-2 py-1 border border-amber-300 rounded bg-white text-xs flex-1 min-w-[110px]"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded text-[11px]"
                    >
                      追加
                    </button>
                  </form>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-700 text-[11px]">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="border border-slate-700 px-1.5 py-1.5 text-center w-12">受領</th>
                          <th className="border border-slate-700 px-2 py-1.5 text-left">名前</th>
                          <th className="border border-slate-700 px-1.5 py-1.5 text-center w-28">支払い区別</th>
                          <th className="border border-slate-700 px-2 py-1.5 text-right w-28">払い出し金額</th>
                          <th className="border border-slate-700 px-1.5 py-1.5 text-center w-28">受領方法</th>
                          <th className="border border-slate-700 px-2 py-1.5 text-center w-28">受領サイン欄</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dailyCardReqs.map((cr) => (
                          <tr key={cr.id} className={cr.received ? "bg-indigo-50/70" : "bg-indigo-50/30"}>
                            <td className="border border-slate-700 px-1.5 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={cr.received}
                                onChange={(e) => handleToggleCardRequestReceived(cr.id, e.target.checked)}
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                              />
                            </td>
                            <td className="border border-slate-700 px-2 py-2 font-bold">
                              <div className="flex items-center gap-1 flex-wrap">
                                <span>{cr.workerName}</span>
                                <span className="text-[9px] bg-indigo-600 text-white px-1.5 py-0.5 rounded">
                                  💳 カード出金申請
                                </span>
                              </div>
                              <div className="text-[9px] text-indigo-800 font-normal">{cr.note}</div>
                            </td>
                            <td className="border border-slate-700 px-1 py-1.5 text-center font-bold text-indigo-900">
                              日払い(カード)
                            </td>
                            <td className="border border-slate-700 px-1.5 py-1.5 text-right font-mono font-bold text-indigo-950">
                              ¥{cr.amount.toLocaleString()}
                            </td>
                            <td className="border border-slate-700 px-1 py-1.5 text-center text-[11px]">
                              {cr.method}
                            </td>
                            <td className="border border-slate-700 px-2 py-2 h-12 align-bottom">
                              <div className="border-b border-dotted border-slate-400 text-[9px] text-slate-400 text-right">
                                {cr.received ? "✓ 支払完了" : "サイン / 印"}
                              </div>
                            </td>
                          </tr>
                        ))}
                        {filteredBase.map((item) => (
                          <tr key={item.key} className={item.received ? "bg-emerald-50/50" : ""}>
                            <td className="border border-slate-700 px-1.5 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={item.received}
                                onChange={(e) =>
                                  setPayoutCheckedMap({
                                    ...payoutCheckedMap,
                                    [item.rowKey]: e.target.checked,
                                  })
                                }
                                className="w-4 h-4 accent-emerald-600 cursor-pointer"
                              />
                            </td>
                            <td className="border border-slate-700 px-2 py-2 font-bold">
                              <div>{item.name}</div>
                              <div className="text-[9px] text-slate-500 font-normal">
                                {item.note ? item.note : `対象出向: ${item.shiftCount}件`}
                              </div>
                            </td>
                            <td className="border border-slate-700 px-1 py-1.5 text-center">
                              <select
                                value={item.savedType}
                                onChange={(e) =>
                                  setPayoutTypeMap({
                                    ...payoutTypeMap,
                                    [item.name]: e.target.value as "日払い" | "週払い" | "日払＋週払" | "清算額",
                                  })
                                }
                                className="px-1.5 py-1 border border-slate-300 rounded bg-white text-[11px] font-bold"
                              >
                                <option value="日払い">日払い</option>
                                <option value="週払い">週払い</option>
                                <option value="日払＋週払">日払＋週払</option>
                                <option value="清算額">月払/清算</option>
                              </select>
                            </td>
                            <td className="border border-slate-700 px-1.5 py-1.5 text-right">
                              <input
                                type="number"
                                value={item.amount || ""}
                                onChange={(e) =>
                                  setPayoutAmountMap({
                                    ...payoutAmountMap,
                                    [item.rowKey]: Number(e.target.value),
                                  })
                                }
                                className="w-24 px-1.5 py-1 border border-slate-300 rounded bg-white text-right font-mono font-bold text-xs"
                              />
                            </td>
                            <td className="border border-slate-700 px-1 py-1.5 text-center">
                              <select
                                value={item.method}
                                onChange={(e) =>
                                  setPayoutMethodMap({
                                    ...payoutMethodMap,
                                    [item.rowKey]: e.target.value as
                                      | "現金渡し"
                                      | "振込受領"
                                      | "そのほか受領",
                                  })
                                }
                                className="px-1.5 py-1 border border-slate-300 rounded bg-white text-[11px]"
                              >
                                <option value="現金渡し">現金渡し</option>
                                <option value="振込受領">振込受領</option>
                                <option value="そのほか受領">そのほか受領</option>
                              </select>
                            </td>
                            <td className="border border-slate-700 px-2 py-2 h-12 align-bottom">
                              <div className="border-b border-dotted border-slate-400 text-[9px] text-slate-400 text-right">
                                {item.received ? "✓ 受領確認" : "サイン / 印"}
                              </div>
                            </td>
                          </tr>
                        ))}

                        {currentExtras.map((ex) => (
                          <tr key={ex.id} className={ex.received ? "bg-amber-50/70" : "bg-amber-50/30"}>
                            <td className="border border-slate-700 px-1.5 py-2 text-center">
                              <input
                                type="checkbox"
                                checked={ex.received}
                                onChange={(e) =>
                                  setExtraPayouts(
                                    extraPayouts.map((x) =>
                                      x.id === ex.id ? { ...x, received: e.target.checked } : x
                                    )
                                  )
                                }
                                className="w-4 h-4 accent-amber-600 cursor-pointer"
                              />
                            </td>
                            <td className="border border-slate-700 px-2 py-2 font-bold">
                              <div>{ex.name}</div>
                              <div className="text-[9px] text-amber-800 font-normal">
                                臨時：{ex.note}
                              </div>
                            </td>
                            <td className="border border-slate-700 px-1 py-1.5 text-center font-bold text-amber-900">
                              臨時({ex.payType})
                            </td>
                            <td className="border border-slate-700 px-1.5 py-1.5 text-right font-mono font-bold">
                              ¥{ex.amount.toLocaleString()}
                            </td>
                            <td className="border border-slate-700 px-1 py-1.5 text-center">
                              <select
                                value={ex.method}
                                onChange={(e) =>
                                  setExtraPayouts(
                                    extraPayouts.map((x) =>
                                      x.id === ex.id
                                        ? {
                                            ...x,
                                            method: e.target.value as
                                              | "現金渡し"
                                              | "振込受領"
                                              | "そのほか受領",
                                          }
                                        : x
                                    )
                                  )
                                }
                                className="px-1.5 py-1 border border-slate-300 rounded bg-white text-[11px]"
                              >
                                <option value="現金渡し">現金渡し</option>
                                <option value="振込受領">振込受領</option>
                                <option value="そのほか受領">そのほか受領</option>
                              </select>
                            </td>
                            <td className="border border-slate-700 px-2 py-2 h-12 align-bottom">
                              <div className="border-b border-dotted border-slate-400 text-[9px] text-slate-400 text-right">
                                {ex.received ? "✓ 受領確認" : "サイン / 印"}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-emerald-50 font-bold text-xs">
                          <td colSpan={3} className="border border-slate-700 px-2 py-2 text-right">
                            払い出し合計（受領 {receivedCount}/{totalCount}名）
                          </td>
                          <td className="border border-slate-700 px-2 py-2 text-right font-mono text-emerald-950">
                            ¥{totalPayout.toLocaleString()}
                          </td>
                          <td colSpan={2} className="border border-slate-700 px-2 py-2 text-[11px] text-slate-600">
                            現金: ¥{cashSum.toLocaleString()} ／ 振込: ¥{bankSum.toLocaleString()}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              );
            })()}

            {reportFormat === "ky_single" && targetRecord && (
              <div className="no-print mb-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => handleStartEditRecord(targetRecord)}
                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg shadow-sm"
                >
                  ✏️ このKY・日報を編集・追記する
                </button>
              </div>
            )}

            {/* 書式②：KY記録表（個人） */}
            {reportFormat === "ky_single" && targetRecord && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-slate-300 space-y-4">
                <div className="border-b-2 border-slate-800 pb-2 flex items-end justify-between">
                  <div>
                    <h2 className="text-lg font-bold tracking-wider">KY活動記録表 兼 作業日報</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      顧客：{targetRecord.customerName} ／ 現場：{targetRecord.siteName}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold">作業日：{targetRecord.workDate}</p>
                    <p className="text-slate-500">KY_NO: {targetRecord.slipNo}</p>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <tbody>
                    <tr>
                      <th className="border border-slate-400 bg-slate-100 px-2 py-1.5 text-left w-24">
                        作業員氏名
                      </th>
                      <td className="border border-slate-400 px-2 py-1.5 font-bold">
                        {targetRecord.workerName}（{targetRecord.jobType}）
                      </td>
                      <th className="border border-slate-400 bg-slate-100 px-2 py-1.5 text-left w-20">
                        体温
                      </th>
                      <td className="border border-slate-400 px-2 py-1.5">
                        {targetRecord.temperature} ℃
                      </td>
                    </tr>
                    <tr>
                      <th className="border border-slate-400 bg-slate-100 px-2 py-1.5 text-left">
                        作業内容
                      </th>
                      <td colSpan={3} className="border border-slate-400 px-2 py-1.5">
                        {targetRecord.workSummary || "-"}
                      </td>
                    </tr>
                    <tr>
                      <th className="border border-slate-400 bg-slate-100 px-2 py-1.5 text-left">
                        始業確認
                      </th>
                      <td colSpan={3} className="border border-slate-400 px-2 py-1.5">
                        {[
                          targetRecord.checks.procedure && "☑手順確認",
                          targetRecord.checks.site && "☑現場確認",
                          targetRecord.checks.equipment && "☑設備確認",
                          targetRecord.checks.health && "☑体調良",
                          targetRecord.checks.breakfast && "☑朝食",
                        ]
                          .filter(Boolean)
                          .join(" ") || "未チェック"}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-2 py-1.5 text-left">場所・作業内容</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">危険予知</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">安全対策</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-center w-16">評価</th>
                    </tr>
                  </thead>
                  <tbody>
                    {targetRecord.details.map((d, i) => (
                      <tr key={i}>
                        <td className="border border-slate-400 px-2 py-2 align-top">
                          <div className="font-bold">[{d.shift}] {d.location}</div>
                          <div className="text-slate-600 mt-0.5">{d.workContent}</div>
                        </td>
                        <td className="border border-slate-400 px-2 py-2 align-top">{d.hazard}</td>
                        <td className="border border-slate-400 px-2 py-2 align-top">{d.measure}</td>
                        <td className="border border-slate-400 px-2 py-2 text-center align-top font-bold">
                          {d.probBefore * d.sevBefore} → {d.probAfter * d.sevAfter}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="border border-slate-400 bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-bold">最重点安全目標：</span>
                  {targetRecord.safetyGoal}
                </div>

                <div className="pt-2">
                  <p className="text-xs font-bold text-slate-700 mb-1.5">
                    お客様確認サイン（受領印）
                  </p>
                  <SignaturePad
                    existingSignature={targetRecord.signatureDataUrl}
                    onSave={(url) => handleSaveSignature(targetRecord.id, url)}
                    onClear={() => handleClearSignature(targetRecord.id)}
                  />
                </div>
              </div>
            )}

            {/* 書式③：班まとめ日報 */}
            {reportFormat === "team" && targetRecord && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-slate-300 space-y-4">
                <div className="border-b-2 border-slate-800 pb-2 flex items-end justify-between">
                  <div>
                    <span className="text-[10px] font-bold bg-slate-800 text-white px-2 py-0.5 rounded">
                      班・会社まとめ出力
                    </span>
                    <h2 className="text-lg font-bold tracking-wider mt-1">
                      現場KY活動 ＆ 作業日報（一括）
                    </h2>
                    <p className="text-xs text-slate-600">
                      顧客：{targetRecord.customerName} ／ 現場：{targetRecord.siteName}
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <p className="font-bold">作業日：{targetRecord.workDate}</p>
                    <p className="text-slate-500">提出人数：{teamRecords.length} 名</p>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold mb-1">1. 入場作業員・健康状態一覧</h3>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 px-2 py-1 text-left">作業員名</th>
                        <th className="border border-slate-400 px-2 py-1 text-left">職種</th>
                        <th className="border border-slate-400 px-2 py-1 text-center">体温</th>
                        <th className="border border-slate-400 px-2 py-1 text-center">始業確認</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamRecords.map((tr) => (
                        <tr key={tr.id}>
                          <td className="border border-slate-400 px-2 py-1 font-bold">
                            {tr.workerName}
                          </td>
                          <td className="border border-slate-400 px-2 py-1">{tr.jobType}</td>
                          <td className="border border-slate-400 px-2 py-1 text-center">
                            {tr.temperature}℃
                          </td>
                          <td className="border border-slate-400 px-2 py-1 text-center">
                            {tr.checks.health ? "良好" : "要確認"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div>
                  <h3 className="text-xs font-bold mb-1">2. 本日の危険予知・対策まとめ</h3>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-400 px-2 py-1 text-left w-24">作業員</th>
                        <th className="border border-slate-400 px-2 py-1 text-left">危険予知</th>
                        <th className="border border-slate-400 px-2 py-1 text-left">安全対策</th>
                      </tr>
                    </thead>
                    <tbody>
                      {teamRecords.flatMap((tr) =>
                        tr.details.map((d, idx) => (
                          <tr key={`${tr.id}-${idx}`}>
                            <td className="border border-slate-400 px-2 py-1.5 font-bold">
                              {tr.workerName}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5">{d.hazard}</td>
                            <td className="border border-slate-400 px-2 py-1.5">{d.measure}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="pt-1">
                  <p className="text-xs font-bold text-slate-700 mb-1.5">
                    元請・お客様確認サイン（班まとめ承認）
                  </p>
                  <SignaturePad
                    existingSignature={targetRecord.signatureDataUrl}
                    onSave={(url) => handleSaveSignature(targetRecord.id, url)}
                    onClear={() => handleClearSignature(targetRecord.id)}
                  />
                </div>
              </div>
            )}

            {/* 書式④：月間実績一覧 */}
            {reportFormat === "monthly" && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-slate-300 space-y-4">
                <div className="border-b-2 border-slate-800 pb-2 flex items-end justify-between">
                  <div>
                    <h2 className="text-lg font-bold tracking-wider">
                      月間KY活動 ＆ 作業実績一覧表
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      対象月：{reportMonth}月分 ／ 現場：
                      {reportSiteForMonthly === "ALL" ? "全現場" : reportSiteForMonthly}
                    </p>
                  </div>
                  <div className="text-right text-xs font-bold">
                    稼働日数：{monthlyRecords.length} 日
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-400 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-1.5 py-1.5 text-left w-20">日付</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-left">顧客 / 現場</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-center w-16">
                        人工/残業
                      </th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-left">主な対策</th>
                      <th className="border border-slate-400 px-1.5 py-1.5 text-center w-14">受領</th>
                    </tr>
                  </thead>
                  <tbody>
                    {monthlyRecords.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="border border-slate-400 p-4 text-center text-slate-400"
                        >
                          該当月の記録がありません
                        </td>
                      </tr>
                    ) : (
                      monthlyRecords.map((mr) => {
                        const ot = mr.workersList.reduce(
                          (s, w) => s + Number(w.overtimeHours || 0),
                          0
                        );
                        return (
                          <tr key={mr.id}>
                            <td className="border border-slate-400 px-1.5 py-1.5 font-medium">
                              {mr.workDate}
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5">
                              <div className="font-bold">{mr.siteName}</div>
                              <div className="text-slate-500 text-[10px]">{mr.customerName}</div>
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold">
                              {Math.max(mr.workersList.length, 1)}人工
                              {ot > 0 && <div className="text-[10px] text-amber-700">残{ot}h</div>}
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5">
                              {mr.details[0]?.measure || "-"}
                            </td>
                            <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold">
                              {mr.signatureDataUrl ? "済" : "-"}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 書式⑤：個人出納帳（私生活・端末内保存＆印刷対応） */}
            {(reportFormat as string) === "cashbook" && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-indigo-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-indigo-800 pb-2">
                  <div>
                    <h2 className="text-lg font-bold text-indigo-950">個人出納帳（私生活）</h2>
                    <PersonalCashbookAnalytics items={cashbookItems} month={cbMonth} />
                    <p className="text-xs text-slate-600 mt-0.5">対象月：{reportMonth}月分（端末内保存・そのまま印刷/PDF出力）</p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs font-bold">
                    <span className="text-emerald-700">
                      収入: ¥{cashbookItems.filter((i) => i.type === "income").reduce((s, i) => s + Number(i.amount || 0), 0).toLocaleString()}
                    </span>
                    <span className="text-rose-700">
                      支出: ¥{cashbookItems.filter((i) => i.type === "expense").reduce((s, i) => s + Number(i.amount || 0), 0).toLocaleString()}
                    </span>
                    <span className="text-indigo-900">
                      残高: ¥{(
                        cashbookItems.filter((i) => i.type === "income").reduce((s, i) => s + Number(i.amount || 0), 0) -
                        cashbookItems.filter((i) => i.type === "expense").reduce((s, i) => s + Number(i.amount || 0), 0)
                      ).toLocaleString()}
                    </span>
                  </div>
                </div>

                <form onSubmit={handleAddCashbookItem} className="no-print grid grid-cols-1 sm:grid-cols-5 gap-2 bg-indigo-50/70 p-3 rounded-lg border border-indigo-200 text-xs">
                  <input
                    type="date"
                    value={cbDate}
                    onChange={(e) => setCbDate(e.target.value)}
                    className="px-2 py-1.5 border rounded bg-white"
                  />
                  <select
                    value={cbType}
                    onChange={(e) => setCbType(e.target.value as "income" | "expense")}
                    className="px-2 py-1.5 border rounded bg-white"
                  >
                    <option value="expense">支出 (-)</option>
                    <option value="income">収入 (+)</option>
                  </select>
                  <input
                    type="number"
                    value={cbAmount || ""}
                    onChange={(e) => setCbAmount(Number(e.target.value) || 0)}
                    placeholder="金額"
                    className="px-2 py-1.5 border rounded bg-white"
                  />
                  <input
                    type="text"
                    value={cbMemo}
                    onChange={(e) => setCbMemo(e.target.value)}
                    placeholder="項目・メモ"
                    className="px-2.5 py-1.5 border rounded bg-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                  >
                    記録する
                  </button>
                </form>

                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-2 py-1.5 text-left">日付</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">区分</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">項目・メモ</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-right">金額</th>
                      <th className="no-print border border-slate-400 px-2 py-1.5 text-center">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cashbookItems.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="border border-slate-400 p-4 text-center text-slate-400">
                          出納記録がありません（上のフォームから追加できます）
                        </td>
                      </tr>
                    ) : (
                      cashbookItems.map((it) => (
                        <tr key={it.id}>
                          <td className="border border-slate-400 px-2 py-1.5">{it.date}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{it.type === "income" ? "収入" : "支出"}</td>
                          <td className="border border-slate-400 px-2 py-1.5">{it.memo || "-"}</td>
                          <td className="border border-slate-400 px-2 py-1.5 text-right font-bold">
                            {it.type === "income" ? "+" : "-"}¥{Number(it.amount || 0).toLocaleString()}
                          </td>
                          <td className="no-print border border-slate-400 px-2 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => handleDeleteCashbookItem(it.id)}
                              className="text-rose-600 hover:underline font-bold"
                            >
                              削除
                            </button>
                          </td>
                        </tr>
                      ))
                    )}

                              </tbody>
                </table>
              </div>
            )}

            {/* 書式⑥：日払いカード（チャージ・出金申請＆印刷対応） */}
            {/* 管理者専用ダッシュボード（項目別タブで一元管理） */}
            {(reportFormat as string) === "admin_dashboard" && isManagerMode && (
              <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-300 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-800 pb-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">管理者ダッシュボード（給与・運用設定一元管理）</h2>
                    <p className="text-xs text-slate-600">
                      管理者のみ設定・結果確認が可能です。一般作業員には計算結果のみ自動適用されます。
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { k: "baseup", label: "① ベースアップ・個別調整" },
                      { k: "statutory", label: "② 残業・深夜・日曜祝日" },
                      { k: "dorm", label: "③ 寮費・連休・単価改定" },
                      { k: "general", label: "④ 給与外の管理設定" },
                      { k: "debt_reimburse", label: "⑤ 債務入金・資材立替" },
                    ].map((t: any) => (
                      <button
                        key={t.k}
                        type="button"
                        onClick={() => setAdminDashTab(t.k)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                          adminDashTab === t.k
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ① ベースアップ・個別調整 */}
                {adminDashTab === "baseup" && (
                  <div className="space-y-5 text-xs">
                    <div className="space-y-2">
                      <h3 className="text-sm font-bold text-slate-800 border-l-4 border-slate-800 pl-2">
                        ベースアップ設定（指定日以降、全員の単価を引き上げ）
                      </h3>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="date"
                          value={newBaseUp.effectiveDate}
                          onChange={(e) => setNewBaseUp((p) => ({ ...p, effectiveDate: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <input
                          type="number"
                          value={newBaseUp.amountDelta}
                          onChange={(e) => setNewBaseUp((p) => ({ ...p, amountDelta: e.target.value }))}
                          placeholder="引き上げ額(円)"
                          className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                        />
                        <input
                          type="text"
                          value={newBaseUp.memo}
                          onChange={(e) => setNewBaseUp((p) => ({ ...p, memo: e.target.value }))}
                          placeholder="理由（例: 春季ベースアップ）"
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newBaseUp.effectiveDate || !Number(newBaseUp.amountDelta)) return;
                            updateBaseUpRules([
                              ...baseUpRules,
                              {
                                id: "bu" + Date.now(),
                                effectiveDate: newBaseUp.effectiveDate,
                                amountDelta: Number(newBaseUp.amountDelta),
                                memo: newBaseUp.memo.trim(),
                              },
                            ]);
                            setNewBaseUp({ effectiveDate: "", amountDelta: "500", memo: "" });
                          }}
                          className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-3 py-1 rounded"
                        >
                          ベースアップを追加
                        </button>
                      </div>
                      <table className="w-full border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1.5 text-left">適用開始日</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-right">増額（全員）</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">備考</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-16">削除</th>
                          </tr>
                        </thead>
                        <tbody>
                          {baseUpRules.length === 0 ? (
                            <tr><td colSpan={4} className="border border-slate-300 px-2 py-3 text-center text-slate-400">未登録</td></tr>
                          ) : (
                            baseUpRules.map((b) => (
                              <tr key={b.id}>
                                <td className="border border-slate-300 px-2 py-1.5 font-mono">{b.effectiveDate} 〜</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right font-bold text-emerald-700">
                                  +¥{b.amountDelta.toLocaleString()}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5">{b.memo || "-"}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">
                                  <button type="button" onClick={() => updateBaseUpRules(baseUpRules.filter((x) => x.id !== b.id))} className="text-rose-600 font-bold">削除</button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-slate-200">
                      <h3 className="text-sm font-bold text-slate-800 border-l-4 border-indigo-600 pl-2">
                        個別作業員の単価調整（指定日以降、プラスまたはマイナスで設定）
                      </h3>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-5 gap-2">
                        <select
                          value={newWorkerAdj.targetPerson}
                          onChange={(e) => setNewWorkerAdj((p) => ({ ...p, targetPerson: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="">作業員を選択...</option>
                          {Array.from(
                            new Set([
                              ...(members || []).map((m: any) => m.name),
                              ...(orgMembers || []).map((m: any) => m.name),
                            ].filter(Boolean))
                          ).map((name: any) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={newWorkerAdj.effectiveDate}
                          onChange={(e) => setNewWorkerAdj((p) => ({ ...p, effectiveDate: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <input
                          type="number"
                          value={newWorkerAdj.amountDelta}
                          onChange={(e) => setNewWorkerAdj((p) => ({ ...p, amountDelta: e.target.value }))}
                          placeholder="調整額(+1000 / -500)"
                          className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                        />
                        <input
                          type="text"
                          value={newWorkerAdj.memo}
                          onChange={(e) => setNewWorkerAdj((p) => ({ ...p, memo: e.target.value }))}
                          placeholder="調整理由（本人非表示）"
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newWorkerAdj.targetPerson || !newWorkerAdj.effectiveDate || !Number(newWorkerAdj.amountDelta)) return;
                            updateWorkerAdjustments([
                              ...workerAdjustments,
                              {
                                id: "wa" + Date.now(),
                                targetPerson: newWorkerAdj.targetPerson,
                                effectiveDate: newWorkerAdj.effectiveDate,
                                amountDelta: Number(newWorkerAdj.amountDelta),
                                memo: newWorkerAdj.memo.trim(),
                              },
                            ]);
                            setNewWorkerAdj({ targetPerson: "", effectiveDate: "", amountDelta: "0", memo: "" });
                          }}
                          className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1 rounded"
                        >
                          個別調整を追加
                        </button>
                      </div>
                      <table className="w-full border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1.5 text-left">作業員</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">適用開始日</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-right">調整額(+/-)</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">備考（管理者のみ閲覧）</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-16">削除</th>
                          </tr>
                        </thead>
                        <tbody>
                          {workerAdjustments.length === 0 ? (
                            <tr><td colSpan={5} className="border border-slate-300 px-2 py-3 text-center text-slate-400">未登録</td></tr>
                          ) : (
                            workerAdjustments.map((a) => (
                              <tr key={a.id}>
                                <td className="border border-slate-300 px-2 py-1.5 font-bold">{a.targetPerson}</td>
                                <td className="border border-slate-300 px-2 py-1.5 font-mono">{a.effectiveDate} 〜</td>
                                <td className={`border border-slate-300 px-2 py-1.5 text-right font-bold ${a.amountDelta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                                  {a.amountDelta >= 0 ? `+¥${a.amountDelta.toLocaleString()}` : `-¥${Math.abs(a.amountDelta).toLocaleString()}`}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5">{a.memo || "-"}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">
                                  <button type="button" onClick={() => updateWorkerAdjustments(workerAdjustments.filter((x) => x.id !== a.id))} className="text-rose-600 font-bold">削除</button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="space-y-3 pt-3 border-t border-slate-200">
                      <h3 className="text-sm font-bold text-slate-800 border-l-4 border-emerald-600 pl-2">
                        勤続年数による日給自動昇給（複数段階・累積加算）
                      </h3>
                      <p className="text-[11px] text-slate-600">
                        ※ 下で登録した入社日から指定年数に到達した日以降、日給へ自動で加算されます（例：1年で+500円、3年でさらに+500円＝計+1,000円）。
                      </p>

                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="number"
                          min={1}
                          value={newTenureRule.years}
                          onChange={(e) => setNewTenureRule((p) => ({ ...p, years: e.target.value }))}
                          placeholder="勤続年数（例: 1, 3, 5）"
                          className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                        />
                        <input
                          type="number"
                          value={newTenureRule.amountDelta}
                          onChange={(e) => setNewTenureRule((p) => ({ ...p, amountDelta: e.target.value }))}
                          placeholder="増額(円/日)"
                          className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                        />
                        <input
                          type="text"
                          value={newTenureRule.memo}
                          onChange={(e) => setNewTenureRule((p) => ({ ...p, memo: e.target.value }))}
                          placeholder="備考（例: 勤続3年昇給）"
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const yrs = Number(newTenureRule.years || 0);
                            const amt = Number(newTenureRule.amountDelta || 0);
                            if (yrs <= 0 || !amt) return;
                            updateTenureRules([
                              ...tenureRules,
                              { id: "tn" + Date.now(), years: yrs, amountDelta: amt, memo: newTenureRule.memo.trim() },
                            ]);
                            setNewTenureRule({ years: String(yrs + 1), amountDelta: "500", memo: "" });
                          }}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3 py-1 rounded"
                        >
                          勤続昇給を追加
                        </button>
                      </div>

                      <table className="w-full border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1.5 text-left">到達年数</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-right">日給加算額</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">備考</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-16">削除</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tenureRules.length === 0 ? (
                            <tr><td colSpan={4} className="border border-slate-300 px-2 py-2 text-center text-slate-400">未登録</td></tr>
                          ) : (
                            [...tenureRules]
                              .sort((a, b) => a.years - b.years)
                              .map((r) => (
                                <tr key={r.id}>
                                  <td className="border border-slate-300 px-2 py-1.5 font-bold">満 {r.years} 年〜</td>
                                  <td className="border border-slate-300 px-2 py-1.5 text-right font-bold text-emerald-700">
                                    +¥{r.amountDelta.toLocaleString()} / 日
                                  </td>
                                  <td className="border border-slate-300 px-2 py-1.5">{r.memo || "-"}</td>
                                  <td className="border border-slate-300 px-2 py-1.5 text-center">
                                    <button
                                      type="button"
                                      onClick={() => updateTenureRules(tenureRules.filter((x) => x.id !== r.id))}
                                      className="text-rose-600 font-bold"
                                    >
                                      削除
                                    </button>
                                  </td>
                                </tr>
                              ))
                          )}
                        </tbody>
                      </table>

                      <div className="bg-emerald-50/50 border border-emerald-200 rounded-lg p-3 space-y-2">
                        <div className="font-bold text-emerald-950">作業員ごとの入社日（勤続起算日）</div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            value={newHireEntry.name}
                            onChange={(e) => setNewHireEntry((p) => ({ ...p, name: e.target.value }))}
                            className="border border-slate-300 rounded px-2 py-1 bg-white"
                          >
                            <option value="">作業員を選択...</option>
                            {Array.from(
                              new Set([
                                ...(members || []).map((m: any) => m.name),
                                ...(orgMembers || []).map((m: any) => m.name),
                              ].filter(Boolean))
                            ).map((name: any) => (
                              <option key={name} value={name}>{name}</option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={newHireEntry.hireDate}
                            onChange={(e) => setNewHireEntry((p) => ({ ...p, hireDate: e.target.value }))}
                            className="border border-slate-300 rounded px-2 py-1 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newHireEntry.name || !newHireEntry.hireDate) return;
                              updateWorkerHireDates({ ...workerHireDates, [newHireEntry.name]: newHireEntry.hireDate });
                              setNewHireEntry({ name: "", hireDate: "" });
                            }}
                            className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3 py-1 rounded"
                          >
                            入社日を登録
                          </button>
                        </div>
                        <table className="w-full border-collapse border border-slate-300 bg-white">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-slate-300 px-2 py-1 text-left">作業員</th>
                              <th className="border border-slate-300 px-2 py-1 text-left">入社日</th>
                              <th className="border border-slate-300 px-2 py-1 text-right">現在の勤続加算</th>
                              <th className="border border-slate-300 px-2 py-1 text-center w-16">削除</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Object.keys(workerHireDates).length === 0 ? (
                              <tr><td colSpan={4} className="border border-slate-300 px-2 py-2 text-center text-slate-400">入社日未登録</td></tr>
                            ) : (
                              Object.entries(workerHireDates).map(([name, hDate]) => (
                                <tr key={name}>
                                  <td className="border border-slate-300 px-2 py-1 font-bold">{name}</td>
                                  <td className="border border-slate-300 px-2 py-1 font-mono">{hDate}</td>
                                  <td className="border border-slate-300 px-2 py-1 text-right font-bold text-emerald-700">
                                    +¥{calcTenureBonus(name, new Date().toISOString().slice(0, 10)).toLocaleString()} / 日
                                  </td>
                                  <td className="border border-slate-300 px-2 py-1 text-center">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = { ...workerHireDates };
                                        delete next[name];
                                        updateWorkerHireDates(next);
                                      }}
                                      className="text-rose-600 font-bold"
                                    >
                                      削除
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* ② 残業・深夜・日曜祝日（技能給+500円） */}
                {adminDashTab === "statutory" && (
                  <div className="space-y-4 text-xs">
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                      <h3 className="text-sm font-bold text-amber-950">法定割増・深夜作業の自動計算ルール</h3>
                      <p className="text-slate-700">
                        ・残業単価の特定金額が未設定の場合：<strong>日本の法定残業割増率（基礎時給 × 1.25）</strong>を自動適用します。<br />
                        ・日勤者の深夜作業で特定金額が未設定の場合：<strong>日本の法定深夜割増率（基礎時給 × +0.25）</strong>を自動加算します。
                      </p>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <label className="font-bold">深夜作業の特定単価（空欄/0なら法定+25%自動適用）:</label>
                        <input
                          type="number"
                          min={0}
                          value={statutoryPolicy.nightCustomUnitPrice ?? ""}
                          onChange={(e) =>
                            updateStatutoryPolicy({
                              ...statutoryPolicy,
                              nightCustomUnitPrice: e.target.value === "" || Number(e.target.value) === 0 ? null : Number(e.target.value),
                            })
                          }
                          placeholder="未設定(法定+25%)"
                          className="border border-amber-300 rounded px-2 py-1 w-36 bg-white text-right"
                        />
                        <span>円/h</span>
                      </div>
                    </div>

                    <div className="space-y-2 border border-slate-200 rounded-lg p-3">
                      <label className="inline-flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={statutoryPolicy.sundayHolidaySkillBonusEnabled}
                          onChange={(e) =>
                            updateStatutoryPolicy({ ...statutoryPolicy, sundayHolidaySkillBonusEnabled: e.target.checked })
                          }
                        />
                        <span>日曜日・祝日・下記特定期間（平日含む）の出勤時に技能給を加算する（1pt = ¥500）</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span>加算ポイント:</span>
                        <input
                          type="number"
                          min={1}
                          value={statutoryPolicy.sundayHolidaySkillPoints}
                          onChange={(e) =>
                            updateStatutoryPolicy({ ...statutoryPolicy, sundayHolidaySkillPoints: Math.max(1, Number(e.target.value || 1)) })
                          }
                          className="border border-slate-300 rounded px-2 py-1 w-20 text-right"
                        />
                        <span className="font-bold text-emerald-700">
                          （+¥{(Number(statutoryPolicy.sundayHolidaySkillPoints || 1) * 500).toLocaleString()} / 日）
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                        <input
                          type="text"
                          value={newSpecialSkillPeriod.name}
                          onChange={(e) => setNewSpecialSkillPeriod((p) => ({ ...p, name: e.target.value }))}
                          placeholder="特定期間名（平日含む）"
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <input
                          type="date"
                          value={newSpecialSkillPeriod.startDate}
                          onChange={(e) => setNewSpecialSkillPeriod((p) => ({ ...p, startDate: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <input
                          type="date"
                          value={newSpecialSkillPeriod.endDate}
                          onChange={(e) => setNewSpecialSkillPeriod((p) => ({ ...p, endDate: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newSpecialSkillPeriod.name.trim() || !newSpecialSkillPeriod.startDate || !newSpecialSkillPeriod.endDate) return;
                            updateStatutoryPolicy({
                              ...statutoryPolicy,
                              specialSkillPeriods: [
                                ...(statutoryPolicy.specialSkillPeriods || []),
                                { ...newSpecialSkillPeriod, id: "ssp" + Date.now() },
                              ],
                            });
                            setNewSpecialSkillPeriod({ name: "", startDate: "", endDate: "" });
                          }}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3 py-1 rounded"
                        >
                          特定期間を追加
                        </button>
                      </div>
                      <table className="w-full border-collapse border border-slate-300 mt-2">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1.5 text-left">特定期間名（平日も対象）</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">対象期間</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center w-16">削除</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(statutoryPolicy.specialSkillPeriods || []).map((p) => (
                            <tr key={p.id}>
                              <td className="border border-slate-300 px-2 py-1.5 font-bold">{p.name}</td>
                              <td className="border border-slate-300 px-2 py-1.5 font-mono">{p.startDate} 〜 {p.endDate}</td>
                              <td className="border border-slate-300 px-2 py-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateStatutoryPolicy({
                                      ...statutoryPolicy,
                                      specialSkillPeriods: statutoryPolicy.specialSkillPeriods.filter((x) => x.id !== p.id),
                                    })
                                  }
                                  className="text-rose-600 font-bold"
                                >
                                  削除
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* ③ 寮費・特別連休・単価改定 */}
                {adminDashTab === "dorm" && (
                  <div className="space-y-3 text-xs">
                    <p className="text-slate-600">
                      現在の設定：全日寮費徴収 <strong>{dormPolicy?.chargeNonWorkDays ? "ON" : "OFF"}</strong> ／
                      登録済特別連休 <strong>{(dormPolicy?.specialHolidays || []).length}件</strong> ／
                      単価改定ルール <strong>{rateChangeRules.length}件</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => setReportFormat("org_admin")}
                      className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-4 py-2 rounded-lg"
                    >
                      組織・権限・現場（寮費・連休・単価改定の詳細設定）を開く
                    </button>
                  </div>
                )}

                {/* ④ 給与外の管理設定 */}
                {adminDashTab === "general" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                      <h3 className="font-bold text-slate-800">精算・共通パラメータ</h3>
                      <div className="flex items-center justify-between gap-2">
                        <span>標準 寮費／日（円）:</span>
                        <input
                          type="number"
                          value={lodgingFeePerDay}
                          onChange={(e) => setLodgingFeePerDay(Number(e.target.value || 0))}
                          className="border border-slate-300 rounded px-2 py-1 w-28 text-right"
                        />
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={payoutRounding1000}
                          onChange={(e) => setPayoutRounding1000(e.target.checked)}
                        />
                        <span>支払額を1,000円単位で丸めて端数を繰越する</span>
                      </label>
                    </div>
                    <div className="border border-slate-200 rounded-lg p-3 space-y-2">
                      <h3 className="font-bold text-slate-800">各管理画面へのクイックアクセス</h3>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => setReportFormat("org_admin")} className="bg-slate-800 text-white px-3 py-1.5 rounded font-bold">組織・権限・現場</button>
                        <button type="button" onClick={() => setReportFormat("daily_card")} className="bg-amber-700 text-white px-3 py-1.5 rounded font-bold">日払い受領書一覧</button>
                        <button type="button" onClick={() => setReportFormat("ledger")} className="bg-rose-700 text-white px-3 py-1.5 rounded font-bold">預り金・債務台帳</button>
                        <button type="button" onClick={() => setReportFormat("pay_statement")} className="bg-emerald-700 text-white px-3 py-1.5 rounded font-bold">支払明細書</button>
                      </div>
                    </div>

                    <div className="sm:col-span-2 border border-rose-200 bg-rose-50/40 rounded-lg p-3 space-y-2">
                      <h3 className="font-bold text-rose-950">
                        退職日設定（退職後2か月間は出納機能のみログイン可・初回ログイン時に本人分データを1度だけ自動出力）
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={newRetireEntry.name}
                          onChange={(e) => setNewRetireEntry((p) => ({ ...p, name: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="">作業員を選択...</option>
                          {Array.from(
                            new Set([
                              ...(members || []).map((m: any) => m.name),
                              ...(orgMembers || []).map((m: any) => m.name),
                            ].filter(Boolean))
                          ).map((name: any) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={newRetireEntry.retiredDate}
                          onChange={(e) => setNewRetireEntry((p) => ({ ...p, retiredDate: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newRetireEntry.name || !newRetireEntry.retiredDate) return;
                            updateRetiredUsers({
                              ...retiredUsers,
                              [newRetireEntry.name]: { retiredDate: newRetireEntry.retiredDate, exportedOnce: false },
                            });
                            setNewRetireEntry({ name: "", retiredDate: "" });
                          }}
                          className="bg-rose-700 hover:bg-rose-800 text-white font-bold px-3 py-1 rounded"
                        >
                          退職日を登録
                        </button>
                      </div>
                      <table className="w-full border-collapse border border-slate-300 bg-white">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1 text-left">作業員</th>
                            <th className="border border-slate-300 px-2 py-1 text-left">退職日</th>
                            <th className="border border-slate-300 px-2 py-1 text-center">初回データ自動出力</th>
                            <th className="border border-slate-300 px-2 py-1 text-center w-16">解除</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.keys(retiredUsers).length === 0 ? (
                            <tr><td colSpan={4} className="border border-slate-300 px-2 py-2 text-center text-slate-400">退職登録なし</td></tr>
                          ) : (
                            Object.entries(retiredUsers).map(([name, info]) => (
                              <tr key={name}>
                                <td className="border border-slate-300 px-2 py-1 font-bold">{name}</td>
                                <td className="border border-slate-300 px-2 py-1 font-mono">{info.retiredDate}</td>
                                <td className="border border-slate-300 px-2 py-1 text-center">
                                  {info.exportedOnce ? (
                                    <span className="text-emerald-700 font-bold">出力済</span>
                                  ) : (
                                    <span className="text-amber-700 font-bold">未出力（次回ログイン時）</span>
                                  )}
                                </td>
                                <td className="border border-slate-300 px-2 py-1 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = { ...retiredUsers };
                                      delete next[name];
                                      updateRetiredUsers(next);
                                    }}
                                    className="text-rose-600 font-bold"
                                  >
                                    解除
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  
                    
                    {/* 銀行振込口座マスタ（全銀フォーマット出力用） */}
                    <div className="mt-4 pt-4 border-t border-slate-300 space-y-2">
                      <h3 className="text-sm font-bold text-emerald-950 border-l-4 border-emerald-600 pl-2">
                        銀行振込口座マスタ（全銀フォーマット・振込データ出力用）
                      </h3>
                      <div className="bg-emerald-50/40 border border-emerald-200 rounded-lg p-3 space-y-3 text-xs">
                        <div className="space-y-1.5">
                          <div className="font-bold text-emerald-900">自社（依頼人）口座情報</div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <input
                              type="text"
                              value={bankAccountsCfg.company.consignorCode}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, consignorCode: e.target.value },
                                })
                              }
                              placeholder="委託者コード(10桁)"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                            <input
                              type="text"
                              value={bankAccountsCfg.company.companyKana}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, companyKana: e.target.value },
                                })
                              }
                              placeholder="依頼人カナ名"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                            <input
                              type="text"
                              value={bankAccountsCfg.company.bankCode}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, bankCode: e.target.value },
                                })
                              }
                              placeholder="銀行コード(4桁)"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                            <input
                              type="text"
                              value={bankAccountsCfg.company.bankKana}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, bankKana: e.target.value },
                                })
                              }
                              placeholder="銀行名(カナ)"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                            <input
                              type="text"
                              value={bankAccountsCfg.company.branchCode}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, branchCode: e.target.value },
                                })
                              }
                              placeholder="支店コード(3桁)"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                            <input
                              type="text"
                              value={bankAccountsCfg.company.branchKana}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, branchKana: e.target.value },
                                })
                              }
                              placeholder="支店名(カナ)"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                            <select
                              value={bankAccountsCfg.company.accountType}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, accountType: e.target.value as "1" | "2" },
                                })
                              }
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            >
                              <option value="1">1: 普通</option>
                              <option value="2">2: 当座</option>
                            </select>
                            <input
                              type="text"
                              value={bankAccountsCfg.company.accountNumber}
                              onChange={(e) =>
                                updateBankAccountsCfg({
                                  ...bankAccountsCfg,
                                  company: { ...bankAccountsCfg.company, accountNumber: e.target.value },
                                })
                              }
                              placeholder="口座番号(7桁)"
                              className="border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5 pt-2 border-t border-emerald-200">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-emerald-900">作業員別 振込先口座：</span>
                            <input
                              type="text"
                              value={bankEditWorker}
                              onChange={(e) => setBankEditWorker(e.target.value)}
                              placeholder="作業員氏名を入力して編集"
                              className="border border-slate-300 rounded px-2 py-1 bg-white w-48"
                            />
                          </div>
                          {bankEditWorker.trim() && (() => {
                            const wName = bankEditWorker.trim();
                            const wb = bankAccountsCfg.workers[wName] || {
                              bankCode: "",
                              bankKana: "",
                              branchCode: "",
                              branchKana: "",
                              accountType: "1" as const,
                              accountNumber: "",
                              holderKana: "",
                            };
                            const setWb = (patch: Partial<typeof wb>) =>
                              updateBankAccountsCfg({
                                ...bankAccountsCfg,
                                workers: { ...bankAccountsCfg.workers, [wName]: { ...wb, ...patch } },
                              });
                            return (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-2 rounded border border-emerald-200">
                                <input type="text" value={wb.bankCode} onChange={(e) => setWb({ bankCode: e.target.value })} placeholder="銀行コード(4桁)" className="border border-slate-300 rounded px-2 py-1" />
                                <input type="text" value={wb.bankKana} onChange={(e) => setWb({ bankKana: e.target.value })} placeholder="銀行名(カナ)" className="border border-slate-300 rounded px-2 py-1" />
                                <input type="text" value={wb.branchCode} onChange={(e) => setWb({ branchCode: e.target.value })} placeholder="支店コード(3桁)" className="border border-slate-300 rounded px-2 py-1" />
                                <input type="text" value={wb.branchKana} onChange={(e) => setWb({ branchKana: e.target.value })} placeholder="支店名(カナ)" className="border border-slate-300 rounded px-2 py-1" />
                                <select value={wb.accountType} onChange={(e) => setWb({ accountType: e.target.value as "1" | "2" })} className="border border-slate-300 rounded px-2 py-1">
                                  <option value="1">1: 普通</option>
                                  <option value="2">2: 当座</option>
                                </select>
                                <input type="text" value={wb.accountNumber} onChange={(e) => setWb({ accountNumber: e.target.value })} placeholder="口座番号(7桁)" className="border border-slate-300 rounded px-2 py-1" />
                                <input type="text" value={wb.holderKana} onChange={(e) => setWb({ holderKana: e.target.value })} placeholder="受取人カナ名" className="border border-slate-300 rounded px-2 py-1 sm:col-span-2" />
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    </div>
{/* 外部通知設定（Discord / LINE / メールWebhook） */}
                    <div className="mt-4 pt-4 border-t border-slate-300 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-indigo-950 border-l-4 border-indigo-600 pl-2">
                          外部プッシュ通知設定（Discord / LINE / メール・汎用Webhook）
                        </h3>
                        <label className="inline-flex items-center gap-1.5 font-bold text-indigo-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={externalNotifyCfg.enabled}
                            onChange={(e) => updateExternalNotifyCfg({ enabled: e.target.checked })}
                          />
                          <span>外部通知を有効にする</span>
                        </label>
                      </div>

                      <div className="bg-indigo-50/40 border border-indigo-200 rounded-lg p-3 space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="space-y-0.5">
                            <label className="text-[11px] font-bold text-slate-700">Discord Webhook URL</label>
                            <input
                              type="url"
                              value={externalNotifyCfg.discordWebhookUrl}
                              onChange={(e) => updateExternalNotifyCfg({ discordWebhookUrl: e.target.value })}
                              placeholder="https://discord.com/api/webhooks/..."
                              className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <label className="text-[11px] font-bold text-slate-700">メール / 汎用Webhook URL（GAS・Make・Zapier等）</label>
                            <input
                              type="url"
                              value={externalNotifyCfg.mailWebhookUrl}
                              onChange={(e) => updateExternalNotifyCfg({ mailWebhookUrl: e.target.value })}
                              placeholder="https://script.google.com/macros/s/..."
                              className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <label className="text-[11px] font-bold text-slate-700">LINE Messaging API チャネルアクセストークン</label>
                            <input
                              type="password"
                              value={externalNotifyCfg.lineChannelAccessToken}
                              onChange={(e) => updateExternalNotifyCfg({ lineChannelAccessToken: e.target.value })}
                              placeholder="LINE Channel Access Token"
                              className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <label className="text-[11px] font-bold text-slate-700">LINE 送信先ID（ユーザーID または グループID）</label>
                            <input
                              type="text"
                              value={externalNotifyCfg.lineToId}
                              onChange={(e) => updateExternalNotifyCfg({ lineToId: e.target.value })}
                              placeholder="Uxxxxxxxx... または Cxxxxxxxx..."
                              className="w-full border border-slate-300 rounded px-2 py-1 bg-white"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={externalNotifyCfg.notifyDebtReport}
                                onChange={(e) => updateExternalNotifyCfg({ notifyDebtReport: e.target.checked })}
                              />
                              <span>債務の事前報告・同意変更</span>
                            </label>
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={externalNotifyCfg.notifyDailyPay}
                                onChange={(e) => updateExternalNotifyCfg({ notifyDailyPay: e.target.checked })}
                              />
                              <span>日払い申請・登録</span>
                            </label>
                            <label className="inline-flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={externalNotifyCfg.notifyBoardChange}
                                onChange={(e) => updateExternalNotifyCfg({ notifyBoardChange: e.target.checked })}
                              />
                              <span>縦札配置盤の配置変更</span>
                            </label>
                          </div>

                          <div className="flex items-center gap-2">
                            {notifyTestMsg && <span className="text-[11px] font-bold text-indigo-800">{notifyTestMsg}</span>}
                            <button
                              type="button"
                              onClick={async () => {
                                setNotifyTestMsg("送信中...");
                                try {
                                  const res = await fetch("/api/notify/test", { method: "POST" });
                                  const data = await res.json();
                                  setNotifyTestMsg(
                                    res.ok
                                      ? "送信完了: " + JSON.stringify(data.results || {})
                                      : "エラー: " + (data.error || res.status)
                                  );
                                } catch {
                                  setNotifyTestMsg("通信エラー");
                                }
                              }}
                              className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1 rounded"
                            >
                              テスト通知を送信
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
</div>
                )}

                {/* ⑤ 債務入金・資材立替精算 */}
                {adminDashTab === "debt_reimburse" && (
                  <div className="space-y-5 text-xs">
                    {/* 債務残高と事前報告の入金処理 */}
                    <div className="space-y-2 border border-rose-200 bg-rose-50/30 rounded-lg p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-rose-950 border-l-4 border-rose-600 pl-2">
                          債務残高の回収・返済条件管理（同意ベース週払い半分／不同意時一括／退職時清算金処理）
                        </h3>
                        <div className="flex items-center gap-1.5 text-[11px] bg-white border border-rose-200 rounded px-2 py-1">
                          <span>分割・定額払いの対象勤続年数:</span>
                          <input
                            type="number"
                            min={1}
                            value={debtMinTenureYears}
                            onChange={(e) => updateDebtMinTenureYears(Number(e.target.value || 1))}
                            className="w-12 border border-slate-300 rounded px-1 py-0.5 text-right font-bold"
                          />
                          <span>年以上（＋信用許可）</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        ※ 債務残高がある作業員の画面には事前報告の通知が自動表示されます。報告を確認後、全額または一部入金処理を行ってください。
                      </p>

                      <div className="bg-white border border-slate-200 rounded p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={newDebtEntry.name}
                          onChange={(e) => setNewDebtEntry((p) => ({ ...p, name: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="">作業員を選択...</option>
                          {Array.from(
                            new Set([
                              ...(members || []).map((m: any) => m.name),
                              ...(orgMembers || []).map((m: any) => m.name),
                            ].filter(Boolean))
                          ).map((name: any) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={newDebtEntry.amount}
                          onChange={(e) => setNewDebtEntry((p) => ({ ...p, amount: e.target.value }))}
                          placeholder="債務残高(円)をセット"
                          className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newDebtEntry.name || newDebtEntry.amount === "") return;
                            updateDebtBalances({
                              ...debtBalances,
                              [newDebtEntry.name]: Math.max(0, Number(newDebtEntry.amount || 0)),
                            });
                            setNewDebtEntry({ name: "", amount: "" });
                          }}
                          className="bg-rose-700 hover:bg-rose-800 text-white font-bold px-3 py-1 rounded"
                        >
                          債務残高を登録・更新
                        </button>
                      </div>

                      <table className="w-full border-collapse border border-slate-300 bg-white">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1.5 text-left">作業員</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-right">現在債務残高</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">本人からの事前報告</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">管理者 入金処理</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(debtBalances).filter(([, v]) => Number(v) > 0).length === 0 ? (
                            <tr>
                              <td colSpan={4} className="border border-slate-300 px-2 py-3 text-center text-slate-400">
                                現在、債務残高のある作業員はいません。
                              </td>
                            </tr>
                          ) : (
                            Object.entries(debtBalances)
                              .filter(([, v]) => Number(v) > 0)
                              .map(([name, bal]) => {
                                const pendingRep = debtRepayReports.find(
                                  (r) => r.personName === name && r.status === "pending"
                                );
                                return (
                                  <tr key={name}>
                                    <td className="border border-slate-300 px-2 py-1.5 font-bold">{name}</td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold text-rose-700">
                                      ¥{Number(bal).toLocaleString()}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5">
                                      {pendingRep ? (
                                        <span className="text-amber-800 font-bold">
                                          {pendingRep.mode === "full"
                                            ? `全額入金予定（¥${Number(bal).toLocaleString()}）`
                                            : `一部入金予定（¥${Number(pendingRep.amount).toLocaleString()}）`}
                                          {pendingRep.memo ? ` / ${pendingRep.memo}` : ""}
                                        </span>
                                      ) : (
                                        <span className="text-slate-400">事前報告待ち（本人画面へ通知中）</span>
                                      )}
                                      {(() => {
                                        const tenureYrs = getWorkerTenureYears(name);
                                        const plan = debtPlans[name] || {
                                          consentedHalfWeekly: false,
                                          trusted: false,
                                          planType: "lump_sum" as const,
                                          fixedAmount: 10000,
                                          installmentCount: 6,
                                          prioritizeRegularAllowances: false,
                                          regularAllowanceNote: "職長・運転手手当を優先充当",
                                        };
                                        const canInstallment = (tenureYrs >= debtMinTenureYears && plan.trusted) || Boolean(plan.longTermApproved);
                                        return (
                                          <div className="mt-1.5 pt-1.5 border-t border-slate-200 space-y-1 text-[11px]">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="px-1.5 py-0.5 rounded bg-slate-100 font-bold">
                                                勤続: {tenureYrs}年
                                              </span>
                                              <label className="inline-flex items-center gap-1 cursor-pointer">
                                                <input
                                                  type="checkbox"
                                                  checked={plan.consentedHalfWeekly}
                                                  onChange={(e) =>
                                                    updateDebtPlan(name, {
                                                      consentedHalfWeekly: e.target.checked,
                                                      planType: e.target.checked ? "half_weekly" : "lump_sum",
                                                    })
                                                  }
                                                />
                                                <span className={plan.consentedHalfWeekly ? "text-emerald-700 font-bold" : "text-rose-700 font-bold"}>
                                                  {plan.consentedHalfWeekly ? "同意済（週払い半分回収）" : "不同意（一括請求）"}
                                                </span>
                                              </label>
                                              <label className="inline-flex items-center gap-1 cursor-pointer">
                                                <input
                                                  type="checkbox"
                                                  checked={plan.trusted}
                                                  onChange={(e) => updateDebtPlan(name, { trusted: e.target.checked })}
                                                />
                                                <span className="font-bold text-indigo-800">信用あり（分割/定額可）</span>
                                              </label>
                                            </div>

                                            {canInstallment && (
                                              <div className="flex flex-wrap items-center gap-2 bg-indigo-50/70 border border-indigo-200 rounded p-1.5">
                                                <select
                                                  value={plan.planType}
                                                  onChange={(e) =>
                                                    updateDebtPlan(name, { planType: e.target.value as any })
                                                  }
                                                  className="border border-indigo-300 rounded px-1.5 py-0.5 bg-white font-bold"
                                                >
                                                  <option value="half_weekly">週払い半分回収（基本）</option>
                                                  <option value="installment">分割払い</option>
                                                  <option value="fixed">定額払い</option>
                                                  <option value="lump_sum">一括請求</option>
                                                </select>
                                                {plan.planType === "fixed" && (
                                                  <input
                                                    type="number"
                                                    min={1000}
                                                    value={plan.fixedAmount}
                                                    onChange={(e) =>
                                                      updateDebtPlan(name, { fixedAmount: Number(e.target.value || 0) })
                                                    }
                                                    className="w-24 border border-indigo-300 rounded px-1 py-0.5 text-right bg-white"
                                                    placeholder="定額(円)"
                                                  />
                                                )}
                                                {plan.planType === "installment" && (
                                                  <input
                                                    type="number"
                                                    min={2}
                                                    value={plan.installmentCount}
                                                    onChange={(e) =>
                                                      updateDebtPlan(name, { installmentCount: Number(e.target.value || 2) })
                                                    }
                                                    className="w-16 border border-indigo-300 rounded px-1 py-0.5 text-right bg-white"
                                                    placeholder="回数"
                                                  />
                                                )}
                                                <label className="inline-flex items-center gap-1 cursor-pointer">
                                                  <input
                                                    type="checkbox"
                                                    checked={plan.prioritizeRegularAllowances}
                                                    onChange={(e) =>
                                                      updateDebtPlan(name, { prioritizeRegularAllowances: e.target.checked })
                                                    }
                                                  />
                                                  <span className="font-bold text-amber-800">
                                                    職長・運転手等の定期手当を優先充当
                                                  </span>
                                                </label>
                                              </div>
                                            )}

                                            {/* 預け入れ（預り金）連動・長期回収・返済猶予（期間延長） */}
                                            <div className="bg-emerald-50/60 border border-emerald-200 rounded p-1.5 space-y-1.5">
                                              <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-emerald-950">預け入れ残高:</span>
                                                <input
                                                  type="number"
                                                  min={0}
                                                  value={plan.depositBalance ?? 0}
                                                  onChange={(e) =>
                                                    updateDebtPlan(name, { depositBalance: Math.max(0, Number(e.target.value || 0)) })
                                                  }
                                                  className="w-24 border border-emerald-300 rounded px-1 py-0.5 text-right bg-white font-mono"
                                                  placeholder="預り金(円)"
                                                />
                                                <select
                                                  value={plan.depositPurpose || "general"}
                                                  onChange={(e) =>
                                                    updateDebtPlan(name, { depositPurpose: e.target.value as "general" | "medical_emergency" })
                                                  }
                                                  className="border border-emerald-300 rounded px-1.5 py-0.5 bg-white"
                                                >
                                                  <option value="general">用途：通常（相殺可）</option>
                                                  <option value="medical_emergency">用途：病気・けが・急病治療用（相殺保留）</option>
                                                </select>
                                                <label className="inline-flex items-center gap-1 cursor-pointer">
                                                  <input
                                                    type="checkbox"
                                                    checked={Boolean(plan.longTermApproved)}
                                                    onChange={(e) =>
                                                      updateDebtPlan(name, { longTermApproved: e.target.checked })
                                                    }
                                                  />
                                                  <span className="font-bold text-emerald-800">長期回収を許可（預り金担保）</span>
                                                </label>
                                                {Number(plan.depositBalance || 0) > 0 && (
                                                  <button
                                                    type="button"
                                                    onClick={() => {
                                                      const dep = Number(plan.depositBalance || 0);
                                                      const offsetAmt = Math.min(Number(bal), dep);
                                                      if (offsetAmt <= 0) return;
                                                      const warn =
                                                        plan.depositPurpose === "medical_emergency"
                                                          ? "※この預け入れは『病気・けが・急病治療用』に設定されています。本当に相殺しますか？\n"
                                                          : "";
                                                      if (
                                                        !window.confirm(
                                                          `${warn}${name} の預け入れ（¥${dep.toLocaleString()}）から ¥${offsetAmt.toLocaleString()} を債務へ相殺しますか？`
                                                        )
                                                      ) {
                                                        return;
                                                      }
                                                      updateDebtBalances({ ...debtBalances, [name]: Math.max(0, Number(bal) - offsetAmt) });
                                                      updateDebtPlan(name, { depositBalance: Math.max(0, dep - offsetAmt) });
                                                    }}
                                                    className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-2 py-0.5 rounded"
                                                  >
                                                    預け入れから相殺
                                                  </button>
                                                )}
                                              </div>

                                              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-emerald-200/70">
                                                <span className="font-bold text-sky-900">返済猶予・期間延長:</span>
                                                <input
                                                  type="date"
                                                  value={plan.graceUntil || ""}
                                                  onChange={(e) => updateDebtPlan(name, { graceUntil: e.target.value })}
                                                  className="border border-sky-300 rounded px-1.5 py-0.5 bg-white"
                                                  title="延長期限"
                                                />
                                                <input
                                                  type="text"
                                                  value={plan.graceReason || ""}
                                                  onChange={(e) => updateDebtPlan(name, { graceReason: e.target.value })}
                                                  placeholder="延長理由（例：急病治療のため返済先延ばし）"
                                                  className="border border-sky-300 rounded px-1.5 py-0.5 bg-white flex-1 min-w-[180px]"
                                                />
                                                {plan.graceUntil && (
                                                  <button
                                                    type="button"
                                                    onClick={() => updateDebtPlan(name, { graceUntil: "", graceReason: "" })}
                                                    className="text-rose-600 font-bold hover:underline"
                                                  >
                                                    延長解除
                                                  </button>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })()}
                                    </td>
                                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                                      <div className="flex flex-wrap justify-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            updateDebtBalances({ ...debtBalances, [name]: 0 });
                                            updateDebtRepayReports(
                                              debtRepayReports.map((r) =>
                                                r.personName === name && r.status === "pending"
                                                  ? { ...r, status: "processed", processedAt: new Date().toISOString().slice(0, 10) }
                                                  : r
                                              )
                                            );
                                          }}
                                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2.5 py-1 rounded"
                                        >
                                          全額入金処理（基本）
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const defaultAmt = pendingRep?.mode === "partial" ? String(pendingRep.amount) : "";
                                            const input = window.prompt(`${name} の一部入金額(円)を入力してください（残高: ¥${Number(bal).toLocaleString()}）`, defaultAmt);
                                            const pay = Number(input || 0);
                                            if (!pay || pay <= 0) return;
                                            const nextBal = Math.max(0, Number(bal) - pay);
                                            updateDebtBalances({ ...debtBalances, [name]: nextBal });
                                            updateDebtRepayReports(
                                              debtRepayReports.map((r) =>
                                                r.personName === name && r.status === "pending"
                                                  ? { ...r, status: "processed", processedAt: new Date().toISOString().slice(0, 10) }
                                                  : r
                                              )
                                            );
                                          }}
                                          className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-2.5 py-1 rounded"
                                        >
                                          一部入金処理
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (!window.confirm(`${name} の未収債務（¥${Number(bal).toLocaleString()}）を退職清算金で一括相殺処理しますか？`)) return;
                                            updateDebtBalances({ ...debtBalances, [name]: 0 });
                                            updateDebtPlan(name, { settledByRetirement: true });
                                            updateDebtRepayReports(
                                              debtRepayReports.map((r) =>
                                                r.personName === name && r.status === "pending"
                                                  ? { ...r, status: "processed", processedAt: new Date().toISOString().slice(0, 10) }
                                                  : r
                                              )
                                            );
                                          }}
                                          className="bg-slate-800 hover:bg-slate-900 text-white font-bold px-2.5 py-1 rounded"
                                        >
                                          退職清算金で処理
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* 資材などの立替精算 */}
                    <div className="space-y-2 border border-sky-200 bg-sky-50/30 rounded-lg p-3">
                      <h3 className="text-sm font-bold text-sky-950 border-l-4 border-sky-600 pl-2">
                        資材などの立替精算（即時精算しない場合は清算日に精算）
                      </h3>

                      <div className="bg-white border border-sky-200 rounded p-2.5 flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={reimburseCash1000Option}
                            onChange={(e) => updateReimburseCash1000Option(e.target.checked)}
                          />
                          <span>現金渡しの会社向け：1,000円単位で支給する（端数は次回繰越）／ OFF時は基本の全額振込</span>
                        </label>
                        <span className="text-[11px] font-bold text-sky-800">
                          現在：{reimburseCash1000Option ? "現金渡し（1,000円単位・端数繰越）" : "基本：全額振込"}
                        </span>
                      </div>

                      <div className="bg-white border border-slate-200 rounded p-2.5 grid grid-cols-1 sm:grid-cols-6 gap-2">
                        <select
                          value={newMatReimburse.personName}
                          onChange={(e) => setNewMatReimburse((p) => ({ ...p, personName: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="">立替者を選択...</option>
                          {Array.from(
                            new Set([
                              ...(members || []).map((m: any) => m.name),
                              ...(orgMembers || []).map((m: any) => m.name),
                            ].filter(Boolean))
                          ).map((name: any) => (
                            <option key={name} value={name}>{name}</option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={newMatReimburse.date}
                          onChange={(e) => setNewMatReimburse((p) => ({ ...p, date: e.target.value }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <input
                          type="text"
                          value={newMatReimburse.item}
                          onChange={(e) => setNewMatReimburse((p) => ({ ...p, item: e.target.value }))}
                          placeholder="資材・立替内容"
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        />
                        <input
                          type="number"
                          min={0}
                          value={newMatReimburse.amount}
                          onChange={(e) => setNewMatReimburse((p) => ({ ...p, amount: e.target.value }))}
                          placeholder="金額(円)"
                          className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                        />
                        <select
                          value={newMatReimburse.timing}
                          onChange={(e) => setNewMatReimburse((p) => ({ ...p, timing: e.target.value as "settlement_day" | "immediate" }))}
                          className="border border-slate-300 rounded px-2 py-1 bg-white"
                        >
                          <option value="settlement_day">清算日に精算</option>
                          <option value="immediate">即時精算</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const amt = Number(newMatReimburse.amount || 0);
                            if (!newMatReimburse.personName || amt <= 0) return;
                            updateMaterialReimbursements([
                              {
                                id: "mr-" + Date.now(),
                                personName: newMatReimburse.personName,
                                date: newMatReimburse.date,
                                item: newMatReimburse.item.trim() || "資材立替",
                                amount: amt,
                                timing: newMatReimburse.timing,
                                status: "unpaid",
                              },
                              ...materialReimbursements,
                            ]);
                            setNewMatReimburse((p) => ({ ...p, item: "", amount: "" }));
                          }}
                          className="bg-sky-700 hover:bg-sky-800 text-white font-bold px-3 py-1 rounded"
                        >
                          立替を登録
                        </button>
                      </div>

                      <table className="w-full border-collapse border border-slate-300 bg-white">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 px-2 py-1.5 text-left">日付</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">立替者</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-left">内容</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">精算時期</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-right">立替額</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">状態 / 支給結果</th>
                            <th className="border border-slate-300 px-2 py-1.5 text-center">操作</th>
                          </tr>
                        </thead>
                        <tbody>
                          {materialReimbursements.length === 0 ? (
                            <tr><td colSpan={7} className="border border-slate-300 px-2 py-3 text-center text-slate-400">立替データはありません。</td></tr>
                          ) : (
                            materialReimbursements.map((m) => (
                              <tr key={m.id}>
                                <td className="border border-slate-300 px-2 py-1.5 font-mono">{m.date}</td>
                                <td className="border border-slate-300 px-2 py-1.5 font-bold">{m.personName}</td>
                                <td className="border border-slate-300 px-2 py-1.5">{m.item}</td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">
                                  {m.timing === "immediate" ? "即時精算" : "清算日に精算"}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-right font-mono font-bold">
                                  ¥{Number(m.amount).toLocaleString()}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">
                                  {m.status === "paid" ? (
                                    <span className="text-emerald-700 font-bold">
                                      精算済（{m.paidMethod}：¥{Number(m.paidAmount || 0).toLocaleString()}
                                      {Number(m.carryOverAmount || 0) > 0 ? ` / 端数繰越¥${Number(m.carryOverAmount).toLocaleString()}` : ""}）
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 font-bold">未精算</span>
                                  )}
                                </td>
                                <td className="border border-slate-300 px-2 py-1.5 text-center">
                                  <div className="flex justify-center gap-1.5">
                                    {m.status === "unpaid" && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const paidAmt = reimburseCash1000Option
                                            ? Math.floor(Number(m.amount) / 1000) * 1000
                                            : Number(m.amount);
                                          const carry = Math.max(0, Number(m.amount) - paidAmt);
                                          updateMaterialReimbursements(
                                            materialReimbursements.map((x) =>
                                              x.id === m.id
                                                ? {
                                                    ...x,
                                                    status: "paid",
                                                    paidAmount: paidAmt,
                                                    carryOverAmount: carry,
                                                    paidMethod: reimburseCash1000Option ? "現金1000円単位" : "全額振込",
                                                  }
                                                : x
                                            )
                                          );
                                        }}
                                        className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2 py-0.5 rounded"
                                      >
                                        精算処理
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateMaterialReimbursements(materialReimbursements.filter((x) => x.id !== m.id))
                                      }
                                      className="text-rose-600 font-bold"
                                    >
                                      削除
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {(reportFormat as string) === "daily_card" && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-amber-300 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-slate-800 pb-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">日払いカード 明細</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      対象月：{reportMonth}月分 ／ 利用者：{String((typeof activeWorker === "object" && activeWorker !== null ? (activeWorker as any).name : activeWorker) || "未設定")}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">現在カード残高</div>
                    <div className="text-xl font-bold text-slate-900">¥{Number(cardBalance || 0).toLocaleString()}</div>
                  </div>
                </div>

                <div className="no-print flex flex-wrap items-center gap-2 bg-amber-50 p-3 rounded-lg border border-amber-200 text-xs">
                  <button
                    type="button"
                    onClick={() => handleChargeDailyCard(10000)}
                    className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold"
                  >
                    +¥10,000 チャージ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChargeDailyCard(30000)}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-900 text-white font-bold"
                  >
                    +¥30,000 チャージ
                  </button>
                  <form onSubmit={handleRequestCardWithdraw} className="flex flex-wrap items-center gap-2 ml-auto">
                    <input
                      type="number"
                      value={cardWithdrawAmount || ""}
                      onChange={(e) => setCardWithdrawAmount(Number(e.target.value) || 0)}
                      placeholder="出金額"
                      className="px-2 py-1.5 border rounded bg-white w-28"
                    />
                    <input
                      type="text"
                      value={cardWithdrawMethod}
                      onChange={(e) => setCardWithdrawMethod(e.target.value as any)}
                      placeholder="出金メモ"
                      className="px-2 py-1.5 border rounded bg-white w-36"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-bold"
                    >
                      出金記録
                    </button>
                  </form>
                </div>

                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-2 py-1.5 text-left">申請日時</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">区分</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">メモ</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-right">金額</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cardRequests.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="border border-slate-400 p-4 text-center text-slate-400">
                          日払いカードの利用履歴はありません
                        </td>
                      </tr>
                    ) : (
                      cardRequests.map((req) => (
                        <tr key={req.id}>
                          <td className="border border-slate-400 px-2 py-1.5">{((req as any).requestedAt || (req as any).date || (req as any).createdAt || '-')}</td>
                          <td className="border border-slate-400 px-2 py-1.5">出金利用</td>
                          <td className="border border-slate-400 px-2 py-1.5">{((req as any).memo || (req as any).method || '-') || "-"}</td>
                          <td className="border border-slate-400 px-2 py-1.5 text-right font-bold">
                            -¥{Number(req.amount || 0).toLocaleString()}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              
                {/* 同じ組織の日払い受領書 自動集約一覧 */}
                <div className="pt-3 border-t border-amber-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-amber-950 border-l-4 border-amber-600 pl-2">
                      組織内 日払い受領書一覧（自動集約）
                    </h3>
                    <button
                      type="button"
                      onClick={() => fetchOrgDailyReceipts((orgInfo as any)?.id || "default")}
                      className="no-print text-xs bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-2.5 py-1 rounded"
                    >
                      一覧を更新
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    同じ組織のメンバーが申請・受領した日払い明細が自動で一覧化されます（振込時は手数料本人負担の確認済を表示）。
                  </p>
                  <table className="w-full text-xs border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-amber-50">
                        <th className="border border-slate-300 px-2 py-1.5 text-left">日付</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">氏名</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">申請額</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">受取方法</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">手数料(本人)</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">差引受領額</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-center">手数料確認</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-center">状態</th>
                        <th className="no-print border border-slate-300 px-2 py-1.5 text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(orgDailyReceipts || []).length === 0 ? (
                        <tr>
                          <td colSpan={9} className="border border-slate-300 px-2 py-4 text-center text-slate-400">
                            組織内の日払い受領記録はまだありません。
                          </td>
                        </tr>
                      ) : (
                        (orgDailyReceipts || []).map((r: any) => (
                          <tr key={r.id}>
                            <td className="border border-slate-300 px-2 py-1.5">{r.date}</td>
                            <td className="border border-slate-300 px-2 py-1.5 font-bold">{r.workerName}</td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right">
                              ¥{Number(r.amount || 0).toLocaleString()}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5">{r.method}</td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right">
                              {r.method === "振込受領" ? `¥${Number(r.transferFee || 0).toLocaleString()}` : "-"}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right font-bold">
                              ¥{Number(r.netAmount ?? r.amount ?? 0).toLocaleString()}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-center">
                              {r.method === "振込受領" ? (
                                r.feeBorneConfirmed ? (
                                  <span className="text-emerald-700 font-bold">本人負担確認済</span>
                                ) : (
                                  <span className="text-rose-600 font-bold">未確認</span>
                                )
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-center">
                              <span className="font-bold">{r.status || "申請中"}</span>
                            </td>
                            <td className="no-print border border-slate-300 px-2 py-1.5 text-center space-x-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextStatus =
                                    r.status === "申請中"
                                      ? r.method === "振込受領"
                                        ? "振込済"
                                        : "受領済"
                                      : "受領済";
                                  await fetch("/api/daily-pay", {
                                    method: "PATCH",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ id: r.id, status: nextStatus }),
                                  });
                                  fetchOrgDailyReceipts((orgInfo as any)?.id || "default");
                                }}
                                className="text-emerald-700 hover:underline font-bold"
                              >
                                完了
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(`/api/daily-pay?id=${encodeURIComponent(r.id)}`, { method: "DELETE" });
                                  fetchOrgDailyReceipts((orgInfo as any)?.id || "default");
                                }}
                                className="text-rose-600 hover:underline font-bold"
                              >
                                削除
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
</div>
            )}

            {/* 書式⑦：作業検収書（横・編集＆印刷対応） */}
            {(reportFormat as string) === "inspection_landscape" && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-sky-200 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-slate-800 pb-3">
                  <div className="space-y-1 flex-1 min-w-[220px]">
                    <h2 className="text-xl font-bold text-slate-900">作業検収書（横）</h2>
                    <p className="text-xs text-slate-600">対象月：{reportMonth}月分</p>
                    <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <input
                        type="text"
                        value={inspMockHeader.customer}
                        onChange={(e) => setInspMockHeader((p: any) => ({ ...p, customer: e.target.value }))}
                        placeholder="元請・提出先"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-slate-50"
                      />
                      <input
                        type="text"
                        value={inspMockHeader.siteName}
                        onChange={(e) => setInspMockHeader((p: any) => ({ ...p, siteName: e.target.value }))}
                        placeholder="現場名・件名"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-slate-50"
                      />
                    </div>
                    <div className="hidden print:block text-sm font-bold text-slate-900 pt-1">
                      {inspMockHeader.customer} ／ {inspMockHeader.siteName}
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <div className="text-xs font-bold text-slate-700">
                      {(orgInfo as any)?.companyName || "自社名未設定"}
                    </div>
                    <div className="inline-grid grid-cols-3 border border-slate-400 text-[10px] text-center">
                      <div className="border-r border-slate-400 px-3 py-0.5 bg-slate-100">検収印</div>
                      <div className="border-r border-slate-400 px-3 py-0.5 bg-slate-100">確認印</div>
                      <div className="px-3 py-0.5 bg-slate-100">担当印</div>
                      <div className="border-t border-r border-slate-400 h-10" />
                      <div className="border-t border-r border-slate-400 h-10" />
                      <div className="border-t border-slate-400 h-10" />
                    </div>
                  </div>
                </div>

                <div className="no-print flex justify-between items-center">
                  <span className="text-xs text-slate-600">各セルを直接編集できます（ボタン類は印刷時に非表示）</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInspMockRows((prev: any[]) => [
                        ...prev,
                        { id: "r" + Date.now(), date: "", work: "", workers: 1, unitPrice: 18000, memo: "" },
                      ])
                    }
                    className="bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold px-3 py-1.5 rounded"
                  >
                    ＋ 明細行を追加
                  </button>
                </div>

                <table className="w-full text-xs border-collapse border border-slate-400">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-2 py-1.5 w-24">日付</th>
                      <th className="border border-slate-400 px-2 py-1.5">作業内容・工種</th>
                      <th className="border border-slate-400 px-2 py-1.5 w-20 text-right">人数/数量</th>
                      <th className="border border-slate-400 px-2 py-1.5 w-28 text-right">単価(円)</th>
                      <th className="border border-slate-400 px-2 py-1.5 w-28 text-right">金額(円)</th>
                      <th className="border border-slate-400 px-2 py-1.5">備考</th>
                      <th className="no-print border border-slate-400 px-2 py-1.5 w-14 text-center">削除</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspMockRows.map((row: any, idx: number) => {
                      const subtotal = Number(row.workers || 0) * Number(row.unitPrice || 0);
                      return (
                        <tr key={row.id}>
                          <td className="border border-slate-400 p-1">
                            <input
                              type="text"
                              value={row.date}
                              onChange={(e) =>
                                setInspMockRows((prev: any[]) =>
                                  prev.map((r, i) => (i === idx ? { ...r, date: e.target.value } : r))
                                )
                              }
                              className="w-full px-1 py-0.5 text-xs bg-transparent"
                            />
                          </td>
                          <td className="border border-slate-400 p-1">
                            <input
                              type="text"
                              value={row.work}
                              onChange={(e) =>
                                setInspMockRows((prev: any[]) =>
                                  prev.map((r, i) => (i === idx ? { ...r, work: e.target.value } : r))
                                )
                              }
                              className="w-full px-1 py-0.5 text-xs bg-transparent"
                            />
                          </td>
                          <td className="border border-slate-400 p-1">
                            <input
                              type="number"
                              value={row.workers}
                              onChange={(e) =>
                                setInspMockRows((prev: any[]) =>
                                  prev.map((r, i) => (i === idx ? { ...r, workers: Number(e.target.value || 0) } : r))
                                )
                              }
                              className="w-full px-1 py-0.5 text-xs text-right bg-transparent"
                            />
                          </td>
                          <td className="border border-slate-400 p-1">
                            <input
                              type="number"
                              value={row.unitPrice}
                              onChange={(e) =>
                                setInspMockRows((prev: any[]) =>
                                  prev.map((r, i) => (i === idx ? { ...r, unitPrice: Number(e.target.value || 0) } : r))
                                )
                              }
                              className="w-full px-1 py-0.5 text-xs text-right bg-transparent"
                            />
                          </td>
                          <td className="border border-slate-400 px-2 py-1 text-right font-bold">
                            ¥{subtotal.toLocaleString()}
                          </td>
                          <td className="border border-slate-400 p-1">
                            <input
                              type="text"
                              value={row.memo}
                              onChange={(e) =>
                                setInspMockRows((prev: any[]) =>
                                  prev.map((r, i) => (i === idx ? { ...r, memo: e.target.value } : r))
                                )
                              }
                              className="w-full px-1 py-0.5 text-xs bg-transparent"
                            />
                          </td>
                          <td className="no-print border border-slate-400 p-1 text-center">
                            <button
                              type="button"
                              onClick={() => setInspMockRows((prev: any[]) => prev.filter((_, i) => i !== idx))}
                              className="text-rose-600 hover:underline font-bold text-[11px]"
                            >
                              削除
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-slate-50 font-bold">
                      <td colSpan={4} className="border border-slate-400 px-2 py-1.5 text-right">
                        合計金額（税抜）
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right text-sm">
                        ¥
                        {inspMockRows
                          .reduce((s: number, r: any) => s + Number(r.workers || 0) * Number(r.unitPrice || 0), 0)
                          .toLocaleString()}
                      </td>
                      <td colSpan={2} className="border border-slate-400 px-2 py-1.5" />
                    </tr>
                  </tbody>
                </table>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-600">備考・特記事項</label>
                  <textarea
                    rows={2}
                    value={inspMockHeader.note}
                    onChange={(e) => setInspMockHeader((p: any) => ({ ...p, note: e.target.value }))}
                    className="w-full border border-slate-300 rounded p-2 text-xs"
                  />
                </div>
              </div>
            )}

            {/* 書式⑧：預り金・債務台帳（追加＆印刷対応） */}
            {(reportFormat as string) === "ledger" && isManagerMode && canAccessAdmin && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-rose-300 space-y-4">
                <div className="flex items-center justify-between border-b-2 border-rose-800 pb-2">
                  <h2 className="text-lg font-bold text-rose-900">預り金・債務残高台帳</h2>
                  <span className="text-xs text-slate-600">{ledgerEntries.length} 件</span>
                </div>

                <form onSubmit={handleAddLedgerEntry} className="no-print grid grid-cols-1 sm:grid-cols-6 gap-2 bg-rose-50/60 p-3 rounded-lg border border-rose-200 text-xs">
                  <input
                    type="date"
                    value={ledgerDate}
                    onChange={(e) => setLedgerDate(e.target.value)}
                    className="px-2 py-1.5 border rounded bg-white"
                  />
                  <input
                    type="text"
                    value={ledgerMember}
                    onChange={(e) => setLedgerMember(e.target.value)}
                    placeholder="対象メンバー氏名"
                    className="px-2 py-1.5 border rounded bg-white"
                  />
                  <select
                    value={ledgerCategory}
                    onChange={(e) => setLedgerCategory(e.target.value as "deposit" | "debt")}
                    className="px-2 py-1.5 border rounded bg-white"
                  >
                    <option value="deposit">預り金</option>
                    <option value="debt">債務</option>
                  </select>
                    {cardWithdrawMethod === "振込受領" && (
                      <div className="col-span-full bg-amber-50 border border-amber-300 rounded-lg p-2.5 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="font-bold text-amber-950">振込手数料（本人負担）:</label>
                          <input
                            type="number"
                            min={0}
                            value={cardTransferFee}
                            onChange={(e) => setCardTransferFee(Math.max(0, Number(e.target.value || 0)))}
                            placeholder="無料枠なら0"
                            className="border border-amber-300 rounded px-2 py-1 w-28 bg-white text-right"
                          />
                          <span className="text-slate-600">円</span>
                          <span className="text-amber-900 font-bold ml-auto">
                            差引振込予定額: ¥{Math.max(0, Number(cardWithdrawAmount || 0) - Number(cardTransferFee || 0)).toLocaleString()}
                          </span>
                        </div>
                        <label className="flex items-start gap-2 cursor-pointer text-amber-950 font-bold">
                          <input
                            type="checkbox"
                            checked={cardFeeConfirmed}
                            onChange={(e) => setCardFeeConfirmed(e.target.checked)}
                            className="mt-0.5"
                          />
                          <span>
                            振込手数料は本人負担であることを確認しました（振込手数料の無料枠がある金融機関の利用を推奨）
                          </span>
                        </label>
                      </div>
                    )}
                  <select
                    value={ledgerTxType}
                    onChange={(e) => setLedgerTxType(e.target.value as "in" | "out")}
                    className="px-2 py-1.5 border rounded bg-white"
                  >
                    <option value="in">入金・発生 (+)</option>
                    <option value="out">出金・返済 (-)</option>
                  </select>
                  <input
                    type="number"
                    value={ledgerAmount || ""}
                    onChange={(e) => setLedgerAmount(Number(e.target.value) || 0)}
                    placeholder="金額"
                    className="px-2 py-1.5 border rounded bg-white"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded bg-rose-700 hover:bg-rose-800 text-white font-bold"
                  >
                    登録
                  </button>
                  <input
                    type="text"
                    value={ledgerMemo}
                    onChange={(e) => setLedgerMemo(e.target.value)}
                    placeholder="メモ・事由"
                    className="sm:col-span-6 px-2.5 py-1.5 border rounded bg-white"
                  />
                </form>

                <table className="w-full border-collapse border border-slate-400 text-xs">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-400 px-2 py-1.5 text-left">日付</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">氏名</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">区分</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-right">金額</th>
                      <th className="border border-slate-400 px-2 py-1.5 text-left">メモ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerEntries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="border border-slate-400 p-4 text-center text-slate-400">
                          台帳データがありません
                        </td>
                      </tr>
                    ) : (
                      ledgerEntries.map((ent) => (
                        <tr key={ent.id}>
                          <td className="border border-slate-400 px-2 py-1.5">{((ent as any).entryDate || (ent as any).date || '-')}</td>
                          <td className="border border-slate-400 px-2 py-1.5 font-bold">{((ent as any).memberName || (ent as any).member || '-')}</td>
                          <td className="border border-slate-400 px-2 py-1.5">
                            {ent.category === "deposit" ? "預り金" : "債務"}（{((ent as any).txType || (ent as any).type || 'in') === "in" ? "+入/増" : "-出/減"}）
                          </td>
                          <td className="border border-slate-400 px-2 py-1.5 text-right font-bold">
                            {((ent as any).txType || (ent as any).type || 'in') === "out" ? "-" : "+"}¥{Number(ent.amount || 0).toLocaleString()}
                          </td>
                          <td className="border border-slate-400 px-2 py-1.5">{ent.memo || "-"}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* 書式⑨：組織・権限・現場（一覧・編集＆印刷対応） */}
            {(reportFormat as string) === "org_admin" && isManagerMode && canAccessAdmin && (
              <div className="print-sheet bg-white p-5 rounded-xl shadow-sm border border-teal-200 space-y-5">
                <div className="mb-3 bg-sky-50/70 border border-sky-200 rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sky-950">名簿・現場 CSV一括インポート</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={csvImportType}
                        onChange={(e) => setCsvImportType(e.target.value as "members" | "sites")}
                        className="border border-slate-300 rounded px-2 py-1 bg-white font-bold"
                      >
                        <option value="members">名簿CSV（作業員・スタッフ）</option>
                        <option value="sites">現場CSV（現場・請求単価）</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => downloadCsvTemplate("members")}
                        className="bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-bold px-2.5 py-1 rounded"
                      >
                        名簿テンプレDL
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadCsvTemplate("sites")}
                        className="bg-white border border-sky-300 hover:bg-sky-100 text-sky-900 font-bold px-2.5 py-1 rounded"
                      >
                        現場テンプレDL
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          setCsvImportText(String(reader.result || ""));
                        };
                        reader.readAsText(file);
                      }}
                      className="text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handleRunCsvImport}
                      className="bg-sky-700 hover:bg-sky-800 text-white font-bold px-3 py-1 rounded"
                    >
                      CSVを一括登録する
                    </button>
                    {csvImportStatus && <span className="font-bold text-sky-900">{csvImportStatus}</span>}
                  </div>

                  <textarea
                    rows={3}
                    value={csvImportText}
                    onChange={(e) => setCsvImportText(e.target.value)}
                    placeholder="CSVファイルをアップロードするか、CSV行を直接貼り付けてください..."
                    className="w-full border border-slate-300 rounded p-2 bg-white font-mono text-[11px]"
                  />
                </div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 text-xs">
                  <span className="font-bold text-indigo-950">営業所・拠点マスタは専用管理画面でも編集できます</span>
                  <a
                    href="/branches"
                    className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1 rounded"
                  >
                    営業所管理画面（/branches）を開く →
                  </a>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-teal-800 pb-2">
                  <div>
                    <h2 className="text-lg font-bold text-teal-950">組織・権限・現場 管理</h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      自社組織・支店・メンバー権限・現場マスタの編集（印刷時は一覧表のみ出力）
                    </p>
                  </div>
                  <div className="text-xs text-slate-600 font-bold">
                    メンバー {(orgMembers || []).length}名 ／ 現場 {(orgSites || []).length}件 ／ 支店 {(orgBranches || []).length}件
                  </div>
                </div>

                {/* 1. 組織基本情報 */}
                {orgInfo && (
                  <form onSubmit={handleSaveOrgInfo} className="no-print bg-teal-50/60 border border-teal-200 rounded-lg p-3 space-y-2">
                    <div className="text-xs font-bold text-teal-900">1. 組織基本情報</div>
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="text"
                        value={(orgInfo as any).companyName || ""}
                        onChange={(e) => setOrgInfo((prev: any) => (prev ? { ...prev, companyName: e.target.value } : prev))}
                        placeholder="会社名・屋号"
                        className="border border-slate-300 rounded px-2.5 py-1.5 text-xs bg-white flex-1 min-w-[200px]"
                      />
                      <button
                        type="submit"
                        className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold px-4 py-1.5 rounded"
                      >
                        組織名を保存
                      </button>
                    </div>
                  </form>
                )}

                {/* 2. 支店・営業所管理 */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-800 border-l-4 border-teal-600 pl-2">支店・営業所一覧</h3>
                  <form onSubmit={handleAddOrgBranch} className="no-print flex flex-wrap gap-2 items-center bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                    <input
                      type="text"
                      value={newBranchName}
                      onChange={(e) => setNewBranchName(e.target.value)}
                      placeholder="支店・営業所名"
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white flex-1 min-w-[160px]"
                    />
                    <select
                      value={newBranchType}
                      onChange={(e) => setNewBranchType(e.target.value as any)}
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="headquarters">本社</option>
                      <option value="branch">支店</option>
                      <option value="office">営業所</option>
                    </select>
                    <button
                      type="submit"
                      className="bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold px-3 py-1 rounded"
                    >
                      支店を追加
                    </button>
                  </form>
                  <div className="flex flex-wrap gap-2">
                    {(orgBranches || []).length === 0 ? (
                      <p className="text-xs text-slate-400">登録された支店はありません。</p>
                    ) : (
                      (orgBranches || []).map((b: any) => (
                        <div key={b.id} className="inline-flex items-center gap-2 bg-slate-100 border border-slate-300 rounded-full px-3 py-1 text-xs">
                          <span className="font-bold text-slate-800">{b.name}</span>
                          <span className="text-[10px] text-slate-500">({b.branchType || "branch"})</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrgBranch(b.id)}
                            className="no-print text-rose-600 hover:underline font-bold"
                          >
                            ×
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 3. メンバー・権限管理 */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-800 border-l-4 border-teal-600 pl-2">メンバー・権限一覧</h3>
                  <form onSubmit={handleSaveOrgMember} className="no-print bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        {editingOrgMemberId ? "メンバー編集モード" : "新規メンバー追加"}
                      </span>
                      {editingOrgMemberId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingOrgMemberId(null);
                            setOmName("");
                            setOmLoginId("");
                          }}
                          className="text-[11px] text-slate-500 hover:underline"
                        >
                          編集キャンセル
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={omName}
                        onChange={(e) => setOmName(e.target.value)}
                        placeholder="氏名（必須）"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      />
                      <input
                        type="text"
                        value={omLoginId}
                        onChange={(e) => setOmLoginId(e.target.value)}
                        placeholder="ログインID"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      />
                      <select
                        value={omRole}
                        onChange={(e) => setOmRole(e.target.value as any)}
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      >
                        <option value="admin">管理者 (admin)</option>
                        <option value="sub_admin">副管理者 (sub_admin)</option>
                        <option value="foreman">職長 (foreman)</option>
                        <option value="accounting">経理 (accounting)</option>
                        <option value="worker">作業員 (worker)</option>
                      </select>
                      <input
                        type="number"
                        value={omDailyWage}
                        onChange={(e) => setOmDailyWage(Number(e.target.value || 0))}
                        placeholder="日当(円)"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      />
                      <input
                        type="number"
                        value={omDailyPayLimit}
                        onChange={(e) => setOmDailyPayLimit(Number(e.target.value || 0))}
                        placeholder="日払い上限(円)"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      />
                      <input
                        type="number"
                        value={omOvertimeRate}
                        onChange={(e) => setOmOvertimeRate(Number(e.target.value || 0))}
                        placeholder="残業単価(円/h)"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      />
                      <input
                        type="number"
                        value={omAllowanceRate}
                        onChange={(e) => setOmAllowanceRate(Number(e.target.value || 0))}
                        placeholder="手当(円)"
                        className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                      />
                      <button
                        type="submit"
                        className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold px-3 py-1 rounded"
                      >
                        {editingOrgMemberId ? "更新を保存" : "メンバー追加"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-slate-700">
                      {[
                        ["manageSites", "現場管理"],
                        ["manageKy", "KY管理"],
                        ["manageWorkers", "作業員管理"],
                        ["managePayout", "支払管理"],
                        ["manageLedger", "台帳管理"],
                        ["viewBilling", "請求閲覧"],
                      ].map(([key, label]) => (
                        <label key={key} className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean((omPerms as any)?.[key])}
                            onChange={(e) =>
                              setOmPerms((prev: any) => ({ ...(prev || {}), [key]: e.target.checked }))
                            }
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                  </form>

                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 px-2 py-1.5 text-left">氏名</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">ログインID</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">権限</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">日当</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">日払上限</th>
                        <th className="no-print border border-slate-300 px-2 py-1.5 text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(orgMembers || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="border border-slate-300 px-2 py-4 text-center text-slate-400">
                            登録されたメンバーはありません。
                          </td>
                        </tr>
                      ) : (
                        (orgMembers || []).map((m: any) => (
                          <tr key={m.id}>
                            <td className="border border-slate-300 px-2 py-1.5 font-bold">{m.name}</td>
                            <td className="border border-slate-300 px-2 py-1.5">{m.loginId || "-"}</td>
                            <td className="border border-slate-300 px-2 py-1.5">{m.role || "worker"}</td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right">
                              ¥{Number(m.dailyWage || 0).toLocaleString()}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right">
                              ¥{Number(m.dailyPayLimit || 0).toLocaleString()}
                            </td>
                            <td className="no-print border border-slate-300 px-2 py-1.5 text-center space-x-2">
                              <button
                                type="button"
                                onClick={() => handleEditOrgMember(m)}
                                className="text-teal-700 hover:underline font-bold"
                              >
                                編集
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteOrgMember(m.id)}
                                className="text-rose-600 hover:underline font-bold"
                              >
                                削除
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* 4. 現場マスタ管理 */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-slate-800 border-l-4 border-teal-600 pl-2">現場マスタ一覧</h3>
                  <form onSubmit={handleAddOrgSite} className="no-print bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-6 gap-2">
                    <input
                      type="text"
                      value={osCustomer}
                      onChange={(e) => setOsCustomer(e.target.value)}
                      placeholder="元請・取引先名"
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={osSiteName}
                      onChange={(e) => setOsSiteName(e.target.value)}
                      placeholder="現場名（必須）"
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    />
                    <input
                      type="number"
                      value={osBillingPrice}
                      onChange={(e) => setOsBillingPrice(Number(e.target.value || 0))}
                      placeholder="請求単価(円)"
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    />
                    <input
                      type="number"
                      value={osUniformWage}
                      onChange={(e) => setOsUniformWage(Number(e.target.value || 0))}
                      placeholder="一律日当(円)"
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    />
                    <input
                      type="text"
                      value={osMemo}
                      onChange={(e) => setOsMemo(e.target.value)}
                      placeholder="メモ・備考"
                      className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
                    />
                    <button
                      type="submit"
                      className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold px-3 py-1 rounded"
                    >
                      現場を追加
                    </button>
                  </form>

                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 px-2 py-1.5 text-left">取引先</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">現場名</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">請求単価</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">一律日当</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">備考</th>
                        <th className="no-print border border-slate-300 px-2 py-1.5 text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(orgSites || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="border border-slate-300 px-2 py-4 text-center text-slate-400">
                            登録された現場はありません。
                          </td>
                        </tr>
                      ) : (
                        (orgSites || []).map((s: any) => (
                          <tr key={s.id}>
                            <td className="border border-slate-300 px-2 py-1.5">{s.customer || s.clientName || "-"}</td>
                            <td className="border border-slate-300 px-2 py-1.5 font-bold">{s.siteName || s.name || "-"}</td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right">
                              ¥{Number(s.billingPrice || 0).toLocaleString()}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right">
                              ¥{Number(s.uniformWage || 0).toLocaleString()}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5">{s.memo || "-"}</td>
                            <td className="no-print border border-slate-300 px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteOrgSite(s.id)}
                                className="text-rose-600 hover:underline font-bold"
                              >
                                削除
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              
                {/* 5. 寮費徴収・特別連休オプション設定（年に複数登録可） */}
                <div className="space-y-2 pt-3 border-t border-teal-200">
                  <h3 className="text-sm font-bold text-slate-800 border-l-4 border-teal-600 pl-2">
                    5. 寮費徴収・特別連休オプション設定（支払明細へ自動連動）
                  </h3>
                  <div className="bg-teal-50/60 border border-teal-200 rounded-lg p-3 space-y-2 text-xs">
                    <label className="inline-flex items-center gap-2 font-bold text-teal-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(dormPolicy?.chargeNonWorkDays)}
                        onChange={(e) =>
                          updateDormPolicy({ ...dormPolicy, chargeNonWorkDays: e.target.checked })
                        }
                      />
                      <span>現場に出ない日も寮費を徴収する（全日徴収）</span>
                    </label>
                    <p className="text-[11px] text-slate-600">
                      ※ 下記に法人指定の特別連休を登録すると、連休中に現場を休んだ日の寮費を減額、または連休中に出勤した日の日当を増額できます（年に複数登録可能）。
                    </p>
                  </div>

                  <div className="no-print bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                    <input
                      type="text"
                      value={newHolidayRule.name}
                      onChange={(e) => setNewHolidayRule((p: any) => ({ ...p, name: e.target.value }))}
                      placeholder="連休名（例: GW・お盆）"
                      className="border border-slate-300 rounded px-2 py-1 bg-white"
                    />
                    <input
                      type="date"
                      value={newHolidayRule.startDate}
                      onChange={(e) => setNewHolidayRule((p: any) => ({ ...p, startDate: e.target.value }))}
                      className="border border-slate-300 rounded px-2 py-1 bg-white"
                    />
                    <input
                      type="date"
                      value={newHolidayRule.endDate}
                      onChange={(e) => setNewHolidayRule((p: any) => ({ ...p, endDate: e.target.value }))}
                      className="border border-slate-300 rounded px-2 py-1 bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newHolidayRule.lodgingDiscountPerDay}
                      onChange={(e) =>
                        setNewHolidayRule((p: any) => ({ ...p, lodgingDiscountPerDay: Number(e.target.value || 0) }))
                      }
                      placeholder="休日の寮費減額(円/日)"
                      className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                    />
                    <input
                      type="number"
                      min={0}
                      value={newHolidayRule.dailyWageBonus}
                      onChange={(e) =>
                        setNewHolidayRule((p: any) => ({ ...p, dailyWageBonus: Number(e.target.value || 0) }))
                      }
                      placeholder="出勤時の日当増(円/日)"
                      className="border border-slate-300 rounded px-2 py-1 bg-white text-right"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newHolidayRule.name.trim() || !newHolidayRule.startDate || !newHolidayRule.endDate) return;
                        updateDormPolicy({
                          ...dormPolicy,
                          specialHolidays: [
                            ...(dormPolicy?.specialHolidays || []),
                            { ...newHolidayRule, id: "h" + Date.now() },
                          ],
                        });
                        setNewHolidayRule({
                          name: "",
                          startDate: "",
                          endDate: "",
                          lodgingDiscountPerDay: 500,
                          dailyWageBonus: 0,
                        });
                      }}
                      className="bg-teal-700 hover:bg-teal-800 text-white font-bold px-3 py-1 rounded"
                    >
                      連休を追加
                    </button>
                  </div>

                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100">
                        <th className="border border-slate-300 px-2 py-1.5 text-left">特別連休名</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-left">対象期間</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">休み日の寮費減額</th>
                        <th className="border border-slate-300 px-2 py-1.5 text-right">出勤日の日当増加</th>
                        <th className="no-print border border-slate-300 px-2 py-1.5 text-center">操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(dormPolicy?.specialHolidays || []).length === 0 ? (
                        <tr>
                          <td colSpan={5} className="border border-slate-300 px-2 py-3 text-center text-slate-400">
                            登録された特別連休はありません。
                          </td>
                        </tr>
                      ) : (
                        (dormPolicy?.specialHolidays || []).map((h: any) => (
                          <tr key={h.id}>
                            <td className="border border-slate-300 px-2 py-1.5 font-bold">{h.name}</td>
                            <td className="border border-slate-300 px-2 py-1.5">
                              {h.startDate} 〜 {h.endDate}
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right text-emerald-700 font-bold">
                              -¥{Number(h.lodgingDiscountPerDay || 0).toLocaleString()} / 日
                            </td>
                            <td className="border border-slate-300 px-2 py-1.5 text-right text-sky-700 font-bold">
                              +¥{Number(h.dailyWageBonus || 0).toLocaleString()} / 日
                            </td>
                            <td className="no-print border border-slate-300 px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDormPolicy({
                                    ...dormPolicy,
                                    specialHolidays: (dormPolicy?.specialHolidays || []).filter((x: any) => x.id !== h.id),
                                  })
                                }
                                className="text-rose-600 hover:underline font-bold"
                              >
                                削除
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
</div>
            )}

          </div>
        )}

        {/* ================= 4. 設定・自社情報・退会タブ ================= */}
        {activeTab === "settings" && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <Truck className="w-4 h-4 text-emerald-600" />
                自社情報・既定値（作業検収書に自動印字）
              </div>
              <div className="space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-600 mb-1">自社名</label>
                  <input
                    type="text"
                    value={editCompanyName}
                    onChange={(e) => setEditCompanyName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">郵便番号</label>
                    <input
                      type="text"
                      value={editPostalCode}
                      onChange={(e) => setEditPostalCode(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-600 mb-1">住所</label>
                    <input
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-600 mb-1">
                    既定の運転者名（車両No＋氏名）
                  </label>
                  <input
                    type="text"
                    value={editDefaultDriver}
                    onChange={(e) => setEditDefaultDriver(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                {isManagerMode && (
                  <div>
                    <label className="block font-bold text-slate-600 mb-1">
                      責任者モード切替PIN（共用端末ロック用）
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      value={editManagerPin}
                      onChange={(e) => setEditManagerPin(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                    />
                    <label className="block font-bold text-indigo-800 mt-3 mb-1">
                      Discord KY投稿用 Webhook URL（職長・班長用）
                    </label>
                    <input
                      type="url"
                      placeholder="https://discord.com/api/webhooks/..."
                      value={discordWebhookUrl}
                      onChange={(e) => {
                        setDiscordWebhookUrl(e.target.value);
                        localStorage.setItem("ky_nippo_discord_webhook", e.target.value);
                      }}
                      className="w-full px-3 py-2 border border-indigo-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg"
                >
                  自社情報をDBに保存する
                </button>
              </div>
            </div>

            {/* 班メンバー名簿管理（追加・異動・削除） */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                  <Users className="w-4 h-4 text-emerald-600" />
                  班メンバー名簿管理（{members.length}名）
                </div>
                <span className="text-[10px] text-slate-500">端末共有・異動/削除対応</span>
              </div>

              {!isManagerMode ? (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-900 flex items-center justify-between">
                  <span>メンバーの追加・異動・削除は責任者モード限定です。</span>
                  <button
                    type="button"
                    onClick={() => setShowPinModal(true)}
                    className="bg-amber-600 text-white font-bold px-2.5 py-1 rounded text-[11px]"
                  >
                    PIN解除
                  </button>
                </div>
              ) : (
                <>
                  <form onSubmit={handleAddMember} className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2 text-xs">
                    <p className="font-bold text-slate-700">メンバー・応援要員を追加</p>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="氏名（例：佐藤 次郎）*"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                      />
                      <input
                        type="text"
                        placeholder="職種（例：土工）"
                        value={newMemberJobType}
                        onChange={(e) => setNewMemberJobType(e.target.value)}
                        className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        placeholder="担当現場（任意）"
                        value={newMemberSite}
                        onChange={(e) => setNewMemberSite(e.target.value)}
                        className="px-2 py-1.5 border border-slate-300 rounded bg-white"
                      />
                      <input
                        type="number"
                        placeholder="個人日当(円)"
                        value={newMemberWage || ""}
                        onChange={(e) => setNewMemberWage(Number(e.target.value))}
                        className="px-2 py-1.5 border border-slate-300 rounded bg-white"
                      />
                      <input
                        type="number"
                        placeholder="手当(円)"
                        value={newMemberAllowance || ""}
                        onChange={(e) => setNewMemberAllowance(Number(e.target.value))}
                        className="px-2 py-1.5 border border-slate-300 rounded bg-white"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg"
                    >
                      ＋ メンバーを名簿に追加
                    </button>
                  </form>

                  <div className="space-y-2">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="space-y-1 flex-1">
                          <div className="font-bold text-slate-900">
                            {m.name} <span className="text-[11px] font-normal text-slate-500">({m.jobType})</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="text-slate-500">担当現場:</span>
                            <input
                              type="text"
                              value={m.assignedSite}
                              placeholder="未指定（全現場）"
                              onChange={(e) => handleUpdateMemberSite(m.id, e.target.value)}
                              className="px-2 py-0.5 border border-slate-300 rounded bg-white text-xs flex-1"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMember(m.id, m.name)}
                          className="text-xs text-red-600 hover:bg-red-50 font-bold px-2 py-1 rounded flex items-center gap-1 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> 削除
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* 現場マスター管理（複数登録・完了した現場の削除） */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  現場マスター管理（{sites.length}件）
                </div>
                <span className="text-[10px] text-slate-500">会社・班ごとに管理</span>
              </div>

              <form onSubmit={handleAddSite} className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-2 text-xs">
                <p className="font-bold text-slate-700">新しい現場を追加</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="現場名（例：第二工場 改修）*"
                    value={newSiteName}
                    onChange={(e) => setNewSiteName(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="text"
                    placeholder="顧客名（例：東都プラント工業（株））*"
                    value={newSiteCustomer}
                    onChange={(e) => setNewSiteCustomer(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="既定の作業場所"
                    value={newSiteLocation}
                    onChange={(e) => setNewSiteLocation(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="number"
                    placeholder="基本単価"
                    value={newSiteUnitPrice || ""}
                    onChange={(e) => setNewSiteUnitPrice(Number(e.target.value))}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="number"
                    placeholder="残業単価/h"
                    value={newSiteOtPrice || ""}
                    onChange={(e) => setNewSiteOtPrice(Number(e.target.value))}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="既定の運転者（例：1234 山田）"
                    value={newSiteDriver}
                    onChange={(e) => setNewSiteDriver(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                  <input
                    type="text"
                    placeholder="メモ（任意）"
                    value={newSiteMemo}
                    onChange={(e) => setNewSiteMemo(e.target.value)}
                    className="px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg"
                >
                  ＋ 現場を登録する
                </button>
              </form>

              {sites.length === 0 ? (
                <p className="text-xs text-slate-400">
                  登録済みの現場はありません。上のフォームから複数登録できます。
                </p>
              ) : (
                <div className="space-y-2">
                  {sites.map((s) => (
                    <div
                      key={s.id}
                      className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-start justify-between gap-2"
                    >
                      <div className="text-xs space-y-0.5">
                        <p className="font-bold text-slate-900">{s.siteName}</p>
                        <p className="text-slate-600">顧客：{s.customerName}</p>
                        {(s.defaultLocation || s.defaultUnitPrice > 0 || s.defaultOtPrice > 0) && (
                          <p className="text-[11px] text-slate-500">
                            {s.defaultLocation ? `場所:${s.defaultLocation} ／ ` : ""}
                            {s.defaultUnitPrice > 0 ? `基本:¥${s.defaultUnitPrice.toLocaleString()} ／ ` : ""}
                            {s.defaultOtPrice > 0 ? `残業:¥${s.defaultOtPrice.toLocaleString()}/h` : ""}
                          </p>
                        )}
                        {s.memo && <p className="text-[11px] text-slate-400">{s.memo}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSite(s.id, s.siteName)}
                        className="text-xs text-red-600 hover:bg-red-50 font-bold px-2 py-1 rounded flex items-center gap-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> 完了・削除
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-3">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <Star className="w-4 h-4 text-amber-500" />
                マイテンプレート管理（{templates.length}件）
              </div>
              {templates.length === 0 ? (
                <p className="text-xs text-slate-400">
                  入力画面の明細右上「★保存」から定型文を登録できます
                </p>
              ) : (
                <div className="space-y-2">
                  {templates.map((t) => (
                    <div
                      key={t.id}
                      className="p-2.5 bg-slate-50 rounded-lg border border-slate-200 flex items-start justify-between gap-2"
                    >
                      <div className="text-xs">
                        <p className="font-bold text-slate-800">{t.title}</p>
                        <p className="text-slate-500 mt-0.5 line-clamp-1">{t.measure}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(t.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                <Building2 className="w-4 h-4 text-emerald-600" />
                アカウント ＆ VPS SQLite接続ステータス
              </div>
              <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-lg">
                <p>
                  ログイン中：<strong>{currentUser.email}</strong>
                </p>
                <p>VPS保存件数：{records.length} 件</p>
                <p className="text-emerald-700 font-medium">
                  ※このアカウントのデータはVPS上のSQLiteに永続保存され、他ユーザーからは完全に隔離されています。
                </p>
              </div>
            </div>

            <div className="bg-red-50 p-4 rounded-xl border border-red-200 space-y-2">
              <h3 className="text-xs font-bold text-red-800 flex items-center gap-1.5">
                <UserX className="w-4 h-4" /> 利用終了・アカウント削除
              </h3>
              <p className="text-[11px] text-red-700">
                不要になった場合、アカウントとVPSに保存されたKY・検収書データをすべて完全に消去します。
              </p>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition"
              >
                アカウントと全データを完全削除する
              </button>
            </div>
          </div>
        )}
      </main>

      <nav className="no-print fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-30">
        <div className="max-w-xl mx-auto grid grid-cols-4">
          {[
            { id: "input", label: "KY・日報入力", icon: ClipboardCheck },
            { id: "history", label: "記録一覧", icon: History },
            { id: "report", label: "検収書・請求", icon: Receipt },
            { id: "settings", label: "設定・退会", icon: Settings },
          ]
            .filter((tab) => !(isReportOnlyRole && tab.id === "input"))
            .map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition ${
                  active ? "text-emerald-600" : "text-slate-400 hover:text-slate-600"
                }`}
              >
                <Icon className="w-5 h-5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {canSwitchManagerMode && showPinModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleUnlockManagerMode}
            className="bg-white w-full max-w-xs rounded-2xl p-4 space-y-3 shadow-xl"
          >
            <h3 className="text-sm font-bold text-slate-900">責任者モード解除（PIN入力）</h3>
            <p className="text-[11px] text-slate-500">
              法人請求単価・請求集計・メンバー管理を開くにはPINを入力してください。
            </p>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              placeholder="PINを入力"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono text-center"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowPinModal(false);
                  setPinInput("");
                }}
                className="flex-1 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-lg"
              >
                キャンセル
              </button>
                  <button
                type="submit"
                className="flex-1 py-2 bg-emerald-600 text-white text-xs font-bold rounded-lg"
              >
                解除する
              </button>
            </div>
          </form>
        </div>
      )}

      {showCopyModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl p-4 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-bold">コピー元の過去記録を選択</h3>
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="text-xs text-slate-500 px-2 py-1"
              >
                閉じる
              </button>
            </div>
            <div className="space-y-2">
              {records.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleCopyFromRecord(r)}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition"
                >
                  <div className="text-[11px] text-emerald-700 font-bold">{r.workDate}</div>
                  <div className="text-xs font-bold text-slate-900 mt-0.5">{r.siteName}</div>
                  <div className="text-[11px] text-slate-500">顧客：{r.customerName}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showTplModalForIdx !== null && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-3">
          <div className="bg-white w-full max-w-md rounded-2xl p-4 space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-sm font-bold">マイテンプレートから挿入</h3>
              <button
                type="button"
                onClick={() => setShowTplModalForIdx(null)}
                className="text-xs text-slate-500 px-2 py-1"
              >
                閉じる
              </button>
            </div>
            <div className="space-y-2">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="w-full text-left p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50 transition space-y-1"
                >
                  <div className="text-xs font-bold text-emerald-800">{tpl.title}</div>
                  <div className="text-[11px] text-slate-600">危険：{tpl.hazard}</div>
                  <div className="text-[11px] text-slate-600">対策：{tpl.measure}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
