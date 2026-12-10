"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

type OrgBranch = {
  id: string;
  organizationId: string;
  name: string;
  branchType: string;
  sortOrder: number;
};

const BRANCH_TYPE_OPTIONS = [
  { value: "hq", label: "本社" },
  { value: "office", label: "営業所" },
  { value: "yard", label: "資材置場・ヤード" },
  { value: "dorm", label: "寮・宿舎" },
];

export default function BranchesPage() {
  const [branches, setBranches] = useState<OrgBranch[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState("office");
  const [newSortOrder, setNewSortOrder] = useState("10");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("office");
  const [editSortOrder, setEditSortOrder] = useState("10");

  const fetchBranches = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/org/branches", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "拠点一覧の取得に失敗しました");
        return;
      }
      setBranches(Array.isArray(data) ? data : []);
    } catch {
      setError("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranches();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setError("");
    if (!newName.trim()) {
      setError("拠点名を入力してください");
      return;
    }
    try {
      const res = await fetch("/api/org/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          branchType: newType,
          sortOrder: Number(newSortOrder || 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "登録に失敗しました");
        return;
      }
      setNewName("");
      setNewType("office");
      setNewSortOrder("10");
      setMessage("拠点を登録しました");
      await fetchBranches();
    } catch {
      setError("通信エラーが発生しました");
    }
  };

  const startEdit = (b: OrgBranch) => {
    setEditingId(b.id);
    setEditName(b.name);
    setEditType(b.branchType || "office");
    setEditSortOrder(String(b.sortOrder ?? 10));
    setMessage("");
    setError("");
  };

  const handleSaveEdit = async (id: string) => {
    setMessage("");
    setError("");
    if (!editName.trim()) {
      setError("拠点名を入力してください");
      return;
    }
    try {
      const res = await fetch("/api/org/branches", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          name: editName.trim(),
          branchType: editType,
          sortOrder: Number(editSortOrder || 10),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "更新に失敗しました");
        return;
      }
      setEditingId(null);
      setMessage("拠点情報を更新しました");
      await fetchBranches();
    } catch {
      setError("通信エラーが発生しました");
    }
  };

  const handleDelete = async (b: OrgBranch) => {
    if (!window.confirm(`「${b.name}」を削除しますか？`)) return;
    setMessage("");
    setError("");
    try {
      const res = await fetch(`/api/org/branches?id=${encodeURIComponent(b.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "削除に失敗しました");
        return;
      }
      setMessage(`「${b.name}」を削除しました`);
      await fetchBranches();
    } catch {
      setError("通信エラーが発生しました");
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-6 text-slate-900">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">営業所・拠点マスタ管理</h1>
            <p className="text-xs text-slate-500">
              本社・営業所・資材置場・寮などの追加、名称変更、並び順変更、削除を行います。
            </p>
          </div>
          <Link
            href="/"
            className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold px-3.5 py-2 rounded-lg"
          >
            ← トップ画面へ戻る
          </Link>
        </div>

        {message && (
          <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold px-3 py-2 rounded-lg">
            {message}
          </div>
        )}
        {error && (
          <div className="bg-rose-50 border border-rose-300 text-rose-900 text-xs font-bold px-3 py-2 rounded-lg">
            {error}
          </div>
        )}

        {/* 新規追加フォーム */}
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3"
        >
          <h2 className="text-sm font-bold text-slate-800 border-l-4 border-indigo-600 pl-2">
            新規営業所・拠点の追加
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="拠点名（例：千葉営業所）"
              className="border border-slate-300 rounded px-2.5 py-1.5 bg-white sm:col-span-2"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value)}
              className="border border-slate-300 rounded px-2.5 py-1.5 bg-white"
            >
              {BRANCH_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="number"
                value={newSortOrder}
                onChange={(e) => setNewSortOrder(e.target.value)}
                placeholder="表示順"
                title="表示順"
                className="w-20 border border-slate-300 rounded px-2 py-1.5 bg-white text-right"
              />
              <button
                type="submit"
                className="flex-1 bg-indigo-700 hover:bg-indigo-800 text-white font-bold px-3 py-1.5 rounded"
              >
                追加
              </button>
            </div>
          </div>
        </form>

        {/* 拠点一覧テーブル */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 border-l-4 border-slate-700 pl-2">
              登録済み営業所・拠点一覧（{branches.length}件）
            </h2>
            <button
              type="button"
              onClick={fetchBranches}
              className="text-xs font-bold text-indigo-700 hover:underline"
            >
              再読み込み
            </button>
          </div>

          {loading ? (
            <div className="text-xs text-slate-500 py-6 text-center">読み込み中...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2.5 py-2 text-center w-20">表示順</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-left">拠点名</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center w-36">種別</th>
                    <th className="border border-slate-300 px-2.5 py-2 text-center w-40">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {branches.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="border border-slate-300 px-3 py-4 text-center text-slate-400">
                        登録された拠点はありません。
                      </td>
                    </tr>
                  ) : (
                    branches.map((b) => {
                      const isEditing = editingId === b.id;
                      const typeLabel =
                        BRANCH_TYPE_OPTIONS.find((o) => o.value === b.branchType)?.label || b.branchType;
                      return (
                        <tr key={b.id} className="hover:bg-slate-50">
                          <td className="border border-slate-300 px-2.5 py-1.5 text-center font-mono">
                            {isEditing ? (
                              <input
                                type="number"
                                value={editSortOrder}
                                onChange={(e) => setEditSortOrder(e.target.value)}
                                className="w-16 border border-indigo-400 rounded px-1.5 py-0.5 text-right bg-white"
                              />
                            ) : (
                              b.sortOrder
                            )}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                            {isEditing ? (
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                className="w-full border border-indigo-400 rounded px-2 py-0.5 bg-white"
                              />
                            ) : (
                              b.name
                            )}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                            {isEditing ? (
                              <select
                                value={editType}
                                onChange={(e) => setEditType(e.target.value)}
                                className="border border-indigo-400 rounded px-1.5 py-0.5 bg-white"
                              >
                                {BRANCH_TYPE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                                {typeLabel}
                              </span>
                            )}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-center">
                            {isEditing ? (
                              <div className="flex justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(b.id)}
                                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-2.5 py-1 rounded"
                                >
                                  保存
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingId(null)}
                                  className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold px-2 py-1 rounded"
                                >
                                  取消
                                </button>
                              </div>
                            ) : (
                              <div className="flex justify-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => startEdit(b)}
                                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1 rounded"
                                >
                                  編集
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(b)}
                                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1 rounded"
                                >
                                  削除
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
