"use client";

import React, { useState } from "react";

export type FeatureKey = "roles" | "billing" | "unitPrices" | "ledger" | "board";

export type VisibilityPolicyMatrix = {
  allowedRoles: Record<FeatureKey, string[]>;
  userAllow: Record<FeatureKey, string[]>;
  userDeny: Record<FeatureKey, string[]>;
};

export const DEFAULT_VISIBILITY_MATRIX: VisibilityPolicyMatrix = {
  allowedRoles: {
    roles: ["master_admin", "sub_admin"],
    billing: ["master_admin", "sub_admin", "sales"],
    unitPrices: ["master_admin", "sub_admin"],
    ledger: ["master_admin", "sub_admin"],
    board: ["master_admin", "sub_admin", "sales", "foreman", "sub_leader"],
  },
  userAllow: { roles: [], billing: [], unitPrices: [], ledger: [], board: [] },
  userDeny: { roles: [], billing: [], unitPrices: [], ledger: [], board: [] },
};

const FEATURES: { key: FeatureKey; label: string }[] = [
  { key: "roles", label: "👥 権限付与・メンバー管理" },
  { key: "billing", label: "💴 請求・請求書・請求集計" },
  { key: "unitPrices", label: "🏷️ 組織の単価・組織管理" },
  { key: "ledger", label: "📒 預り金・債務台帳" },
  { key: "board", label: "🗂️ 縦札配置盤" },
];

const ROLES: { key: string; label: string }[] = [
  { key: "sub_admin", label: "副管理者" },
  { key: "sales", label: "営業担当" },
  { key: "foreman", label: "職長" },
  { key: "sub_leader", label: "サブリーダー" },
  { key: "worker", label: "作業員" },
];

export function normalizeVisibilityPolicy(raw: any): VisibilityPolicyMatrix {
  if (!raw || typeof raw !== "object") return DEFAULT_VISIBILITY_MATRIX;
  // 旧フォーマット(boolean)からの自動移行
  if (!raw.allowedRoles) {
    return {
      allowedRoles: {
        roles: raw.roles ? ["master_admin"] : DEFAULT_VISIBILITY_MATRIX.allowedRoles.roles,
        billing: raw.billing ? ["master_admin"] : DEFAULT_VISIBILITY_MATRIX.allowedRoles.billing,
        unitPrices: raw.unitPrices ? ["master_admin"] : DEFAULT_VISIBILITY_MATRIX.allowedRoles.unitPrices,
        ledger: raw.ledger ? ["master_admin"] : DEFAULT_VISIBILITY_MATRIX.allowedRoles.ledger,
        board: raw.board ? ["master_admin"] : DEFAULT_VISIBILITY_MATRIX.allowedRoles.board,
      },
      userAllow: { ...DEFAULT_VISIBILITY_MATRIX.userAllow },
      userDeny: { ...DEFAULT_VISIBILITY_MATRIX.userDeny },
    };
  }
  const keys: FeatureKey[] = ["roles", "billing", "unitPrices", "ledger", "board"];
  const next: VisibilityPolicyMatrix = {
    allowedRoles: { ...DEFAULT_VISIBILITY_MATRIX.allowedRoles },
    userAllow: { ...DEFAULT_VISIBILITY_MATRIX.userAllow },
    userDeny: { ...DEFAULT_VISIBILITY_MATRIX.userDeny },
  };
  for (const k of keys) {
    if (Array.isArray(raw.allowedRoles?.[k])) next.allowedRoles[k] = raw.allowedRoles[k];
    if (Array.isArray(raw.userAllow?.[k])) next.userAllow[k] = raw.userAllow[k];
    if (Array.isArray(raw.userDeny?.[k])) next.userDeny[k] = raw.userDeny[k];
  }
  return next;
}

