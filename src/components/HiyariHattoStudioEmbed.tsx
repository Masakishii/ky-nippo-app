"use client";

import React, { useState } from "react";

export default function HiyariHattoStudioEmbed() {
  const [subMode, setSubMode] = useState<"hiyari" | "mamezu_pro">("hiyari");
  const [fullView, setFullView] = useState<boolean>(false);

  const srcUrl =
    subMode === "hiyari"
      ? "/hiyari-app/index.html"
      : "/hiyari-app/mamezu_studio.html";

  return (
    <div
      className={
        fullView
          ? "fixed inset-0 z-50 bg-slate-950 flex flex-col"
          : "bg-slate-900 rounded-xl border border-slate-700 shadow-lg overflow-hidden flex flex-col"
      }
    >
      <div className="bg-slate-950 text-white px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-amber-400 text-slate-950 font-extrabold px-2 py-0.5 rounded">
            HIYARI & CAD PRO
          </span>
          <div className="flex items-center bg-slate-800 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setSubMode("hiyari")}
              className={`px-3 py-1 rounded-md font-bold transition ${
                subMode === "hiyari" ? "bg-rose-600 text-white" : "text-slate-300 hover:text-white"
              }`}
            >
              ⚠️ ヒヤリ・ハット報告書（A4帳票・スマホ入力・DB提出）
            </button>
            <button
              type="button"
              onClick={() => setSubMode("mamezu_pro")}
              className={`px-3 py-1 rounded-md font-bold transition ${
                subMode === "mamezu_pro"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              📐 豆図スタジオ Pro 単体起動（1000種スタンプ・略図160種）
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={srcUrl}
            target="_blank"
            rel="noreferrer"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold px-2.5 py-1 rounded border border-slate-600"
          >
            ↗ 別タブ全画面で開く
          </a>
          <button
            type="button"
            onClick={() => setFullView((v) => !v)}
            className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-3 py-1 rounded"
          >
            {fullView ? "✕ 全画面を閉じる" : "⛶ 画面いっぱいに拡大"}
          </button>
        </div>
      </div>

      <iframe
        key={subMode}
        src={srcUrl}
        title="ヒヤリ・ハット報告書 & 豆図スタジオ Pro"
        className={`w-full border-0 bg-slate-200 ${
          fullView ? "flex-1" : "h-[86vh] min-h-[760px]"
        }`}
      />
    </div>
  );
}
