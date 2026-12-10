"use client";

import React, { useEffect, useState } from "react";

interface OrgBranch {
  id: string;
  name: string;
  branchType: "hq" | "branch" | "office";
}

interface BoardLane {
  id: string;
  branchId?: string;
  title: string;
  laneType: "site" | "standby" | "helper" | "off";
  subInfo: string;
  shiftBadge: string;
  requiredCnt: number;
  requiredQuals?: string;
  sortOrder: number;
}

interface BoardCard {
  id: string;
  laneId: string;
  empNo: string;
  name: string;
  affiliation: "employee" | "partner" | "helper" | "manager" | "off";
  housing: string;
  hasLicense: boolean;
  isDriver: boolean;
  roleLabel: string;
  qualifications: string;
  memo: string;
  sortOrder: number;
}

interface KyRecordSummary {
  id: string;
  workDate: string;
  siteName: string;
  shiftType?: string;
}

interface BoardResource {
  id: string;
  laneId: string;
  resourceType: "vehicle" | "machine" | "train";
  name: string;
  plateOrCode: string;
  capacity: number;
  operatorName: string;
  status: "active" | "inspection_soon" | "maintenance" | "broken";
  sortOrder: number;
}

const AFFIL_STYLE: Record<string, { border: string; topBar: string; label: string }> = {
  employee: { border: "border-blue-500", topBar: "bg-blue-600", label: "社員" },
  partner: { border: "border-emerald-500", topBar: "bg-emerald-600", label: "協力会社" },
  helper: { border: "border-amber-500", topBar: "bg-amber-500", label: "応援" },
  manager: { border: "border-purple-500", topBar: "bg-purple-600", label: "管理職" },
  off: { border: "border-slate-400", topBar: "bg-slate-500", label: "休み" },
};

const ROLE_BADGE: Record<string, string> = {
  職長: "bg-orange-500 text-white",
  サブリーダー: "bg-sky-500 text-white",
  作業員: "bg-emerald-600 text-white",
  管理人: "bg-purple-600 text-white",
  応援: "bg-amber-500 text-white",
  待機: "bg-slate-600 text-white",
  休み: "bg-slate-400 text-white",
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  active: { label: "稼働中", cls: "bg-emerald-100 text-emerald-800" },
  inspection_soon: { label: "車検間近", cls: "bg-amber-100 text-amber-800" },
  maintenance: { label: "整備中", cls: "bg-orange-100 text-orange-800" },
  broken: { label: "故障中", cls: "bg-rose-600 text-white" },
};

async function syncBoardSnapshotToDb(payload: Record<string, unknown>) {
  try {
    await fetch("/api/admin-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entries: {
          ky_nippo_board_sync_v1: {
            ...payload,
            syncedAt: new Date().toISOString(),
          },
        },
      }),
    });
  } catch {}
}