export function canUserAccessFeature(
  policy: VisibilityPolicyMatrix,
  feature: FeatureKey,
  role: string,
  userIdentifiers: string[]
): boolean {
  if (role === "master_admin") return true;
  const ids = userIdentifiers.map((s) => s.trim().toLowerCase()).filter(Boolean);
  const denyList = (policy.userDeny[feature] || []).map((s) => s.trim().toLowerCase());
  if (ids.some((id) => denyList.includes(id))) return false;
  const allowList = (policy.userAllow[feature] || []).map((s) => s.trim().toLowerCase());
  if (ids.some((id) => allowList.includes(id))) return true;
  return (policy.allowedRoles[feature] || []).includes(role);
}

type MemberItem = {
  id?: string;
  name: string;
  loginId?: string | null;
  role?: string | null;
};

type Props = {
  policy: VisibilityPolicyMatrix;
  members: MemberItem[];
  saving: boolean;
  onSave: (next: VisibilityPolicyMatrix) => void;
};

export default function VisibilityMatrixPanel({ policy, members, saving, onSave }: Props) {
  const [selectedFeature, setSelectedFeature] = useState<FeatureKey>("billing");
  const [draggingKey, setDraggingKey] = useState<string | null>(null);

  const toggleRole = (feature: FeatureKey, roleKey: string) => {
    const current = policy.allowedRoles[feature] || [];
    const exists = current.includes(roleKey);
    const updated = exists ? current.filter((r) => r !== roleKey) : [...current, roleKey];
    onSave({
      ...policy,
      allowedRoles: { ...policy.allowedRoles, [feature]: updated },
    });
  };

  const setRoleAllOnlyAdmin = (feature: FeatureKey) => {
    onSave({
      ...policy,
      allowedRoles: { ...policy.allowedRoles, [feature]: ["master_admin"] },
    });
  };

  const memberKey = (m: MemberItem) => (m.loginId || m.name || "").trim();

  const moveMemberToLane = (key: string, lane: "allow" | "default" | "deny") => {
    if (!key) return;
    const allow = (policy.userAllow[selectedFeature] || []).filter((k) => k !== key);
    const deny = (policy.userDeny[selectedFeature] || []).filter((k) => k !== key);
    if (lane === "allow") allow.push(key);
    if (lane === "deny") deny.push(key);
    onSave({
      ...policy,
      userAllow: { ...policy.userAllow, [selectedFeature]: allow },
      userDeny: { ...policy.userDeny, [selectedFeature]: deny },
    });
  };

  const handleDrop = (e: React.DragEvent, lane: "allow" | "default" | "deny") => {
    e.preventDefault();
    const key = e.dataTransfer.getData("text/plain") || draggingKey;
    setDraggingKey(null);
    if (key) moveMemberToLane(key, lane);
  };

  const nonMasterMembers = members.filter((m) => m.role !== "master_admin");
  const allowSet = new Set(policy.userAllow[selectedFeature] || []);
  const denySet = new Set(policy.userDeny[selectedFeature] || []);

  const allowMembers = nonMasterMembers.filter((m) => allowSet.has(memberKey(m)));
  const denyMembers = nonMasterMembers.filter((m) => denySet.has(memberKey(m)));
  const defaultMembers = nonMasterMembers.filter(
    (m) => !allowSet.has(memberKey(m)) && !denySet.has(memberKey(m))
  );

  const renderCard = (m: MemberItem, lane: "allow" | "default" | "deny") => {
    const key = memberKey(m);
    const roleLabel = ROLES.find((r) => r.key === m.role)?.label || m.role || "作業員";
    return (
      <div
        key={key}
        draggable
        onDragStart={(e) => {
          setDraggingKey(key);
          e.dataTransfer.setData("text/plain", key);
        }}
        className="p-2 rounded-lg bg-white border border-slate-300 shadow-xs cursor-grab active:cursor-grabbing flex items-center justify-between gap-2 text-xs"
      >
        <div className="min-w-0">
          <div className="font-bold text-slate-800 truncate">⋮⋮ {m.name}</div>
          <div className="text-[10px] text-slate-500">{roleLabel}</div>
        </div>
        <div className="flex gap-1 shrink-0">
          {lane !== "allow" && (
            <button
              type="button"
              onClick={() => moveMemberToLane(key, "allow")}
              title="個別に許可"
              className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold hover:bg-emerald-200"
            >
              許可
            </button>
          )}
          {lane !== "default" && (
            <button
              type="button"
              onClick={() => moveMemberToLane(key, "default")}
              title="立場ルールに戻す"
              className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold hover:bg-slate-200"
            >
              戻す
            </button>
          )}
          {lane !== "deny" && (
            <button
              type="button"
              onClick={() => moveMemberToLane(key, "deny")}
              title="個別に停止"
              className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold hover:bg-rose-200"
            >
              停止
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="col-span-full p-4 rounded-xl bg-slate-50 border border-slate-300 space-y-4 text-left">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold text-slate-800">
          🔒 表示権限コントロール（立場一括 ＆ 個人ドラッグ＆ドロップ）
        </span>
        {saving && <span className="text-[11px] text-blue-600 font-bold">保存中...</span>}
      </div>

      {/* 1. 立場（ロール）ごとの一括切替 */}
      <div className="space-y-2">
        <div className="text-[11px] font-bold text-slate-700">
          ① 立場（ロール）で一括設定（青＝表示許可 / 白＝非表示）
        </div>
        <div className="space-y-1.5">
          {FEATURES.map((f) => (
            <div
              key={f.key}
              className="p-2 rounded-lg bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2"
            >
              <span className="text-xs font-bold text-slate-800 min-w-[170px]">{f.label}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {ROLES.map((r) => {
                  const active = (policy.allowedRoles[f.key] || []).includes(r.key);
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => toggleRole(f.key, r.key)}
                      className={`px-2 py-1 rounded text-[11px] font-bold border transition ${
                        active
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-500 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setRoleAllOnlyAdmin(f.key)}
                  className="px-2 py-1 rounded text-[10px] font-bold bg-slate-800 text-white hover:bg-slate-700"
                >
                  代表のみ
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. 個人ごとのドラッグ＆ドロップ付与・停止 */}
      <div className="space-y-2 pt-2 border-t border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700">
            ② 個人ごとの細かい付与・停止（カードをドラッグ＆ドロップで移動）
          </span>
          <select
            value={selectedFeature}
            onChange={(e) => setSelectedFeature(e.target.value as FeatureKey)}
            className="text-xs font-bold border border-slate-300 rounded-lg px-2 py-1 bg-white"
          >
            {FEATURES.map((f) => (
              <option key={f.key} value={f.key}>
                対象：{f.label}
              </option>
            ))}
          </select>
        </div>

        {nonMasterMembers.length === 0 ? (
          <p className="text-[11px] text-slate-500 bg-white p-3 rounded-lg border border-dashed border-slate-300">
            登録されているメンバー（代表以外）がまだいません。「メンバー・権限管理」から追加するとここにカードが表示されます。
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {/* 個別に許可 */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, "allow")}
              className="p-2.5 rounded-lg bg-emerald-50/70 border-2 border-dashed border-emerald-300 min-h-[110px] space-y-1.5"
            >
              <div className="text-[11px] font-extrabold text-emerald-800">
                🟢 個別に許可（{allowMembers.length}名）
              </div>
              {allowMembers.map((m) => renderCard(m, "allow"))}
            </div>

            {/* 立場ルールに従う */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, "default")}
              className="p-2.5 rounded-lg bg-slate-100 border-2 border-dashed border-slate-300 min-h-[110px] space-y-1.5"
            >
              <div className="text-[11px] font-extrabold text-slate-700">
                ⚪ 立場ルールに従う（{defaultMembers.length}名）
              </div>
              {defaultMembers.map((m) => renderCard(m, "default"))}
            </div>

            {/* 個別に停止 */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, "deny")}
              className="p-2.5 rounded-lg bg-rose-50/70 border-2 border-dashed border-rose-300 min-h-[110px] space-y-1.5"
            >
              <div className="text-[11px] font-extrabold text-rose-800">
                🔴 個別に停止（{denyMembers.length}名）
              </div>
              {denyMembers.map((m) => renderCard(m, "deny"))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
