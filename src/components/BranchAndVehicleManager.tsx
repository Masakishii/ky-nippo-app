"use client";

import React, { useEffect, useState } from "react";

export type BranchItem = {
  id: string;
  organizationId: string;
  name: string;
  branchType: string;
  sortOrder: number;
};

export type MemberSummary = {
  id: string;
  name: string;
  role: string;
  branchId?: string | null;
  status?: string;
  isActive?: boolean;
};

export type BranchVehicleItem = {
  id: string;
  branchId: string;
  vehicleName: string;
  plateNumber: string;
  managerMemberId: string;
  managerName: string;
  status: "active" | "maintenance" | "retired";
  note: string;
};

const BRANCH_TYPE_OPTIONS = [
  { value: "hq", label: "本社", badge: "bg-indigo-100 text-indigo-900 border-indigo-300" },
  { value: "branch", label: "支店", badge: "bg-sky-100 text-sky-900 border-sky-300" },
  { value: "office", label: "営業所", badge: "bg-emerald-100 text-emerald-900 border-emerald-300" },
  { value: "yard", label: "資材置場・ヤード", badge: "bg-amber-100 text-amber-900 border-amber-300" },
  { value: "dorm", label: "寮・宿舎", badge: "bg-purple-100 text-purple-900 border-purple-300" },
];

