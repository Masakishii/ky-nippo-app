"use client";

import React, { useEffect, useRef, useState } from "react";
import { createMamezuEngine } from "@/lib/mamezu/mamezuCore";
import MamezuStampModal from "./MamezuStampModal";
import { TOOL_LABELS, MAMEZU_STYLE_DEFS, type MamezuToolId } from "@/lib/mamezu/constants";

interface MamezuCanvasProps {
  width?: number;
  height?: number;
  initialObjects?: any[];
  onExportPng?: (dataUrl: string, objects: any[]) => void;
  onSendToZumen?: (payload: { title: string; pngDataUrl: string; jsonData: string }) => void;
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

export default function MamezuCanvas({ width = 960,
  height = 560,
  initialObjects,
  onExportPng, onSendToZumen }: MamezuCanvasProps) {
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
    selectedType: null as string | null,
    selectedText: "",
    selectedTableCells: null as string[][] | null,
    tableRows: 3,
    tableCols: 3,
    canUndo: false,
    canRedo: false,
  });
  const [labelText, setLabelText] = useState("");
  const [zoom, setZoom] = useState(1);
  const [posJsonInput, setPosJsonInput] = useState('{ "x": 100, "y": 100 }');
  const [toast, setToast] = useState<string | null>(null);
  const [stampModalOpen, setStampModalOpen] = useState(false);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createMamezuEngine(canvas, {
      onStateChange: (snap) => {
        setUi((prev) => ({ ...prev, ...snap }));
        if (snap.selectedType && ["text", "leader", "dimension", "angle_dim", "radius_dim"].includes(snap.selectedType)) {
          setLabelText(snap.selectedText ?? "");
        }
        if (snap.selectedPositionJson) {
          setPosJsonInput(snap.selectedPositionJson);
        }
      },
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
        <button
          type="button"
          onClick={() => setStampModalOpen(true)}
          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow-xs"
          title="現場・安全・建築・重機・設備スタンプ（全196種）を選択して配置"
        >
          🏗️ スタンプ(2,130種)
        </button>
        <MamezuStampModal
          open={stampModalOpen}
          onClose={() => setStampModalOpen(false)}
          onSelect={(stampId: string) => {
            (engineRef.current as any)?.addStamp?.(stampId);
            setStampModalOpen(false);
            showToast("🏗️ スタンプを配置しました（ドラッグで移動・四隅で拡大縮小）");
          }}
        />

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

        {/* 文字・引出・寸法値・付箋用ラベル（選択中にも即時反映） */}
        <div className="flex items-center gap-1">
          <input
            value={labelText}
            onChange={(e) => {
              const v = e.target.value;
              setLabelText(v);
              engineRef.current?.setInputLabelText(v);
              engineRef.current?.updateSelectedText(v);
            }}
            placeholder={ui.selectedType === "dimension" ? "寸法値(空欄で自動mm)" : "文字・引出・寸法値"}
            className="bg-slate-950 border border-sky-600/70 rounded px-2 py-0.5 text-xs w-44 text-white"
          />
          {ui.selectedType === "dimension" && labelText && (
            <button
              onClick={() => {
                setLabelText("");
                engineRef.current?.updateSelectedText("");
              }}
              title="自動mmに戻す"
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
            >
              自動mm
            </button>
          )}
        </div>
      </div>

      {/* 上部アクション＆拡大縮小バー（キャンバスに被らない固定バー） */}
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
        {/* 左側：拡大縮小（ズーム）＆ 位置JSON */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5">
            <span className="text-slate-400 font-bold mr-1">表示拡大縮小</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
              title="縮小"
            >
              －
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-2 py-0.5 rounded hover:bg-slate-800 font-mono text-sky-300 font-bold w-14 text-center cursor-pointer"
              title="クリックで100%にリセット"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))}
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
              title="拡大"
            >
              ＋
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="text-slate-400">位置JSON:</span>
            <input
              value={posJsonInput}
              onChange={(e) => setPosJsonInput(e.target.value)}
              className="bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-xs text-slate-200 w-36 font-mono"
            />
            <button
              type="button"
              onClick={() => {
                const res = engineRef.current?.applyPositionJson(posJsonInput);
                if (res?.message) showToast(res.message);
              }}
              className="px-2.5 py-0.5 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
            >
              適用
            </button>
          </div>
        </div>

        {/* 右側：保存・PDF出力・図面メモへ貼付 */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const json = engineRef.current?.exportJsonData();
              if (!json) return;
              const blob = new Blob([json], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `mamezu_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
              a.click();
              URL.revokeObjectURL(url);
              showToast("JSONファイルを保存しました");
            }}
            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span>💾</span> jsonで保存
          </button>

          <button
            type="button"
            onClick={() => {
              const dataUrl = engineRef.current?.exportPngDataUrl();
              if (!dataUrl) return;
              const win = window.open("", "_blank");
              if (!win) {
                showToast("ポップアップがブロックされました");
                return;
              }
              win.document.write(`<!doctype html><html><head><title>豆図PDF出力</title><style>@page{margin:10mm;}body{margin:0;display:flex;justify-content:center;align-items:center;min-height:100vh;}img{max-width:100%;height:auto;}</style></head><body><img src="${dataUrl}" onload="window.print();"/></body></html>`);
              win.document.close();
            }}
            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span>📄</span> PDF出力
          </button>

          {onSendToZumen && (
            <button
              type="button"
              onClick={() => {
                const pngDataUrl = engineRef.current?.exportPngDataUrl();
                const jsonData = engineRef.current?.exportJsonData() || "{}";
                if (!pngDataUrl) return;
                onSendToZumen({
                  title: "豆図プロ作成図",
                  pngDataUrl,
                  jsonData,
                });
              }}
              className="px-3.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center gap-1.5 cursor-pointer shadow"
            >
              <span>📌</span> 図面メモへ貼付
            </button>
          )}
        </div>
      </div>

      {/* キャンバス領域（Ctrl + ホイールでも拡大縮小可能） */}
      <div
        onWheel={(e) => {
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.1 : -0.1;
            setZoom((z) => Math.min(2.5, Math.max(0.4, +(z + delta).toFixed(2))));
          }
        }}
        className="flex-1 overflow-auto p-4 flex bg-slate-900/60 relative"
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          style={{
            width: Math.round(width * zoom),
            height: Math.round(height * zoom),
          }}
          className="m-auto bg-white shadow-2xl border-2 border-slate-700 rounded touch-none shrink-0"
        />
      </div>

      {/* 表（Table）選択時のみ表示されるセル編集パネル */}
      {ui.selectedType === "table" && ui.selectedTableCells && (
        <div className="fixed bottom-4 left-4 z-40 bg-slate-900/95 border border-sky-500/60 rounded-xl p-3.5 shadow-2xl w-80">
          <div className="text-xs font-bold text-slate-100 mb-2 flex items-center justify-between">
            <span>📊 表の行数・列数・セル編集</span>
            <span className="text-[10px] text-sky-400">即時反映</span>
          </div>
          <div className="flex items-center gap-3 mb-2.5 text-xs text-slate-300">
            <label className="flex items-center gap-1.5">
              行数:
              <input
                type="number"
                min={1}
                max={20}
                value={ui.tableRows}
                onChange={(e) => engineRef.current?.setTableGridSize(Number(e.target.value), ui.tableCols)}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 w-14 text-white text-center"
              />
            </label>
            <label className="flex items-center gap-1.5">
              列数:
              <input
                type="number"
                min={1}
                max={20}
                value={ui.tableCols}
                onChange={(e) => engineRef.current?.setTableGridSize(ui.tableRows, Number(e.target.value))}
                className="bg-slate-950 border border-slate-700 rounded px-2 py-1 w-14 text-white text-center"
              />
            </label>
          </div>
          <div
            style={{ gridTemplateColumns: `repeat(${Math.min(6, ui.tableCols)}, minmax(0, 1fr))` }}
            className="grid gap-1.5 max-h-44 overflow-y-auto pr-0.5"
          >
            {ui.selectedTableCells.map((row, rIdx) =>
              row.map((val, cIdx) => (
                <input
                  key={`${rIdx}-${cIdx}`}
                  value={val}
                  onChange={(e) => engineRef.current?.updateSelectedTableCell(rIdx, cIdx, e.target.value)}
                  placeholder={`${rIdx + 1}-${cIdx + 1}`}
                  className="bg-slate-950 border border-slate-700 focus:border-sky-400 rounded px-1.5 py-1 text-xs text-white w-full"
                />
              ))
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-slate-900 border border-sky-500 text-white px-4 py-2 rounded-full text-xs font-bold shadow-xl z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
