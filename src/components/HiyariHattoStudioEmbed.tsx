"use client";

import React, { useEffect, useState } from "react";

export type GenbaAppTab =
  | "kouban"
  | "logmemo"
  | "sticky"
  | "health"
  | "fieldnote"
  | "photo_ledger"
  | "hiyari"
  | "mamezu_new"
  | "mamezu_cad"
  | "mamezu_simple"
  | "drawing_pc";

const APP_TABS: Array<{
  id: GenbaAppTab;
  label: string;
  url: string;
  activeCls: string;
}> = [
  { id: "kouban",       label: "🏗️ 工番・現場統括",       url: "/kouban",                         activeCls: "bg-amber-400 text-slate-950 shadow" },
  { id: "logmemo",      label: "🧠 LogMemo(AIメモ)",      url: "/logmemo",                        activeCls: "bg-cyan-500 text-slate-950 shadow" },
  { id: "sticky",       label: "📌 現場付箋ボード",       url: "/sticky-board",                   activeCls: "bg-yellow-300 text-slate-950 shadow" },
  { id: "health",       label: "🩺 健康確認メモ",         url: "/genba-suite/health.html",        activeCls: "bg-teal-500 text-slate-950 shadow" },
  { id: "fieldnote",    label: "📓 測量・記録野帳",       url: "/genba-suite/fieldnote.html",     activeCls: "bg-emerald-600 text-white shadow" },
  { id: "photo_ledger", label: "📷 工事写真台帳",         url: "/genba-suite/photo_ledger.html",  activeCls: "bg-orange-500 text-white shadow" },
  { id: "hiyari",       label: "⚠️ ヒヤリ・ハット",       url: "/hiyari-app/index.html",          activeCls: "bg-rose-600 text-white shadow" },
  { id: "mamezu_new",   label: "📐 豆図Pro(新1000印)",    url: "/hiyari-app/mamezu_studio.html",  activeCls: "bg-indigo-600 text-white shadow" },
  { id: "mamezu_cad",   label: "📏 豆図Pro(旧寸法CAD)",   url: "/genba-suite/mamezu_cad.html",    activeCls: "bg-sky-600 text-white shadow" },
  { id: "mamezu_simple", label: "📱 豆図シンプル",         url: "/genba-suite/mamezu_simple.html", activeCls: "bg-cyan-600 text-white shadow" },
  { id: "drawing_pc",   label: "🖼️ 図面ピン編集(PC)",     url: "/genba-suite/drawing_pc.html",    activeCls: "bg-purple-600 text-white shadow" },
];

export default function HiyariHattoStudioEmbed({
  initialApp = "kouban",
}: {
  initialApp?: GenbaAppTab;
}) {
  const [activeApp, setActiveApp] = useState<GenbaAppTab>(initialApp);
  const [fullView, setFullView] = useState<boolean>(false);
  const [extraQuery, setExtraQuery] = useState<string>("");
  const [scopeBadge, setScopeBadge] = useState<string>("");

  useEffect(() => {
    if (initialApp) setActiveApp(initialApp);
    try {
      const sp = new URLSearchParams(window.location.search);
      sp.delete("app");
      const q = sp.toString();
      setExtraQuery(q ? `?${q}` : "");
    } catch {}
    fetch("/api/genba-suite?kind=kouban", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((res) => {
        if (!res?.scope?.scopeKey) return;
        const prevScope = localStorage.getItem("ky_active_scope_key");
        if (prevScope && prevScope !== res.scope.scopeKey) {
          for (const k of [
            "genba_kouban_sites_v1",
            "sticky_board_data_v1",
            "sticky_board_cfg_v1",
            "health_check_members",
            "health_check_state",
            "genba_shared_mamezu_bridge_v1",
          ]) {
            localStorage.removeItem(k);
          }
        }
        localStorage.setItem("ky_active_scope_key", res.scope.scopeKey);
        setScopeBadge(
          res.scope.accountType === "organization"
            ? `🏢 ${res.scope.organizationName}`
            : `👤 ${res.scope.userName}`
        );
      })
      .catch(() => {});
  }, [initialApp]);

  const currentTab = APP_TABS.find((t) => t.id === activeApp) || APP_TABS[0];
  const iframeSrc = currentTab.url + extraQuery;

  return (
    <div
      className={
        fullView
          ? "fixed inset-0 z-50 bg-slate-950 flex flex-col"
          : "bg-slate-900 rounded-xl border border-slate-700 shadow-lg overflow-hidden flex flex-col"
      }
    >
      <div className="bg-slate-950 text-white px-3 py-2 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1">
          {APP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveApp(t.id)}
              className={`px-2.5 py-1.5 rounded-md font-extrabold transition cursor-pointer ${
                activeApp === t.id ? t.activeCls : "bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          {scopeBadge && (
            <span className="bg-emerald-900/80 border border-emerald-500/60 text-emerald-200 font-extrabold px-2 py-1 rounded whitespace-nowrap">
              {scopeBadge}
            </span>
          )}
          <a
            href={iframeSrc}
            target="_blank"
            rel="noreferrer"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-2.5 py-1 rounded border border-slate-600 whitespace-nowrap"
          >
            ↗ 別タブ単体起動
          </a>
          <button
            type="button"
            onClick={() => setFullView((v) => !v)}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-3 py-1 rounded whitespace-nowrap cursor-pointer"
          >
            {fullView ? "✕ 全画面を閉じる" : "⛶ 画面いっぱいに拡大"}
          </button>
        </div>
      </div>

      <iframe
        key={iframeSrc}
        src={iframeSrc}
        title={currentTab.label}
        className={`w-full border-0 bg-slate-200 ${
          fullView ? "flex-1" : "h-[86vh] min-h-[760px]"
        }`}
      />
    </div>
  );
}
