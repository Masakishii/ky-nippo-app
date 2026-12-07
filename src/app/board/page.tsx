"use client";

import React, { useEffect, useState } from "react";

interface OrgBranch {
  id: string;
  name: string;
  branchType: "hq" | "branch" | "office";
}

interface BoardLane {
  branchId?: string;
  id: string;
  title: string;
  laneType: "site" | "standby" | "helper" | "off";
  subInfo: string;
  shiftBadge: string;
  requiredCnt: number;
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

export default function AssignmentBoardPage() {
  const [lanes, setLanes] = useState<BoardLane[]>([]);
  const [branches, setBranches] = useState<OrgBranch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("ALL");
  const [newLaneBranchId, setNewLaneBranchId] = useState<string>("");
  const [cards, setCards] = useState<BoardCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [boardDate, setBoardDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedCard, setSelectedCard] = useState<BoardCard | null>(null);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<string>("");

  // 新規レーン追加フォーム
  const [showAddLane, setShowAddLane] = useState(false);
  const [newLaneTitle, setNewLaneTitle] = useState("");
  const [newLaneSub, setNewLaneSub] = useState("");
  const [newLaneShift, setNewLaneShift] = useState("");
  const [newLaneReq, setNewLaneReq] = useState(4);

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

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2600);
  };

  const fetchBoard = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/board");
      if (res.ok) {
        const data = await res.json();
        setLanes(data.lanes || []);
        setCards(data.cards || []);
        setBranches(data.branches || []);
        if (data.lanes?.length > 0 && !newCardLaneId) {
          setNewCardLaneId(data.lanes[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBoard();
  }, []);

  // カードを別レーンへ移動
  const handleMoveCard = async (cardId: string, targetLaneId: string) => {
    const target = cards.find((c) => c.id === cardId);
    if (!target || target.laneId === targetLaneId) return;

    setCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, laneId: targetLaneId } : c))
    );
    if (selectedCard?.id === cardId) {
      setSelectedCard({ ...selectedCard, laneId: targetLaneId });
    }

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

  // 選択中の札を上書き保存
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

  const handleDeleteCard = async (id: string) => {
    if (!window.confirm("この個人札を削除しますか？")) return;
    const res = await fetch(`/api/board?type=card&id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setCards((prev) => prev.filter((c) => c.id !== id));
      if (selectedCard?.id === id) setSelectedCard(null);
      showToast("個人札を削除しました");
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
        sortOrder: lanes.length + 1,
      }),
    });
    if (res.ok) {
      const created: BoardLane = await res.json();
      setLanes((prev) => [...prev, created]);
      setNewLaneTitle("");
      setNewLaneSub("");
      setNewLaneShift("");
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

  const filteredCards = cards.filter((c) => {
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

  const siteAssignedCount = cards.filter((c) => {
    const lane = lanes.find((l) => l.id === c.laneId);
    return lane?.laneType === "site";
  }).length;
  const standbyCount = cards.filter((c) => {
    const lane = lanes.find((l) => l.id === c.laneId);
    return lane?.laneType === "standby" || lane?.laneType === "helper";
  }).length;
  const offCount = cards.filter((c) => {
    const lane = lanes.find((l) => l.id === c.laneId);
    return lane?.laneType === "off";
  }).length;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* A3横印刷用スタイル */}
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

      {/* ヘッダー（画面表示用） */}
      <header className="no-print bg-slate-900 text-white px-4 py-3 shadow-md sticky top-0 z-30">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="px-2.5 py-1 bg-slate-700 hover:bg-slate-600 rounded-lg text-xs font-bold"
            >
              ← 日報・KYへ戻る
            </a>
            <h1 className="text-base sm:text-lg font-extrabold tracking-wide">
              🗂️ 総合配置管理盤（縦札ボード）
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-900 border border-indigo-600 text-white font-bold"
            >
              <option value="ALL">🏢 全社（全拠点）</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  🏬 {b.name}
                </option>
              ))}
            </select>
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
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-400 w-48"
            />
            <button
              type="button"
              onClick={() => setShowAddLane(true)}
              className="px-3 py-1.5 bg-sky-600 hover:bg-sky-500 rounded-lg font-bold"
            >
              ＋ 現場レーン
            </button>
            <button
              type="button"
              onClick={() => setShowAddCard(true)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-bold"
            >
              ＋ 個人札
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg font-extrabold"
            >
              🖨️ A3横 全社配置一覧盤 印刷
            </button>
          </div>
        </div>
      </header>

      {/* 印刷時専用ヘッダー（A3横「全社配置一覧盤」） */}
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

      {/* 集計バー（画面表示用） */}
      <div className="no-print max-w-[1600px] mx-auto px-4 pt-3 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg">
          登録合計：{cards.length}名
        </span>
        <span className="px-2.5 py-1 bg-blue-50 border border-blue-300 text-blue-900 rounded-lg">
          現場配置：{siteAssignedCount}名
        </span>
        <span className="px-2.5 py-1 bg-amber-50 border border-amber-300 text-amber-900 rounded-lg">
          待機・応援：{standbyCount}名
        </span>
        <span className="px-2.5 py-1 bg-slate-200 border border-slate-300 text-slate-800 rounded-lg">
          管理・休み：{offCount}名
        </span>
        <span className="text-[11px] text-slate-500 font-normal ml-auto">
          💡 PCは縦札をドラッグして現場間を移動 ／ スマホ・詳細編集は札をタップ
        </span>
      </div>

      {/* メイン領域：左（配置盤）＋ 右（個人札詳細ペイン） */}
      <div className="max-w-[1600px] mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 print:block print:p-0">
        {/* 配置盤エリア（印刷時はA3横2列グリッド） */}
        <div className="lg:col-span-9 space-y-3 print:grid print:grid-cols-2 print:gap-2 print:space-y-0">
          {loading ? (
            <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-500">
              配置盤を読み込み中...
            </div>
          ) : (
            visibleLanes.map((lane) => {
              const laneCards = filteredCards.filter((c) => c.laneId === lane.id);
              const isShort = lane.laneType === "site" && lane.requiredCnt > 0 && laneCards.length < lane.requiredCnt;

              return (
                <div
                  key={lane.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (draggedCardId) {
                      handleMoveCard(draggedCardId, lane.id);
                      setDraggedCardId(null);
                    }
                  }}
                  className="bg-white rounded-2xl border-2 border-slate-300 shadow-sm p-2.5 flex flex-col sm:flex-row gap-2.5 print:rounded-lg print:border print:border-slate-800 print:p-1.5 print:break-inside-avoid"
                >
                  {/* 左端：現場・区分ヘッダー札 */}
                  <div
                    className={`sm:w-44 shrink-0 rounded-xl p-2.5 flex flex-col justify-between border print:w-32 print:p-1.5 ${
                      lane.laneType === "site"
                        ? "bg-slate-900 text-white border-slate-900 print:bg-slate-100 print:text-slate-900"
                        : lane.laneType === "standby"
                        ? "bg-amber-50 text-amber-950 border-amber-300"
                        : "bg-slate-100 text-slate-900 border-slate-300"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-extrabold leading-tight print:text-xs">
                          {lane.title}
                        </span>
                        {lane.shiftBadge && (
                          <span className="px-1.5 py-0.5 bg-indigo-600 text-white text-[10px] font-bold rounded">
                            {lane.shiftBadge}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold">
                        <span className="px-2 py-0.5 rounded bg-white/15 print:bg-white print:border print:border-slate-400">
                          配置 {laneCards.length}名
                          {lane.requiredCnt > 0 ? ` / 必要 ${lane.requiredCnt}名` : ""}
                        </span>
                      </div>
                      {isShort && (
                        <div className="mt-1 px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-bold rounded inline-block">
                          ⚠️ 不足 {lane.requiredCnt - laneCards.length}名
                        </div>
                      )}
                    </div>
                    {lane.subInfo && (
                      <div className="mt-2 pt-1.5 border-t border-white/20 print:border-slate-300 text-[11px] font-bold opacity-90 print:text-[10px]">
                        {lane.subInfo}
                      </div>
                    )}
                  </div>

                  {/* 右側：個人縦札エリア */}
                  <div className="flex-1 flex flex-wrap gap-2 items-stretch min-h-[108px] print:gap-1 print:min-h-0">
                    {laneCards.length === 0 ? (
                      <div className="w-full flex items-center justify-center border-2 border-dashed border-slate-200 rounded-xl text-xs text-slate-400 py-4 print:py-2">
                        ここに縦札をドロップして配置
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
                            onDragStart={() => setDraggedCardId(card.id)}
                            onClick={() => setSelectedCard(card)}
                            className={`cursor-grab active:cursor-grabbing bg-white rounded-xl border-2 overflow-hidden flex w-[138px] sm:w-[144px] shadow-sm transition hover:shadow-md print:w-[106px] print:rounded-md print:border print:shadow-none ${
                              style.border
                            } ${isSelected ? "ring-2 ring-indigo-500 ring-offset-1" : ""}`}
                          >
                            {/* 左端の所属色バー */}
                            <div className={`w-1.5 shrink-0 ${style.topBar}`} />

                            {/* 縦書き氏名 */}
                            <div
                              className="px-1.5 py-1.5 bg-slate-50 border-r border-slate-200 flex items-center justify-center font-extrabold text-sm tracking-widest text-slate-900 print:text-xs print:px-1"
                              style={{ writingMode: "vertical-rl" }}
                            >
                              {card.name}
                            </div>

                            {/* 右側：番号・寮/通勤・免許/運転・役割・資格・備考 */}
                            <div className="p-1.5 flex-1 text-[10px] leading-tight space-y-0.5 min-w-0 print:text-[8.5px] print:p-1">
                              <div className="font-mono font-bold text-slate-600">
                                No.{card.empNo || "---"}
                              </div>
                              <div className="font-bold text-slate-800 truncate">
                                {card.housing || "通勤"}
                              </div>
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
                                <div className="text-[9px] text-slate-700 truncate font-semibold">
                                  {card.qualifications}
                                </div>
                              )}
                              {card.memo && (
                                <div className="text-[9px] text-slate-500 truncate">
                                  {card.memo}
                                </div>
                              )}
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

        {/* 右ペイン：選択中の個人札詳細＆編集・移動（印刷時は非表示） */}
        <aside className="no-print lg:col-span-3">
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-4 sticky top-20 space-y-3">
            <h2 className="text-sm font-extrabold text-slate-800 border-b border-slate-200 pb-2">
              👤 個人札の詳細・編集・移動
            </h2>
            {!selectedCard ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                配置盤の縦札をタップすると、ここで詳細編集や配置先の変更ができます。
              </p>
            ) : (
              <form onSubmit={handleSaveSelectedCard} className="space-y-2.5 text-xs">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">配置先（現場・待機・休み）</label>
                  <select
                    value={selectedCard.laneId}
                    onChange={(e) => setSelectedCard({ ...selectedCard, laneId: e.target.value })}
                    className="w-full mt-0.5 px-2.5 py-2 border border-slate-300 rounded-xl font-bold bg-indigo-50"
                  >
                    {lanes.map((l) => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">氏名</label>
                    <input
                      type="text"
                      value={selectedCard.name}
                      onChange={(e) => setSelectedCard({ ...selectedCard, name: e.target.value })}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">社員番号</label>
                    <input
                      type="text"
                      value={selectedCard.empNo}
                      onChange={(e) => setSelectedCard({ ...selectedCard, empNo: e.target.value })}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">所属区分（色）</label>
                    <select
                      value={selectedCard.affiliation}
                      onChange={(e) => setSelectedCard({ ...selectedCard, affiliation: e.target.value as any })}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
                    >
                      <option value="employee">青：社員</option>
                      <option value="partner">緑：協力会社</option>
                      <option value="helper">橙：応援</option>
                      <option value="manager">紫：管理職</option>
                      <option value="off">灰：休み</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">役割</label>
                    <select
                      value={selectedCard.roleLabel}
                      onChange={(e) => setSelectedCard({ ...selectedCard, roleLabel: e.target.value })}
                      className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-bold"
                    >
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
                  <label className="block text-[10px] font-bold text-slate-500">住まい（寮部屋番号 / 通勤）</label>
                  <input
                    type="text"
                    value={selectedCard.housing}
                    onChange={(e) => setSelectedCard({ ...selectedCard, housing: e.target.value })}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex items-center gap-4 pt-1">
                  <label className="flex items-center gap-1.5 font-bold">
                    <input
                      type="checkbox"
                      checked={selectedCard.hasLicense}
                      onChange={(e) => setSelectedCard({ ...selectedCard, hasLicense: e.target.checked })}
                    />
                    免許あり
                  </label>
                  <label className="flex items-center gap-1.5 font-bold text-blue-700">
                    <input
                      type="checkbox"
                      checked={selectedCard.isDriver}
                      onChange={(e) => setSelectedCard({ ...selectedCard, isDriver: e.target.checked })}
                    />
                    🚗 当日運転担当
                  </label>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500">主要資格</label>
                  <input
                    type="text"
                    value={selectedCard.qualifications}
                    onChange={(e) => setSelectedCard({ ...selectedCard, qualifications: e.target.value })}
                    placeholder="例：1級土木・玉掛け・車両系"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500">備考</label>
                  <input
                    type="text"
                    value={selectedCard.memo}
                    onChange={(e) => setSelectedCard({ ...selectedCard, memo: e.target.value })}
                    placeholder="例：朝礼担当・直行など"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl"
                  >
                    💾 変更を保存
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCard(selectedCard.id)}
                    className="px-3 py-2 bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold rounded-xl"
                  >
                    削除
                  </button>
                </div>
              </form>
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
              {branches.map((b) => (
                <option key={b.id} value={b.id}>🏬 {b.name}</option>
              ))}
            </select>
            <input type="text" required placeholder="現場名（例：印西 舗装工事）" value={newLaneTitle} onChange={(e) => setNewLaneTitle(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl font-bold" />
            <input type="text" placeholder="車両・電車・備考（例：車両 千葉3344 定員6）" value={newLaneSub} onChange={(e) => setNewLaneSub(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            <div className="grid grid-cols-2 gap-2">
              <input type="text" placeholder="バッジ（例：夜勤 / 休工）" value={newLaneShift} onChange={(e) => setNewLaneShift(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl" />
              <input type="number" placeholder="必要人数" value={newLaneReq} onChange={(e) => setNewLaneReq(Number(e.target.value))} className="px-3 py-2 border border-slate-300 rounded-xl font-mono" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAddLane(false)} className="px-4 py-2 bg-slate-100 rounded-xl font-bold">キャンセル</button>
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-xl font-bold">追加する</button>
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
