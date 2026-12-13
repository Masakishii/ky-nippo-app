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
import {
  MemberProfile,
  DEFAULT_MEMBER_PROFILE,
  HousingType,
  GenderType,
  HOUSING_TYPE_LABELS,
  GENDER_LABELS,
  DRIVER_LICENSE_OPTIONS,
  QUALIFICATION_PRESETS,
  KENTAIKYO_METHOD_LABELS,
  CCUS_LEVEL_LABELS,
  KentaikyoMethod,
  CcusCardLevel,
  CcusPosition,
  calcAgeFromBirthDate,
  getLicenseExpiryStatus,
  parseMemberProfile,
  buildPermissionsJsonWithProfile,
} from "@/lib/memberProfile";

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
  permissionsJson?: string;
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
  password: "",
  branchId: "",
  role: "worker" as MemberRole,
  affiliation: "employee" as MemberAffiliation,
  status: "active" as MemberStatus,
  dailyWage: 12000,
  dailyPayLimit: 10000,
  overtimeRate: 2000,
  allowanceRate: 1000,
  phone: "",
  ccusId: "",
};

export default function MembersPage() {
  const [organizationId, setOrganizationId] = useState<string>("");
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [branches, setBranches] = useState<OrgBranch[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRawPermissionsJson, setEditingRawPermissionsJson] = useState<string | undefined>(undefined);
  const [form, setForm] = useState(INITIAL_FORM);
  const [profile, setProfile] = useState<MemberProfile>(DEFAULT_MEMBER_PROFILE);

  const [searchText, setSearchText] = useState("");
  const [filterRole, setFilterRole] = useState<string>("all");
  const [filterBranch, setFilterBranch] = useState<string>("all");
  const [filterHousing, setFilterHousing] = useState<string>("all");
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

  const resetAllForm = () => {
    setEditingId(null);
    setEditingRawPermissionsJson(undefined);
    setForm(INITIAL_FORM);
    setProfile(DEFAULT_MEMBER_PROFILE);
  };

  const toggleLicenseType = (lt: string) => {
    const exists = profile.driverLicenseTypes.includes(lt);
    const next = exists
      ? profile.driverLicenseTypes.filter((x) => x !== lt)
      : [...profile.driverLicenseTypes, lt];
    setProfile({ ...profile, driverLicenseTypes: next });
  };

  const toggleQualificationPreset = (q: string) => {
    const list = profile.qualifications
      .split(/[、,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    const exists = list.includes(q);
    const next = exists ? list.filter((x) => x !== q) : [...list, q];
    setProfile({ ...profile, qualifications: next.join("、") });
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

    const normalizedProfile: MemberProfile = {
      ...profile,
      companyHousingMonthlyDeduction:
        profile.housingType === "company_housing"
          ? Math.max(0, Math.round(Number(profile.companyHousingMonthlyDeduction || 0)))
          : 0,
      driverLicenseTypes: profile.hasDriverLicense ? profile.driverLicenseTypes : [],
      driverLicenseExpiry: profile.hasDriverLicense ? profile.driverLicenseExpiry : "",
    };

    const permissionsJson = buildPermissionsJsonWithProfile(
      editingRawPermissionsJson,
      normalizedProfile
    );

    const payload = {
      ...(editingId ? { id: editingId } : {}),
      organizationId: organizationId.trim(),
      ...form,
      emergencyPhone: normalizedProfile.emergencyPhone,
      permissionsJson,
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
      resetAllForm();
      showToast(editingId ? "メンバー情報を更新しました" : "メンバーを登録しました");
    } catch {
      showToast("保存に失敗しました", "err");
    }
  };

  const handleEdit = (m: OrgMember) => {
    setEditingId(m.id);
    setEditingRawPermissionsJson(m.permissionsJson);
    setForm({
      empNo: m.empNo || "",
      name: m.name || "",
      loginId: m.loginId || "",
      password: "",
      branchId: m.branchId || "",
      role: (m.role as MemberRole) || "worker",
      affiliation: (m.affiliation as MemberAffiliation) || "employee",
      status: (m.status as MemberStatus) || (m.isActive ? "active" : "retired"),
      dailyWage: m.dailyWage ?? 12000,
      dailyPayLimit: m.dailyPayLimit ?? 10000,
      overtimeRate: m.overtimeRate ?? 2000,
      allowanceRate: m.allowanceRate ?? 1000,
      phone: m.phone || "",
      ccusId: m.ccusId || "",
    });
    setProfile(parseMemberProfile(m));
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
        resetAllForm();
      }
      showToast("メンバーを削除しました");
    } catch {
      showToast("削除に失敗しました", "err");
    }
  };

  const filteredMembers = members.filter((m) => {
    const prof = parseMemberProfile(m);
    const status = m.status || (m.isActive ? "active" : "retired");
    if (filterStatus !== "all" && status !== filterStatus) return false;
    if (filterRole !== "all" && m.role !== filterRole) return false;
    if (filterHousing !== "all" && prof.housingType !== filterHousing) return false;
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
        (m.loginId || "").toLowerCase().includes(q) ||
        (m.phone || "").toLowerCase().includes(q) ||
        prof.qualifications.toLowerCase().includes(q) ||
        prof.address.toLowerCase().includes(q) ||
        prof.emergencyName.toLowerCase().includes(q) ||
        prof.driverLicenseTypes.join(" ").toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });

  const isLegacyBranchValue = form.branchId && !branches.some((b) => b.id === form.branchId);
  const currentAge = calcAgeFromBirthDate(profile.birthDate);
  const currentLicenseStatus = profile.hasDriverLicense
    ? getLicenseExpiryStatus(profile.driverLicenseExpiry)
    : null;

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
              <h1 className="text-xl font-bold">作業員名簿・詳細プロフィール・権限管理</h1>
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
          className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" />
              {editingId ? `メンバー情報を編集中（${form.name}）` : "新規メンバー・作業員登録"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetAllForm}
                className="text-xs text-slate-500 underline hover:text-slate-800"
              >
                キャンセルして新規作成に戻る
              </button>
            )}
          </div>

          {/* ① 本人基本情報・権限・単価 */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-slate-700 border-l-4 border-blue-600 pl-2">
              ① 本人基本情報・権限・基本単価
            </h3>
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
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  生年月日（年齢は自動計算）
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={profile.birthDate}
                    onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })}
                    className="flex-1 px-2.5 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <span className="shrink-0 px-2.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-xs font-extrabold text-blue-800 min-w-[68px] text-center">
                    {currentAge !== null ? `${currentAge}歳` : "--歳"}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">性別</label>
                <select
                  value={profile.gender}
                  onChange={(e) => setProfile({ ...profile, gender: e.target.value as GenderType })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- 未選択 --</option>
                  <option value="male">男性</option>
                  <option value="female">女性</option>
                  <option value="other">その他</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">携帯の番号</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="090-xxxx-xxxx"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  そのほか連絡方法（LINE・メール等）
                </label>
                <input
                  type="text"
                  value={profile.otherContact}
                  onChange={(e) => setProfile({ ...profile, otherContact: e.target.value })}
                  placeholder="例: LINE ID / メール / 家族連絡"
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
                  placeholder="メールアドレス等（任意）"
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
                <label className="block text-xs font-medium text-slate-600 mb-1">残業単価（円/h）</label>
                <input
                  type="number"
                  value={form.overtimeRate}
                  onChange={(e) => setForm({ ...form, overtimeRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">固定手当/pt単価（円）</label>
                <input
                  type="number"
                  value={form.allowanceRate}
                  onChange={(e) => setForm({ ...form, allowanceRate: Number(e.target.value) })}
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
            </div>
          </div>

          {/* ② 住居区分（寮・社宅・通勤者）＆ 社宅月額控除 */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-amber-950 border-l-4 border-amber-600 pl-2">
                ② 住居区分（寮・社宅・通勤者の別）＆ 社宅控除設定
              </h3>
              <span className="text-[11px] text-amber-800">
                ※「社宅」に設定した月額控除は、月の清算書（支払明細書・個人清算・給与CSV）に自動反映されます
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {(["dorm", "company_housing", "commuter"] as HousingType[]).map((ht) => {
                const active = profile.housingType === ht;
                return (
                  <button
                    key={ht}
                    type="button"
                    onClick={() => setProfile({ ...profile, housingType: ht })}
                    className={`px-4 py-2 rounded-lg text-xs font-extrabold border transition ${
                      active
                        ? "bg-amber-700 text-white border-amber-700 shadow-xs"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-amber-100/50"
                    }`}
                  >
                    {ht === "dorm" && "🏢 寮（日額寮費対象）"}
                    {ht === "company_housing" && "🏠 社宅（月額控除対象）"}
                    {ht === "commuter" && "🚃 通勤者（寮・社宅控除なし）"}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {profile.housingType === "company_housing"
                    ? "社宅の住所・所在地（建物名・部屋番号含む） *"
                    : profile.housingType === "commuter"
                    ? "通勤者の現住所・所在地 *"
                    : "寮名・部屋番号メモ（任意）"}
                </label>
                <input
                  type="text"
                  value={profile.address}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  placeholder={
                    profile.housingType === "dorm"
                      ? "例: 第一寮 203号室"
                      : "例: 千葉県市川市〇〇 1-2-3 ハイツ〇〇 101号"
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>

              {profile.housingType === "company_housing" && (
                <div>
                  <label className="block text-xs font-extrabold text-amber-900 mb-1">
                    社宅 月額控除額（円/月・月の清算書へ反映）
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={profile.companyHousingMonthlyDeduction || ""}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        companyHousingMonthlyDeduction: Number(e.target.value),
                      })
                    }
                    placeholder="例: 35000"
                    className="w-full px-3 py-2 text-sm border-2 border-amber-500 rounded-lg bg-white text-right font-mono font-bold"
                  />
                </div>
              )}
            </div>
          </div>

          {/* ③ 取得資格 ＆ 運転免許（所持・種別・有効期限） */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <h3 className="text-xs font-extrabold text-slate-800 border-l-4 border-emerald-600 pl-2">
              ③ 取得資格 ＆ 運転免許（所持の有無・種別・有効期限）
            </h3>

            {/* 取得資格 */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                取得資格（下のボタンでワンタップ追加、または自由入力）
              </label>
              <input
                type="text"
                value={profile.qualifications}
                onChange={(e) => setProfile({ ...profile, qualifications: e.target.value })}
                placeholder="例: 玉掛け、小型移動式クレーン、職長・安全衛生責任者"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUALIFICATION_PRESETS.map((q) => {
                  const selected = profile.qualifications
                    .split(/[、,]/)
                    .map((s) => s.trim())
                    .includes(q);
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => toggleQualificationPreset(q)}
                      className={`px-2 py-1 rounded text-[11px] font-bold border transition ${
                        selected
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {selected ? "✓ " : "+ "}
                      {q}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 運転免許 */}
            <div className="pt-3 border-t border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-bold text-slate-700">運転免許の所持：</span>
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, hasDriverLicense: true })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    profile.hasDriverLicense
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white text-slate-600 border-slate-300"
                  }`}
                >
                  🚗 所持あり
                </button>
                <button
                  type="button"
                  onClick={() => setProfile({ ...profile, hasDriverLicense: false })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    !profile.hasDriverLicense
                      ? "bg-slate-700 text-white border-slate-700"
                      : "bg-white text-slate-600 border-slate-300"
                  }`}
                >
                  所持なし
                </button>
                {currentLicenseStatus && (
                  <span
                    className={`px-2.5 py-1 rounded text-xs font-bold border ${currentLicenseStatus.badgeClass}`}
                  >
                    {currentLicenseStatus.label}
                  </span>
                )}
              </div>

              {profile.hasDriverLicense && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-medium text-slate-600">
                      免許種別（複数選択可）
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {DRIVER_LICENSE_OPTIONS.map((lt) => {
                        const active = profile.driverLicenseTypes.includes(lt);
                        return (
                          <button
                            key={lt}
                            type="button"
                            onClick={() => toggleLicenseType(lt)}
                            className={`px-2.5 py-1 rounded text-xs font-bold border transition ${
                              active
                                ? "bg-blue-600 text-white border-blue-600"
                                : "bg-white text-slate-600 border-slate-300 hover:bg-slate-100"
                            }`}
                          >
                            {active ? "✓ " : ""}
                            {lt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      運転免許の有効期限
                    </label>
                    <input
                      type="date"
                      value={profile.driverLicenseExpiry}
                      onChange={(e) =>
                        setProfile({ ...profile, driverLicenseExpiry: e.target.value })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ⑤ 建退共（建設業退職金共済）＆ 建設キャリアアップ（CCUS）・社会保険 */}
          <div className="p-4 rounded-xl bg-indigo-50/50 border border-indigo-200 space-y-3">
            <h3 className="text-xs font-extrabold text-indigo-950 border-l-4 border-indigo-600 pl-2">
              ⑤ 建退共（建設業退職金共済）＆ 建設キャリアアップ（CCUS）・社会保険登録
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-indigo-300 text-xs font-extrabold text-indigo-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.kentaikyoEnrolled}
                  onChange={(e) => setProfile({ ...profile, kentaikyoEnrolled: e.target.checked })}
                  className="w-4 h-4 accent-indigo-700"
                />
                <span>建退共 加入対象者</span>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  建退共 被共済者番号（手帳番号）
                </label>
                <input
                  type="text"
                  value={profile.kentaikyoNumber}
                  onChange={(e) => setProfile({ ...profile, kentaikyoNumber: e.target.value })}
                  placeholder="例: 123-4567"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  建退共 納付方式
                </label>
                <select
                  value={profile.kentaikyoMethod}
                  onChange={(e) =>
                    setProfile({ ...profile, kentaikyoMethod: e.target.value as KentaikyoMethod })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="electronic">電子申請（退職金ポイント）</option>
                  <option value="stamp">共済証紙（手帳貼付）</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  建退共 手帳交付・加入日
                </label>
                <input
                  type="date"
                  value={profile.kentaikyoCertDate}
                  onChange={(e) => setProfile({ ...profile, kentaikyoCertDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  CCUS 技能者ID（14桁）
                </label>
                <input
                  type="text"
                  value={form.ccusId}
                  onChange={(e) => setForm({ ...form, ccusId: e.target.value })}
                  placeholder="14桁の技能者ID"
                  className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  CCUS カードレベル
                </label>
                <select
                  value={profile.ccusCardLevel}
                  onChange={(e) =>
                    setProfile({ ...profile, ccusCardLevel: e.target.value as CcusCardLevel })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- 未登録 --</option>
                  <option value="level1_white">レベル1（白カード）</option>
                  <option value="level2_blue">レベル2（青カード）</option>
                  <option value="level3_silver">レベル3（銀カード）</option>
                  <option value="level4_gold">レベル4（金カード）</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  CCUS 技能職種 / 立場
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={profile.ccusJobCategory}
                    onChange={(e) => setProfile({ ...profile, ccusJobCategory: e.target.value })}
                    placeholder="土工・鳶等"
                    className="w-1/2 px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                  <select
                    value={profile.ccusPosition}
                    onChange={(e) =>
                      setProfile({ ...profile, ccusPosition: e.target.value as CcusPosition })
                    }
                    className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="worker">一般作業員</option>
                    <option value="foreman">職長・班長</option>
                    <option value="lead_engineer">主任技術者</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 p-2.5 rounded-lg bg-white border border-blue-200 text-xs font-bold text-blue-950 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.ccusKentaikyoLinked}
                  onChange={(e) =>
                    setProfile({ ...profile, ccusKentaikyoLinked: e.target.checked })
                  }
                  className="w-4 h-4 accent-blue-700"
                />
                <span>CCUS就業履歴→建退共連携</span>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">健康保険</label>
                <input
                  type="text"
                  value={profile.healthInsType}
                  onChange={(e) => setProfile({ ...profile, healthInsType: e.target.value })}
                  placeholder="協会けんぽ / 建設国保"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">年金保険</label>
                <input
                  type="text"
                  value={profile.pensionType}
                  onChange={(e) => setProfile({ ...profile, pensionType: e.target.value })}
                  placeholder="厚生年金 / 国民年金"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">雇用保険</label>
                <select
                  value={profile.employmentInsType}
                  onChange={(e) => setProfile({ ...profile, employmentInsType: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="加入">加入</option>
                  <option value="適用除外(一人親方・役員等)">適用除外(一人親方・役員等)</option>
                  <option value="未加入">未加入</option>
                </select>
              </div>
            </div>
          </div>

          {/* ④ 緊急連絡先（氏名・続柄・電話番号・住所） */}
          <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200 space-y-3">
            <h3 className="text-xs font-extrabold text-rose-950 border-l-4 border-rose-600 pl-2">
              ④ 緊急連絡先（氏名・続柄・電話番号・住所）
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  緊急連絡先 氏名
                </label>
                <input
                  type="text"
                  value={profile.emergencyName}
                  onChange={(e) => setProfile({ ...profile, emergencyName: e.target.value })}
                  placeholder="例: 山田 花子"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">続柄</label>
                <input
                  type="text"
                  list="relation-options"
                  value={profile.emergencyRelation}
                  onChange={(e) => setProfile({ ...profile, emergencyRelation: e.target.value })}
                  placeholder="例: 配偶者・母・父・兄"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
                <datalist id="relation-options">
                  <option value="配偶者" />
                  <option value="母" />
                  <option value="父" />
                  <option value="子" />
                  <option value="兄" />
                  <option value="弟" />
                  <option value="姉" />
                  <option value="妹" />
                  <option value="親族" />
                </datalist>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  緊急連絡先 電話番号
                </label>
                <input
                  type="text"
                  value={profile.emergencyPhone}
                  onChange={(e) => setProfile({ ...profile, emergencyPhone: e.target.value })}
                  placeholder="090-xxxx-xxxx / 03-xxxx-xxxx"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  緊急連絡先 住所
                </label>
                <input
                  type="text"
                  value={profile.emergencyAddress}
                  onChange={(e) => setProfile({ ...profile, emergencyAddress: e.target.value })}
                  placeholder="都道府県・市区町村・番地"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetAllForm}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-200"
              >
                キャンセル
              </button>
            )}
            <button
              type="submit"
              className="px-6 py-2.5 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 shadow-xs"
            >
              {editingId ? "変更を保存する" : "メンバーを追加する"}
            </button>
          </div>
        </form>

        {/* 一覧・フィルター */}
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="氏名・資格・免許種別・住所・緊急連絡先で検索..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterHousing}
                onChange={(e) => setFilterHousing(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="all">全住居区分</option>
                <option value="dorm">寮のみ</option>
                <option value="company_housing">社宅のみ</option>
                <option value="commuter">通勤者のみ</option>
              </select>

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
                  <th className="py-2.5 px-3">氏名 / 年齢・連絡先</th>
                  <th className="py-2.5 px-3">住居区分 / 所在地・控除</th>
                  <th className="py-2.5 px-3">運転免許 / 取得資格</th>
                  <th className="py-2.5 px-3">緊急連絡先</th>
                  <th className="py-2.5 px-3">ロール / 拠点</th>
                  <th className="py-2.5 px-3 text-right">日当 / 上限</th>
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
                    const prof = parseMemberProfile(m);
                    const age = calcAgeFromBirthDate(prof.birthDate);
                    const licStatus = prof.hasDriverLicense
                      ? getLicenseExpiryStatus(prof.driverLicenseExpiry)
                      : null;
                    const st = (m.status || (m.isActive ? "active" : "retired")) as MemberStatus;
                    const stInfo = STATUS_LABELS[st] || STATUS_LABELS.active;

                    return (
                      <tr key={m.id} className="hover:bg-slate-50 align-top">
                        {/* 氏名・年齢・性別・連絡先 */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            {m.empNo && (
                              <span className="font-mono text-[11px] text-slate-500">#{m.empNo}</span>
                            )}
                            <span className="font-bold text-slate-900">{m.name}</span>
                            <span className={`px-1.5 py-0.5 text-[10px] rounded ${stInfo.color}`}>
                              {stInfo.label}
                            </span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            {age !== null ? `${age}歳（${prof.birthDate}）` : "生年月日未登録"}
                            {prof.gender ? ` / ${GENDER_LABELS[prof.gender]}` : ""}
                          </div>
                          {m.phone && <div className="text-xs text-slate-500">📱 {m.phone}</div>}
                          {prof.otherContact && (
                            <div className="text-[11px] text-slate-500">💬 {prof.otherContact}</div>
                          )}
                        </td>

                        {/* 住居区分・住所・社宅控除 */}
                        <td className="py-2.5 px-3 text-xs">
                          <span
                            className={`inline-block px-2 py-0.5 rounded font-bold text-[11px] ${
                              prof.housingType === "company_housing"
                                ? "bg-amber-100 text-amber-900"
                                : prof.housingType === "commuter"
                                ? "bg-sky-100 text-sky-900"
                                : "bg-slate-200 text-slate-800"
                            }`}
                          >
                            {HOUSING_TYPE_LABELS[prof.housingType]}
                          </span>
                          {prof.housingType === "company_housing" && (
                            <div className="font-mono font-bold text-rose-700 mt-0.5">
                              控除 ¥{prof.companyHousingMonthlyDeduction.toLocaleString()}/月
                            </div>
                          )}
                          {prof.address && (
                            <div className="text-[11px] text-slate-500 mt-0.5 max-w-[180px] break-words">
                              {prof.address}
                            </div>
                          )}
                        </td>

                        {/* 運転免許・取得資格 */}
                        <td className="py-2.5 px-3 text-xs space-y-1">
                          {prof.hasDriverLicense ? (
                            <div>
                              <div className="font-bold text-blue-900">
                                🚗 {prof.driverLicenseTypes.join("・") || "種別未選択"}
                              </div>
                              {licStatus && (
                                <span
                                  className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold border ${licStatus.badgeClass}`}
                                >
                                  {licStatus.label}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="text-slate-400 text-[11px]">免許なし</div>
                          )}
                          {prof.qualifications && (
                            <div className="text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-1.5 py-0.5 max-w-[210px] break-words">
                              資格: {prof.qualifications}
                            </div>
                          )}
                        </td>

                        {/* 緊急連絡先 */}
                        <td className="py-2.5 px-3 text-xs">
                          {prof.emergencyName || prof.emergencyPhone ? (
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-800">
                                {prof.emergencyName || "氏名未登録"}
                                {prof.emergencyRelation ? `（${prof.emergencyRelation}）` : ""}
                              </div>
                              {prof.emergencyPhone && (
                                <div className="font-mono text-slate-600">{prof.emergencyPhone}</div>
                              )}
                              {prof.emergencyAddress && (
                                <div className="text-[11px] text-slate-500 max-w-[170px] break-words">
                                  {prof.emergencyAddress}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-[11px]">未登録</span>
                          )}
                        </td>

                        {/* ロール・拠点 */}
                        <td className="py-2.5 px-3 text-xs">
                          <span className="inline-block px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                            {ROLE_LABELS[m.role as MemberRole] || m.role}
                          </span>
                          <div className="mt-1 text-slate-600">{getBranchLabel(m.branchId)}</div>
                          <div className="text-slate-400">
                            {m.affiliation === "partner" ? "協力会社" : "自社"}
                          </div>
                          <div className="mt-1 space-y-0.5">
                            {prof.kentaikyoEnrolled && (
                              <div className="inline-block px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold mr-1">
                                建退共:{prof.kentaikyoMethod === "electronic" ? "電子" : "証紙"}
                              </div>
                            )}
                            {m.ccusId && (
                              <div className="inline-block px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-mono">
                                CCUS:{CCUS_LEVEL_LABELS[prof.ccusCardLevel]?.label || "済"}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* 単価 */}
                        <td className="py-2.5 px-3 text-right text-xs font-mono">
                          <div>¥{(m.dailyWage || 0).toLocaleString()}</div>
                          <div className="text-slate-400">
                            上限 ¥{(m.dailyPayLimit || 0).toLocaleString()}
                          </div>
                        </td>

                        {/* 操作 */}
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleEdit(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 rounded hover:bg-blue-100 mr-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            編集
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id, m.name)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
    </div>
  );
}
