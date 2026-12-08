"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Users,
  Plus,
  Trash2,
  ArrowLeft,
  Search,
  Edit3,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type MemberRole =
  | "master_admin"
  | "sub_admin"
  | "sales"
  | "foreman"
  | "sub_leader"
  | "worker"
  | "guest_helper"
  | "report_only";

type MemberStatus = "active" | "suspended" | "retired";
type MemberAffiliation = "employee" | "partner";

interface OrgBranch {
  id: string;
  organizationId: string;
  name: string;
  branchType: "hq" | "branch" | "office" | string;
}

interface OrgMember {
  id: string;
  organizationId: string;
  branchId: string;
  empNo: string;
  name: string;
  loginId: string;
  role: MemberRole;
  affiliation: MemberAffiliation;
  status: MemberStatus;
  isActive: boolean;
  dailyWage: number;
  dailyPayLimit: number;
  overtimeRate: number;
  allowanceRate: number;
  phone: string;
  emergencyPhone: string;
  ccusId: string;
}

const ROLE_LABELS: Record<MemberRole, string> = {
  master_admin: "管理者（全権限）",
  sub_admin: "副管理者・所長",
  sales: "営業担当",
  foreman: "職長",
  sub_leader: "サブリーダー",
  worker: "作業員",
  guest_helper: "応援・ゲスト",
  report_only: "帳票スタジオ単体",
};

const BRANCH_TYPE_LABELS: Record<string, string> = {
  hq: "本社",
  branch: "支店",
  office: "営業所",
};

const STATUS_LABELS: Record<MemberStatus, { label: string; color: string }> = {
  active: { label: "在籍・有効", color: "bg-emerald-100 text-emerald-800" },
  suspended: { label: "休職・停止", color: "bg-amber-100 text-amber-800" },
  retired: { label: "退職（ログイン停止）", color: "bg-slate-200 text-slate-600" },
};

const INITIAL_FORM = {
  empNo: "",
  name: "",
  loginId: "",
  branchId: "",
  role: "worker" as MemberRole,
  affiliation: "employee" as MemberAffiliation,
  status: "active" as MemberStatus,
  dailyWage: 12000,
  dailyPayLimit: 10000,
  overtimeRate: 2000,
  allowanceRate: 1000,
  phone: "",
  emergencyPhone: "",
  ccusId: "",
};