export default function AssignmentBoardPage() {
  const [lanes, setLanes] = useState<BoardLane[]>([]);
  const [cards, setCards] = useState<BoardCard[]>([]);
  const [resources, setResources] = useState<BoardResource[]>([]);
  const [branches, setBranches] = useState<OrgBranch[]>([]);
  const [kyRecords, setKyRecords] = useState<KyRecordSummary[]>([]);
  const [creatingKyLaneId, setCreatingKyLaneId] = useState<string | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [syncingMembers, setSyncingMembers] = useState(false);
  const handleSyncMembers = async () => {
    setSyncingMembers(true);
    try {
      const res = await fetch("/api/board", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "sync_members", branchId: selectedBranchId }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "同期に失敗しました");
        return;
      }
      await fetchBoard();
      alert(`メンバー名簿から ${data.addedCount} 名を「${data.standbyLaneTitle}」へ同期しました（既存 ${data.skippedCount} 名はスキップ）`);
    } catch {
      alert("同期中にエラーが発生しました");
    } finally {
      setSyncingMembers(false);
    }
  };

  const [loading, setLoading] = useState(true);
  const [accessRole, setAccessRole] = useState<"admin" | "foreman" | "worker" | "guest">("admin");
  const [accessError, setAccessError] = useState<string>("");
  const [boardDate, setBoardDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCard, setSelectedCard] = useState<BoardCard | null>(null);
  const [selectedResource, setSelectedResource] = useState<BoardResource | null>(null);
  const [draggedItem, setDraggedItem] = useState<{ type: "card" | "resource"; id: string } | null>(null);
  const [toast, setToast] = useState<string>("");

  // 新規レーン追加フォーム
  const [showAddLane, setShowAddLane] = useState(false);
  const [newLaneBranchId, setNewLaneBranchId] = useState("");
  const [newLaneTitle, setNewLaneTitle] = useState("");
  const [newLaneSub, setNewLaneSub] = useState("");
  const [newLaneShift, setNewLaneShift] = useState("");
  const [newLaneReq, setNewLaneReq] = useState(4);
  const [newLaneQuals, setNewLaneQuals] = useState("");

  // 新規個人札追加フォーム
  const [showAddCard, setShowAddCard] = useState(false);
  const [newCardName, setNewCardName] = useState("");
  const [newCardEmpNo, setNewCardEmpNo] = useState("");
  const [newCardLaneId, setNewCardLaneId] = useState("");
  const [newCardAffil, setNewCardAffil] = useState<BoardCard["affiliation"]>("employee");
  const [newCardHousing, setNewCardHousing] = useState("通勤");
  const [newCardRole, setNewCardRole] = useState("作業員");
  const [newCardQuals, setNewCardQuals] = useState("");
  const [newCardMemo, setNewCardMemo] = useState("");
  const [newCardDriver, setNewCardDriver] = useState(false);

  // 新規車両・重機・電車札追加フォーム
  const [showAddRes, setShowAddRes] = useState(false);
  const [newResLaneId, setNewResLaneId] = useState("");
  const [newResType, setNewResType] = useState<"vehicle" | "machine" | "train">("vehicle");
  const [newResName, setNewResName] = useState("");
  const [newResPlate, setNewResPlate] = useState("");
  const [newResCap, setNewResCap] = useState(6);
  const [newResOp, setNewResOp] = useState("");

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const fetchBoard = async () => {
    setLoading(true);
    try {
      const [res, recRes] = await Promise.all([
        fetch("/api/board"),
        fetch("/api/records"),
      ]);
      if (recRes.ok) {
        const recData = await recRes.json();
        if (Array.isArray(recData)) setKyRecords(recData);
      }
      if (res.status === 401 || res.status === 403) {
        const errData = await res.json().catch(() => ({}));
        setAccessRole(errData.accessRole || (res.status === 401 ? "guest" : "worker"));
        setAccessError(errData.error || "配置盤の閲覧権限がありません");
        return;
      }
      if (res.ok) {
        const data = await res.json();
        if (data.accessRole) {
          setAccessRole(data.accessRole);
          if (data.accessRole === "admin") {
            let forcedWorker = false;
            try {
              if (localStorage.getItem("ky_nippo_manager_mode") === "0") forcedWorker = true;
            } catch {}
            if (!forcedWorker) setIsBoardManager(true);
          }
        }
        setLanes(data.lanes || []);
        setCards(data.cards || []);
        setResources(data.resources || []);
        setBranches(data.branches || []);
        if (data.lanes?.length > 0) {
          if (!newCardLaneId) setNewCardLaneId(data.lanes[0].id);
          if (!newResLaneId) setNewResLaneId(data.lanes[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoard();
  }, []);

  // カード移動
  const handleMoveCard = async (cardId: string, targetLaneId: string) => {
    const target = cards.find((c) => c.id === cardId);
    if (!target || target.laneId === targetLaneId) return;

    setCards((prev) => prev.map((c) => (c.id === cardId ? { ...c, laneId: targetLaneId } : c)));
    if (selectedCard?.id === cardId) setSelectedCard({ ...selectedCard, laneId: targetLaneId });

    const res = await fetch("/api/board", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: cardId, laneId: targetLaneId }),
    });
    if (res.ok) {
      const laneName = lanes.find((l) => l.id === targetLaneId)?.title || "";
      showToast(`${target.name} を「${laneName}」へ移動しました`);
    }
  };

  // 車両・重機・電車札移動
  const handleMoveResource = async (resId: string, targetLaneId: string) => {
    const target = resources.find((r) => r.id === resId);
    if (!target || target.laneId === targetLaneId) return;

    setResources((prev) => prev.map((r) => (r.id === resId ? { ...r, laneId: targetLaneId } : r)));
    if (selectedResource?.id === resId) setSelectedResource({ ...selectedResource, laneId: targetLaneId });

    const res = await fetch("/api/board", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "resource", id: resId, laneId: targetLaneId }),
    });
    if (res.ok) {
      const laneName = lanes.find((l) => l.id === targetLaneId)?.title || "";
      showToast(`${target.name} を「${laneName}」へ移動しました`);
    }
  };

  const handleSaveSelectedCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCard) return;
    const res = await fetch("/api/board", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selectedCard),
    });
    if (res.ok) {
      const updated: BoardCard = await res.json();
      setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setSelectedCard(updated);
      showToast(`${updated.name} の札を更新しました`);
    }
  };

  const handleSaveSelectedResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResource) return;
    const res = await fetch("/api/board", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "resource", ...selectedResource }),
    });
    if (res.ok) {
      const updated: BoardResource = await res.json();
      setResources((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setSelectedResource(updated);
      showToast(`${updated.name} を更新しました`);
    }
  };

  const handleDeleteCard = async (id: string) => {
    if (!window.confirm("この個人札を削除しますか？")) return;
    const res = await fetch(`/api/board?type=card&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== id));
      if (selectedCard?.id === id) setSelectedCard(null);
      showToast("個人札を削除しました");
    }
  };

  const handleDeleteResource = async (id: string) => {
    if (!window.confirm("この車両・重機・電車札を削除しますか？")) return;
    const res = await fetch(`/api/board?type=resource&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setResources((prev) => prev.filter((r) => r.id !== id));
      if (selectedResource?.id === id) setSelectedResource(null);
      showToast("札を削除しました");
    }
  };

  
  // 配置盤の現場レーンからKY・日報を自動生成
  const handleCreateKyFromLane = async (lane: BoardLane, laneCards: BoardCard[]) => {
    if (laneCards.length === 0) {
      showToast("この現場に作業員が配置されていません");
      return;
    }
    setCreatingKyLaneId(lane.id);
    try {
      const leader =
        laneCards.find((c) => c.roleLabel === "職長") ||
        laneCards.find((c) => c.roleLabel === "サブリーダー") ||
        laneCards[0];

      const shiftType = (lane.shiftBadge || "").includes("夜") ? "night" : "day";
      const workersList = laneCards.map((c) => ({
        name: c.name,
        overtimeHours: 0,
        dailyPay: 0,
        role: c.roleLabel || "作業員",
      }));

      const payload = {
        workDate: boardDate,
        siteName: lane.title,
        customerName: "",
        shiftType,
        workerName: leader.name,
        workersList,
        details: [
          {
            workContent: lane.subInfo || "配置盤より自動作成（作業内容を入力してください）",
          },
        ],
        kyHazards: "配置盤より自動作成（本日の危険ポイント・対策を入力してください）",
        memo: `配置盤(${boardDate})から自動作成：配置${laneCards.length}名`,
      };

      const res = await fetch("/api/records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        showToast("KY作成にはログインが必要です（トップ画面からログインしてください）");
        return;
      }

      if (res.ok) {
        const created = await res.json();
        setKyRecords((prev) => [
          {
            id: created.id || String(Date.now()),
            workDate: boardDate,
            siteName: lane.title,
            shiftType,
          },
          ...prev,
        ]);
        showToast(`「${lane.title}」のKY・日報(${laneCards.length}名)を作成しました！`);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "KY・日報の作成に失敗しました");
      }
    } catch {
      showToast("通信エラーが発生しました");
    } finally {
      setCreatingKyLaneId(null);
    }
  };

  const handleCreateLane = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLaneTitle.trim()) return;
    const res = await fetch("/api/board", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "lane",
        branchId: newLaneBranchId || (selectedBranchId !== "ALL" ? selectedBranchId : ""),
        title: newLaneTitle.trim(),
        laneType: "site",
        subInfo: newLaneSub.trim(),
        shiftBadge: newLaneShift.trim(),
        requiredCnt: Number(newLaneReq || 0),
        requiredQuals: newLaneQuals.trim(),
        sortOrder: lanes.length + 1,
      }),
    });
    if (res.ok) {
      const created: BoardLane = await res.json();
      setLanes((prev) => [...prev, created]);
      setNewLaneTitle("");
      setNewLaneSub("");
      setNewLaneShift("");
      setNewLaneQuals("");
      setShowAddLane(false);
      showToast(`現場レーン「${created.title}」を追加しました`);
    }
  };

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCardName.trim() || !newCardLaneId) return;
    const res = await fetch("/api/board", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "card",
        laneId: newCardLaneId,
        empNo: newCardEmpNo.trim(),
        name: newCardName.trim(),
        affiliation: newCardAffil,
        housing: newCardHousing.trim() || "通勤",
        hasLicense: true,
        isDriver: newCardDriver,
        roleLabel: newCardRole,
        qualifications: newCardQuals.trim(),
        memo: newCardMemo.trim(),
      }),
    });
    if (res.ok) {
      const created: BoardCard = await res.json();
      setCards((prev) => [...prev, created]);
      setNewCardName("");
      setNewCardEmpNo("");
      setNewCardQuals("");
      setNewCardMemo("");
      setShowAddCard(false);
      showToast(`個人札「${created.name}」を追加しました`);
    }
  };

  const handleCreateResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResName.trim() || !newResLaneId) return;
    const res = await fetch("/api/board", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "resource",
        laneId: newResLaneId,
        resourceType: newResType,
        name: newResName.trim(),
        plateOrCode: newResPlate.trim(),
        capacity: newResType === "vehicle" ? Number(newResCap || 0) : 0,
        operatorName: newResOp.trim(),
        status: "active",
      }),
    });
    if (res.ok) {
      const created: BoardResource = await res.json();
      setResources((prev) => [...prev, created]);
      setNewResName("");
      setNewResPlate("");
      setNewResOp("");
      setShowAddRes(false);
      showToast(`「${created.name}」を追加しました`);
    }
  };

    const [boardMe, setBoardMe] = useState<{ name?: string; role?: string } | null>(null);
  const [boardAuthChecked, setBoardAuthChecked] = useState(false);
  const [isBoardManager, setIsBoardManager] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/me", { cache: "no-store" });
        const data = res.ok ? await res.json() : null;
        const u = data?.user || data || null;
        const roleStr = String(u?.role || "").toLowerCase();
        const roleIsAdmin = [
          "admin",
          "manager",
          "owner",
          "master_admin",
          "sub_admin",
          "sales",
          "管理者",
          "責任者",
          "代表",
          "所長",
          "営業",
        ].some((k) => roleStr.includes(k));
        let forcedWorkerMode = false;
        try {
          if (localStorage.getItem("ky_nippo_manager_mode") === "0") forcedWorkerMode = true;
        } catch {}
        if (active) {
          setBoardMe(u ? { name: u.name || u.userName || "", role: u.role || "" } : null);
          setIsBoardManager(Boolean(roleIsAdmin && !forcedWorkerMode));
          setBoardAuthChecked(true);
        }
      } catch {
        if (active) {
          setIsBoardManager(false);
          setBoardAuthChecked(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

const filteredCards = cards.filter((c: any) => {
    if (c && (c.status === "retired" || c.isActive === false)) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.empNo.toLowerCase().includes(q) ||
      c.qualifications.toLowerCase().includes(q) ||
      c.housing.toLowerCase().includes(q)
    );
  });

  const visibleLanes = lanes.filter((l) => {
    if (selectedBranchId === "ALL") return true;
    return l.branchId === selectedBranchId || !l.branchId;
  });

  const selectedBranchName =
    selectedBranchId === "ALL"
      ? "全社"
      : branches.find((b) => b.id === selectedBranchId)?.name || "全社";

  const siteAssignedCount = cards.filter((c) => lanes.find((l) => l.id === c.laneId)?.laneType === "site").length;
  const standbyCount = cards.filter((c) => {
    const lt = lanes.find((l) => l.id === c.laneId)?.laneType;
    return lt === "standby" || lt === "helper";
  }).length;
  const offCount = cards.filter((c) => lanes.find((l) => l.id === c.laneId)?.laneType === "off").length;
  const siteLanes = visibleLanes.filter((l) => l.laneType === "site");
  const kySubmittedSiteCount = siteLanes.filter((l) =>
    kyRecords.some((r) => r.workDate === boardDate && r.siteName === l.title)
  ).length;

  // 自動警告チェック（定員超過・人員不足・資格不足・車両整備）
  const warnings: { level: "error" | "warn"; text: string }[] = [];
  visibleLanes.forEach((lane) => {
    const lCards = cards.filter((c) => c.laneId === lane.id);
    const lRes = resources.filter((r) => r.laneId === lane.id);

    if (lane.laneType === "site") {
      // 1. 人員不足
      if (lane.requiredCnt > 0 && lCards.length < lane.requiredCnt) {
        warnings.push({
          level: "error",
          text: `${lane.title}：人員 ${lane.requiredCnt - lCards.length}名不足（配置${lCards.length}/必要${lane.requiredCnt}）`,
        });
      }
      // 2. 乗車定員超過（車両があり、かつ電車利用札が無い場合）
      const vehicles = lRes.filter((r) => r.resourceType === "vehicle" && r.capacity > 0);
      const hasTrain = lRes.some((r) => r.resourceType === "train");
      if (vehicles.length > 0 && !hasTrain) {
        const totalCap = vehicles.reduce((sum, v) => sum + v.capacity, 0);
        if (lCards.length > totalCap) {
          warnings.push({
            level: "error",
            text: `${lane.title}：乗車定員 ${lCards.length - totalCap}名超過（乗車${lCards.length}/定員${totalCap}）`,
          });
        }
      }
      // 3. 必須資格不足
      if (lane.requiredQuals && lane.requiredQuals.trim()) {
        const reqList = lane.requiredQuals.split(/[,、・]/).map((s) => s.trim()).filter(Boolean);
        reqList.forEach((rq) => {
          const hasHolder = lCards.some((c) => (c.qualifications || "").includes(rq));
          if (!hasHolder) {
            warnings.push({
              level: "error",
              text: `${lane.title}：必須資格「${rq}」保有者が0名`,
            });
          }
        });
      }
    }

    // 4. 車両・重機ステータス警告
    lRes.forEach((r) => {
      if (r.status === "broken") {
        warnings.push({ level: "error", text: `${lane.title}：${r.name}（${r.plateOrCode}）故障中` });
      } else if (r.status === "maintenance" || r.status === "inspection_soon") {
        warnings.push({
          level: "warn",
          text: `${lane.title}：${r.name}（${r.plateOrCode}）${STATUS_BADGE[r.status].label}`,
        });
      }
    });
  });

  if (!loading && (accessRole === "worker" || accessRole === "guest")) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2 text-xs">
        <span className="font-bold text-indigo-950">配置盤 ⇔ KY・日報 双方向連携</span>
        <button
          type="button"
          onClick={() => {
            void syncBoardSnapshotToDb({
              source: "board",
              date: new Date().toISOString().slice(0, 10),
            });
          }}
          className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1 rounded"
        >
          現在の配置をKY・日報へ送信同期
        </button>
      </div>
        <div className="bg-white rounded-2xl border border-rose-200 shadow-md p-6 max-w-md w-full text-center space-y-4">
          <div className="text-3xl">⛔</div>
          <h1 className="text-base font-extrabold text-slate-900">配置盤へのアクセス権限がありません</h1>
          <p className="text-xs text-slate-600">
            {accessError || "配置盤は管理者（全現場）および職長（担当現場のみ）が閲覧できます。作業員アカウントからはアクセスできません。"}
          </p>
          <a
            href="/"
            className="inline-block w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl"
          >
            ← KY記録表・日報へ戻る
          </a>
        </div>
      </div>
    );
  }

  if (!boardAuthChecked) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6 text-sm text-slate-600">
        配置情報を読み込み中...
      </div>
    );
  }

  if (!isBoardManager) {
    const myName = String(boardMe?.name || "").trim();
    const myAssignedLanes = lanes.filter((lane: any) =>
      cards.some((c: any) => {
        const cName = String(c?.name || c?.workerName || c?.title || "").trim();
        return c.laneId === lane.id && myName && cName === myName;
      })
    );

    return (
      <div className="min-h-screen bg-slate-100 p-4">
        <div className="max-w-3xl mx-auto space-y-4">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-bold text-slate-900">縦札配置盤（自分の配置現場のみ・閲覧専用）</h1>
              <p className="text-xs text-slate-600">
                利用者：{myName || "未ログイン"} ／ 作業員モードのため、自分の配置現場のみ表示（編集・他人の個人情報閲覧不可）
              </p>
            </div>
            <a
              href="/"
              className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
            >
              トップへ戻る
            </a>
          </div>

          {myAssignedLanes.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              現在、あなたが配置されている現場はありません。
            </div>
          ) : (
            <div className="space-y-3">
              {myAssignedLanes.map((lane: any) => {
                const membersInLane = cards.filter((c: any) => c.laneId === lane.id);
                return (
                  <div key={lane.id} className="bg-white rounded-xl shadow-sm border border-emerald-200 p-4 space-y-3">
                    <div className="border-b border-slate-200 pb-2">
                      <h2 className="text-base font-bold text-slate-900 whitespace-pre-wrap break-words">
                        {lane.title}
                      </h2>
                      {lane.address && (
                        <p className="text-xs text-slate-600 mt-0.5">{lane.address}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-xs font-bold text-slate-700">同じ現場のメンバー（氏名・役割のみ表示）</div>
                      <div className="flex flex-wrap gap-2">
                        {membersInLane.map((card: any) => {
                          const cName = String(card?.name || card?.workerName || card?.title || "作業員");
                          const isSelf = myName && cName.trim() === myName;
                          const roleCls = ROLE_BADGE[card.roleLabel] || "bg-slate-600 text-white";
                          return (
                            <div
                              key={card.id}
                              className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 ${
                                isSelf
                                  ? "bg-emerald-50 border-emerald-400 font-bold text-emerald-950"
                                  : "bg-slate-50 border-slate-200 text-slate-800"
                              }`}
                            >
                              <span>{cName}{isSelf ? "（あなた）" : ""}</span>
                              {card.roleLabel && (
                                <span className={`inline-block px-1 py-0.5 rounded text-[10px] font-bold ${roleCls}`}>
                                  {card.roleLabel}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <style>{`
        @media print {
          @page { size: A3 landscape; margin: 6mm; }
          .no-print { display: none !important; }
          body { background: #fff !important; }
        }
      `}</style>

      {toast && (
        <div className="no-print fixed bottom-4 right-4 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold">
          {toast}
        </div>
      )}

      {/* ヘッダー */}
      <header className="no-print bg-slate-900 text-white px-4 py-3 shadow-md sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <a href="/" className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold">
              ← 日報・KYへ戻る
            </a>
            <h1 className="text-base sm:text-lg font-extrabold tracking-wide">
              🗂️ 総合配置管理盤（縦札・車両・自動チェック）
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {accessRole === "foreman" ? (
              <span className="px-2.5 py-1.5 rounded-lg bg-orange-600 text-white font-bold">
                👷 職長モード（担当現場のみ）
              </span>
            ) : (
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-900 border border-indigo-600 text-white font-bold"
            >
              <option value="ALL">🏢 全社（全拠点）</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>🏬 {b.name}</option>
              ))}
            </select>
            )}
            <input
              type="date"
              value={boardDate}
              onChange={(e) => setBoardDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 font-mono font-bold"
            />
            <input
              type="text"
              placeholder="🔍 氏名・番号・資格で検索"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-400 w-44"
            />
            {accessRole === "admin" && (
              <button type="button" onClick={() => setShowAddLane(true)} className="px-2.5 py-1.5 bg-sky-600 hover:bg-sky-500 rounded-lg font-bold">
                ＋ 現場
              </button>
            )}
            <button type="button" onClick={() => setShowAddRes(true)} className="px-2.5 py-1.5 bg-cyan-600 hover:bg-cyan-500 rounded-lg font-bold">
              ＋ 車両/重機/電車
            </button>
            <button type="button" onClick={() => setShowAddCard(true)} className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold">
              ＋ 個人札
            </button>
            <button
            type="button"
            disabled={syncingMembers}
            onClick={handleSyncMembers}
            className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-sm"
          >
            {syncingMembers ? "同期中..." : "👥 メンバー同期"}
          </button>
          <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg font-extrabold"
            >
              🖨️ A3横 印刷
            </button>
          </div>
        </div>
      </header>

      {/* 印刷時専用ヘッダー */}
      <div className="hidden print:flex items-end justify-between border-b-2 border-slate-900 pb-1.5 mb-2">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-extrabold tracking-widest">{selectedBranchName} 配置一覧盤</h1>
          <span className="text-sm font-bold font-mono">{boardDate}</span>
          <span className="text-xs font-bold">
            全 {cards.length} 名（現場配置 {siteAssignedCount} ・ 待機/応援 {standbyCount} ・ 管理/休み {offCount}）
          </span>
        </div>
        <div className="text-[10px] text-slate-600">
          青線：社員 ／ 緑線：協力会社 ／ 橙線：応援 ／ 紫線：管理職 ／ 灰線：休み
        </div>
      </div>

      {/* 集計バー */}
      <div className="no-print max-w-[1600px] mx-auto px-4 pt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg">登録合計：{cards.length}名</span>
        <span className="px-2.5 py-1 bg-blue-50 border border-blue-300 text-blue-900 rounded-lg">現場配置：{siteAssignedCount}名</span>
        <span className="px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-900 rounded-lg">待機・応援：{standbyCount}名</span>
        <span className="px-2.5 py-1 bg-slate-200 border border-slate-300 text-slate-800 rounded-lg">管理・休み：{offCount}名</span>
        <span className="px-2.5 py-1 bg-teal-50 border border-teal-300 text-teal-900 rounded-lg">
          📋 本日KY提出済：{kySubmittedSiteCount} / {siteLanes.length}現場
        </span>
        {warnings.length > 0 ? (
          <span className="px-2.5 py-1 bg-rose-600 text-white rounded-lg animate-pulse">
            🚨 配置警告：{warnings.length}件
          </span>
        ) : (
          <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg">
            ✅ 配置チェック異常なし
          </span>
        )}
      </div>

      {/* メイン領域 */}
      <div className="max-w-[1600px] mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 print:block print:p-0">
        {/* 左：配置盤 */}
        <div className="lg:col-span-9 space-y-3 print:grid print:grid-cols-2 print:gap-2 print:space-y-0">
          {loading ? (
            <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500">読み込み中...</div>
          ) : (
            visibleLanes.map((lane) => {
              const laneCards = filteredCards.filter((c) => c.laneId === lane.id);
              const allLaneCards = cards.filter((c) => c.laneId === lane.id);
              const laneResources = resources.filter((r) => r.laneId === lane.id);
              const isShort = lane.laneType === "site" && lane.requiredCnt > 0 && allLaneCards.length < lane.requiredCnt;
              const isKySubmitted =
                lane.laneType === "site" &&
                kyRecords.some((r) => r.workDate === boardDate && r.siteName === lane.title);

              const vehicles = laneResources.filter((r) => r.resourceType === "vehicle" && r.capacity > 0);
              const hasTrain = laneResources.some((r) => r.resourceType === "train");
              const totalCap = vehicles.reduce((s, v) => s + v.capacity, 0);
              const isOverCap = lane.laneType === "site" && vehicles.length > 0 && !hasTrain && allLaneCards.length > totalCap;

              const missingQuals =
                lane.laneType === "site" && lane.requiredQuals
                  ? lane.requiredQuals
                      .split(/[,、・]/)
                      .map((s) => s.trim())
                      .filter((rq) => rq && !allLaneCards.some((c) => (c.qualifications || "").includes(rq)))
                  : [];

              return (
                <div
                  key={lane.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (!draggedItem) return;
                    if (draggedItem.type === "card") handleMoveCard(draggedItem.id, lane.id);
                    else handleMoveResource(draggedItem.id, lane.id);
                    setDraggedItem(null);
                  }}
                  className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm p-2.5 flex flex-col sm:flex-row gap-2.5 print:rounded-lg print:border print:border-slate-800 print:p-1.5 print:break-inside-avoid"
                >
                  {/* 左端：現場札＋車両・重機・電車札 */}
                  <div className="sm:w-48 shrink-0 flex flex-col gap-1.5 print:w-36">
                    <div
                      className={`rounded-xl p-2.5 border print:p-1.5 ${
                        lane.laneType === "site"
                          ? "bg-slate-900 text-white border-slate-900 print:bg-slate-100 print:text-slate-900"
                          : lane.laneType === "standby"
                          ? "bg-amber-50 text-amber-950 border-amber-300"
                          : "bg-slate-100 text-slate-900 border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-extrabold leading-tight print:text-xs">{lane.title}</span>
                        {lane.shiftBadge && (
                          <span className="px-1.5 py-0.5 bg-indigo-600 text-white text-[10px] font-bold rounded">
                            {lane.shiftBadge}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-bold">
                        <span className="px-2 py-0.5 rounded bg-white/15 print:bg-white print:border print:border-slate-400">
                          配置 {allLaneCards.length}名{lane.requiredCnt > 0 ? ` / 必要 ${lane.requiredCnt}` : ""}
                        </span>
                      </div>
                      {(isShort || missingQuals.length > 0) && (
                        <div className="mt-1.5 space-y-1">
                          {isShort && (
                            <div className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-bold rounded">
                              ⚠️ 人員不足 {lane.requiredCnt - allLaneCards.length}名
                            </div>
                          )}
                          {missingQuals.length > 0 && (
                            <div className="px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-bold rounded">
                              ⚠️ 資格不足：{missingQuals.join("・")}
                            </div>
                          )}
                        </div>
                      )}
                      {lane.subInfo && (
                        <div className="mt-1.5 text-[10px] opacity-85">{lane.subInfo}</div>
                      )}
                      {lane.laneType === "site" && (
                        <div className="mt-2 pt-1.5 border-t border-white/20 print:border-slate-300 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            {isKySubmitted ? (
                              <span className="px-1.5 py-0.5 bg-emerald-500 text-white text-[10px] font-extrabold rounded">
                                ✅ 本日KY済
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 text-[10px] font-extrabold rounded">
                                ⚠️ KY未提出
                              </span>
                            )}
                            {isKySubmitted && (
                              <a href="/" className="no-print text-[10px] underline text-sky-300 hover:text-white font-bold">
                                確認→
                              </a>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={creatingKyLaneId === lane.id}
                            onClick={() => handleCreateKyFromLane(lane, allLaneCards)}
                            className="no-print w-full py-1.5 px-2 bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white text-[10px] font-extrabold rounded-lg shadow-sm"
                          >
                            {creatingKyLaneId === lane.id
                              ? "作成中..."
                              : isKySubmitted
                              ? "＋ 追加でKY・日報作成"
                              : "📋 この配置でKY作成"}
                          </button>
                        </div>
                      )}
                    </div>

                    {/* 車両・重機・電車札 */}
                    {laneResources.map((res) => {
                      const isVeh = res.resourceType === "vehicle";
                      const isMac = res.resourceType === "machine";
                      const boxCls = isVeh
                        ? "bg-sky-50 border-sky-300 text-sky-950"
                        : isMac
                        ? "bg-amber-50 border-amber-300 text-amber-950"
                        : "bg-emerald-50 border-emerald-300 text-emerald-950";
                      const icon = isVeh ? "🚐" : isMac ? "🚜" : "🚃";
                      const isSelRes = selectedResource?.id === res.id;

                      return (
                        <div
                          key={res.id}
                          draggable
                          onDragStart={() => setDraggedItem({ type: "resource", id: res.id })}
                          onClick={() => {
                            setSelectedResource(res);
                            setSelectedCard(null);
                          }}
                          className={`cursor-grab rounded-xl border-2 px-2 py-1.5 text-[11px] leading-tight transition hover:shadow print:p-1 print:text-[9px] ${boxCls} ${
                            isSelRes ? "ring-2 ring-indigo-500" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between font-extrabold">
                            <span>{icon} {res.name}</span>
                            {res.status !== "active" && (
                              <span className={`px-1 rounded text-[9px] ${STATUS_BADGE[res.status]?.cls}`}>
                                {STATUS_BADGE[res.status]?.label}
                              </span>
                            )}
                          </div>
                          {res.plateOrCode && <div className="font-mono font-bold text-[10px]">{res.plateOrCode}</div>}
                          {isVeh && res.capacity > 0 && (
                            <div className={`text-[10px] font-bold ${isOverCap ? "text-rose-600" : ""}`}>
                              定員{res.capacity} / 乗車{allLaneCards.length}
                              {isOverCap && " 🔴超過"}
                            </div>
                          )}
                          {res.operatorName && <div className="text-[10px]">担当：{res.operatorName}</div>}
                        </div>
                      );
                    })}
                  </div>

                  {/* 右側：個人縦札エリア */}
                  <div className="flex-1 flex flex-wrap gap-2 items-stretch min-h-[108px] print:gap-1 print:min-h-0">
                    {laneCards.length === 0 ? (
                      <div className="w-full flex items-center justify-center border-2 border-dashed border-slate-200 rounded-xl text-xs text-slate-400 py-4 print:py-2">
                        ここに縦札や車両札をドロップして配置
                      </div>
                    ) : (
                      laneCards.map((card) => {
                        const style = AFFIL_STYLE[card.affiliation] || AFFIL_STYLE.employee;
                        const roleCls = ROLE_BADGE[card.roleLabel] || "bg-slate-600 text-white";
                        const isSelected = selectedCard?.id === card.id;

                        return (
                          <div
                            key={card.id}
                            draggable
                            onDragStart={() => setDraggedItem({ type: "card", id: card.id })}
                            onClick={() => {
                              setSelectedCard(card);
                              setSelectedResource(null);
                            }}
                            className={`cursor-grab active:cursor-grabbing bg-white rounded-xl border-2 overflow-hidden flex w-[138px] sm:w-[144px] shadow-sm transition hover:shadow-md print:w-[104px] print:rounded-md print:border print:shadow-none ${
                              style.border
                            } ${isSelected ? "ring-2 ring-indigo-500 ring-offset-1" : ""}`}
                          >
                            <div className={`w-1.5 shrink-0 ${style.topBar}`} />
                            <div
                              className="px-1.5 py-1.5 bg-slate-50 border-r border-slate-200 flex items-center justify-center font-extrabold text-sm tracking-widest text-slate-900 print:text-xs print:px-1"
                              style={{ writingMode: "vertical-rl" }}
                            >
                              {card.name}
                            </div>
                            <div className="p-1.5 flex-1 text-[10px] leading-tight space-y-0.5 min-w-0 print:text-[8.5px] print:p-1">
                              <div className="font-mono font-bold text-slate-600">No.{card.empNo || "---"}</div>
                              <div className="font-bold text-slate-800 truncate">{card.housing || "通勤"}</div>
                              <div className="text-[9px] text-slate-600 truncate">
                                {card.hasLicense ? "免許有" : "免許無"}
                                {card.isDriver ? "・🚗運転" : ""}
                              </div>
                              <div>
                                <span className={`inline-block px-1 py-0.5 rounded text-[9px] font-bold ${roleCls}`}>
                                  {card.roleLabel}
                                </span>
                              </div>
                              {card.qualifications && (
                                <div className="text-[9px] text-slate-700 truncate font-semibold">{card.qualifications}</div>
                              )}
                              {card.memo && <div className="text-[9px] text-slate-500 truncate">{card.memo}</div>}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 右ペイン：配置チェック警告 ＋ 選択中の札編集 */}
        <aside className="no-print lg:col-span-3 space-y-3">
          {/* 自動警告パネル */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-3.5 space-y-2">
            <h2 className="text-xs font-extrabold text-slate-800 flex items-center justify-between">
              <span>✅ 配置チェック（自動警告）</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] ${warnings.length > 0 ? "bg-rose-600 text-white" : "bg-emerald-100 text-emerald-800"}`}>
                {warnings.length}件
              </span>
            </h2>
            {warnings.length === 0 ? (
              <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2 font-bold">
                人員・乗車定員・必須資格・車両状態に問題はありません。
              </div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {warnings.map((w, i) => (
                  <div
                    key={i}
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border ${
                      w.level === "error"
                        ? "bg-rose-50 border-rose-300 text-rose-800"
                        : "bg-amber-50 border-amber-300 text-amber-900"
                    }`}
                  >
                    {w.level === "error" ? "🔴" : "🟡"} {w.text}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 選択中の札の編集パネル */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-4 sticky top-20 space-y-3">
            {selectedResource ? (
              <>
                <h2 className="text-sm font-extrabold text-slate-800 border-b border-slate-200 pb-2">
                  🚐 車両・重機・電車札の編集
                </h2>
                <form onSubmit={handleSaveSelectedResource} className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">配置先レーン</label>
                    <select
                      value={selectedResource.laneId}
                      onChange={(e) => setSelectedResource({ ...selectedResource, laneId: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-sky-50"
                    >
                      {lanes.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">種別</label>
                      <select
                        value={selectedResource.resourceType}
                        onChange={(e) => setSelectedResource({ ...selectedResource, resourceType: e.target.value as any })}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
                      >
                        <option value="vehicle">🚐 車両</option>
                        <option value="machine">🚜 重機</option>
                        <option value="train">🚃 電車利用</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">状態</label>
                      <select
                        value={selectedResource.status}
                        onChange={(e) => setSelectedResource({ ...selectedResource, status: e.target.value as any })}
                        className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
                      >
                        <option value="active">稼働中</option>
                        <option value="inspection_soon">車検間近</option>
                        <option value="maintenance">整備中</option>
                        <option value="broken">故障中</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">名称</label>
                    <input type="text" value={selectedResource.name} onChange={(e) => setSelectedResource({ ...selectedResource, name: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-bold" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">ナンバー / 路線</label>
                      <input type="text" value={selectedResource.plateOrCode} onChange={(e) => setSelectedResource({ ...selectedResource, plateOrCode: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">定員（車両のみ）</label>
                      <input type="number" value={selectedResource.capacity} onChange={(e) => setSelectedResource({ ...selectedResource, capacity: Number(e.target.value) })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">運転者・担当者</label>
                    <input type="text" value={selectedResource.operatorName} onChange={(e) => setSelectedResource({ ...selectedResource, operatorName: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" className="flex-1 py-2 bg-slate-900 text-white font-bold rounded-xl">💾 保存</button>
                    <button type="button" onClick={() => handleDeleteResource(selectedResource.id)} className="px-3 py-2 bg-rose-100 text-rose-700 font-bold rounded-xl">削除</button>
                  </div>
                </form>
              </>
            ) : selectedCard ? (
              <>
                <h2 className="text-sm font-extrabold text-slate-800 border-b border-slate-200 pb-2">
                  👤 個人札の詳細・編集・移動
                </h2>
                <form onSubmit={handleSaveSelectedCard} className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">配置先</label>
                    <select
                      value={selectedCard.laneId}
                      onChange={(e) => setSelectedCard({ ...selectedCard, laneId: e.target.value })}
                      className="w-full mt-0.5 px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-indigo-50"
                    >
                      {lanes.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">氏名</label>
                      <input type="text" value={selectedCard.name} onChange={(e) => setSelectedCard({ ...selectedCard, name: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-bold" />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">社員番号</label>
                      <input type="text" value={selectedCard.empNo} onChange={(e) => setSelectedCard({ ...selectedCard, empNo: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">所属区分（色）</label>
                      <select value={selectedCard.affiliation} onChange={(e) => setSelectedCard({ ...selectedCard, affiliation: e.target.value as any })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold">
                        <option value="employee">青：社員</option>
                        <option value="partner">緑：協力会社</option>
                        <option value="helper">橙：応援</option>
                        <option value="manager">紫：管理職</option>
                        <option value="off">灰：休み</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500">役割</label>
                      <select value={selectedCard.roleLabel} onChange={(e) => setSelectedCard({ ...selectedCard, roleLabel: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold">
                        <option value="職長">職長</option>
                        <option value="サブリーダー">サブリーダー</option>
                        <option value="作業員">作業員</option>
                        <option value="管理人">管理人</option>
                        <option value="応援">応援</option>
                        <option value="待機">待機</option>
                        <option value="休み">休み</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">住まい（寮 / 通勤）</label>
                    <input type="text" value={selectedCard.housing} onChange={(e) => setSelectedCard({ ...selectedCard, housing: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div className="flex items-center gap-4 pt-1">
                    <label className="flex items-center gap-1.5 font-bold">
                      <input type="checkbox" checked={selectedCard.hasLicense} onChange={(e) => setSelectedCard({ ...selectedCard, hasLicense: e.target.checked })} />
                      免許あり
                    </label>
                    <label className="flex items-center gap-1.5 font-bold text-blue-700">
                      <input type="checkbox" checked={selectedCard.isDriver} onChange={(e) => setSelectedCard({ ...selectedCard, isDriver: e.target.checked })} />
                      🚗 当日運転
                    </label>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">主要資格</label>
                    <input type="text" value={selectedCard.qualifications} onChange={(e) => setSelectedCard({ ...selectedCard, qualifications: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">備考</label>
                    <input type="text" value={selectedCard.memo} onChange={(e) => setSelectedCard({ ...selectedCard, memo: e.target.value })} className="w-full px-2 py-1.5 border border-slate-300 rounded-lg" />
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button type="submit" className="flex-1 py-2 bg-slate-900 text-white font-bold rounded-xl">💾 保存</button>
                    <button type="button" onClick={() => handleDeleteCard(selectedCard.id)} className="px-3 py-2 bg-rose-100 text-rose-700 font-bold rounded-xl">削除</button>
                  </div>
                </form>
              </>
            ) : (
              <p className="text-xs text-slate-500 py-6 text-center">
                個人札または車両・重機・電車札をタップすると、ここで詳細編集や移動ができます。
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* モーダル：現場レーン追加 */}
      {showAddLane && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateLane} className="bg-white rounded-2xl p-5 w-full max-w-md space-y-3 shadow-xl text-xs">
            <h3 className="text-sm font-extrabold">＋ 現場レーンを追加</h3>
            <select
              value={newLaneBranchId || (selectedBranchId !== "ALL" ? selectedBranchId : "")}
              onChange={(e) => setNewLaneBranchId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
            >
              <option value="">所属拠点（全社共通 / 未指定）</option>
              {branches.map((b) => <option key={b.id} value={b.id}>🏬 {b.name}</option>)}
            </select>
            <input type="text" required placeholder="現場名（例：印西 舗装工事）" value={newLaneTitle} onChange={(e) => setNewLaneTitle(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold" />
            <input type="text" placeholder="備考（例：朝礼8:00 / 雨天休工）" value={newLaneSub} onChange={(e) => setNewLaneSub(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="バッジ（例：夜勤 / 休工）" value={newLaneShift} onChange={(e) => setNewLaneShift(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl" />
              <input type="number" placeholder="必要人数" value={newLaneReq} onChange={(e) => setNewLaneReq(Number(e.target.value))} className="px-3 py-2 border border-slate-300 rounded-xl font-mono" />
            </div>
            <input type="text" placeholder="必須資格（カンマ区切り・例：1土木, 玉掛, 車両系）" value={newLaneQuals} onChange={(e) => setNewLaneQuals(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddLane(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">キャンセル</button>
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-xl font-bold">追加する</button>
            </div>
          </form>
        </div>
      )}

      {/* モーダル：車両・重機・電車札追加 */}
      {showAddRes && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateResource} className="bg-white rounded-2xl p-5 w-full max-w-md space-y-3 shadow-xl text-xs">
            <h3 className="text-sm font-extrabold">＋ 車両・重機・電車札を追加</h3>
            <select value={newResLaneId} onChange={(e) => setNewResLaneId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
              {lanes.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
            <select value={newResType} onChange={(e) => setNewResType(e.target.value as any)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
              <option value="vehicle">🚐 車両（定員チェック対象）</option>
              <option value="machine">🚜 重機</option>
              <option value="train">🚃 電車利用</option>
            </select>
            <input type="text" required placeholder="名称（例：ハイエース3号 / バックホウ / 電車利用）" value={newResName} onChange={(e) => setNewResName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="ナンバー / 路線（例：千葉 8888）" value={newResPlate} onChange={(e) => setNewResPlate(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl font-mono" />
              {newResType === "vehicle" && (
                <input type="number" placeholder="定員（例：6）" value={newResCap} onChange={(e) => setNewResCap(Number(e.target.value))} className="px-3 py-2 border border-slate-300 rounded-xl font-mono" />
              )}
            </div>
            <input type="text" placeholder="運転者・担当者（例：佐藤）" value={newResOp} onChange={(e) => setNewResOp(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddRes(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">キャンセル</button>
              <button type="submit" className="px-4 py-2 bg-cyan-600 text-white rounded-xl font-bold">追加する</button>
            </div>
          </form>
        </div>
      )}

      {/* モーダル：個人札追加 */}
      {showAddCard && (
        <div className="no-print fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCard} className="bg-white rounded-2xl p-5 w-full max-w-md space-y-3 shadow-xl text-xs">
            <h3 className="text-sm font-extrabold">＋ 個人縦札を追加</h3>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" required placeholder="氏名（例：中村 誠）" value={newCardName} onChange={(e) => setNewCardName(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl font-bold" />
              <input type="text" placeholder="社員番号（例：015）" value={newCardEmpNo} onChange={(e) => setNewCardEmpNo(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl font-mono" />
            </div>
            <select value={newCardLaneId} onChange={(e) => setNewCardLaneId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
              {lanes.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <select value={newCardAffil} onChange={(e) => setNewCardAffil(e.target.value as any)} className="px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                <option value="employee">青：社員</option>
                <option value="partner">緑：協力会社</option>
                <option value="helper">橙：応援</option>
                <option value="manager">紫：管理職</option>
                <option value="off">灰：休み</option>
              </select>
              <select value={newCardRole} onChange={(e) => setNewCardRole(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold">
                <option value="職長">職長</option>
                <option value="サブリーダー">サブリーダー</option>
                <option value="作業員">作業員</option>
                <option value="管理人">管理人</option>
                <option value="応援">応援</option>
                <option value="待機">待機</option>
                <option value="休み">休み</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="寮番号 / 通勤" value={newCardHousing} onChange={(e) => setNewCardHousing(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl" />
              <label className="flex items-center gap-1.5 px-2 font-bold">
                <input type="checkbox" checked={newCardDriver} onChange={(e) => setNewCardDriver(e.target.checked)} />
                🚗 当日運転担当
              </label>
            </div>
            <input type="text" placeholder="主要資格（例：玉掛・車両系）" value={newCardQuals} onChange={(e) => setNewCardQuals(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            <input type="text" placeholder="備考（例：直行・朝礼担当）" value={newCardMemo} onChange={(e) => setNewCardMemo(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddCard(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">キャンセル</button>
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold">追加する</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
