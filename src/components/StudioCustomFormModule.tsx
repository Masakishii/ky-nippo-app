"use client";

import React, { useEffect, useMemo, useState } from "react";

export type FormFieldType =
  | "text"
  | "textarea"
  | "number"
  | "date"
  | "select"
  | "checkbox_group"
  | "single_check";

export type DynamicOptionSource =
  | "manual"
  | "customers"
  | "sites"
  | "branches"
  | "members";

export interface StudioFormField {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  optionSource: DynamicOptionSource;
  optionsText: string; // カンマ区切り選択肢（manual時）
  widthCols: 1 | 2; // 1=半幅, 2=全幅
}

export interface StudioFormTemplate {
  id: string;
  title: string;
  description: string;
  printAttachMode: "standalone" | "append_to_report";
  fields: StudioFormField[];
}

export interface StudioFormSubmission {
  id: string;
  formId: string;
  formTitle: string;
  submittedAt: string;
  submittedBy: string;
  values: Record<string, any>;
  fieldsSnapshot: StudioFormField[];
}

const BUILTIN_TEMPLATES: StudioFormTemplate[] = [
  {
    id: "tpl_safety_patrol",
    title: "現場安全・品質パトロール点検票",
    description: "現場巡視時の安全確認チェック・是正指示・点検日を記録して帳票出力します。",
    printAttachMode: "standalone",
    fields: [
      {
        id: "f_patrol_date",
        label: "点検実施日",
        type: "date",
        required: true,
        optionSource: "manual",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_branch",
        label: "管轄支店・営業所",
        type: "select",
        required: false,
        optionSource: "branches",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_site",
        label: "対象現場名",
        type: "select",
        required: true,
        optionSource: "sites",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_inspector",
        label: "点検実施者",
        type: "select",
        required: true,
        optionSource: "members",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_safety_checks",
        label: "安全衛生チェック項目（該当すべてチェック）",
        type: "checkbox_group",
        required: false,
        optionSource: "manual",
        optionsText:
          "保護具・フルハーネス着用良,KY活動記録・周知完了,重機作業半径内立入禁止措置,足場・開口部手すり養生良,整理整頓・通路確保,火気・消火器配置確認",
        widthCols: 2,
      },
      {
        id: "f_eval",
        label: "総合判定ランク",
        type: "select",
        required: true,
        optionSource: "manual",
        optionsText: "A（良好・是正なし）,B（軽微な指摘・その場是正済）,C（要改善・再点検必要）",
        widthCols: 1,
      },
      {
        id: "f_final_ok",
        label: "元請・現場責任者への報告完了確認",
        type: "single_check",
        required: false,
        placeholder: "現場責任者へ口頭および書面にて報告済み",
        optionSource: "manual",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_comment",
        label: "所見・是正指示事項・特記メモ",
        type: "textarea",
        required: false,
        placeholder: "気づいた点や是正内容を入力してください",
        optionSource: "manual",
        optionsText: "",
        widthCols: 2,
      },
    ],
  },
  {
    id: "tpl_completion_check",
    title: "作業完了・現場引渡確認フォーム",
    description: "作業完了時の清掃・残材確認・顧客立会い結果を記録し、検収書にも付帯印字できます。",
    printAttachMode: "append_to_report",
    fields: [
      {
        id: "f_comp_date",
        label: "完了確認日",
        type: "date",
        required: true,
        optionSource: "manual",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_customer",
        label: "元請・取引先名",
        type: "select",
        required: false,
        optionSource: "customers",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_check_items",
        label: "完了・引渡チェックリスト",
        type: "checkbox_group",
        required: false,
        optionSource: "manual",
        optionsText:
          "施工箇所の仕上がり確認済,養生撤去・周辺清掃完了,産廃・残材の持ち帰り完了,貸与鍵・入館証の返却完了,写真撮影・黒板記録完了",
        widthCols: 2,
      },
      {
        id: "f_witness",
        label: "元請立会ご担当者名",
        type: "text",
        required: false,
        placeholder: "例: 〇〇建設 佐藤所長",
        optionSource: "manual",
        optionsText: "",
        widthCols: 1,
      },
      {
        id: "f_note",
        label: "引継・連絡事項",
        type: "textarea",
        required: false,
        placeholder: "次工程への申し送り事項など",
        optionSource: "manual",
        optionsText: "",
        widthCols: 2,
      },
    ],
  },
];

