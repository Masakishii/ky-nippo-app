"use client";

import React, { useEffect, useRef } from "react";
import type {
  ActiveStageTool,
  GenbaInkStroke,
  GenbaLayerVisibility,
  GenbaMamezuStamp,
  GenbaPhotoPin,
  GenbaStickyNote,
  StickyColor,
} from "@/types/genbaMemo";

const STICKY_STYLE: Record<StickyColor, { bg: string; border: string; text: string; badge: string }> = {
  yellow: { bg: "bg-amber-300", border: "border-amber-500", text: "text-slate-950", badge: "bg-amber-500 text-slate-950" },
  red: { bg: "bg-rose-500", border: "border-rose-700", text: "text-white", badge: "bg-rose-900 text-white" },
  blue: { bg: "bg-sky-400", border: "border-sky-600", text: "text-slate-950", badge: "bg-sky-900 text-white" },
  green: { bg: "bg-emerald-400", border: "border-emerald-600", text: "text-slate-950", badge: "bg-emerald-900 text-white" },
};

interface BlueprintStageProps {
  koubanNo: string;
  drawingTitle: string;
  backgroundDataUrl?: string;
  zoom: number;
  activeTool: ActiveStageTool;
  penColor: string;
  layers: GenbaLayerVisibility;
  stickies: GenbaStickyNote[];
  photos: GenbaPhotoPin[];
  strokes: GenbaInkStroke[];
  stamps: GenbaMamezuStamp[];
  selectedStickyId: string | null;
  onSelectSticky: (id: string) => void;
  onMoveSticky: (id: string, x: number, y: number) => void;
  onRequestAddSticky: (x: number, y: number) => void;
  onAddStroke: (stroke: GenbaInkStroke) => void;
  onMoveStamp: (id: string, x: number, y: number) => void;
  onResizeStamp?: (id: string, width: number) => void;
  onDeleteStamp?: (id: string) => void;
  onZoomChange?: (nextZoom: number) => void;
  onSelectPhoto: (photo: GenbaPhotoPin) => void;
}

