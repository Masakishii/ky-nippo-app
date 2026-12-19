"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MAMEZU_STAMP_CATEGORIES,
  MAMEZU_STAMP_CATALOG,
  drawMamezuStamp,
  type StampCatalogItem,
} from "@/lib/mamezu/stampRenderer";

function StampThumb({ item }: { item: StampCatalogItem }) {
  const cvRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cv.width, cv.height);
    drawMamezuStamp(ctx, "stamp_" + item.id, 8, 6, cv.width - 16, cv.height - 12, "#0f172a", 2.1);
  }, [item]);
  return (
    <canvas
      ref={cvRef}
      width={item.cat === "arrow" || item.cat === "line_part" ? 120 : 88}
      height={68}
      className="h-14 w-auto mx-auto rounded border border-slate-200 bg-white"
    />
  );
}

export default function MamezuStampModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (stampId: string) => void;
}) {
  const [cat, setCat] = useState("all");
  const [kw, setKw] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const filtered = useMemo(() => {
    const q = kw.trim().toLowerCase();
    return (MAMEZU_STAMP_CATALOG as StampCatalogItem[]).filter((s) => {
      if (cat !== "all" && s.cat !== cat) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [cat, kw]);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 select-none"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 text-slate-100 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="font-extrabold text-sm text-emerald-400">🏗️ 豆図プロ 専用スタンプパレット（全196種・個別ベクター図形）</div>
            <div className="text-[11px] text-slate-400 mt-0.5">クリックするとキャンバスに配置されます（配置後に移動・拡大縮小・色変更が可能）</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white text-lg flex items-center justify-center cursor-pointer"
          >
            &times;
          </button>
        </div>

        <div className="p-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center gap-2">
          <select
            value={cat}
            onChange={(e) => setCat(e.target.value)}
            className="bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-1.5 font-bold text-slate-100"
          >
            {MAMEZU_STAMP_CATEGORIES.map((c: { id: string; label: string }) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={kw}
            onChange={(e) => setKw(e.target.value)}
            placeholder="スタンプ名・キーワードで検索（例：足場、クレーン、矢印、転倒）..."
            className="flex-1 min-w-[220px] bg-slate-950 border border-slate-700 focus:border-emerald-500 rounded-lg px-3 py-1.5 text-slate-100 outline-none"
          />
          <span className="text-slate-400 font-bold ml-auto">表示: {filtered.length} 件</span>
        </div>

        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 bg-slate-950/70">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500 rounded-xl p-2 flex flex-col items-center gap-1.5 transition cursor-pointer group text-center"
            >
              <StampThumb item={item} />
              <span className="text-[11px] font-bold text-slate-200 group-hover:text-emerald-300 leading-tight line-clamp-2">
                {item.name}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