export default function BranchAndVehicleManager({
  organizationId: propOrgId,
  onChanged,
}: {
  organizationId?: string;
  onChanged?: () => void;
}) {
  const [orgId, setOrgId] = useState<string>(propOrgId || "");
  const [branches, setBranches] = useState<BranchItem[]>([]);
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [vehicles, setVehicles] = useState<BranchVehicleItem[]>([]);
  const [branchPrimaryManagers, setBranchPrimaryManagers] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [msg, setMsg] = useState<string>("");
  const [err, setErr] = useState<string>("");

  // 支店・営業所 新規追加フォーム
  const [newName, setNewName] = useState<string>("");
  const [newType, setNewType] = useState<string>("branch");
  const [newSort, setNewSort] = useState<string>("10");

  // 支店・営業所 編集フォーム
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editName, setEditName] = useState<string>("");
  const [editType, setEditType] = useState<string>("office");
  const [editSort, setEditSort] = useState<string>("10");

  // 拠点ごとの管理者選択プルダウン状態
  const [selectedMgrByBranch, setSelectedMgrByBranch] = useState<Record<string, string>>({});

  // 営業車両 新規追加＆車両管理者指定フォーム
  const [vehBranchId, setVehBranchId] = useState<string>("");
  const [vehName, setVehName] = useState<string>("");
  const [vehPlate, setVehPlate] = useState<string>("");
  const [vehMgrMemberId, setVehMgrMemberId] = useState<string>("");
  const [vehNote, setVehNote] = useState<string>("");

  const loadAll = async () => {
    setLoading(true);
    setErr("");
    try {
      let resolvedOrgId = propOrgId || orgId;
      if (!resolvedOrgId) {
        const orgRes = await fetch("/api/org", { cache: "no-store" });
        if (orgRes.ok) {
          const orgData = await orgRes.json();
          resolvedOrgId = orgData?.organization?.id || orgData?.id || "";
          if (resolvedOrgId) setOrgId(resolvedOrgId);
        }
      }

      const [brRes, memRes, setRes] = await Promise.all([
        fetch(
          `/api/org/branches${resolvedOrgId ? `?organizationId=${encodeURIComponent(resolvedOrgId)}` : ""}`,
          { cache: "no-store" }
        ),
        resolvedOrgId
          ? fetch(`/api/org/members?organizationId=${encodeURIComponent(resolvedOrgId)}`, {
              cache: "no-store",
            })
          : Promise.resolve(null),
        fetch("/api/admin-settings", { cache: "no-store" }),
      ]);

      if (brRes.ok) {
        const brList = await brRes.json();
        const arr = Array.isArray(brList) ? brList : [];
        setBranches(arr);
        if (!vehBranchId && arr.length > 0) {
          setVehBranchId(arr[0].id);
        }
      } else {
        const d = await brRes.json().catch(() => ({}));
        setErr(d.error || "支店・営業所一覧の取得に失敗しました");
      }

      if (memRes && memRes.ok) {
        const mList = await memRes.json();
        setMembers(
          (Array.isArray(mList) ? mList : []).filter(
            (m: any) => m.status !== "retired" && m.isActive !== false
          )
        );
      }

      if (setRes.ok) {
        const sData = await setRes.json();
        const fleet =
          sData?.settings?.ky_nippo_branch_fleet_v1 || sData?.ky_nippo_branch_fleet_v1;
        if (fleet && typeof fleet === "object") {
          if (Array.isArray(fleet.vehicles)) setVehicles(fleet.vehicles);
          if (fleet.branchManagers && typeof fleet.branchManagers === "object") {
            setBranchPrimaryManagers(fleet.branchManagers);
          }
        }
      }
    } catch {
      setErr("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [propOrgId]);

  const persistFleetData = async (
    nextVehicles: BranchVehicleItem[],
    nextBranchMgrs = branchPrimaryManagers
  ) => {
    await fetch("/api/admin-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entries: {
          ky_nippo_branch_fleet_v1: {
            vehicles: nextVehicles,
            branchManagers: nextBranchMgrs,
            updatedAt: new Date().toISOString(),
          },
        },
      }),
    });
  };

  // 1. 支店・営業所の追加
  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    setErr("");
    if (!newName.trim()) {
      setErr("支店・営業所名を入力してください");
      return;
    }
    const res = await fetch("/api/org/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: orgId || "default",
        name: newName.trim(),
        branchType: newType,
        sortOrder: Number(newSort || 10),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "追加に失敗しました");
      return;
    }
    setNewName("");
    setMsg(`「${data.name}」を追加しました`);
    await loadAll();
    onChanged?.();
  };

  // 2. 支店・営業所の更新
  const handleUpdateBranch = async (id: string) => {
    setMsg("");
    setErr("");
    const res = await fetch("/api/org/branches", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        name: editName.trim(),
        branchType: editType,
        sortOrder: Number(editSort || 10),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "更新に失敗しました");
      return;
    }
    setEditingBranchId(null);
    setMsg(`「${data.name}」を更新しました`);
    await loadAll();
    onChanged?.();
  };

  // 3. 支店・営業所の削除
  const handleDeleteBranch = async (b: BranchItem) => {
    if (
      !window.confirm(
        `「${b.name}」を削除しますか？\n（所属メンバーや配置レーンの拠点紐付けは自動的に解除されます）`
      )
    ) {
      return;
    }
    setMsg("");
    setErr("");
    const res = await fetch(`/api/org/branches?id=${encodeURIComponent(b.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setErr(d.error || "削除に失敗しました");
      return;
    }
    const nextVehicles = vehicles.filter((v) => v.branchId !== b.id);
    const nextMgrMap = { ...branchPrimaryManagers };
    delete nextMgrMap[b.id];
    setVehicles(nextVehicles);
    setBranchPrimaryManagers(nextMgrMap);
    await persistFleetData(nextVehicles, nextMgrMap);
    setMsg(`「${b.name}」を削除しました`);
    await loadAll();
    onChanged?.();
  };

  // 4. 支店・営業所の管理者（所長）指定
  const handleAssignBranchManager = async (branchId: string) => {
    const memberId = selectedMgrByBranch[branchId];
    if (!memberId) {
      setErr("管理者に指定するメンバーを選択してください");
      return;
    }
    setErr("");
    setMsg("");
    const res = await fetch("/api/org/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "assign_manager",
        branchId,
        memberId,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setErr(data.error || "管理者の指定に失敗しました");
      return;
    }

    const curList = branchPrimaryManagers[branchId] || [];
    const nextMap = {
      ...branchPrimaryManagers,
      [branchId]: Array.from(new Set([...curList, memberId])),
    };
    setBranchPrimaryManagers(nextMap);
    await persistFleetData(vehicles, nextMap);

    setSelectedMgrByBranch((prev) => ({ ...prev, [branchId]: "" }));
    setMsg("支店・営業所の管理者（所長権限）を指定しました");
    await loadAll();
    onChanged?.();
  };

  // 5. 支店・営業所の管理者指定を解除（削除）
  const handleRemoveBranchManager = async (branchId: string, member: MemberSummary) => {
    if (!window.confirm(`「${member.name}」の拠点管理者指定を解除しますか？`)) return;
    setErr("");
    setMsg("");
    const res = await fetch("/api/org/branches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "remove_manager",
        memberId: member.id,
        clearBranch: false,
      }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setErr(d.error || "管理者解除に失敗しました");
      return;
    }
    const nextMap = {
      ...branchPrimaryManagers,
      [branchId]: (branchPrimaryManagers[branchId] || []).filter((id) => id !== member.id),
    };
    setBranchPrimaryManagers(nextMap);
    await persistFleetData(vehicles, nextMap);
    setMsg(`「${member.name}」の拠点管理者指定を解除しました`);
    await loadAll();
    onChanged?.();
  };

  // 6. 支店・営業所の営業車追加 ＆ 営業車管理者の指定
  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    if (!vehBranchId) {
      setErr("所属する支店・営業所を選択してください");
      return;
    }
    if (!vehName.trim()) {
      setErr("営業車・車両名（例: ハイエース1号車 / 営業軽バン）を入力してください");
      return;
    }
    const mgr = members.find((m) => m.id === vehMgrMemberId);
    const item: BranchVehicleItem = {
      id: "veh_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      branchId: vehBranchId,
      vehicleName: vehName.trim(),
      plateNumber: vehPlate.trim(),
      managerMemberId: mgr?.id || "",
      managerName: mgr?.name || "",
      status: "active",
      note: vehNote.trim(),
    };
    const next = [...vehicles, item];
    setVehicles(next);
    await persistFleetData(next);
    setVehName("");
    setVehPlate("");
    setVehMgrMemberId("");
    setVehNote("");
    setMsg(`営業車「${item.vehicleName}」を登録しました`);
  };

  // 7. 営業車の車両管理者を変更 または 管理者指定削除（解除）
  const handleChangeVehicleManager = async (vehicleId: string, newMemberId: string) => {
    const mgr = members.find((m) => m.id === newMemberId);
    const next = vehicles.map((v) =>
      v.id === vehicleId
        ? {
            ...v,
            managerMemberId: mgr?.id || "",
            managerName: mgr?.name || "",
          }
        : v
    );
    setVehicles(next);
    await persistFleetData(next);
    setMsg(mgr ? `車両管理者を「${mgr.name}」に指定しました` : "車両管理者の指定を解除しました");
  };

  // 8. 営業車の削除
  const handleDeleteVehicle = async (v: BranchVehicleItem) => {
    if (!window.confirm(`営業車「${v.vehicleName}（${v.plateNumber || "番号なし"}）」を削除しますか？`)) {
      return;
    }
    const next = vehicles.filter((x) => x.id !== v.id);
    setVehicles(next);
    await persistFleetData(next);
    setMsg(`営業車「${v.vehicleName}」を削除しました`);
  };

  const getTypeMeta = (val: string) =>
    BRANCH_TYPE_OPTIONS.find((o) => o.value === val) || {
      value: val,
      label: val,
      badge: "bg-slate-100 text-slate-800 border-slate-300",
    };

  return (
    <div className="space-y-6 text-slate-900">
      {/* ステータスメッセージ */}
      {msg && (
        <div className="bg-emerald-50 border border-emerald-400 text-emerald-900 text-xs font-bold px-4 py-2.5 rounded-lg flex justify-between items-center">
          <span>✓ {msg}</span>
          <button type="button" onClick={() => setMsg("")} className="text-emerald-700 font-bold">
            ×
          </button>
        </div>
      )}
      {err && (
        <div className="bg-rose-50 border border-rose-400 text-rose-900 text-xs font-bold px-4 py-2.5 rounded-lg flex justify-between items-center">
          <span>⚠️ {err}</span>
          <button type="button" onClick={() => setErr("")} className="text-rose-700 font-bold">
            ×
          </button>
        </div>
      )}

      {/* =====================================================
       * セクション1：支店・営業所の新規追加 ＆ 一覧・管理者指定/削除
       * ===================================================== */}
      <div className="bg-white rounded-xl shadow-sm border-2 border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-indigo-700 pl-2.5">
              支店・営業所の一覧・追加削除 ＆ 拠点管理者の指定・解除
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              本社・支店・営業所・ヤードを追加し、各拠点の責任者（所長・管理者）を指定または解除できます。
            </p>
          </div>
          <span className="text-xs font-bold bg-slate-100 border border-slate-300 px-2.5 py-1 rounded">
            登録拠点数: {branches.length} 拠点
          </span>
        </div>

        {/* 拠点追加フォーム */}
        <form
          onSubmit={handleAddBranch}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs"
        >
          <div className="sm:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">拠点区分</label>
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white font-bold"
            >
              {BRANCH_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <label className="block font-bold text-slate-700 mb-1">支店・営業所名</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="例: 千葉支店 / 成田営業所 / 第二資材ヤード"
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">表示順</label>
            <input
              type="number"
              value={newSort}
              onChange={(e) => setNewSort(e.target.value)}
              className="w-full border border-slate-300 rounded px-2.5 py-1.5 bg-white text-right font-mono"
            />
          </div>
          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold py-1.5 px-3 rounded shadow"
            >
              ＋ 拠点を追加
            </button>
          </div>
        </form>

        {/* 支店・営業所 一覧テーブル */}
        {loading ? (
          <div className="text-center py-6 text-xs text-slate-500">読み込み中...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-xs">
              <thead>
                <tr className="bg-slate-800 text-white">
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-14">順</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left w-32">区分</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">支店・営業所名</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">
                    指定中の拠点管理者（所長） ＆ 追加指定・解除
                  </th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-24">所属人数</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-center w-32">編集 / 削除</th>
                </tr>
              </thead>
              <tbody>
                {branches.map((b) => {
                  const meta = getTypeMeta(b.branchType);
                  const isEditing = editingBranchId === b.id;

                  // この拠点の管理者に該当するメンバー（branchId一致かつsub_admin/master_admin、または明示指定リストに含まれるメンバー）
                  const explicitIds = new Set(branchPrimaryManagers[b.id] || []);
                  const branchManagers = members.filter(
                    (m) =>
                      (m.branchId === b.id &&
                        (m.role === "sub_admin" || m.role === "master_admin")) ||
                      explicitIds.has(m.id)
                  );
                  const affiliatedCount = members.filter((m) => m.branchId === b.id).length;

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 align-top">
                      <td className="border border-slate-300 px-2 py-2.5 text-center font-mono">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editSort}
                            onChange={(e) => setEditSort(e.target.value)}
                            className="w-12 border border-slate-400 rounded px-1 py-0.5 text-right"
                          />
                        ) : (
                          b.sortOrder
                        )}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2.5">
                        {isEditing ? (
                          <select
                            value={editType}
                            onChange={(e) => setEditType(e.target.value)}
                            className="border border-slate-400 rounded px-1.5 py-0.5 bg-white"
                          >
                            {BRANCH_TYPE_OPTIONS.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`inline-block border px-2 py-0.5 rounded font-bold text-[11px] ${meta.badge}`}
                          >
                            {meta.label}
                          </span>
                        )}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2.5 font-extrabold text-sm">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full border border-slate-400 rounded px-2 py-0.5 text-xs"
                          />
                        ) : (
                          b.name
                        )}
                      </td>

                      {/* 拠点管理者の表示・指定削除・新規指定 */}
                      <td className="border border-slate-300 px-2.5 py-2 space-y-2">
                        <div className="flex flex-wrap gap-1.5">
                          {branchManagers.length === 0 ? (
                            <span className="text-slate-400 text-[11px]">管理者未指定</span>
                          ) : (
                            branchManagers.map((mgr) => (
                              <span
                                key={mgr.id}
                                className="inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-300 text-indigo-950 px-2 py-0.5 rounded font-bold"
                              >
                                <span>👤 {mgr.name}</span>
                                <button
                                  type="button"
                                  onClick={() => void handleRemoveBranchManager(b.id, mgr)}
                                  className="text-rose-600 hover:text-rose-800 font-extrabold border-l border-indigo-200 pl-1"
                                  title="このメンバーの拠点管理者権限を解除（削除）します"
                                >
                                  解除×
                                </button>
                              </span>
                            ))
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={selectedMgrByBranch[b.id] || ""}
                            onChange={(e) =>
                              setSelectedMgrByBranch((prev) => ({
                                ...prev,
                                [b.id]: e.target.value,
                              }))
                            }
                            className="border border-slate-300 rounded px-2 py-1 bg-white text-xs min-w-[160px]"
                          >
                            <option value="">＋ 管理者にする社員を選択...</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}（現:{m.role}）
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleAssignBranchManager(b.id)}
                            className="bg-slate-800 hover:bg-indigo-700 text-white font-bold px-2.5 py-1 rounded"
                          >
                            管理者指定
                          </button>
                        </div>
                      </td>

                      <td className="border border-slate-300 px-2.5 py-2.5 text-center font-bold">
                        {affiliatedCount} 名
                      </td>

                      <td className="border border-slate-300 px-2.5 py-2.5 text-center space-x-1 whitespace-nowrap">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleUpdateBranch(b.id)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2 py-1 rounded"
                            >
                              保存
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingBranchId(null)}
                              className="bg-slate-400 hover:bg-slate-500 text-white font-bold px-2 py-1 rounded"
                            >
                              戻す
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingBranchId(b.id);
                                setEditName(b.name);
                                setEditType(b.branchType);
                                setEditSort(String(b.sortOrder));
                              }}
                              className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-2.5 py-1 rounded"
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteBranch(b)}
                              className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1 rounded"
                            >
                              削除
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* =====================================================
       * セクション2：支店・営業所の営業車台帳 ＆ 営業車管理者の指定・解除・削除
       * ===================================================== */}
      <div className="bg-white rounded-xl shadow-sm border-2 border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 border-l-4 border-emerald-700 pl-2.5">
              支店・営業車（社用車両）一覧・追加削除 ＆ 営業車管理者の指定・削除
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              各支店・営業所に配備している営業車・社用車を登録し、車両ごとの管理責任者（営業車管理者）を指定・解除できます。
            </p>
          </div>
          <span className="text-xs font-bold bg-emerald-50 border border-emerald-300 text-emerald-900 px-2.5 py-1 rounded">
            登録営業車: {vehicles.length} 台
          </span>
        </div>

        {/* 営業車追加フォーム */}
        <form
          onSubmit={handleAddVehicle}
          className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs"
        >
          <div className="sm:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">配備先の支店・営業所</label>
            <select
              value={vehBranchId}
              onChange={(e) => setVehBranchId(e.target.value)}
              className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white font-bold"
            >
              <option value="">拠点を選択...</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">車種・車両名</label>
            <input
              type="text"
              value={vehName}
              onChange={(e) => setVehName(e.target.value)}
              placeholder="例: 営業1号 プロボックス"
              className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">ナンバー / 管理番号</label>
            <input
              type="text"
              value={vehPlate}
              onChange={(e) => setVehPlate(e.target.value)}
              placeholder="例: 習志野 400 あ 12-34"
              className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">営業車管理者（責任者指定）</label>
            <select
              value={vehMgrMemberId}
              onChange={(e) => setVehMgrMemberId(e.target.value)}
              className="w-full border border-slate-300 rounded px-2 py-1.5 bg-white"
            >
              <option value="">未指定（後から指定可）</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold py-1.5 px-3 rounded shadow"
            >
              ＋ 営業車追加
            </button>
          </div>
        </form>

        {/* 営業車一覧＆車両管理者変更・解除テーブル */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="bg-slate-800 text-white">
                <th className="border border-slate-400 px-2.5 py-2 text-left">所属支店・営業所</th>
                <th className="border border-slate-400 px-2.5 py-2 text-left">営業車両名</th>
                <th className="border border-slate-400 px-2.5 py-2 text-left">ナンバー</th>
                <th className="border border-slate-400 px-2.5 py-2 text-left">
                  営業車管理者（指定変更 / 指定削除）
                </th>
                <th className="border border-slate-400 px-2.5 py-2 text-center w-24">車両削除</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.length === 0 ? (
                <tr>
                  <td colSpan={5} className="border border-slate-300 px-3 py-6 text-center text-slate-400">
                    登録されている支店・営業車両はまだありません。上のフォームから追加できます。
                  </td>
                </tr>
              ) : (
                vehicles.map((v) => {
                  const br = branches.find((b) => b.id === v.branchId);
                  return (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="border border-slate-300 px-2.5 py-2 font-bold">
                        {br ? br.name : "拠点未設定"}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-extrabold">
                        🚗 {v.vehicleName}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 font-mono">
                        {v.plateNumber || "-"}
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={v.managerMemberId || ""}
                            onChange={(e) => void handleChangeVehicleManager(v.id, e.target.value)}
                            className="border border-slate-300 rounded px-2 py-1 bg-white font-bold"
                          >
                            <option value="">管理者未指定</option>
                            {members.map((m) => (
                              <option key={m.id} value={m.id}>
                                👤 {m.name}
                              </option>
                            ))}
                          </select>
                          {v.managerMemberId && (
                            <button
                              type="button"
                              onClick={() => void handleChangeVehicleManager(v.id, "")}
                              className="bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-400 font-bold px-2 py-0.5 rounded"
                              title="営業車管理者の指定を解除します"
                            >
                              管理者解除×
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="border border-slate-300 px-2.5 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => void handleDeleteVehicle(v)}
                          className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1 rounded"
                        >
                          削除
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
