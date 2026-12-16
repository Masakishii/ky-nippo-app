"use client";

import React, { useEffect, useRef, useState } from "react";
import { createMamezuEngine } from "@/lib/mamezu/mamezuCore";
import { TOOL_LABELS, MAMEZU_STYLE_DEFS, type MamezuToolId } from "@/lib/mamezu/constants";

interface MamezuCanvasProps {
  width?: number;
  height?: number;
  initialObjects?: any[];
  onExportPng?: (dataUrl: string, objects: any[]) => void;
}

const QUICK_TOOLS: { id: MamezuToolId; icon: string; short: string }[] = [
  { id: "select", icon: "↖️", short: "選択" },
  { id: "line", icon: "／", short: "直線" },
  { id: "parallel", icon: "＝", short: "複線" },
  { id: "polyline", icon: "📐", short: "折線" },
  { id: "arrow", icon: "➡️", short: "矢印" },
  { id: "leader", icon: "🏷️", short: "引出線" },
  { id: "dimension", icon: "📏", short: "寸法" },
  { id: "rect", icon: "⬜", short: "四角" },
  { id: "circle", icon: "⭕", short: "円" },
  { id: "cloud", icon: "☁️", short: "雲" },
  { id: "zigzag_cloud", icon: "⚡", short: "ギザギザ" },
  { id: "hatch", icon: "▦", short: "ハッチ" },
  { id: "balloon", icon: "①", short: "番号" },
  { id: "table", icon: "📊", short: "表" },
  { id: "pen", icon: "✏️", short: "ペン" },
  { id: "text", icon: "T", short: "文字" },
];



const COLORS = ["#dc2626", "#2563eb", "#059669", "#d97706", "#111827", "#7c3aed"];