export default function MembersPage() {
  const [organizationId, setOrganizationId] = useState<string>("");
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [branches, setBranches] = useState<OrgBranch[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const [searchText, setSearchText] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterBranch, setFilterBranch] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("active");
  const [toast, setToast] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const showToast = (msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("organizationId");
    const fromStorage = localStorage.getItem("daiichi_org_id");

    if (fromUrl) {
      setOrganizationId(fromUrl);
      localStorage.setItem("daiichi_org_id", fromUrl);
      return;
    }
    if (fromStorage) {
      setOrganizationId(fromStorage);
      return;
    }

    fetch("/api/org")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const id = data?.id || data?.organization?.id || (Array.isArray(data) ? data[0]?.id : "");
        if (id) {
          setOrganizationId(id);
          localStorage.setItem("daiichi_org_id", id);
        }
      })
      .catch(() => {});
  }, []);

  const fetchOrgData = useCallback(async (orgId: string) => {
    const trimmed = orgId.trim();
    if (!trimmed) {
      setMembers([]);
      setBranches([]);
      return;
    }
    setLoading(true);
    try {
      const [mRes, bRes] = await Promise.all([
        fetch(`/api/org/members?organizationId=${encodeURIComponent(trimmed)}`),
        fetch(`/api/org/branches?organizationId=${encodeURIComponent(trimmed)}`),
      ]);
      if (mRes.ok) {
        const mData = await mRes.json();
        setMembers(Array.isArray(mData) ? mData : []);
      }
      if (bRes.ok) {
        const bData = await bRes.json();
        setBranches(Array.isArray(bData) ? bData : []);
      }
    } catch {
      showToast("データの取得に失敗しました", "err");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (organizationId) {
      fetchOrgData(organizationId);
    }
  }, [organizationId, fetchOrgData]);

  const getBranchLabel = (branchId: string) => {
    if (!branchId) return "未設定";
    const found = branches.find((b) => b.id === branchId || b.name === branchId);
    return found ? found.name : branchId;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId.trim()) {
      showToast("組織ID（organizationId）を入力してください", "err");
      return;
    }
    if (!form.name.trim()) {
      showToast("氏名を入力してください", "err");
      return;
    }

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      organizationId: organizationId.trim(),
      ...form,
    };

    try {
      const res = await fetch("/api/org/members", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error();
      const saved: OrgMember = await res.json();

      setMembers((prev) =>
        editingId ? prev.map((m) => (m.id === saved.id ? saved : m)) : [...prev, saved]
      );
      setEditingId(null);
      setForm(INITIAL_FORM);
      showToast(editingId ? "メンバー情報を更新しました" : "メンバーを登録しました");
    } catch {
      showToast("保存に失敗しました", "err");
    }
  };

  const handleEdit = (m: OrgMember) => {
    setEditingId(m.id);
    setForm({
      empNo: m.empNo || "",
      name: m.name || "",
      loginId: m.loginId || "",
      branchId: m.branchId || "",
      role: (m.role as MemberRole) || "worker",
      affiliation: (m.affiliation as MemberAffiliation) || "employee",
      status: (m.status as MemberStatus) || (m.isActive ? "active" : "retired"),
      dailyWage: m.dailyWage ?? 12000,
      dailyPayLimit: m.dailyPayLimit ?? 10000,
      overtimeRate: m.overtimeRate ?? 2000,
      allowanceRate: m.allowanceRate ?? 1000,
      phone: m.phone || "",
      emergencyPhone: m.emergencyPhone || "",
      ccusId: m.ccusId || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`「${name}」を完全に削除しますか？（履歴を残す場合は編集から「退職」にしてください）`)) {
      return;
    }
    try {
      const res = await fetch(`/api/org/members?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setMembers((prev) => prev.filter((m) => m.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setForm(INITIAL_FORM);
      }
      showToast("メンバーを削除しました");
    } catch {
      showToast("削除に失敗しました", "err");
    }
  };

  const filteredMembers = members.filter((m) => {
    const status = m.status || (m.isActive ? "active" : "retired");
    if (filterStatus !== "all" && status !== filterStatus) return false;
    if (filterRole !== "all" && m.role !== filterRole) return false;
    if (filterBranch !== "all") {
      if (filterBranch === "__unassigned__") {
        if (m.branchId) return false;
      } else {
        const bObj = branches.find((b) => b.id === filterBranch);
        const match = m.branchId === filterBranch || (bObj && m.branchId === bObj.name);
        if (!match) return false;
      }
    }
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      const bName = getBranchLabel(m.branchId).toLowerCase();
      const hit =
        (m.name || "").toLowerCase().includes(q) ||
        (m.empNo || "").toLowerCase().includes(q) ||
        bName.includes(q) ||
        (m.loginId || "").toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const isLegacyBranchValue =
    form.branchId && !branches.some((b) => b.id === form.branchId);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-4 md:p-6">
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-sm font-medium ${
            toast.type === "ok" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"
          }`}
        >
          {toast.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      <div className="max-w-6xl mx-auto space-y-6">
        {/* ヘッダー */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 text-sm rounded-lg border border-slate-300 hover:bg-slate-100"
            >
              <ArrowLeft className="w-4 h-4" />
              戻る
            </Link>
            <div className="flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-600" />
              <h1 className="text-xl font-bold">メンバー・権限管理</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500">組織ID:</label>
            <input
              type="text"
              value={organizationId}
              onChange={(e) => {
                setOrganizationId(e.target.value);
                localStorage.setItem("daiichi_org_id", e.target.value);
              }}
              placeholder="organizationId"
              className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg w-48"
            />
            <button
              type="button"
              onClick={() => fetchOrgData(organizationId)}
              className="px-3 py-1.5 text-sm bg-slate-800 text-white rounded-lg hover:bg-slate-700"
            >
              読込
            </button>
          </div>
        </div>

        {/* 登録・編集フォーム */}
        <form
          onSubmit={handleSubmit}
          className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" />
              {editingId ? "メンバー情報を編集中" : "新規メンバー登録"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(INITIAL_FORM);
                }}
                className="text-xs text-slate-500 underline hover:text-slate-800"
              >
                キャンセルして新規作成に戻る
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">社員番号</label>
              <input
                type="text"
                value={form.empNo}
                onChange={(e) => setForm({ ...form, empNo: e.target.value })}
                placeholder="例: 001"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                氏名 <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="山田 太郎"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">権限ロール</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as MemberRole })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {(Object.keys(ROLE_LABELS) as MemberRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                所属営業所（拠点）
              </label>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">-- 未設定 / 全社 --</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}（{BRANCH_TYPE_LABELS[b.branchType] || b.branchType}）
                  </option>
                ))}
                {isLegacyBranchValue && (
                  <option value={form.branchId}>{form.branchId}（旧設定）</option>
                )}
              </select>
              {branches.length === 0 && (
                <p className="text-[10px] text-slate-400 mt-0.5">
                  ※拠点はトップの「組織・権限・現場」から追加できます
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">所属区分</label>
              <select
                value={form.affiliation}
                onChange={(e) =>
                  setForm({ ...form, affiliation: e.target.value as MemberAffiliation })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="employee">自社</option>
                <option value="partner">協力会社</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ステータス</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as MemberStatus })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="active">在籍・有効</option>
                <option value="suspended">休職・一時停止</option>
                <option value="retired">退職（ログイン停止）</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ログインID</label>
              <input
                type="text"
                value={form.loginId}
                onChange={(e) => setForm({ ...form, loginId: e.target.value })}
                placeholder="任意"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">CCUS技能者ID</label>
              <input
                type="text"
                value={form.ccusId}
                onChange={(e) => setForm({ ...form, ccusId: e.target.value })}
                placeholder="14桁ID（任意）"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">日当（円）</label>
              <input
                type="number"
                value={form.dailyWage}
                onChange={(e) => setForm({ ...form, dailyWage: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">日払い上限（円）</label>
              <input
                type="number"
                value={form.dailyPayLimit}
                onChange={(e) => setForm({ ...form, dailyPayLimit: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">電話番号</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="090-xxxx-xxxx"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">緊急連絡先</label>
              <input
                type="text"
                value={form.emergencyPhone}
                onChange={(e) => setForm({ ...form, emergencyPhone: e.target.value })}
                placeholder="家族等の連絡先"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
            >
              {editingId ? "変更を保存する" : "メンバーを追加する"}
            </button>
          </div>
        </form>

        {/* 一覧・フィルター */}
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="氏名・社員番号・営業所で検索..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterBranch}
                onChange={(e) => setFilterBranch(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">全営業所</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
                <option value="__unassigned__">未設定のみ</option>
              </select>

              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">全ロール</option>
                {(Object.keys(ROLE_LABELS) as MemberRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="active">在籍のみ</option>
                <option value="all">すべて（退職含む）</option>
                <option value="suspended">休職・停止</option>
                <option value="retired">退職のみ</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs">
                  <th className="py-2.5 px-3">社員番号</th>
                  <th className="py-2.5 px-3">氏名</th>
                  <th className="py-2.5 px-3">ロール</th>
                  <th className="py-2.5 px-3">営業所 / 区分</th>
                  <th className="py-2.5 px-3">ステータス</th>
                  <th className="py-2.5 px-3 text-right">日当 / 日払上限</th>
                  <th className="py-2.5 px-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      読み込み中...
                    </td>
                  </tr>
                ) : filteredMembers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-400">
                      該当するメンバーがいません
                    </td>
                  </tr>
                ) : (
                  filteredMembers.map((m) => {
                    const st = (m.status || (m.isActive ? "active" : "retired")) as MemberStatus;
                    const stInfo = STATUS_LABELS[st] || STATUS_LABELS.active;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-600">
                          {m.empNo || "-"}
                        </td>
                        <td className="py-2.5 px-3 font-medium">
                          {m.name}
                          {m.phone && (
                            <div className="text-xs text-slate-400">{m.phone}</div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-block px-2 py-0.5 text-xs rounded bg-blue-50 text-blue-700 font-medium">
                            {ROLE_LABELS[m.role as MemberRole] || m.role}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-xs">
                          <div>{getBranchLabel(m.branchId)}</div>
                          <div className="text-slate-400">
                            {m.affiliation === "partner" ? "協力会社" : "自社"}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className={`inline-block px-2 py-0.5 text-xs rounded ${stInfo.color}`}>
                            {stInfo.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-xs font-mono">
                          <div>¥{(m.dailyWage || 0).toLocaleString()}</div>
                          <div className="text-slate-400">
                            上限 ¥{(m.dailyPayLimit || 0).toLocaleString()}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(m)}
                              className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded"
                              title="編集"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id, m.name)}
                              className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded"
                              title="削除"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </div>
      </div>
    </div>
  );
}