export default function StudioCustomFormModule({
  records = [],
  branches = [],
  orgName,
  postalCode,
  address,
  logoDataUrl,
  sealDataUrl,
  onActiveSubmissionChange,
}: {
  records?: any[];
  branches?: any[];
  orgName?: string;
  postalCode?: string;
  address?: string;
  logoDataUrl?: string;
  sealDataUrl?: string;
  onActiveSubmissionChange?: (
    sub: StudioFormSubmission | null,
    attachMode: "standalone" | "append_to_report"
  ) => void;
}) {
  const [subTab, setSubTab] = useState<"entry" | "builder" | "submissions">("entry");
  const [templates, setTemplates] = useState<StudioFormTemplate[]>(BUILTIN_TEMPLATES);
  const [selectedFormId, setSelectedFormId] = useState<string>(BUILTIN_TEMPLATES[0].id);
  const [submissions, setSubmissions] = useState<StudioFormSubmission[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [msg, setMsg] = useState<string>("");

  // フォーム入力値ステート
  const [formValues, setFormValues] = useState<Record<string, any>>(() => ({
    f_patrol_date: new Date().toISOString().slice(0, 10),
  }));
  const [submitterName, setSubmitterName] = useState<string>("");
  const [saving, setSaving] = useState<boolean>(false);

  // 新規フィールド追加用ステート
  const [newFieldLabel, setNewFieldLabel] = useState<string>("");
  const [newFieldType, setNewFieldType] = useState<FormFieldType>("text");
  const [newFieldSource, setNewFieldSource] = useState<DynamicOptionSource>("manual");
  const [newFieldOptions, setNewFieldOptions] = useState<string>("選択肢A,選択肢B,選択肢C");
  const [newFieldRequired, setNewFieldRequired] = useState<boolean>(false);
  const [newFieldWidth, setNewFieldWidth] = useState<1 | 2>(1);

  // DBから保存済みフォーム定義・送信履歴・メンバー一覧を取得
  useEffect(() => {
    (async () => {
      try {
        const [setRes, orgRes, meRes] = await Promise.all([
          fetch("/api/admin-settings", { cache: "no-store" }),
          fetch("/api/org", { cache: "no-store" }),
          fetch("/api/me", { cache: "no-store" }),
        ]);

        if (meRes.ok) {
          const meData = await meRes.json();
          const u = meData?.user || meData;
          if (u?.name) setSubmitterName(u.name);
        }

        if (orgRes.ok) {
          const oData = await orgRes.json();
          const orgId = oData?.organization?.id || oData?.id || "";
          if (orgId) {
            const mRes = await fetch(`/api/org/members?organizationId=${encodeURIComponent(orgId)}`, {
              cache: "no-store",
            });
            if (mRes.ok) {
              const mList = await mRes.json();
              if (Array.isArray(mList)) {
                setMembers(mList.filter((m: any) => m.status !== "retired" && m.isActive !== false));
              }
            }
          }
        }

        if (setRes.ok) {
          const data = await setRes.json();
          const savedForms =
            data?.settings?.ky_nippo_studio_forms_v1 || data?.ky_nippo_studio_forms_v1;
          if (Array.isArray(savedForms) && savedForms.length > 0) {
            setTemplates(savedForms);
            setSelectedFormId(savedForms[0].id);
          }
          const savedSubs =
            data?.settings?.ky_nippo_studio_form_submissions_v1 ||
            data?.ky_nippo_studio_form_submissions_v1;
          if (Array.isArray(savedSubs)) {
            setSubmissions(savedSubs);
          }
        }
      } catch {}
    })();
  }, []);

  const activeForm = useMemo(
    () => templates.find((t) => t.id === selectedFormId) || templates[0],
    [templates, selectedFormId]
  );

  // マスタ連動の選択肢リスト生成
  const dynamicLists = useMemo(() => {
    const custSet = new Set<string>();
    const siteSet = new Set<string>();
    for (const r of Array.isArray(records) ? records : []) {
      if (r?.customerName) custSet.add(String(r.customerName).trim());
      if (r?.siteName) siteSet.add(String(r.siteName).trim());
    }
    return {
      customers: Array.from(custSet).filter(Boolean).sort(),
      sites: Array.from(siteSet).filter(Boolean).sort(),
      branches: (Array.isArray(branches) ? branches : []).map((b: any) => String(b.name || "")).filter(Boolean),
      members: members.map((m: any) => String(m.name || "")).filter(Boolean),
    };
  }, [records, branches, members]);

  const resolveFieldOptions = (field: StudioFormField): string[] => {
    if (field.optionSource === "customers") return dynamicLists.customers;
    if (field.optionSource === "sites") return dynamicLists.sites;
    if (field.optionSource === "branches") return dynamicLists.branches;
    if (field.optionSource === "members") return dynamicLists.members;
    return String(field.optionsText || "")
      .split(/[,\n、]/)
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const persistTemplates = async (next: StudioFormTemplate[]) => {
    setTemplates(next);
    await fetch("/api/admin-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entries: { ky_nippo_studio_forms_v1: next },
      }),
    });
  };

  const persistSubmissions = async (next: StudioFormSubmission[]) => {
    setSubmissions(next);
    await fetch("/api/admin-settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        entries: { ky_nippo_studio_form_submissions_v1: next },
      }),
    });
  };

  // ライブプレビュー用の現在入力スナップショットを親へ通知
  useEffect(() => {
    if (!activeForm || !onActiveSubmissionChange) return;
    const liveSub: StudioFormSubmission = {
      id: "live_preview",
      formId: activeForm.id,
      formTitle: activeForm.title,
      submittedAt: new Date().toLocaleString("ja-JP"),
      submittedBy: submitterName || "担当者",
      values: formValues,
      fieldsSnapshot: activeForm.fields,
    };
    onActiveSubmissionChange(liveSub, activeForm.printAttachMode);
  }, [activeForm, formValues, submitterName]);

  // フォーム送信・DB保存処理
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeForm) return;

    // 必須チェック
    for (const f of activeForm.fields) {
      if (f.required) {
        const val = formValues[f.id];
        const isEmpty =
          val === undefined ||
          val === null ||
          val === "" ||
          (Array.isArray(val) && val.length === 0);
        if (isEmpty) {
          setMsg(`⚠️ 必須項目「${f.label}」を入力または選択してください`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const entry: StudioFormSubmission = {
        id: "fsub_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        formId: activeForm.id,
        formTitle: activeForm.title,
        submittedAt: new Date().toLocaleString("ja-JP"),
        submittedBy: submitterName.trim() || "担当者",
        values: { ...formValues },
        fieldsSnapshot: activeForm.fields,
      };
      const next = [entry, ...submissions].slice(0, 300);
      await persistSubmissions(next);
      onActiveSubmissionChange?.(entry, activeForm.printAttachMode);
      setMsg(`✓ 「${activeForm.title}」の入力データを送信・保存しました（帳票プレビューにも反映済）`);
    } finally {
      setSaving(false);
    }
  };

  // 新規フォームテンプレート作成
  const handleCreateNewTemplate = async () => {
    const name = window.prompt("新しいカスタムフォームの帳票名を入力してください", "新規チェック・報告フォーム");
    if (!name || !name.trim()) return;
    const created: StudioFormTemplate = {
      id: "tpl_" + Date.now(),
      title: name.trim(),
      description: "独自の入力項目・チェックリスト・日付選択を持つ帳票フォームです。",
      printAttachMode: "standalone",
      fields: [
        {
          id: "f_date_" + Date.now(),
          label: "実施・記録日",
          type: "date",
          required: true,
          optionSource: "manual",
          optionsText: "",
          widthCols: 1,
        },
      ],
    };
    const next = [...templates, created];
    await persistTemplates(next);
    setSelectedFormId(created.id);
    setFormValues({});
    setSubTab("builder");
    setMsg(`新規フォーム「${created.title}」を作成しました。項目を追加してください。`);
  };

  // フィールド追加
  const handleAddField = async () => {
    if (!activeForm || !newFieldLabel.trim()) {
      setMsg("⚠️ 追加する項目名（ラベル）を入力してください");
      return;
    }
    const field: StudioFormField = {
      id: "fld_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5),
      label: newFieldLabel.trim(),
      type: newFieldType,
      required: newFieldRequired,
      optionSource:
        newFieldType === "select" || newFieldType === "checkbox_group"
          ? newFieldSource
          : "manual",
      optionsText: newFieldOptions,
      widthCols: newFieldWidth,
    };
    const next = templates.map((t) =>
      t.id === activeForm.id ? { ...t, fields: [...t.fields, field] } : t
    );
    await persistTemplates(next);
    setNewFieldLabel("");
    setMsg(`項目「${field.label}」をフォームに追加しました`);
  };

  const handleMoveField = async (idx: number, dir: -1 | 1) => {
    if (!activeForm) return;
    const arr = [...activeForm.fields];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    const tmp = arr[idx];
    arr[idx] = arr[target];
    arr[target] = tmp;
    const next = templates.map((t) => (t.id === activeForm.id ? { ...t, fields: arr } : t));
    await persistTemplates(next);
  };

  const handleRemoveField = async (fieldId: string) => {
    if (!activeForm) return;
    const next = templates.map((t) =>
      t.id === activeForm.id
        ? { ...t, fields: t.fields.filter((f) => f.id !== fieldId) }
        : t
    );
    await persistTemplates(next);
  };

  // 送信履歴のCSV出力
  const handleExportSubmissionsCsv = () => {
    const targetSubs = submissions.filter((s) => s.formId === activeForm?.id);
    if (!activeForm || targetSubs.length === 0) {
      setMsg("このフォームの送信データがまだありません");
      return;
    }
    const headers = ["送信日時", "送信者", ...activeForm.fields.map((f) => f.label)];
    const rows = targetSubs.map((sub) => [
      sub.submittedAt,
      sub.submittedBy,
      ...activeForm.fields.map((f) => {
        const v = sub.values?.[f.id];
        if (Array.isArray(v)) return v.join(" / ");
        if (typeof v === "boolean") return v ? "✓ 確認済" : "未";
        return String(v ?? "");
      }),
    ]);
    const esc = (s: string) => `"${String(s ?? "").replace(/"/g, '""')}"`;
    const csv = "\uFEFF" + [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeForm.title}_送信データ一覧.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleCheckboxGroupValue = (fieldId: string, optionVal: string) => {
    const current: string[] = Array.isArray(formValues[fieldId]) ? formValues[fieldId] : [];
    const exists = current.includes(optionVal);
    const next = exists ? current.filter((x) => x !== optionVal) : [...current, optionVal];
    setFormValues((prev) => ({ ...prev, [fieldId]: next }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* =====================================================
       * 左ペイン：フォーム選択・入力送信・項目ビルダー・送信履歴
       * ===================================================== */}
      <div className="print:hidden lg:col-span-5 bg-slate-900 text-white rounded-xl p-4 shadow-md border border-slate-700 space-y-4">
        {/* フォーム切替 ＆ 新規作成バー */}
        <div className="bg-slate-800 p-3 rounded-lg space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-extrabold text-amber-300">使用するカスタムフォーム:</span>
            <button
              type="button"
              onClick={() => void handleCreateNewTemplate()}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-2.5 py-1 rounded"
            >
              ＋ 新規フォーム作成
            </button>
          </div>
          <select
            value={activeForm?.id || ""}
            onChange={(e) => {
              setSelectedFormId(e.target.value);
              setFormValues({});
            }}
            className="w-full bg-slate-950 border border-slate-600 rounded px-2.5 py-1.5 font-bold text-white"
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                📋 {t.title}
              </option>
            ))}
          </select>

          {activeForm && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-300">帳票への印字方式:</span>
              <select
                value={activeForm.printAttachMode}
                onChange={(e) => {
                  const mode = e.target.value as "standalone" | "append_to_report";
                  const next = templates.map((t) =>
                    t.id === activeForm.id ? { ...t, printAttachMode: mode } : t
                  );
                  void persistTemplates(next);
                }}
                className="bg-slate-950 border border-indigo-400/50 rounded px-2 py-1 text-[11px] font-bold text-amber-200"
              >
                <option value="standalone">単体のA4フォーム帳票として印刷</option>
                <option value="append_to_report">請求・検収明細書の末尾にも合体印字する</option>
              </select>
            </div>
          )}
        </div>

        {/* サブタブ（入力・送信 / フォーム項目設計 / 送信データ一覧） */}
        <div className="grid grid-cols-3 gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSubTab("entry")}
            className={`py-2 px-2 rounded-lg font-extrabold ${
              subTab === "entry" ? "bg-emerald-500 text-slate-950 shadow" : "bg-slate-800 text-slate-300"
            }`}
          >
            ✍️ フォーム入力・送信
          </button>
          <button
            type="button"
            onClick={() => setSubTab("builder")}
            className={`py-2 px-2 rounded-lg font-extrabold ${
              subTab === "builder" ? "bg-indigo-500 text-white shadow" : "bg-slate-800 text-slate-300"
            }`}
          >
            🛠️ 項目の追加・編集
          </button>
          <button
            type="button"
            onClick={() => setSubTab("submissions")}
            className={`py-2 px-2 rounded-lg font-extrabold ${
              subTab === "submissions" ? "bg-amber-400 text-slate-950 shadow" : "bg-slate-800 text-slate-300"
            }`}
          >
            🗂️ 送信履歴 ({submissions.length})
          </button>
        </div>

        {msg && (
          <div className="bg-indigo-950 border border-indigo-500 text-amber-200 text-xs font-bold px-3 py-2 rounded flex justify-between items-center">
            <span>{msg}</span>
            <button type="button" onClick={() => setMsg("")} className="text-slate-400 ml-2">
              ×
            </button>
          </div>
        )}

        {/* -----------------------------------------------------
         * タブ1：フォーム入力 ＆ 送信実行
         * ----------------------------------------------------- */}
        {subTab === "entry" && activeForm && (
          <form onSubmit={handleSubmitForm} className="space-y-3 text-xs">
            <div className="bg-slate-800/80 p-3 rounded-lg space-y-3">
              <div className="border-b border-slate-700 pb-2">
                <div className="font-extrabold text-sm text-white">{activeForm.title}</div>
                <div className="text-[11px] text-slate-300">{activeForm.description}</div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">記入・送信者名</label>
                <input
                  type="text"
                  value={submitterName}
                  onChange={(e) => setSubmitterName(e.target.value)}
                  placeholder="氏名を入力"
                  className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
                />
              </div>

              {activeForm.fields.map((field) => {
                const opts = resolveFieldOptions(field);
                const val = formValues[field.id];

                return (
                  <div key={field.id} className="space-y-1">
                    <label className="block font-bold text-indigo-200">
                      {field.label}
                      {field.required && (
                        <span className="ml-1 text-[10px] bg-rose-600 text-white px-1.5 py-0.5 rounded">
                          必須
                        </span>
                      )}
                    </label>

                    {field.type === "text" && (
                      <input
                        type="text"
                        value={val || ""}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        placeholder={field.placeholder || `${field.label}を入力`}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
                      />
                    )}

                    {field.type === "number" && (
                      <input
                        type="number"
                        value={val ?? ""}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        placeholder={field.placeholder || "0"}
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono text-right"
                      />
                    )}

                    {field.type === "date" && (
                      <input
                        type="date"
                        value={val || ""}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white font-mono"
                      />
                    )}

                    {field.type === "textarea" && (
                      <textarea
                        rows={3}
                        value={val || ""}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        placeholder={field.placeholder || "テキストを入力..."}
                        className="w-full bg-slate-950 border border-slate-700 rounded p-2 text-white"
                      />
                    )}

                    {field.type === "select" && (
                      <select
                        value={val || ""}
                        onChange={(e) =>
                          setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 text-white"
                      >
                        <option value="">-- リストから選択してください --</option>
                        {opts.map((o) => (
                          <option key={o} value={o}>
                            {o}
                          </option>
                        ))}
                      </select>
                    )}

                    {field.type === "checkbox_group" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-950 border border-slate-700 rounded p-2.5">
                        {opts.length === 0 ? (
                          <span className="text-slate-500">選択肢が未登録です</span>
                        ) : (
                          opts.map((o) => {
                            const checked = Array.isArray(val) && val.includes(o);
                            return (
                              <label
                                key={o}
                                className={`flex items-center gap-2 p-1.5 rounded cursor-pointer border ${
                                  checked
                                    ? "bg-emerald-950/80 border-emerald-500 text-emerald-200 font-bold"
                                    : "border-slate-800 text-slate-300 hover:bg-slate-900"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleCheckboxGroupValue(field.id, o)}
                                />
                                <span>{o}</span>
                              </label>
                            );
                          })
                        )}
                      </div>
                    )}

                    {field.type === "single_check" && (
                      <label className="flex items-center gap-2 bg-slate-950 border border-slate-700 rounded p-2.5 cursor-pointer font-bold text-amber-200">
                        <input
                          type="checkbox"
                          checked={Boolean(val)}
                          onChange={(e) =>
                            setFormValues((prev) => ({ ...prev, [field.id]: e.target.checked }))
                          }
                        />
                        <span>{field.placeholder || "確認しました（チェック）"}</span>
                      </label>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold py-2.5 px-4 rounded-lg shadow text-sm"
              >
                {saving ? "送信・保存中..." : "📨 フォーム内容を送信・保存する"}
              </button>
              <button
                type="button"
                onClick={() => setFormValues({})}
                className="bg-slate-700 hover:bg-slate-600 text-white font-bold py-2.5 px-3 rounded-lg"
              >
                クリア
              </button>
            </div>
          </form>
        )}

        {/* -----------------------------------------------------
         * タブ2：フォーム項目ビルダー（部品追加・並び替え・削除）
         * ----------------------------------------------------- */}
        {subTab === "builder" && activeForm && (
          <div className="space-y-3 text-xs">
            <div className="bg-slate-800 p-3 rounded-lg space-y-2">
              <div className="font-bold text-indigo-300">フォームタイトル・説明文</div>
              <input
                type="text"
                value={activeForm.title}
                onChange={(e) => {
                  const next = templates.map((t) =>
                    t.id === activeForm.id ? { ...t, title: e.target.value } : t
                  );
                  void persistTemplates(next);
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5 font-bold"
              />
              <input
                type="text"
                value={activeForm.description}
                onChange={(e) => {
                  const next = templates.map((t) =>
                    t.id === activeForm.id ? { ...t, description: e.target.value } : t
                  );
                  void persistTemplates(next);
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1"
              />
            </div>

            {/* 新規フィールド追加ボックス */}
            <div className="bg-indigo-950/70 border border-indigo-500/40 p-3 rounded-lg space-y-2">
              <div className="font-extrabold text-amber-300">＋ 新しい入力項目（部品）を追加</div>
              <input
                type="text"
                value={newFieldLabel}
                onChange={(e) => setNewFieldLabel(e.target.value)}
                placeholder="項目名（例: 点検日 / 使用車両 / 確認チェック項目）"
                className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as FormFieldType)}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5 font-bold"
                >
                  <option value="text">テキスト入力（1行）</option>
                  <option value="textarea">複数行テキスト（備考・所見）</option>
                  <option value="date">📅 日付選択カレンダー</option>
                  <option value="select">▼ リストから選択（プルダウン）</option>
                  <option value="checkbox_group">☑️ 複数チェックボックス群</option>
                  <option value="single_check">✓ 単一確認チェック（レ点）</option>
                  <option value="number">🔢 数値入力</option>
                </select>

                <select
                  value={newFieldWidth}
                  onChange={(e) => setNewFieldWidth(Number(e.target.value) as 1 | 2)}
                  className="bg-slate-950 border border-slate-700 rounded px-2 py-1.5"
                >
                  <option value={1}>帳票幅: 半幅（2列並び）</option>
                  <option value={2}>帳票幅: 横いっぱい（全幅）</option>
                </select>
              </div>

              {(newFieldType === "select" || newFieldType === "checkbox_group") && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] text-indigo-200 font-bold">選択肢のデータ元:</div>
                  <select
                    value={newFieldSource}
                    onChange={(e) => setNewFieldSource(e.target.value as DynamicOptionSource)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1.5"
                  >
                    <option value="manual">自由入力（カンマ区切りで指定）</option>
                    <option value="members">👥 登録社員・メンバー一覧から自動取得</option>
                    <option value="branches">🏢 支店・営業所一覧から自動取得</option>
                    <option value="customers">🤝 取引先（顧客）一覧から自動取得</option>
                    <option value="sites">🚧 現場名一覧から自動取得</option>
                  </select>
                  {newFieldSource === "manual" && (
                    <input
                      type="text"
                      value={newFieldOptions}
                      onChange={(e) => setNewFieldOptions(e.target.value)}
                      placeholder="カンマ区切り（例: 異常なし,要経過観察,要修理）"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2.5 py-1.5"
                    />
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newFieldRequired}
                    onChange={(e) => setNewFieldRequired(e.target.checked)}
                  />
                  <span>必須入力にする</span>
                </label>
                <button
                  type="button"
                  onClick={() => void handleAddField()}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-4 py-1.5 rounded shadow"
                >
                  ＋ この項目を追加
                </button>
              </div>
            </div>

            {/* 登録済みフィールドの並び替え・削除 */}
            <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
              {activeForm.fields.map((f, idx) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 bg-slate-800 border border-slate-700 rounded px-2.5 py-1.5"
                >
                  <div className="truncate">
                    <span className="font-bold text-white">{f.label}</span>
                    <span className="ml-2 text-[10px] bg-slate-700 text-slate-300 px-1.5 py-0.5 rounded">
                      {f.type}
                      {f.optionSource !== "manual" ? ` (${f.optionSource})` : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleMoveField(idx, -1)}
                      className="bg-slate-700 hover:bg-slate-600 px-1.5 py-0.5 rounded"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMoveField(idx, 1)}
                      className="bg-slate-700 hover:bg-slate-600 px-1.5 py-0.5 rounded"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemoveField(f.id)}
                      className="bg-rose-700 hover:bg-rose-600 text-white px-2 py-0.5 rounded font-bold"
                    >
                      削除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* -----------------------------------------------------
         * タブ3：送信データ一覧（再読込・CSV出力・削除）
         * ----------------------------------------------------- */}
        {subTab === "submissions" && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-300">送信済みデータ一覧</span>
              <button
                type="button"
                onClick={handleExportSubmissionsCsv}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1 rounded"
              >
                Excel用 CSV出力
              </button>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {submissions.length === 0 ? (
                <div className="text-center py-8 text-slate-400 bg-slate-800/50 rounded-lg">
                  まだ送信されたフォームデータはありません。
                </div>
              ) : (
                submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="bg-slate-800 border border-slate-700 rounded-lg p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-amber-300">{sub.formTitle}</span>
                      <span className="text-[11px] font-mono text-slate-400">{sub.submittedAt}</span>
                    </div>
                    <div className="text-[11px] text-slate-300">記入者: {sub.submittedBy}</div>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedFormId(sub.formId);
                          setFormValues(sub.values || {});
                          setSubmitterName(sub.submittedBy || "");
                          onActiveSubmissionChange?.(sub, activeForm?.printAttachMode || "standalone");
                          setSubTab("entry");
                          setMsg("送信済みデータをフォームと右の帳票プレビューに読み込みました");
                        }}
                        className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-2.5 py-1 rounded"
                      >
                        プレビュー / 再編集
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = submissions.filter((x) => x.id !== sub.id);
                          void persistSubmissions(next);
                        }}
                        className="bg-rose-700 hover:bg-rose-600 text-white font-bold px-2 py-1 rounded"
                      >
                        削除
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* =====================================================
       * 右ペイン：カスタムフォーム専用 A4リアルタイム帳票プレビュー
       * ===================================================== */}
      <div className="lg:col-span-7">
        {activeForm && (
          <div className="bg-white text-slate-900 rounded-xl shadow-md border border-slate-300 p-6 sm:p-10 max-w-[920px] mx-auto space-y-5">
            {/* ヘッダー */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-indigo-950 pb-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono text-slate-500">
                  CUSTOM FORM DOCUMENT / 提出日: {new Date().toLocaleDateString("ja-JP")}
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-wide">
                  {activeForm.title}
                </h1>
                {activeForm.description && (
                  <p className="text-xs text-slate-600">{activeForm.description}</p>
                )}
              </div>

              <div className="relative flex items-start gap-3 text-right pr-4 text-xs">
                {logoDataUrl && (
                  <img src={logoDataUrl} alt="Logo" className="h-10 w-auto object-contain" />
                )}
                <div className="space-y-0.5">
                  <div className="text-sm font-extrabold">{orgName || "自社名"}</div>
                  {postalCode && <div>〒{postalCode}</div>}
                  {address && <div>{address}</div>}
                  <div className="font-bold text-indigo-950 pt-0.5">
                    記入担当: {submitterName || "________________"}
                  </div>
                  {sealDataUrl && (
                    <img
                      src={sealDataUrl}
                      alt="角印"
                      className="w-14 h-14 object-contain opacity-85 absolute -right-1 -top-1 pointer-events-none"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* フォーム回答テーブル（チェックボックス視覚表現つき） */}
            <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-l border-slate-400 text-xs">
              {activeForm.fields.map((f) => {
                const val = formValues[f.id];
                const opts = resolveFieldOptions(f);

                return (
                  <div
                    key={f.id}
                    className={`${
                      f.widthCols === 2 ? "sm:col-span-2" : "sm:col-span-1"
                    } border-r border-b border-slate-400 flex flex-col`}
                  >
                    <div className="bg-slate-100 border-b border-slate-300 px-3 py-1.5 font-extrabold text-slate-800">
                      {f.label}
                    </div>
                    <div className="px-3 py-2.5 flex-1 whitespace-pre-wrap leading-relaxed min-h-[38px]">
                      {f.type === "checkbox_group" ? (
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                          {opts.map((o) => {
                            const checked = Array.isArray(val) && val.includes(o);
                            return (
                              <span
                                key={o}
                                className={`inline-flex items-center gap-1 ${
                                  checked ? "font-extrabold text-slate-950" : "text-slate-500"
                                }`}
                              >
                                <span className="font-mono text-sm">
                                  {checked ? "☑" : "☐"}
                                </span>
                                <span>{o}</span>
                              </span>
                            );
                          })}
                        </div>
                      ) : f.type === "single_check" ? (
                        <span className="inline-flex items-center gap-1.5 font-bold">
                          <span className="font-mono text-sm">{val ? "☑" : "☐"}</span>
                          <span>{f.placeholder || "確認済"}</span>
                        </span>
                      ) : (
                        <span className="font-medium text-slate-900">
                          {val !== undefined && val !== "" ? String(val) : " "}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 下部 3連ハンコ枠 ＆ 印刷ボタン */}
            <div className="pt-4 flex flex-wrap items-end justify-between gap-4">
              <div className="print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs px-4 py-2 rounded-lg shadow"
                >
                  🖨️ このフォーム帳票をA4印刷 / PDF保存
                </button>
              </div>
              <div className="flex items-center ml-auto">
                {["承認", "確認", "担当"].map((lb, idx) => (
                  <div
                    key={lb}
                    className={`w-16 h-20 border border-slate-500 ${
                      idx > 0 ? "-ml-px" : ""
                    } flex flex-col`}
                  >
                    <div className="text-[10px] text-center border-b border-slate-400 py-0.5 bg-slate-50 font-bold">
                      {lb}
                    </div>
                    <div className="flex-1" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