export function BlueprintStage({
  koubanNo,
  drawingTitle,
  backgroundDataUrl,
  zoom,
  activeTool,
  penColor,
  layers,
  stickies,
  photos,
  strokes,
  stamps,
  selectedStickyId,
  onSelectSticky,
  onMoveSticky,
  onRequestAddSticky,
  onAddStroke,
  onMoveStamp,
  onResizeStamp,
  onDeleteStamp,
  onZoomChange,
  onSelectPhoto,
}: BlueprintStageProps) {
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<GenbaInkStroke | null>(null);

  useEffect(() => {
    const canvas = inkCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 760, 540);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const st of strokes) {
      if (!st.points.length) continue;
      ctx.strokeStyle = st.color;
      ctx.lineWidth = st.width || 3.5;
      ctx.beginPath();
      ctx.moveTo(st.points[0].x, st.points[0].y);
      for (let i = 1; i < st.points.length; i++) {
        ctx.lineTo(st.points[i].x, st.points[i].y);
      }
      ctx.stroke();
    }
  }, [strokes]);

  const getStageCoords = (clientX: number, clientY: number, el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * 760,
      y: ((clientY - rect.top) / rect.height) * 540,
    };
  };

  const handlePenPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool !== "pen") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getStageCoords(e.clientX, e.clientY, e.currentTarget);
    drawingRef.current = { color: penColor, width: 3.5, points: [pt] };
  };

  const handlePenPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || activeTool !== "pen") return;
    const pt = getStageCoords(e.clientX, e.clientY, e.currentTarget);
    drawingRef.current.points.push(pt);
    const ctx = e.currentTarget.getContext("2d");
    if (ctx) {
      const pts = drawingRef.current.points;
      ctx.strokeStyle = drawingRef.current.color;
      ctx.lineWidth = drawingRef.current.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pts[pts.length - 2].x, pts[pts.length - 2].y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
    }
  };

  const handlePenPointerUp = () => {
    if (!drawingRef.current) return;
    const finished = drawingRef.current;
    drawingRef.current = null;
    if (finished.points.length > 1) {
      onAddStroke(finished);
    }
  };

  const handleStickyDragStart = (e: React.PointerEvent<HTMLDivElement>, st: GenbaStickyNote) => {
    if (activeTool !== "sticky") return;
    e.stopPropagation();
    onSelectSticky(st.id);
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = st.x;
    const origY = st.y;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      onMoveSticky(st.id, Math.min(590, Math.max(10, Math.round(origX + dx))), Math.min(450, Math.max(10, Math.round(origY + dy))));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleStampDragStart = (e: React.PointerEvent<HTMLDivElement>, stamp: GenbaMamezuStamp) => {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = stamp.x;
    const origY = stamp.y;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      onMoveStamp(stamp.id, Math.min(680, Math.max(4, Math.round(origX + dx))), Math.min(480, Math.max(4, Math.round(origY + dy))));
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleStampResizeStart = (e: React.PointerEvent<HTMLDivElement>, stamp: GenbaMamezuStamp) => {
    e.stopPropagation();
    const startX = e.clientX;
    const origW = stamp.width || 220;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const nextW = Math.min(680, Math.max(110, Math.round(origW + dx)));
      onResizeStamp?.(stamp.id, nextW);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  return (
    <div
      onWheel={(e) => {
        if ((e.ctrlKey || e.metaKey) && onZoomChange) {
          e.preventDefault();
          const delta = e.deltaY < 0 ? 0.1 : -0.1;
          onZoomChange(Math.min(2.5, Math.max(0.4, +(zoom + delta).toFixed(2))));
        }
      }}
      className="w-full h-full relative overflow-auto flex p-4 bg-slate-200 select-none"
    >
      {/* スクロール領域がズーム倍率に正確に追従するラッパー */}
      <div
        style={{
          width: Math.round(760 * zoom),
          height: Math.round(540 * zoom),
        }}
        className="m-auto relative shrink-0"
      >
        <div
          style={{
            width: 760,
            height: 540,
            transform: `scale(${zoom})`,
            transformOrigin: "top left",
            backgroundColor: "#f8fafc",
            backgroundImage:
              "linear-gradient(to right, rgba(14, 165, 233, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(14, 165, 233, 0.08) 1px, transparent 1px), linear-gradient(to right, rgba(14, 165, 233, 0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(14, 165, 233, 0.16) 1px, transparent 1px)",
            backgroundSize: "20px 20px, 20px 20px, 100px 100px, 100px 100px",
          }}
          className="relative shadow-2xl border-2 border-slate-400 cursor-crosshair"
        >
          {/* Layer 1: 基準図面 */}
          <div style={{ opacity: layers.base ? 1 : 0.12 }} className="w-full h-full pointer-events-none">
            {backgroundDataUrl ? (
              <img src={backgroundDataUrl} alt="基準図面" className="w-full h-full object-contain bg-white" />
            ) : (
              <svg viewBox="0 0 760 540" className="w-full h-full">
                <rect x="24" y="24" width="712" height="492" fill="none" stroke="#1e293b" strokeWidth="4" />
                <rect x="32" y="32" width="696" height="476" fill="none" stroke="#475569" strokeWidth="1" />

                <g transform="translate(490, 442)">
                  <rect x="0" y="0" width="238" height="66" fill="#ffffff" stroke="#1e293b" strokeWidth="1.5" />
                  <line x1="0" y1="22" x2="238" y2="22" stroke="#1e293b" strokeWidth="1" />
                  <line x1="0" y1="44" x2="238" y2="44" stroke="#1e293b" strokeWidth="1" />
                  <line x1="75" y1="0" x2="75" y2="66" stroke="#1e293b" strokeWidth="1" />
                  <text x="8" y="15" fontSize="9" fontWeight="bold" fill="#334155">工番 / PROJECT</text>
                  <text x="82" y="15" fontSize="10" fontWeight="bold" fill="#0f172a">{koubanNo}</text>
                  <text x="8" y="37" fontSize="9" fontWeight="bold" fill="#334155">図面名称</text>
                  <text x="82" y="37" fontSize="9" fontWeight="bold" fill="#0f172a">{drawingTitle.slice(0, 18)}</text>
                  <text x="8" y="59" fontSize="9" fontWeight="bold" fill="#334155">縮尺 / 状態</text>
                  <text x="82" y="59" fontSize="9" fill="#0369a1" fontWeight="bold">S=1/100 (現場指示同期中)</text>
                </g>

                <g fontSize="10" fontWeight="bold" fill="#64748b" textAnchor="middle">
                  <circle cx="110" cy="14" r="9" fill="#fff" stroke="#64748b" /><text x="110" y="18">X1</text>
                  <circle cx="310" cy="14" r="9" fill="#fff" stroke="#64748b" /><text x="310" y="18">X2</text>
                  <circle cx="510" cy="14" r="9" fill="#fff" stroke="#64748b" /><text x="510" y="18">X3</text>
                  <circle cx="680" cy="14" r="9" fill="#fff" stroke="#64748b" /><text x="680" y="18">X4</text>
                  <circle cx="14" cy="110" r="9" fill="#fff" stroke="#64748b" /><text x="14" y="114">Y1</text>
                  <circle cx="14" cy="280" r="9" fill="#fff" stroke="#64748b" /><text x="14" y="284">Y2</text>
                  <circle cx="14" cy="440" r="9" fill="#fff" stroke="#64748b" /><text x="14" y="444">Y3</text>
                </g>

                <g fill="#334155">
                  <rect x="102" y="102" width="16" height="16" />
                  <rect x="302" y="102" width="16" height="16" />
                  <rect x="502" y="102" width="16" height="16" />
                  <rect x="102" y="272" width="16" height="16" />
                  <rect x="302" y="272" width="16" height="16" />
                  <rect x="502" y="272" width="16" height="16" />
                  <rect x="102" y="432" width="16" height="16" />
                  <rect x="302" y="432" width="16" height="16" />
                </g>

                <rect x="45" y="45" width="190" height="170" fill="#e2e8f0" fillOpacity="0.45" stroke="#334155" strokeWidth="2" />
                <text x="140" y="72" fontSize="12" fontWeight="bold" fill="#1e293b" textAnchor="middle">電気室 (EPS-1)</text>

                <rect x="235" y="45" width="275" height="170" fill="none" stroke="#334155" strokeWidth="2" />
                <text x="372" y="72" fontSize="12" fontWeight="bold" fill="#1e293b" textAnchor="middle">第1製造ライン エリアA</text>

                <rect x="510" y="45" width="205" height="245" fill="#f1f5f9" fillOpacity="0.6" stroke="#334155" strokeWidth="2" />
                <text x="612" y="72" fontSize="12" fontWeight="bold" fill="#1e293b" textAnchor="middle">空調機械室</text>

                <rect x="260" y="125" width="380" height="24" fill="#cbd5e1" fillOpacity="0.5" stroke="#64748b" strokeDasharray="5,3" />
                <text x="430" y="141" fontSize="9" fill="#475569" textAnchor="middle">既存空調ダクト (FL+3200)</text>

                <rect x="62" y="95" width="54" height="90" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
                <text x="89" y="144" fontSize="10" fontWeight="bold" fill="#f8fafc" textAnchor="middle">高圧盤</text>

                <rect x="175" y="110" width="44" height="65" fill="#0369a1" stroke="#0c4a6e" strokeWidth="2" />
                <text x="197" y="146" fontSize="10" fontWeight="bold" fill="#ffffff" textAnchor="middle">動-1盤</text>

                <rect x="540" y="185" width="48" height="72" fill="#0369a1" stroke="#0c4a6e" strokeWidth="2" />
                <text x="564" y="225" fontSize="10" fontWeight="bold" fill="#ffffff" textAnchor="middle">制御盤B</text>

                <rect x="265" y="345" width="60" height="45" fill="#0f766e" stroke="#115e59" strokeWidth="2" />
                <text x="295" y="372" fontSize="10" fontWeight="bold" fill="#ffffff" textAnchor="middle">分電盤L-2</text>

                <g stroke="#dc2626" strokeWidth="3.5" fill="none">
                  <polyline points="197,110 197,92 470,92 470,220 540,220" />
                  <polyline points="350,92 350,345 295,345" />
                </g>
                <text x="335" y="85" fontSize="9.5" fontWeight="bold" fill="#dc2626">新設ケーブルラック W=400 (FL+2950)</text>

                <g stroke="#2563eb" strokeWidth="1.2" fill="#2563eb" fontSize="9.5" fontWeight="bold">
                  <line x1="470" y1="150" x2="470" y2="185" />
                  <line x1="462" y1="150" x2="478" y2="150" />
                  <line x1="462" y1="185" x2="478" y2="185" />
                  <text x="483" y="171" stroke="none">離隔 450mm確保</text>
                </g>
              </svg>
            )}
          </div>

          {/* Layer 2: フリーハンド手書きペン */}
          <canvas
            ref={inkCanvasRef}
            width={760}
            height={540}
            onPointerDown={handlePenPointerDown}
            onPointerMove={handlePenPointerMove}
            onPointerUp={handlePenPointerUp}
            style={{ display: layers.ink ? "block" : "none" }}
            className={`absolute inset-0 w-full h-full ${activeTool === "pen" ? "pointer-events-auto" : "pointer-events-none"}`}
          />

          {/* Layer 3: 豆図プロスタンプ（ドラッグ移動＋拡大縮小リサイズ＋削除対応） */}
          {layers.stamps && (
            <div className="absolute inset-0 pointer-events-none">
              {stamps.map((stamp) => {
                const curW = stamp.width || 220;
                return (
                  <div
                    key={stamp.id}
                    onPointerDown={(e) => handleStampDragStart(e, stamp)}
                    style={{ left: stamp.x, top: stamp.y, width: curW }}
                    className="pointer-events-auto absolute bg-white/95 border-2 border-emerald-600 rounded-lg p-1.5 shadow-lg cursor-grab active:cursor-grabbing group"
                  >
                    <div className="text-[10px] font-extrabold text-emerald-800 border-b border-emerald-200 pb-0.5 mb-1 flex items-center justify-between gap-1">
                      <span className="truncate">📐 {stamp.title}</span>
                      <div className="flex items-center gap-0.5 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => onResizeStamp?.(stamp.id, Math.max(110, curW - 30))}
                          className="px-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer"
                          title="縮小"
                        >
                          －
                        </button>
                        <button
                          type="button"
                          onClick={() => onResizeStamp?.(stamp.id, Math.min(680, curW + 30))}
                          className="px-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold cursor-pointer"
                          title="拡大"
                        >
                          ＋
                        </button>
                        {onDeleteStamp && (
                          <button
                            type="button"
                            onClick={() => onDeleteStamp(stamp.id)}
                            className="px-1 rounded bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold cursor-pointer"
                            title="スタンプを削除"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                    <img src={stamp.pngDataUrl} alt={stamp.title} className="w-full h-auto rounded bg-white pointer-events-none" />
                    {/* 右下ドラッグ拡大縮小ハンドル */}
                    <div
                      onPointerDown={(e) => handleStampResizeStart(e, stamp)}
                      title="ドラッグしてサイズ拡大縮小"
                      className="absolute bottom-0.5 right-0.5 w-4 h-4 rounded bg-emerald-600 text-white text-[10px] leading-none flex items-center justify-center cursor-nwse-resize shadow"
                    >
                      ↘
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Layer 4: 現場写真ピン */}
          {layers.photos && (
            <div className="absolute inset-0 pointer-events-none">
              {photos.map((ph) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPhoto(ph);
                  }}
                  style={{ left: ph.x, top: ph.y }}
                  title={`${ph.title} (${ph.time})`}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-slate-900 border-2 border-white text-white flex items-center justify-center text-xs font-extrabold shadow-lg cursor-pointer hover:scale-110 transition"
                >
                  📷
                </button>
              ))}
            </div>
          )}

          {/* Layer 5: カラー付箋メモ */}
          {layers.stickies && (
            <div
              onClick={(e) => {
                if (e.target !== e.currentTarget || activeTool !== "sticky") return;
                const pt = getStageCoords(e.clientX, e.clientY, e.currentTarget);
                onRequestAddSticky(Math.min(590, Math.max(20, Math.round(pt.x - 70))), Math.min(440, Math.max(20, Math.round(pt.y - 30))));
              }}
              className={`absolute inset-0 ${activeTool === "sticky" ? "pointer-events-auto" : "pointer-events-none"}`}
            >
              {stickies.map((st, idx) => {
                const style = STICKY_STYLE[st.color] || STICKY_STYLE.yellow;
                const isSelected = st.id === selectedStickyId;
                return (
                  <div
                    key={st.id}
                    onPointerDown={(e) => handleStickyDragStart(e, st)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectSticky(st.id);
                    }}
                    style={{ left: st.x, top: st.y }}
                    className={`absolute w-40 p-2 rounded-xl border-2 shadow-lg cursor-grab active:cursor-grabbing select-none transition-shadow ${style.bg} ${style.border} ${style.text} ${
                      isSelected ? "ring-4 ring-white z-30 scale-[1.02]" : "z-10"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${style.badge}`}>
                        #{idx + 1} {st.status}
                      </span>
                      <span className="text-[10px] font-bold opacity-85">{st.synced ? "☁️" : "⏳未送信"}</span>
                    </div>
                    <div className="text-[11px] font-extrabold leading-tight line-clamp-2">{st.title}</div>
                    <div className="mt-1 flex items-center justify-between text-[9px] font-semibold opacity-85">
                      <span>{st.assignee.split("（")[0]}</span>
                      {st.photoId && <span>📷写真付</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
