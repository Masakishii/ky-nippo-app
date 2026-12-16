// src/components/canvas/StampModal.tsx
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as fabric from 'fabric';
import {
  STAMP_CATEGORIES,
  ALL_STAMPS,
  StampItem,
} from '@/lib/cadStampData';
import {
  getMyStamps,
  deleteMyStamp,
  registerFromCanvasObject,
  MyStampItem,
} from '@/lib/cadCustomStampManager';
import * as stampRenderer from '@/lib/cadStampRenderer';

export interface StampModalProps {
  isOpen: boolean;
  onClose: () => void;
  canvas: fabric.Canvas | null;
  saveState?: () => void;
  [key: string]: any;
}

export function StampModal({ isOpen, onClose, canvas, saveState }: StampModalProps) {
  // ★ 初期タブは「マイスタンプ」または生活ToDo
  const [activeCategory, setActiveCategory] = useState<string>('custom');
  const [myStamps, setMyStamps] = useState<MyStampItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  // 選択中オブジェクトの保持（マイスタンプ登録用）
  const [capturedTarget, setCapturedTarget] = useState<any>(null);
  const [capturedThumbnail, setCapturedThumbnail] = useState<string>('');
  const [stampNameInput, setStampNameInput] = useState('');

  const lastTargetRef = useRef<any>(null);

  useEffect(() => {
    if (!canvas) return;

    const handleSelect = () => {
      const active = canvas.getActiveObject();
      if (active) {
        lastTargetRef.current = active;
      }
    };

    canvas.on('selection:created', handleSelect);
    canvas.on('selection:updated', handleSelect);

    return () => {
      canvas.off('selection:created', handleSelect);
      canvas.off('selection:updated', handleSelect);
    };
  }, [canvas]);

  useEffect(() => {
    if (isOpen) {
      setMyStamps(getMyStamps());

      const active = canvas?.getActiveObject() || lastTargetRef.current;
      if (active) {
        setCapturedTarget(active);
        try {
          const thumb = active.toDataURL({ format: 'png', multiplier: 1 });
          setCapturedThumbnail(thumb);
        } catch {
          setCapturedThumbnail('');
        }

        const defaultName = (active as any).stampText
          ? `スタンプ (${(active as any).stampText})`
          : 'マイスタンプ';
        setStampNameInput(defaultName);
      } else {
        setCapturedTarget(null);
        setCapturedThumbnail('');
      }
    }
  }, [isOpen, canvas]);

  const handleRegisterActiveObject = () => {
    if (!capturedTarget) {
      setStatusMessage('⚠️ キャンバス上のスタンプや図形を選択してから登録してください');
      setTimeout(() => setStatusMessage(''), 3000);
      return;
    }

    const saved = registerFromCanvasObject(capturedTarget, stampNameInput);
    if (saved) {
      setMyStamps(getMyStamps());
      setActiveCategory('custom');
      setStatusMessage(`✓ 「${saved.name}」をマイスタンプに登録しました！`);
      setTimeout(() => setStatusMessage(''), 3000);
    }
  };

  const handleDeleteMyStamp = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    deleteMyStamp(id);
    setMyStamps(getMyStamps());
  };

  // マイスタンプの復元配置
  const placeMyStampOnCanvas = async (item: MyStampItem) => {
    if (!canvas) return;

    const center = canvas.getVpCenter
      ? canvas.getVpCenter()
      : {
          x: ((canvas as any).width || 900) / 2,
          y: ((canvas as any).height || 650) / 2,
        };

    let placed = false;

    if (item.fabricJson) {
      try {
        const enliven = (fabric as any).util?.enlivenObjects;
        if (enliven) {
          const res = await enliven([item.fabricJson]);
          const obj = Array.isArray(res) ? res[0] : res;
          if (obj) {
            obj.set({
              left: center.x,
              top: center.y,
              originX: 'center',
              originY: 'center',
            });
            obj.setCoords();
            canvas.add(obj);
            canvas.setActiveObject(obj);
            canvas.requestRenderAll();
            placed = true;
          }
        }
      } catch (err) {
        console.warn('enlivenObjects fallback:', err);
      }
    }

    if (!placed && item.thumbnail) {
      try {
        await new Promise<void>((resolve) => {
          const imgEl = new Image();
          imgEl.crossOrigin = 'anonymous';
          imgEl.onload = () => {
            const fabricImg = (fabric as any).FabricImage
              ? new (fabric as any).FabricImage(imgEl)
              : new (fabric as any).Image(imgEl);

            fabricImg.set({
              left: center.x,
              top: center.y,
              originX: 'center',
              originY: 'center',
              scaleX: item.scaleX || 1,
              scaleY: item.scaleY || 1,
            });
            fabricImg.setCoords();
            canvas.add(fabricImg);
            canvas.setActiveObject(fabricImg);
            canvas.requestRenderAll();
            placed = true;
            resolve();
          };
          imgEl.onerror = () => resolve();
          imgEl.src = item.thumbnail!;
        });
      } catch (err) {
        console.error('Image fallback error:', err);
      }
    }

    saveState?.();
    onClose();
  };

  // ─────────────────────────────────────────────
  // ★ 「絵があるときは文字はいらない」スタンプ描画エンジン
  // ─────────────────────────────────────────────
  const generateStampObject = (item: StampItem, center: { x: number; y: number }): fabric.Object => {
    // 判定：絵文字やアイコン（絵）がある場合（長さが4文字以下の絵・記号）
    const isPictureStamp = item.display && item.display.length <= 4;

    // A. 【絵があるスタンプ】→ 文字は付けず、絵単体をドンと配置！
    if (isPictureStamp) {
      return new fabric.Text(item.display, {
        fontSize: 42,
        originX: 'center',
        originY: 'center',
        left: center.x,
        top: center.y,
        selectable: true,
        hasControls: true,
      });
    }

    // B. 【文字スタンプ】：日常メモ・ToDo (付箋風)
    if (item.type === 'sticky_note') {
      const rect = new fabric.Rect({
        width: 140,
        height: 48,
        rx: 4,
        ry: 4,
        fill: '#fef08a',
        stroke: '#facc15',
        strokeWidth: 1.5,
        originX: 'center',
        originY: 'center',
        shadow: new fabric.Shadow({ color: 'rgba(0,0,0,0.15)', blur: 4, offsetX: 1, offsetY: 2 }),
      });
      const text = new fabric.Text(item.name, {
        fontSize: 12,
        fontWeight: 'bold',
        fill: '#713f12',
        originX: 'center',
        originY: 'center',
      });
      return new fabric.Group([rect, text], { left: center.x, top: center.y });
    }

    // C. 【文字スタンプ】：現場指示・承認印
    if (item.type === 'comm_stamp') {
      const cleanName = item.display || item.name.replace(/^【指示・確認】/, '');
      const rect = new fabric.Rect({
        width: 110,
        height: 38,
        rx: 6,
        ry: 6,
        fill: 'rgba(255,255,255,0.92)',
        stroke: '#dc2626',
        strokeWidth: 2,
        originX: 'center',
        originY: 'center',
      });
      const innerRect = new fabric.Rect({
        width: 104,
        height: 32,
        rx: 4,
        ry: 4,
        fill: 'transparent',
        stroke: '#dc2626',
        strokeWidth: 1,
        strokeDashArray: [3, 2],
        originX: 'center',
        originY: 'center',
      });
      const text = new fabric.Text(cleanName, {
        fontSize: 12,
        fontWeight: 'bold',
        fill: '#dc2626',
        originX: 'center',
        originY: 'center',
      });
      return new fabric.Group([rect, innerRect, text], { left: center.x, top: center.y });
    }

    // D. 【文字スタンプ】：安全看板
    if (item.type === 'safety') {
      const rect = new fabric.Rect({
        width: 150,
        height: 42,
        rx: 4,
        ry: 4,
        fill: '#ffffff',
        stroke: '#16a34a',
        strokeWidth: 2,
        originX: 'center',
        originY: 'center',
      });
      const cross = new fabric.Text('✚', {
        fontSize: 16,
        fill: '#16a34a',
        fontWeight: 'bold',
        left: -58,
        originY: 'center',
      });
      const text = new fabric.Text(item.name, {
        fontSize: 12,
        fontWeight: 'bold',
        fill: '#15803d',
        left: -35,
        originY: 'center',
      });
      return new fabric.Group([rect, cross, text], { left: center.x, top: center.y });
    }

    // E. 【文字スタンプ】：重機作業半径
    if (item.type.includes('radius')) {
      const circleRadius = 70;
      const radiusCircle = new fabric.Circle({
        radius: circleRadius,
        fill: 'rgba(245, 158, 11, 0.08)',
        stroke: '#f59e0b',
        strokeWidth: 1.5,
        strokeDashArray: [6, 4],
        originX: 'center',
        originY: 'center',
      });
      const centerDot = new fabric.Circle({
        radius: 18,
        fill: '#18181b',
        stroke: '#f59e0b',
        strokeWidth: 2,
        originX: 'center',
        originY: 'center',
      });
      const icon = new fabric.Text('🏗️', {
        fontSize: 16,
        originX: 'center',
        originY: 'center',
      });
      const label = new fabric.Text(item.display, {
        fontSize: 9,
        fontWeight: 'bold',
        fill: '#fbbf24',
        top: 24,
        originX: 'center',
      });
      return new fabric.Group([radiusCircle, centerDot, icon, label], { left: center.x, top: center.y });
    }

    // F. 【文字スタンプ】：丸数字・バッジ
    if (item.type === 'badge') {
      const circle = new fabric.Circle({
        radius: 20,
        fill: '#1e293b',
        stroke: '#38bdf8',
        strokeWidth: 1.5,
        originX: 'center',
        originY: 'center',
      });
      const text = new fabric.Text(item.display, {
        fontSize: 13,
        fontWeight: 'bold',
        fill: '#38bdf8',
        originX: 'center',
        originY: 'center',
      });
      return new fabric.Group([circle, text], { left: center.x, top: center.y });
    }

    // G. その他文字看板
    const bg = new fabric.Rect({
      width: Math.max(90, item.display.length * 13 + 24),
      height: 36,
      rx: 6,
      ry: 6,
      fill: 'rgba(24, 24, 27, 0.95)',
      stroke: '#52525b',
      strokeWidth: 1.5,
      originX: 'center',
      originY: 'center',
    });
    const labelText = new fabric.Text(item.display || item.name, {
      fontSize: 11,
      fontWeight: 'bold',
      fill: '#f4f4f5',
      originX: 'center',
      originY: 'center',
    });
    return new fabric.Group([bg, labelText], { left: center.x, top: center.y });
  };

  const placeStampItem = (item: StampItem) => {
    if (!canvas) return;

    const center = canvas.getVpCenter
      ? canvas.getVpCenter()
      : {
          x: ((canvas as any).width || 900) / 2,
          y: ((canvas as any).height || 650) / 2,
        };

    const obj = generateStampObject(item, center);

    if (obj) {
      (obj as any).isCadStamp = true;
      (obj as any).stampId = item.id;
      (obj as any).stampText = item.display || item.name;

      obj.set({
        left: center.x,
        top: center.y,
        originX: 'center',
        originY: 'center',
      });
      obj.setCoords();

      canvas.add(obj);
      canvas.setActiveObject(obj);
      canvas.requestRenderAll();

      saveState?.();
      onClose();
    }
  };

  // フィルタリング処理（検索は全件横断）
  const filteredStamps = useMemo(() => {
    if (activeCategory === 'custom') return [];

    return ALL_STAMPS.filter((s) => {
      // 検索文字列がある場合は全カテゴリから横断検索
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          s.name.toLowerCase().includes(q) ||
          s.display.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q)
        );
      }
      return s.category === activeCategory;
    });
  }, [activeCategory, searchQuery]);

  const filteredMyStamps = useMemo(() => {
    if (activeCategory !== 'custom' && !searchQuery.trim()) return [];
    return myStamps.filter((s) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.stampText && s.stampText.toLowerCase().includes(q))
      );
    });
  }, [activeCategory, myStamps, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-zinc-800 bg-zinc-950/70">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">⭐</span>
            <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <span>絵スタンプ ＆ マイスタンプ</span>
              <span className="text-[11px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30 font-mono">
                全{ALL_STAMPS.length}種 ＋ マイスタンプ{myStamps.length}件
              </span>
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 選択中スタンプ登録パネル ＆ 検索バー */}
        <div className="px-6 py-2.5 bg-zinc-950/70 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          {capturedTarget ? (
            <div className="flex items-center gap-3 flex-1">
              <div className="w-9 h-9 rounded-lg border border-zinc-700 bg-zinc-900 flex items-center justify-center overflow-hidden shrink-0">
                {capturedThumbnail ? (
                  <img src={capturedThumbnail} alt="preview" className="max-w-full max-h-full object-contain" />
                ) : (
                  <span className="text-base">⭐</span>
                )}
              </div>
              <div className="flex items-center gap-2 flex-1 max-w-md">
                <input
                  type="text"
                  value={stampNameInput}
                  onChange={(e) => setStampNameInput(e.target.value)}
                  placeholder="マイスタンプ名..."
                  className="px-3 py-1 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-100 text-xs w-full focus:outline-none focus:border-amber-500 font-bold"
                />
                <button
                  onClick={handleRegisterActiveObject}
                  className="flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 font-extrabold rounded-lg shadow-md transition active:scale-95 whitespace-nowrap cursor-pointer text-xs"
                >
                  <span>⭐</span>
                  <span>登録</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="text-zinc-500 text-xs flex items-center gap-1.5">
              <span>💡</span>
              <span>キャンバス上で図形やスタンプを選んでから開くと、ここから「マイスタンプ」に保存できます</span>
            </div>
          )}

          {/* 検索入力 */}
          <div className="flex items-center gap-2 w-64 ml-auto">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 全件から横断検索..."
              className="w-full px-3 py-1 bg-zinc-900 border border-zinc-700 rounded-lg text-zinc-200 text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {statusMessage && (
          <div className="px-6 py-1 bg-amber-500/10 border-b border-amber-500/20 text-amber-400 text-xs font-bold animate-in fade-in">
            {statusMessage}
          </div>
        )}

        {/* ─────────────────────────────────────────────
            ★ カテゴリタブ（※「すべて」を完全撤廃）
           ───────────────────────────────────────────── */}
        <div className="px-6 py-2 bg-zinc-900/80 border-b border-zinc-800 flex items-center gap-1 text-xs overflow-x-auto no-scrollbar">
          {STAMP_CATEGORIES.map((cat) => {
            const count =
              cat.id === 'custom'
                ? myStamps.length
                : ALL_STAMPS.filter((s) => s.category === cat.id).length;

            return (
              <button
                key={cat.id}
                onClick={() => {
                  setActiveCategory(cat.id);
                  setSearchQuery(''); // タブ切り替え時は検索クリア
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  activeCategory === cat.id && !searchQuery
                    ? 'bg-amber-500 text-zinc-950 shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    activeCategory === cat.id && !searchQuery
                      ? 'bg-zinc-950 text-amber-300'
                      : 'bg-zinc-800 text-zinc-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* ─────────────────────────────────────────────
            ★ スタンプグリッド一覧
           ───────────────────────────────────────────── */}
        <div className="p-6 overflow-y-auto flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 bg-zinc-950/20">
          
          {/* A. マイスタンプカード */}
          {(activeCategory === 'custom' || searchQuery.trim()) && (
            <>
              {filteredMyStamps.map((item) => (
                <div
                  key={item.id}
                  onClick={() => placeMyStampOnCanvas(item)}
                  className="group relative cursor-pointer p-2.5 rounded-xl border border-amber-500/40 bg-zinc-950/90 hover:border-amber-400 hover:bg-zinc-800/50 transition flex flex-col items-center justify-between min-h-[105px]"
                >
                  <button
                    onClick={(e) => handleDeleteMyStamp(e, item.id)}
                    className="absolute top-1.5 right-1.5 text-zinc-600 hover:text-rose-400 p-1 opacity-0 group-hover:opacity-100 transition rounded hover:bg-zinc-900 cursor-pointer text-xs"
                    title="マイスタンプから削除"
                  >
                    🗑️
                  </button>

                  <div className="w-14 h-14 rounded-lg flex items-center justify-center p-1 group-hover:scale-105 transition">
                    {item.thumbnail ? (
                      <img src={item.thumbnail} alt={item.name} className="max-w-full max-h-full object-contain" />
                    ) : (
                      <span className="text-2xl">⭐</span>
                    )}
                  </div>

                  <div className="text-center w-full mt-1.5">
                    <div className="text-[11px] font-bold text-amber-300 truncate">
                      ⭐ {item.name}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* B. 通常スタンプカード */}
          {activeCategory !== 'custom' && (
            <>
              {filteredStamps.map((stamp) => (
                <div
                  key={stamp.id}
                  onClick={() => placeStampItem(stamp)}
                  className="group cursor-pointer p-2.5 rounded-xl border border-zinc-800 bg-zinc-950 hover:border-amber-500/80 hover:bg-zinc-800/40 transition flex flex-col items-center justify-between min-h-[105px]"
                >
                  <div className="w-14 h-14 rounded-lg flex items-center justify-center p-1 group-hover:scale-110 transition text-center select-none">
                    {stamp.display && stamp.display.length <= 4 ? (
                      <span className="text-4xl">{stamp.display}</span>
                    ) : (
                      <span className="text-[11px] font-bold text-zinc-300 bg-zinc-900 px-2 py-1 rounded border border-zinc-700 line-clamp-2 leading-tight">
                        {stamp.display}
                      </span>
                    )}
                  </div>

                  <div className="text-center w-full mt-1.5">
                    <div className="text-[11px] font-bold text-zinc-200 truncate group-hover:text-amber-300">
                      {stamp.name}
                    </div>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* 該当なし表示 */}
          {activeCategory === 'custom' && filteredMyStamps.length === 0 && (
            <div className="col-span-full py-14 flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs">
              <span className="text-3xl">⭐</span>
              <p className="font-bold text-zinc-400">登録されたマイスタンプがありません</p>
              <p className="text-[11px] text-zinc-500">
                キャンバス上の図形やスタンプを選んでから開くと、上部パネルからワンクリックで登録できます。
              </p>
            </div>
          )}

          {activeCategory !== 'custom' && filteredStamps.length === 0 && filteredMyStamps.length === 0 && (
            <div className="col-span-full py-14 flex flex-col items-center justify-center gap-2 text-zinc-500 text-xs">
              <span className="text-3xl">🔍</span>
              <p className="font-bold text-zinc-400">一致するスタンプが見つかりませんでした</p>
            </div>
          )}
        </div>

        {/* フッター */}
        <div className="px-6 py-2.5 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between text-xs text-zinc-400">
          <span>クリックでキャンバス中央にスタンプを配置します</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg font-bold cursor-pointer"
          >
            閉じる
          </button>
        </div>

      </div>
    </div>
  );
}

export default StampModal;