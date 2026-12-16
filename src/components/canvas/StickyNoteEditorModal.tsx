// src/components/canvas/StickyNoteEditorModal.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';

export interface StyleRange {
  start: number;
  end: number;
  style: {
    fontSize?: number;
    fontWeight?: string;
    underline?: boolean;
    linethrough?: boolean;
    fill?: string;
  };
}

interface StickyNoteEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialText: string;
  onSave: (newText: string, styleRanges: StyleRange[]) => void;
}

export function StickyNoteEditorModal({
  isOpen,
  onClose,
  initialText,
  onSave,
}: StickyNoteEditorModalProps) {
  const [mounted, setMounted] = useState(false);
  const [editText, setEditText] = useState(initialText);
  const [styleRanges, setStyleRanges] = useState<StyleRange[]>([]);
  const [hintMessage, setHintMessage] = useState<string>('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setEditText(initialText);
    setStyleRanges([]);
    setHintMessage('');
  }, [initialText, isOpen]);

  if (!isOpen || !mounted) return null;

  // ─────────────────────────────────────────────
  // 1. 選択した文字のみにスタイル適用
  // ─────────────────────────────────────────────
  const applyStyleToSelection = (styleProp: { [key: string]: any }) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    if (start === end) {
      setHintMessage('💡 文字をマウスでなぞって選択（ハイライト）してからボタンを押してください');
      setTimeout(() => setHintMessage(''), 3500);
      return;
    }

    setStyleRanges((prev) => [...prev, { start, end, style: styleProp }]);
    setHintMessage('✓ 選択した文字にスタイルを適用しました');
    setTimeout(() => setHintMessage(''), 2000);
  };

  // ─────────────────────────────────────────────
  // 2. 選択した行のみに連番・チェック・マルテン・星を適用
  // ─────────────────────────────────────────────
  const applyPrefixToSelectedLines = (
    prefixType: 'checkbox' | 'number' | 'circle_num' | 'bullet_dot' | 'bullet_black' | 'star' | 'star_empty'
  ) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const lines = editText.split('\n');
    let curPos = 0;

    const newLines = lines.map((line, idx) => {
      const lineStart = curPos;
      const lineEnd = curPos + line.length;
      curPos = lineEnd + 1;

      const isSelected = start <= lineEnd && end >= lineStart;
      const isCursorLine = start === end && start >= lineStart && start <= lineEnd;

      if (!isSelected && !isCursorLine) {
        return line;
      }

      const cleanLine = line.replace(/^([□☑・●★☆①-⑩]|\d+\.)\s*/, '');

      switch (prefixType) {
        case 'checkbox':
          return line.startsWith('□ ') ? `☑ ${cleanLine}` : line.startsWith('☑ ') ? cleanLine : `□ ${cleanLine}`;
        case 'number':
          return `${idx + 1}. ${cleanLine}`;
        case 'circle_num': {
          const circleNums = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
          return `${circleNums[idx] || `${idx + 1}.`} ${cleanLine}`;
        }
        case 'bullet_dot':
          return line.startsWith('・ ') ? cleanLine : `・ ${cleanLine}`;
        case 'bullet_black':
          return line.startsWith('● ') ? cleanLine : `● ${cleanLine}`;
        case 'star':
          return line.startsWith('★ ') ? cleanLine : `★ ${cleanLine}`;
        case 'star_empty':
          return line.startsWith('☆ ') ? cleanLine : `☆ ${cleanLine}`;
        default:
          return line;
      }
    });

    setEditText(newLines.join('\n'));
    setHintMessage('✓ 選択行の記号を更新しました');
    setTimeout(() => setHintMessage(''), 2000);
  };

  // プレビュー生成
  const renderStyledPreview = () => {
    if (!editText) return <span className="text-zinc-600 italic">（文字が入力されていません）</span>;

    const charStyles: Array<{ [key: string]: any }> = Array.from(editText).map(() => ({}));
    styleRanges.forEach((range) => {
      for (let i = range.start; i < Math.min(range.end, charStyles.length); i++) {
        charStyles[i] = { ...charStyles[i], ...range.style };
      }
    });

    return Array.from(editText).map((char, idx) => {
      if (char === '\n') return <br key={idx} />;
      const s = charStyles[idx] || {};
      return (
        <span
          key={idx}
          style={{
            fontSize: s.fontSize ? `${s.fontSize}px` : '13px',
            fontWeight: s.fontWeight || 'normal',
            textDecoration: `${s.underline ? 'underline' : ''} ${s.linethrough ? 'line-through' : ''}`.trim() || 'none',
            color: s.fill || '#f4f4f5',
          }}
        >
          {char}
        </span>
      );
    });
  };

  // ★ createPortal で document.body 直下に描画（CAD枠の overflow を100%回避）
  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-lg p-5 shadow-2xl flex flex-col gap-3.5">
        
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <span className="text-base">📝</span>
            <span>ふせんの文字編集</span>
          </h3>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1 rounded hover:bg-zinc-800 transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* 1. 選択文字のみの書式バー */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 bg-zinc-950/80 border border-zinc-800 rounded-xl">
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-zinc-400 font-bold mr-1">文字:</span>
            {[
              { label: '小', size: 10 },
              { label: '標', size: 12 },
              { label: '中', size: 15 },
              { label: '大', size: 18 },
              { label: '特大', size: 22 },
            ].map((s) => (
              <button
                key={s.size}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyStyleToSelection({ fontSize: s.size });
                }}
                className="px-2 py-0.5 rounded text-xs bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 border-l border-zinc-800 pl-2">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyStyleToSelection({ fontWeight: 'bold' });
              }}
              className="w-6 h-6 rounded text-xs font-black bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
              title="太字"
            >
              B
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyStyleToSelection({ underline: true });
              }}
              className="w-6 h-6 rounded text-xs font-bold underline bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
              title="下線"
            >
              U
            </button>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                applyStyleToSelection({ linethrough: true });
              }}
              className="w-6 h-6 rounded text-xs font-bold line-through bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition cursor-pointer"
              title="取り消し線"
            >
              S
            </button>
          </div>

          <div className="flex items-center gap-1.5 border-l border-zinc-800 pl-2">
            {['#18181b', '#ffffff', '#dc2626', '#2563eb', '#16a34a', '#ea580c', '#7c3aed'].map((col) => (
              <button
                key={col}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyStyleToSelection({ fill: col });
                }}
                className="w-4 h-4 rounded-full border border-zinc-700 hover:scale-125 transition-transform cursor-pointer"
                style={{ backgroundColor: col }}
              />
            ))}
          </div>

          {styleRanges.length > 0 && (
            <button
              type="button"
              onClick={() => setStyleRanges([])}
              className="text-[10px] text-zinc-500 hover:text-zinc-300 underline ml-1 cursor-pointer"
            >
              解除
            </button>
          )}
        </div>

        {/* 2. 選択行のみの記号バー */}
        <div className="flex flex-wrap items-center gap-1.5 p-2 bg-zinc-950/50 border border-zinc-800/80 rounded-xl text-xs">
          <span className="text-[11px] text-amber-400 font-bold mr-1">行記号:</span>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyPrefixToSelectedLines('checkbox');
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-emerald-300 rounded border border-zinc-700 font-medium transition cursor-pointer"
          >
            ☑️ ToDo
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyPrefixToSelectedLines('circle_num');
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-sky-300 rounded border border-zinc-700 font-medium transition cursor-pointer"
          >
            ①②③
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyPrefixToSelectedLines('number');
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-sky-300 rounded border border-zinc-700 font-medium transition cursor-pointer"
          >
            1. 2. 3.
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyPrefixToSelectedLines('bullet_dot');
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-zinc-700 font-medium transition cursor-pointer"
          >
            ・ マルテン
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyPrefixToSelectedLines('bullet_black');
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded border border-zinc-700 font-medium transition cursor-pointer"
          >
            ● 黒丸
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              applyPrefixToSelectedLines('star');
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-yellow-300 rounded border border-zinc-700 font-medium transition cursor-pointer"
          >
            ★ 星
          </button>

          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              const now = new Date();
              const dt = `[${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}] `;
              setEditText((prev) => dt + prev);
            }}
            className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-amber-300 rounded border border-zinc-700 font-medium transition cursor-pointer ml-auto"
          >
            📅 日時
          </button>
        </div>

        {hintMessage && (
          <div className="text-[11px] text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
            {hintMessage}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          rows={5}
          autoFocus
          placeholder="メモを入力...（装飾したい文字をドラッグ選択、または行を選んで上のボタンを押せます）"
          className="w-full p-3 bg-zinc-950 border border-zinc-700 rounded-xl text-zinc-100 text-xs focus:outline-none focus:border-amber-500 font-sans leading-relaxed resize-none"
        />

        <div className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-xl min-h-[50px] max-h-[85px] overflow-y-auto">
          <span className="text-[10px] text-zinc-500 font-bold block mb-1">【仕上がりプレビュー】</span>
          <div className="leading-relaxed select-none">{renderStyledPreview()}</div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-800">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
          >
            キャンセル
          </button>
          <button
            type="button"
            onClick={() => onSave(editText, styleRanges)}
            className="px-5 py-1.5 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-lg transition shadow-md cursor-pointer"
          >
            反映する ✓
          </button>
        </div>

      </div>
    </div>,
    document.body
  );
}

export default StickyNoteEditorModal;