export default function MamezuCanvas({
  width = 960,
  height = 560,
  initialObjects,
  onExportPng,
}: MamezuCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ReturnType<typeof createMamezuEngine> | null>(null);

  const [ui, setUi] = useState({
    tool: "select",
    color: "#dc2626",
    strokeWidth: 3.5,
    lineStyle: "solid",
    hatchPattern: "diag45",
    hatchColor: "#2563eb",
    hatchBgColor: "#fef08a",
    hatchBgFill: false,
    hatchLineStyle: "solid",
    arrowStart: "none",
    arrowEnd: "filled",
    textBoxStyle: "none",
    dimExtStyle: "tick_short",
    cadSnap: true,
    selectedCount: 0,
    canUndo: false,
    canRedo: false,
  });
  const [labelText, setLabelText] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createMamezuEngine(canvas, {
      onStateChange: (snap) => setUi((prev) => ({ ...prev, ...snap })),
      onToast: (msg) => {
        setToast(msg);
        setTimeout(() => setToast(null), 2200);
      },
    });
    if (initialObjects?.length) engine.loadObjects(initialObjects);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 select-none">
      {/* 1段目：描画ツールバー */}
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center gap-1.5 text-xs">
        {QUICK_TOOLS.map((t) => (
          <button
            key={t.id}
            onClick={() => engineRef.current?.setTool(t.id)}
            title={TOOL_LABELS[t.id]}
            className={`px-2 py-1 rounded font-bold cursor-pointer ${
              ui.tool === t.id ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            {t.icon} {t.short}
          </button>
        ))}

        <button
          onClick={() => engineRef.current?.addStickyNote(labelText.trim() || "確認メモ")}
          className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer"
          title="付箋を配置"
        >
          📝 付箋追加
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            onClick={() => engineRef.current?.toggleCadSnap()}
            className={`px-2 py-1 rounded font-bold cursor-pointer ${
              ui.cadSnap ? "bg-emerald-700 text-white" : "bg-slate-800 text-slate-400"
            }`}
          >
            🧲 スナップ:{ui.cadSnap ? "ON" : "OFF"}
          </button>
          <button
            onClick={() => engineRef.current?.undo()}
            disabled={!ui.canUndo}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            ↩️
          </button>
          <button
            onClick={() => engineRef.current?.redo()}
            disabled={!ui.canRedo}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            ↪️
          </button>
          <button
            onClick={() => engineRef.current?.duplicateSelected()}
            disabled={ui.selectedCount === 0}
            className="px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 disabled:opacity-35 font-bold cursor-pointer"
          >
            📋 複製
          </button>
          <button
            onClick={() => engineRef.current?.deleteSelected()}
            disabled={ui.selectedCount === 0}
            className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 disabled:opacity-35 font-bold cursor-pointer"
          >
            🗑️ 削除
          </button>
          {onExportPng && (
            <button
              onClick={() => {
                const eng = engineRef.current;
                if (!eng) return;
                onExportPng(eng.exportPngDataUrl(), eng.getObjects());
              }}
              className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-500 font-bold text-white cursor-pointer"
            >
              💾 書き出し
            </button>
          )}
        </div>
      </div>

      {/* 2段目：スタイル・属性編集バー（選択中オブジェクトにも即時反映） */}
      <div className="bg-slate-900/80 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center gap-2 text-xs">
        {/* 色 */}
        <div className="flex items-center gap-1">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => engineRef.current?.setColor(c)}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                ui.color === c ? "border-white scale-110" : "border-slate-700"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        {/* 線の太さ */}
        <label className="flex items-center gap-1 text-slate-400">
          太さ
          <select
            value={ui.strokeWidth}
            onChange={(e) => engineRef.current?.setStrokeWidth(Number(e.target.value))}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            <option value={1.5}>1.5px 極細</option>
            <option value={2.5}>2.5px 細</option>
            <option value={3.5}>3.5px 標準</option>
            <option value={5}>5.0px 太</option>
            <option value={8}>8.0px 極太</option>
          </select>
        </label>

        {/* 線種（直線・引き出し線・枠共通） */}
        <label className="flex items-center gap-1 text-slate-400">
          線種
          <select
            value={ui.lineStyle}
            onChange={(e) => engineRef.current?.setLineStyle(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.lineStyles.map((ls) => (
              <option key={ls.id} value={ls.id}>{ls.label}</option>
            ))}
          </select>
        </label>

        {/* 矢印（始点・終点・反転） */}
        <label className="flex items-center gap-1 text-slate-400">
          始点
          <select
            value={ui.arrowStart}
            onChange={(e) => engineRef.current?.setArrowStart(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.arrowTypes.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-1 text-slate-400">
          終点
          <select
            value={ui.arrowEnd}
            onChange={(e) => engineRef.current?.setArrowEnd(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.arrowTypes.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </label>
        <button
          onClick={() => engineRef.current?.swapArrowEnds()}
          title="始点・終点の矢印を反転"
          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
        >
          ⇄ 反転
        </button>

        {/* ハッチング変更 */}
        <label className="flex items-center gap-1 text-slate-400">
          ハッチ
          <select
            value={ui.hatchPattern}
            onChange={(e) => engineRef.current?.setHatchPattern(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.hatchPatterns.map((hp) => (
              <option key={hp.id} value={hp.id}>{hp.label}</option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1 text-slate-400" title="ハッチング内の線種">
          模様線
          <select
            value={ui.hatchLineStyle}
            onChange={(e) => engineRef.current?.setHatchLineStyle(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.hatchLineStyles.map((hls) => (
              <option key={hls.id} value={hls.id}>{hls.label}</option>
            ))}
          </select>
        </label>

        {/* ハッチング模様色・背景塗り */}
        <label className="flex items-center gap-1 text-slate-400" title="ハッチング内の模様色">
          模様色
          <input
            type="color"
            value={ui.hatchColor}
            onChange={(e) => engineRef.current?.setHatchColor(e.target.value)}
            className="w-6 h-6 bg-transparent border border-slate-700 rounded cursor-pointer"
          />
        </label>
        <div className="flex items-center gap-1">
          <button
            onClick={() => engineRef.current?.toggleHatchBgFill()}
            className={`px-1.5 py-0.5 rounded border cursor-pointer ${
              ui.hatchBgFill ? "bg-amber-600 border-amber-400 text-white font-bold" : "bg-slate-800 border-slate-700 text-slate-400"
            }`}
            title="ハッチング背景塗りのON/OFF"
          >
            背景:{ui.hatchBgFill ? "ON" : "OFF"}
          </button>
          <input
            type="color"
            value={ui.hatchBgColor}
            onChange={(e) => engineRef.current?.setHatchBgColor(e.target.value)}
            title="ハッチング背景色"
            className="w-6 h-6 bg-transparent border border-slate-700 rounded cursor-pointer"
          />
        </div>

        {/* 寸法スタイル（20種） */}
        <label className="flex items-center gap-1 text-slate-400">
          寸法
          <select
            value={ui.dimExtStyle}
            onChange={(e) => engineRef.current?.setDimExtStyle(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.dimExtStyles.map((ds) => (
              <option key={ds.id} value={ds.id}>{ds.label}</option>
            ))}
          </select>
        </label>

        {/* 文字枠・付箋スタイル */}
        <label className="flex items-center gap-1 text-slate-400">
          文字枠
          <select
            value={ui.textBoxStyle}
            onChange={(e) => engineRef.current?.setTextBoxStyle(e.target.value)}
            className="bg-slate-800 text-slate-100 border border-slate-700 rounded px-1.5 py-0.5"
          >
            {MAMEZU_STYLE_DEFS.textBoxStyles.map((tb) => (
              <option key={tb.id} value={tb.id}>{tb.label}</option>
            ))}
          </select>
        </label>

        {/* 文字・引出・付箋用ラベル */}
        <input
          value={labelText}
          onChange={(e) => {
            setLabelText(e.target.value);
            engineRef.current?.setInputLabelText(e.target.value);
          }}
          placeholder="文字・引出・付箋テキスト"
          className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-xs w-40"
        />
      </div>

      {/* キャンバス領域 */}
      <div className="flex-1 overflow-auto p-4 flex items-start justify-center bg-slate-900/60">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          style={{ width, height }} className="bg-white shadow-2xl border-2 border-slate-700 rounded touch-none shrink-0"
        />
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-slate-900 border border-sky-500 text-white px-4 py-2 rounded-full text-xs font-bold shadow-xl z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
