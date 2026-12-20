"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  MAMEZU_STAMP_CATEGORIES,
  MAMEZU_STAMP_CATALOG,
  drawMamezuStamp,
  ensureV3StampsLoaded,
  ensureLatestStampPacksAddon,
} from "@/lib/mamezu/stampRenderer";

export interface ModalStampItem {
  id: string;
  type: string;
  catId: string;
  category: string;
  name: string;
  rawName: string;
  w: number;
  h: number;
}

interface Props {
  open: boolean;
  strokeColor?: string;
  onClose: () => void;
  onSelect?: (stampId: string, item?: ModalStampItem) => void;
  onSelectStamp?: (item: ModalStampItem) => void;
}

export default function MamezuStampModal({
  open,
  onClose,
  onSelect,
  onSelectStamp,
}: Props) {
  const [cat, setCat] = useState("all");
  const [kw, setKw] = useState("");
  const [v3Ready, setV3Ready] = useState(0);

  useEffect(() => {
    ensureV3StampsLoaded().then(() => ensureLatestStampPacksAddon()).then((v3: any) => { if (v3) setV3Ready((n) => n + 1); });
  }, [open]);

  const { categories, catalog } = useMemo(() => {
    const v3 = typeof window !== "undefined" ? (window as any).MamezuStampsV3 : null;
    const rawFallback = (MAMEZU_STAMP_CATALOG as any[]) || [];
    const miniItems: ModalStampItem[] = rawFallback
      .filter((x: any) => (x.catId || x.cat) === "mini20")
      .map((x: any) => ({
        id: String(x.id),
        type: String(x.type || "stamp_" + x.id),
        catId: "mini20",
        category: String(x.category || "簡易安全スタンプ"),
        name: String(x.name || x.id),
        rawName: String(x.rawName || x.name || x.id),
        w: Number(x.w || 68),
        h: Number(x.h || 68),
      }));

    if (v3) {
      const cats = [
        { id: "all", label: `すべての分類 (${v3.CATALOG.length + miniItems.length}点)` },
        ...v3.CATEGORIES.map((c: any) => ({
          id: String(c.id),
          label: `${c.icon} ${c.id}. ${c.name} (${c.count})`,
        })),
        ...(miniItems.length ? [{ id: "mini20", label: `🛡️ 簡易安全スタンプ (${miniItems.length})` }] : []),
      ];
      const v3Items: ModalStampItem[] = v3.CATALOG.map((it: any) => ({
        id: String(it.id),
        type: "stamp_" + String(it.id),
        catId: String(it.cat),
        category: String(it.catName || it.cat),
        name: String(it.name),
        rawName: String(it.rawName || it.name),
        w: Math.round(Number(it.w || 56) * 1.4),
        h: Math.round(Number(it.h || 56) * 1.4),
      }));
      return { categories: cats, catalog: [...v3Items, ...miniItems] };
    }

    const fallbackItems: ModalStampItem[] = rawFallback.map((x: any) => ({
      id: String(x.id),
      type: String(x.type || "stamp_" + x.id),
      catId: String(x.catId || x.cat || "all"),
      category: String(x.category || x.cat || ""),
      name: String(x.name || x.id),
      rawName: String(x.rawName || x.name || x.id),
      w: Number(x.w || 68),
      h: Number(x.h || 68),
    }));
    return { categories: MAMEZU_STAMP_CATEGORIES as any[], catalog: fallbackItems };
  }, [v3Ready]);

  const filtered = useMemo(() => {
    const q = kw.trim().toLowerCase();
    return catalog.filter((it) => {
      if (cat !== "all" && it.catId !== cat) return false;
      if (q && !`${it.name} ${it.id} ${it.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [catalog, cat, kw]);

  const visibleItems = useMemo(() => {
    const limit = kw.trim() || cat !== "all" ? filtered.length : 240;
    return filtered.slice(0, limit);
  }, [filtered, kw, cat]);

  const thumbs = useMemo(() => {
    if (!open || typeof document === "undefined") return new Map<string, string>();
    const map = new Map<string, string>();
    for (const it of visibleItems) {
      const cv = document.createElement("canvas");
      cv.width = it.w > it.h ? 116 : 80;
      cv.height = 80;
      const ctx = cv.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, cv.width, cv.height);
        drawMamezuStamp(ctx, it.type, 6, 6, cv.width - 12, cv.height - 12, "#0f172a", 2.4);
        map.set(it.id, cv.toDataURL("image/png"));
      }
    }
    return map;
  }, [open, visibleItems, v3Ready]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden text-xs text-slate-100">
        <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="font-extrabold text-sm text-emerald-300">
            🏗️ 現場・CADスタンプ選択パレット（全25分類・2,130点｜説明文字なし）
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              className="bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-1.5 font-bold text-white"
            >
              {categories.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={kw}
              onChange={(e) => setKw(e.target.value)}
              placeholder="スタンプ名・キーワードで検索..."
              className="bg-slate-950 border border-slate-600 rounded-lg px-3 py-1.5 w-56 text-white"
            />
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-rose-700 text-white font-bold text-base cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        <div className="px-4 py-1.5 bg-slate-900/90 border-b border-slate-800 text-[11px] text-slate-400">
          該当: {filtered.length} 点
          {filtered.length > visibleItems.length
            ? "（先頭240点を表示中 — 上の分類プルダウンまたは検索で全点を絞り込めます）"
            : "（クリックするとキャンバスへ配置し、色・サイズ変更が可能です）"}
        </div>

        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-8 gap-2">
          {visibleItems.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => {
                onSelect?.(it.id, it);
                onSelectStamp?.(it);
                onClose();
              }}
              className="bg-slate-800/90 hover:bg-slate-700 border border-slate-700 hover:border-emerald-400 rounded-xl p-1.5 flex flex-col items-center gap-1.5 text-center cursor-pointer transition"
            >
              <div className="w-full h-14 bg-white rounded-lg flex items-center justify-center p-1 overflow-hidden">
                {thumbs.get(it.id) && (
                  <img src={thumbs.get(it.id)} alt={it.rawName} className="max-h-full max-w-full object-contain" />
                )}
              </div>
              <div className="text-[10px] font-bold text-slate-200 line-clamp-2 leading-tight">{it.rawName}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
