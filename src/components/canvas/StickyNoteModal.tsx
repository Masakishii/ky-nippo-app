// src/components/canvas/StickyNoteModal.tsx
'use client';

import React, { useState, useMemo } from 'react';
import * as fabric from 'fabric';
import {
  STICKY_PRESETS,
  StickyPreset,
  createStickyNoteObject,
  StickyShapeType,
} from '@/lib/cadStickyNote';

interface StickyNoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  canvas: fabric.Canvas | null;
}

export function StickyNoteModal({ isOpen, onClose, canvas }: StickyNoteModalProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedShapeType, setSelectedShapeType] = useState<string>('all');
  const [selectedColor, setSelectedColor] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [withDateTime, setWithDateTime] = useState<boolean>(false);
  const [withCheckbox, setWithCheckbox] = useState<boolean>(false);

  // カテゴリ切り替え時は形状・色をリセット
  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setSelectedShapeType('all');
    setSelectedColor('all');
  };

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedShapeType('all');
    setSelectedColor('all');
    setSearchQuery('');
  };

  // 全216種類の絞り込み
  const filteredPresets = useMemo(() => {
    return STICKY_PRESETS.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedShapeType !== 'all' && p.shapeType !== selectedShapeType) return false;
      if (selectedColor !== 'all' && p.colorFamily !== selectedColor) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!p.name.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [selectedCategory, selectedShapeType, selectedColor, searchQuery]);

  if (!isOpen) return null;

  const handlePlaceSticky = (preset: StickyPreset) => {
    if (!canvas) return;
    const center = canvas.getVpCenter ? canvas.getVpCenter() : { x: 350, y: 300 };

    const stickyObj = createStickyNoteObject({
      presetId: preset.id,
      shapeType: preset.shapeType,
      x: center.x,
      y: center.y,
      withDateTime,
      withCheckbox,
    });

    canvas.add(stickyObj);
    canvas.setActiveObject(stickyObj);
    canvas.requestRenderAll();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        
        {/* ヘッダー */}
        <div className="flex items-center justify-between px-6 py-3.5 border-b border-zinc-800 bg-zinc-950/70">
          <div className="flex items-center gap-3">
            <span className="text-xl">📝</span>
            <div>
              <h2 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                ふせん・手帳パレット
                <span className="text-[11px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/30 font-mono font-bold">
                  全{STICKY_PRESETS.length}種デザイン
                </span>
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-zinc-800 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* オプション ＆ 検索 */}
        <div className="px-6 py-2.5 bg-zinc-950/40 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 cursor-pointer text-zinc-300 hover:text-amber-300 select-none">
              <input
                type="checkbox"
                checked={withDateTime}
                onChange={(e) => setWithDateTime(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>📅 日時スタンプ付き</span>
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-zinc-300 hover:text-amber-300 select-none">
              <input
                type="checkbox"
                checked={withCheckbox}
                onChange={(e) => setWithCheckbox(e.target.checked)}
                className="accent-amber-500 rounded cursor-pointer"
              />
              <span>☑️ チェックボックス付き</span>
            </label>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-xs">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 弓型、方眼、ToDoなどで検索..."
              className="w-full px-3 py-1 bg-zinc-950 border border-zinc-700 rounded-lg text-zinc-200 text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        {/* カテゴリ ＆ 形状 ＆ カラーフィルター */}
        <div className="px-6 py-2 bg-zinc-900/60 border-b border-zinc-800 flex flex-col gap-2">
          {/* 大カテゴリ */}
          <div className="flex flex-wrap items-center gap-1 text-xs">
            {[
              { id: 'all', label: '🌈 すべて' },
              { id: 'arch', label: '🏹 弓型アーチ' },
              { id: 'shapes', label: '⭐ デザイン10形状' },
              { id: 'pastel', label: '🌸 王道パステル' },
              { id: 'template', label: '📐 方眼・ノート' },
              { id: 'stationery', label: '🪵 質感・文具' },
              { id: 'lifestyle', label: '🌿 日常・家事' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-amber-500 text-zinc-950 font-bold shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* 10種類の形状ボタン ＆ カラーチップ */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-800/60 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-zinc-500 mr-1">形状:</span>
              {[
                { id: 'all', label: '全形状' },
                { id: 'arch', label: '🏹 弓型' },
                { id: 'rounded', label: '▢ 角丸' },
                { id: 'rect', label: '▭ 四角' },
                { id: 'arrow', label: '🏷️ 矢印' },
                { id: 'bubble', label: '💬 吹き出し' },
                { id: 'circle', label: '🔘 丸' },
                { id: 'ribbon', label: '🎗️ リボン' },
                { id: 'hexagon', label: '⬡ 六角' },
                { id: 'dogear', label: '📄 折れ' },
                { id: 'wave', label: '〰️ 波' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedShapeType(s.id)}
                  className={`px-2 py-0.5 rounded text-[11px] transition cursor-pointer ${
                    selectedShapeType === s.id
                      ? 'bg-zinc-700 text-amber-300 font-bold border border-zinc-600'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* カラーパレット */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-500 mr-0.5">色:</span>
              {[
                { id: 'all', bg: '#52525b', title: '全色' },
                { id: 'yellow', bg: '#facc15', title: '黄' },
                { id: 'pink', bg: '#fb7185', title: '桃' },
                { id: 'green', bg: '#4ade80', title: '緑' },
                { id: 'blue', bg: '#38bdf8', title: '青' },
                { id: 'purple', bg: '#c084fc', title: '紫' },
                { id: 'orange', bg: '#fb923c', title: '橙' },
                { id: 'craft', bg: '#cb997e', title: 'クラフト' },
                { id: 'dark', bg: '#18181b', title: 'ダーク' },
                { id: 'white', bg: '#ffffff', title: '白' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedColor(c.id)}
                  title={c.title}
                  className={`w-4 h-4 rounded-full border transition-all cursor-pointer ${
                    selectedColor === c.id
                      ? 'ring-2 ring-amber-400 scale-125 border-white'
                      : 'border-black/30 opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c.bg }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* プレビューグリッド */}
        <div className="p-5 overflow-y-auto flex-1 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 bg-zinc-950/20">
          {filteredPresets.map((preset) => (
            <div
              key={preset.id}
              onClick={() => handlePlaceSticky(preset)}
              className="group cursor-pointer p-2.5 rounded-xl border border-zinc-800/90 bg-zinc-950 hover:border-amber-500/80 hover:bg-zinc-800/50 transition flex flex-col justify-between"
            >
              <div
                className={`w-full rounded-md relative overflow-hidden transition group-hover:scale-[1.02] shadow-sm flex flex-col justify-center ${
                  preset.shape === 'slim' ? 'h-11 px-2.5' : 'h-20 p-2.5'
                }`}
                style={{
                  backgroundColor: preset.bg,
                  borderColor: preset.border,
                  borderWidth: '1.2px',
                  borderStyle: 'solid',
                }}
              >
                {preset.hasTape && (
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-10 h-2.5 bg-white/65 border-b border-black/10 rounded-b" />
                )}
                {preset.hasPin && (
                  <div
                    className="absolute top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full border border-white"
                    style={{ backgroundColor: preset.border }}
                  />
                )}
                {preset.accentBar && (
                  <div
                    className="absolute left-1 top-1 bottom-1 w-1 rounded-full"
                    style={{ backgroundColor: preset.accentBar }}
                  />
                )}

                <div
                  className={`font-bold ${
                    preset.shape === 'slim'
                      ? 'text-[11px] pl-1.5 truncate'
                      : 'text-[10px] leading-tight line-clamp-3'
                  }`}
                  style={{ color: preset.textColor }}
                >
                  {withDateTime && <span className="opacity-70 block text-[8px]">[11/3]</span>}
                  {withCheckbox && <span>□ </span>}
                  {preset.name}
                </div>
              </div>

              <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-400">
                <span className="truncate">{preset.name}</span>
                <span className="text-amber-400/80 group-hover:text-amber-300 font-bold ml-1">＋</span>
              </div>
            </div>
          ))}

          {filteredPresets.length === 0 && (
            <div className="col-span-full py-16 flex flex-col items-center justify-center gap-3 text-zinc-400">
              <span className="text-2xl">🔍</span>
              <p className="text-xs">条件に一致するふせんが見つかりませんでした。</p>
              <button
                onClick={handleResetFilters}
                className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-xs font-bold transition cursor-pointer"
              >
                フィルターをリセットして全件表示
              </button>
            </div>
          )}
        </div>

        {/* フッター */}
        <div className="px-6 py-2.5 border-t border-zinc-800 bg-zinc-950/60 flex items-center justify-between text-xs text-zinc-400">
          <span>
            表示中: <strong className="text-amber-300 font-mono">{filteredPresets.length}</strong> / {STICKY_PRESETS.length} 種
          </span>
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

export default StickyNoteModal;