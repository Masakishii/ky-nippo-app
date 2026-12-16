// src/components/canvas/SmartStampModal.tsx
'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, Calendar, Clock, Stamp, Save, Bookmark, Trash2, 
  RotateCw, Check, Layers
} from 'lucide-react';
import { 
  SmartStampConfig, 
  StampShape, 
  StampSeparator, 
  formatCurrentDate,
  createWavePath,
  getSavedStampTemplates,
  saveStampTemplate,
  deleteStampTemplate,
  StampTemplate
} from '@/lib/cadSmartStampEngine';

interface SmartStampModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyStamp: (config: SmartStampConfig) => void;
}

const PRESET_COLORS = ['#ef4444', '#dc2626', '#b91c1c', '#0284c7', '#059669', '#18181b'];

const PRESET_PHRASES = [
  '確認済', '承認', '検収済', '施工完了', '要確認', '回覧', '受領', '合否判定', '安全第一', '至急'
];

export function SmartStampModal({ isOpen, onClose, onApplyStamp }: SmartStampModalProps) {
  const [shape, setShape] = useState<StampShape>('double_circle');
  const [color, setColor] = useState('#ef4444');
  const [lineCount, setLineCount] = useState<1 | 2 | 3>(3);
  const [line1, setLine1] = useState('検収済');
  const [line2, setLine2] = useState('{DATE}');
  const [line3, setLine3] = useState('担当：山田');
  const [separator, setSeparator] = useState<StampSeparator>('solid');
  const [isDynamicDate, setIsDynamicDate] = useState(true);
  const [dateFormat, setDateFormat] = useState('YYYY/MM/DD');

  // 外装テンプレート保存関連
  const [templates, setTemplates] = useState<StampTemplate[]>([]);
  const [templateName, setTemplateName] = useState('');
  const [showSaveTmpl, setShowSaveTmpl] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTemplates(getSavedStampTemplates());
    }
  }, [isOpen]);

  const currentConfig: SmartStampConfig = useMemo(() => ({
    shape,
    color,
    lineCount,
    line1,
    line2,
    line3,
    separator,
    isDynamicDate,
    dateFormat,
  }), [shape, color, lineCount, line1, line2, line3, separator, isDynamicDate, dateFormat]);

  // テンプレート保存
  const handleSaveTemplate = () => {
    if (!templateName.trim()) {
      alert('テンプレート名称を入力してください。');
      return;
    }
    const updated = saveStampTemplate(templateName, currentConfig);
    setTemplates(updated);
    setTemplateName('');
    setShowSaveTmpl(false);
    alert('外装テンプレートを保存しました！');
  };

  // テンプレート読出
  const handleLoadTemplate = (t: StampTemplate) => {
    const c = t.config;
    setShape(c.shape);
    setColor(c.color);
    setLineCount(c.lineCount);
    setLine1(c.line1);
    setLine2(c.line2);
    setLine3(c.line3);
    setSeparator(c.separator);
    setIsDynamicDate(c.isDynamicDate);
    setDateFormat(c.dateFormat);
  };

  const handleDeleteTemplate = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (confirm('このテンプレートを削除しますか？')) {
      const updated = deleteStampTemplate(id);
      setTemplates(updated);
    }
  };

  if (!isOpen) return null;

  const previewDateStr = formatCurrentDate(dateFormat);
  const renderLineText = (text: string, fallback: string) => {
    if (!text) return fallback;
    return text.replace(/\{DATE\}/g, previewDateStr);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl flex flex-col md:flex-row overflow-hidden text-zinc-200 select-none max-h-[90vh]">
        
        {/* ── 左カラム: リアルタイム・プレビュー ＆ テンプレート ── */}
        <div className="w-full md:w-80 bg-zinc-900/60 p-5 border-b md:border-b-0 md:border-r border-zinc-800 flex flex-col items-center justify-between">
          <div className="w-full flex flex-col items-center">
            <span className="text-xs font-bold text-zinc-400 mb-3 uppercase tracking-wider flex items-center gap-1.5">
              <Stamp className="w-3.5 h-3.5 text-amber-400" />
              <span>スタンプ プレビュー</span>
            </span>

            {/* SVGリアルタイム描画プレビュー */}
            <div className="w-56 h-56 bg-zinc-950 rounded-2xl border border-zinc-800/80 shadow-inner flex items-center justify-center p-3 relative overflow-hidden">
              <svg width="200" height="200" viewBox="-80 -80 160 160" className="overflow-visible">
                {/* 外枠 */}
                {shape === 'circle' && (
                  <circle cx="0" cy="0" r="55" fill="rgba(255,255,255,0.95)" stroke={color} strokeWidth="3" />
                )}
                {shape === 'double_circle' && (
                  <>
                    <circle cx="0" cy="0" r="55" fill="rgba(255,255,255,0.95)" stroke={color} strokeWidth="3" />
                    <circle cx="0" cy="0" r="50" fill="transparent" stroke={color} strokeWidth="1.2" />
                  </>
                )}
                {shape === 'rect' && (
                  <rect x="-65" y={lineCount === 1 ? -28 : lineCount === 2 ? -42 : -55} width="130" height={lineCount === 1 ? 56 : lineCount === 2 ? 84 : 110} fill="rgba(255,255,255,0.95)" stroke={color} strokeWidth="3" />
                )}
                {shape === 'rounded_rect' && (
                  <rect x="-65" y={lineCount === 1 ? -28 : lineCount === 2 ? -42 : -55} width="130" height={lineCount === 1 ? 56 : lineCount === 2 ? 84 : 110} rx="12" ry="12" fill="rgba(255,255,255,0.95)" stroke={color} strokeWidth="3" />
                )}
                {shape === 'none' && (
                  <rect x="-65" y={lineCount === 1 ? -28 : lineCount === 2 ? -42 : -55} width="130" height={lineCount === 1 ? 56 : lineCount === 2 ? 84 : 110} fill="rgba(255,255,255,0.85)" stroke="transparent" />
                )}

                {/* 区切り線 */}
                {separator !== 'none' && lineCount === 2 && (
                  separator === 'wave' ? (
                    <path d={createWavePath(-48, 0, 48, 7, 2.5)} stroke={color} strokeWidth="1.5" fill="none" />
                  ) : (
                    <line x1="-48" y1="0" x2="48" y2="0" stroke={color} strokeWidth="1.5" strokeDasharray={separator === 'dash' ? '5,3' : separator === 'dot' ? '2,3' : undefined} />
                  )
                )}

                {separator !== 'none' && lineCount === 3 && (
                  <>
                    {separator === 'wave' ? (
                      <>
                        <path d={createWavePath(-46, -17, 46, 7, 2)} stroke={color} strokeWidth="1.5" fill="none" />
                        <path d={createWavePath(-46, 17, 46, 7, 2)} stroke={color} strokeWidth="1.5" fill="none" />
                      </>
                    ) : (
                      <>
                        <line x1="-46" y1="-17" x2="46" y2="-17" stroke={color} strokeWidth="1.5" strokeDasharray={separator === 'dash' ? '5,3' : separator === 'dot' ? '2,3' : undefined} />
                        <line x1="-46" y1="17" x2="46" y2="17" stroke={color} strokeWidth="1.5" strokeDasharray={separator === 'dash' ? '5,3' : separator === 'dot' ? '2,3' : undefined} />
                      </>
                    )}
                  </>
                )}

                {/* テキスト行 */}
                {lineCount === 1 && (
                  <text x="0" y="7" textAnchor="middle" fill={color} fontSize="22" fontWeight="bold" fontFamily="sans-serif">
                    {renderLineText(line1, '承認')}
                  </text>
                )}

                {lineCount === 2 && (
                  <>
                    <text x="0" y="-13" textAnchor="middle" fill={color} fontSize="16" fontWeight="bold" fontFamily="sans-serif">
                      {renderLineText(line1, '確認済')}
                    </text>
                    <text x="0" y="22" textAnchor="middle" fill={color} fontSize="13" fontWeight="bold" fontFamily="sans-serif">
                      {renderLineText(line2, previewDateStr)}
                    </text>
                  </>
                )}

                {lineCount === 3 && (
                  <>
                    <text x="0" y="-30" textAnchor="middle" fill={color} fontSize="15" fontWeight="bold" fontFamily="sans-serif">
                      {renderLineText(line1, '検収済')}
                    </text>
                    <text x="0" y="5" textAnchor="middle" fill={color} fontSize="12" fontWeight="bold" fontFamily="sans-serif">
                      {renderLineText(line2, previewDateStr)}
                    </text>
                    <text x="0" y="40" textAnchor="middle" fill={color} fontSize="14" fontWeight="bold" fontFamily="sans-serif">
                      {renderLineText(line3, '担当：山田')}
                    </text>
                  </>
                )}
              </svg>
            </div>

            {isDynamicDate && (
              <div className="flex items-center gap-1.5 mt-2.5 px-2.5 py-1 bg-amber-500/10 border border-amber-500/30 rounded-full text-[11px] text-amber-300 font-semibold animate-pulse">
                <RotateCw className="w-3 h-3" />
                <span>出力時に現在日時に自動更新</span>
              </div>
            )}
          </div>

          {/* 外装テンプレート一覧 */}
          <div className="w-full mt-4 pt-3 border-t border-zinc-800">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-400 mb-2">
              <span className="flex items-center gap-1"><Bookmark className="w-3.5 h-3.5 text-blue-400" /> 外装テンプレート</span>
              <button onClick={() => setShowSaveTmpl(!showSaveTmpl)} className="text-blue-400 hover:text-blue-300 font-semibold cursor-pointer">
                {showSaveTmpl ? '閉じる' : '＋現在の外装を保存'}
              </button>
            </div>

            {showSaveTmpl && (
              <div className="flex items-center gap-1.5 mb-2 bg-zinc-950 p-1.5 rounded-lg border border-zinc-700 animate-in fade-in">
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder="テンプレート名 (例: 検査印-丸)"
                  className="flex-1 bg-transparent px-2 py-1 text-xs outline-none text-white"
                />
                <button onClick={handleSaveTemplate} className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs text-white font-bold cursor-pointer">
                  保存
                </button>
              </div>
            )}

            <div className="flex flex-col gap-1 max-h-32 overflow-y-auto pr-1">
              {templates.length === 0 ? (
                <span className="text-[11px] text-zinc-500 text-center py-2">保存された外装がありません</span>
              ) : (
                templates.map((tmpl) => (
                  <div
                    key={tmpl.id}
                    onClick={() => handleLoadTemplate(tmpl)}
                    className="flex items-center justify-between p-1.5 bg-zinc-950/80 hover:bg-zinc-800 rounded border border-zinc-800 hover:border-blue-500/50 cursor-pointer transition text-xs group"
                  >
                    <span className="truncate font-medium text-zinc-300 group-hover:text-white">{tmpl.name}</span>
                    <button onClick={(e) => handleDeleteTemplate(e, tmpl.id)} className="p-1 hover:text-red-400 text-zinc-600">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* ── 右カラム: 詳細設定フォーム ── */}
        <div className="flex-1 p-5 flex flex-col justify-between overflow-y-auto">
          
          <div className="flex flex-col gap-4">
            
            {/* ヘッダー */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white">日付・テキストスタンプ作成</h3>
                <p className="text-xs text-zinc-400 mt-0.5">外形・行数・区切り線・日付形式を自由に組み合わせて作成できます</p>
              </div>
              <button onClick={onClose} className="p-1.5 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* ① 外形 ＆ カラー */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1.5">外枠形状</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'double_circle', l: '二重丸' },
                    { id: 'circle', l: '丸印' },
                    { id: 'rounded_rect', l: '角丸四角' },
                    { id: 'rect', l: '四角印' },
                    { id: 'none', l: '枠なし' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setShape(s.id as StampShape)}
                      className={`py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                        shape === s.id ? 'bg-blue-600 border-blue-400 text-white shadow' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {s.l}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1.5">インク色 (カラー)</label>
                <div className="flex items-center gap-2 pt-1">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c}
                      onClick={() => setColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${color === c ? 'scale-125 border-white ring-2 ring-blue-500' : 'border-zinc-800'}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* ② 行数 ＆ 区切り線 */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1.5">行数</label>
                <div className="flex items-center gap-1.5">
                  {([1, 2, 3] as const).map((cnt) => (
                    <button
                      key={cnt}
                      onClick={() => setLineCount(cnt)}
                      className={`flex-1 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition ${
                        lineCount === cnt ? 'bg-blue-600 border-blue-400 text-white shadow' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {cnt}行
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-300 block mb-1.5">行間の区切り線</label>
                <select
                  value={separator}
                  onChange={(e) => setSeparator(e.target.value as StampSeparator)}
                  disabled={lineCount === 1}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-zinc-200 outline-none cursor-pointer disabled:opacity-40"
                >
                  <option value="none">なし (余白のみ)</option>
                  <option value="solid">直線 (実線 ──)</option>
                  <option value="wave">波線 (〜〜)</option>
                  <option value="dash">破線 (┈┈)</option>
                  <option value="dot">点線 (････)</option>
                </select>
              </div>
            </div>

            {/* ③ 各行のテキスト入力 ＆ 日付挿入 */}
            <div className="flex flex-col gap-2.5 bg-zinc-900/40 p-3.5 rounded-xl border border-zinc-800">
              <div className="flex items-center justify-between text-xs font-bold text-zinc-300 mb-0.5">
                <span>各行の入力テキスト</span>
                <span className="text-[11px] text-zinc-500">※「{'{DATE}'}」は現在日付に置換</span>
              </div>

              {/* 1行目 */}
              <div className="flex items-center gap-2">
                <span className="w-12 text-xs font-semibold text-zinc-400">上段:</span>
                <input
                  type="text"
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="例: 確認済 / 承認 / 施工日"
                  className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-white outline-none focus:border-blue-500"
                />
                <button onClick={() => setLine1('{DATE}')} className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-xs rounded text-amber-300 cursor-pointer whitespace-nowrap">
                  日付挿入
                </button>
              </div>

              {/* 2行目 */}
              {lineCount >= 2 && (
                <div className="flex items-center gap-2">
                  <span className="w-12 text-xs font-semibold text-zinc-400">{lineCount === 2 ? '下段:' : '中段:'}</span>
                  <input
                    type="text"
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    placeholder="例: {DATE} / 担当者名"
                    className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-white outline-none focus:border-blue-500"
                  />
                  <button onClick={() => setLine2('{DATE}')} className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-xs rounded text-amber-300 cursor-pointer whitespace-nowrap">
                    日付挿入
                  </button>
                </div>
              )}

              {/* 3行目 */}
              {lineCount === 3 && (
                <div className="flex items-center gap-2">
                  <span className="w-12 text-xs font-semibold text-zinc-400">下段:</span>
                  <input
                    type="text"
                    value={line3}
                    onChange={(e) => setLine3(e.target.value)}
                    placeholder="例: 担当：山田 / 合格"
                    className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-white outline-none focus:border-blue-500"
                  />
                  <button onClick={() => setLine3('{DATE}')} className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-xs rounded text-amber-300 cursor-pointer whitespace-nowrap">
                    日付挿入
                  </button>
                </div>
              )}

              {/* 定型文クイック選択 */}
              <div className="flex items-center gap-1 flex-wrap pt-1.5 border-t border-zinc-800/80">
                <span className="text-[11px] text-zinc-500 mr-1">定型文:</span>
                {PRESET_PHRASES.map((ph) => (
                  <button
                    key={ph}
                    onClick={() => {
                      if (lineCount === 1) setLine1(ph);
                      else setLine1(ph);
                    }}
                    className="px-2 py-0.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                  >
                    {ph}
                  </button>
                ))}
              </div>
            </div>

            {/* ④ 日付形式 ＆ 自動更新設定 */}
            <div className="flex flex-col gap-2.5 bg-zinc-900/40 p-3.5 rounded-xl border border-zinc-800">
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">日付の表示形式</label>
                  <select
                    value={dateFormat}
                    onChange={(e) => setDateFormat(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none cursor-pointer"
                  >
                    <option value="YYYY/MM/DD">西暦: 2026/10/31</option>
                    <option value="YYYY.MM.DD">ドット: 2026.10.31</option>
                    <option value="YYYY-MM-DD">ハイフン: 2026-10-31</option>
                    <option value="YYYY年MM月DD日">漢字: 2026年10月31日</option>
                    <option value="R.MM.DD">和暦: R8.10.31</option>
                    <option value="YYYY/MM/DD HH:mm">日時付き: 2026/10/31 20:46</option>
                    <option value="MM/DD HH:mm">月日時刻: 10/31 20:46</option>
                  </select>
                </div>

                <div className="pt-4">
                  <label className="flex items-center gap-2 cursor-pointer bg-zinc-950/80 px-3 py-2 rounded-lg border border-zinc-700/80 hover:border-amber-500 transition">
                    <input
                      type="checkbox"
                      checked={isDynamicDate}
                      onChange={(e) => setIsDynamicDate(e.target.checked)}
                      className="accent-amber-500 w-4 h-4 cursor-pointer"
                    />
                    <div>
                      <span className="font-bold text-xs text-amber-300 block">自動更新スタンプにする</span>
                      <span className="text-[10px] text-zinc-400 block leading-tight">出力・再開時に常に最新の日付へ自動更新</span>
                    </div>
                  </label>
                </div>
              </div>
            </div>

          </div>

          {/* モーダルフッター */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800 mt-4">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              キャンセル
            </button>
            <button
              onClick={() => {
                onApplyStamp(currentConfig);
                onClose();
              }}
              className="flex items-center gap-1.5 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-blue-900/40 cursor-pointer transition ring-1 ring-blue-400/50"
            >
              <Stamp className="w-4 h-4" />
              <span>図面にスタンプを配置</span>
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}

export default SmartStampModal;