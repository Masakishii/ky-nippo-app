// src/components/canvas/TableEditorPanel.tsx
'use client';

import React, { useState, useRef, useEffect } from 'react';
import * as fabric from 'fabric';
import {
  Table as TableIcon, Plus, Trash2, X, Calculator, FileSpreadsheet,
  Download, Upload, MapPin, AlignLeft, AlignCenter, AlignRight,
  Hash, Bold, Palette, Type, ClipboardPaste, ListOrdered, Combine,
  SplitSquareVertical, BookmarkPlus, Shapes
} from 'lucide-react';
import {
  CadTableData, TableColumnType, HorizontalAlign, VerticalAlign, BorderLineType,
  downloadTableAsCsv, parseCSVToTableData, createPinSummaryTableData,
  createShapeQuantityTableData, parseTsvToTableData
} from '@/lib/cadTableEngine';

export interface TableEditorPanelProps {
  isOpen: boolean;
  onClose: () => void;
  tableData: CadTableData;
  onUpdateTableData: (data: CadTableData) => void;
  onInsertToCanvas: (data: CadTableData) => void;
  canvas?: fabric.Canvas | null;
  scaleDenominator?: number;
  customPxPerMm?: number | null;
}

export function TableEditorPanel({
  isOpen,
  onClose,
  tableData,
  onUpdateTableData,
  onInsertToCanvas,
  canvas,
  scaleDenominator = 100,
  customPxPerMm = null,
}: TableEditorPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ r: number; c: number } | null>(null);

  const [savedTemplates, setSavedTemplates] = useState<{ name: string; data: CadTableData }[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('cad_table_templates');
      if (raw) setSavedTemplates(JSON.parse(raw));
    } catch {
      // ignore
    }
  }, []);

  if (!isOpen) return null;

  const handleTitleChange = (title: string) => {
    onUpdateTableData({ ...tableData, title });
  };

  const handleCellChange = (rowIndex: number, colIndex: number, value: any) => {
    const newRows = tableData.rows.map((row, rIdx) => {
      if (rIdx === rowIndex) {
        const newRow = [...row];
        newRow[colIndex] = value;
        return newRow;
      }
      return row;
    });
    onUpdateTableData({ ...tableData, rows: newRows });
  };

  const handleUpdateCellMeta = (updates: { color?: string; fontSize?: number; bold?: boolean }) => {
    if (!selectedCell) return;
    const key = `${selectedCell.r}_${selectedCell.c}`;
    const currentMeta = tableData.cellMeta?.[key] || {};
    const newMeta = {
      ...tableData.cellMeta,
      [key]: { ...currentMeta, ...updates },
    };
    onUpdateTableData({ ...tableData, cellMeta: newMeta });
  };

  const handleMergeRight = () => {
    if (!selectedCell || selectedCell.c >= tableData.columns.length - 1) return;
    const key = `${selectedCell.r}_${selectedCell.c}`;
    const currentMeta = tableData.cellMeta?.[key] || {};
    const colspan = (currentMeta.colspan || 1) + 1;
    onUpdateTableData({
      ...tableData,
      cellMeta: {
        ...tableData.cellMeta,
        [key]: { ...currentMeta, colspan },
      },
    });
  };

  const handleMergeDown = () => {
    if (!selectedCell || selectedCell.r >= tableData.rows.length - 1) return;
    const key = `${selectedCell.r}_${selectedCell.c}`;
    const currentMeta = tableData.cellMeta?.[key] || {};
    const rowspan = (currentMeta.rowspan || 1) + 1;
    onUpdateTableData({
      ...tableData,
      cellMeta: {
        ...tableData.cellMeta,
        [key]: { ...currentMeta, rowspan },
      },
    });
  };

  const handleUnmerge = () => {
    if (!selectedCell) return;
    const key = `${selectedCell.r}_${selectedCell.c}`;
    if (!tableData.cellMeta?.[key]) return;
    const newMeta = { ...tableData.cellMeta };
    delete newMeta[key].colspan;
    delete newMeta[key].rowspan;
    onUpdateTableData({ ...tableData, cellMeta: newMeta });
  };

  const handleAutoNumbering = () => {
    const newRows = tableData.rows.map((row, idx) => {
      const newRow = [...row];
      newRow[0] = (idx + 1).toString();
      return newRow;
    });
    onUpdateTableData({ ...tableData, rows: newRows });
  };

  const handlePasteFromExcel = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        alert('クリップボードにデータがありません。Excelでコピーしてから実行してください。');
        return;
      }
      const updated = parseTsvToTableData(text, tableData, selectedCell || undefined);
      onUpdateTableData(updated);
    } catch {
      alert('クリップボードの読み取りが拒否されました。エディタ内で Ctrl + V を直接お試しください。');
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && !(e.target instanceof HTMLInputElement)) {
      handlePasteFromExcel();
    }
  };

  const handleExtractShapeQuantities = () => {
    if (!canvas) {
      alert('キャンバスが見つかりません');
      return;
    }
    const shapeTable = createShapeQuantityTableData(canvas, scaleDenominator, customPxPerMm);
    onUpdateTableData(shapeTable);
  };

  const handleSaveAsTemplate = () => {
    const name = prompt('このテーブルのテンプレート名を入力してください:', tableData.title || '標準仕上表');
    if (!name) return;
    const newTemplates = [...savedTemplates.filter((t) => t.name !== name), { name, data: tableData }];
    setSavedTemplates(newTemplates);
    localStorage.setItem('cad_table_templates', JSON.stringify(newTemplates));
    alert(`テンプレート「${name}」を保存しました。`);
  };

  const handleLoadTemplate = (name: string) => {
    const t = savedTemplates.find((item) => item.name === name);
    if (t) onUpdateTableData(t.data);
  };

  const handleAddRow = () => {
    const newRow = tableData.columns.map((col, idx) => {
      if (idx === 0) return (tableData.rows.length + 1).toString();
      if (col.type === 'checkbox') return false;
      if (col.type === 'slider') return 0;
      if (col.type === 'number') return 0;
      if (col.type === 'date') return new Date().toISOString().split('T')[0];
      return '';
    });
    onUpdateTableData({ ...tableData, rows: [...tableData.rows, newRow] });
  };

  const handleDeleteRow = (rowIndex: number) => {
    if (tableData.rows.length <= 1) return;
    const newRows = tableData.rows.filter((_, idx) => idx !== rowIndex);
    onUpdateTableData({ ...tableData, rows: newRows });
    if (selectedCell?.r === rowIndex) setSelectedCell(null);
  };

  const handleAddColumn = () => {
    const newColId = `col_${Date.now()}`;
    const newColumns = [
      ...tableData.columns,
      {
        id: newColId,
        header: `項目 ${tableData.columns.length + 1}`,
        type: 'text' as TableColumnType,
        width: 120,
        align: 'left' as HorizontalAlign,
        valign: 'middle' as VerticalAlign,
      },
    ];
    const newRows = tableData.rows.map((row) => [...row, '']);
    onUpdateTableData({ ...tableData, columns: newColumns, rows: newRows });
  };

  const handleDeleteColumn = (colIndex: number) => {
    if (tableData.columns.length <= 1) return;
    const newColumns = tableData.columns.filter((_, idx) => idx !== colIndex);
    const newRows = tableData.rows.map((row) => row.filter((_, idx) => idx !== colIndex));
    onUpdateTableData({ ...tableData, columns: newColumns, rows: newRows });
    if (selectedCell?.c === colIndex) setSelectedCell(null);
  };

  const handleUpdateColumn = (colIndex: number, updates: Partial<typeof tableData.columns[0]>) => {
    const newColumns = tableData.columns.map((col, idx) => {
      if (idx === colIndex) return { ...col, ...updates };
      return col;
    });
    onUpdateTableData({ ...tableData, columns: newColumns });
  };

  // ★ 計算ボタンを押した時だけ、合計行をONにして集計値をセット
  const handleComputeTotals = (mode: 'sum' | 'avg') => {
    const computedValues = tableData.columns.map((col, colIdx) => {
      if (colIdx === 0) return mode === 'sum' ? '合計' : '平均';

      if (col.type === 'checkbox') {
        const checkedCount = tableData.rows.filter((r) => r[colIdx] === true || r[colIdx] === 'true').length;
        return `${checkedCount}/${tableData.rows.length} 済`;
      }

      if (col.type === 'slider') {
        const values = tableData.rows.map((r) => Number(r[colIdx]) || 0);
        const avg = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
        return `平均 ${avg}%`;
      }

      const numbers = tableData.rows
        .map((r) => Number(String(r[colIdx] ?? '').replace(/[,¥円]/g, '').trim()))
        .filter((n) => !isNaN(n));

      if (numbers.length > 0) {
        if (mode === 'sum') {
          const sum = numbers.reduce((a, b) => a + b, 0);
          return Number.isInteger(sum) ? sum.toLocaleString() : sum.toFixed(2);
        } else {
          const avg = numbers.reduce((a, b) => a + b, 0) / numbers.length;
          return avg.toFixed(2);
        }
      }

      return '-';
    });

    onUpdateTableData({
      ...tableData,
      showTotalRow: true, // ★ 計算実行時に表示
      totalRowLabel: mode === 'sum' ? '合計' : '平均',
      totalRowValues: computedValues,
    });
  };

  const handleExportCsv = () => downloadTableAsCsv(tableData, `${tableData.title || 'table_export'}.csv`);
  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        const importedData = parseCSVToTableData(text, file.name.replace(/\.[^/.]+$/, ''));
        onUpdateTableData(importedData);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const currentCellMeta = selectedCell ? tableData.cellMeta?.[`${selectedCell.r}_${selectedCell.c}`] : null;

  return (
    <div
      onKeyDown={handleEditorKeyDown}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 select-none animate-in fade-in"
    >
      <div className="flex flex-col w-full max-w-6xl h-[90vh] bg-zinc-900 border border-zinc-700 rounded-lg shadow-2xl overflow-hidden text-zinc-200">
        
        {/* ── 1. ヘッダー ── */}
        <div className="flex items-center justify-between px-5 py-2 border-b border-zinc-800 bg-zinc-950">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-600/20 text-blue-400 rounded border border-blue-500/30">
              <TableIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">CAD図面表エディタ</h2>
              <p className="text-[10px] text-zinc-400">Excel貼付・セル結合・オートナンバー・数量拾い出し・数式計算</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={handlePasteFromExcel}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-600/50 rounded text-xs font-bold transition cursor-pointer shadow-sm"
              title="Excelでコピーしたセル範囲を貼り付け"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Excel貼付</span>
            </button>

            <button
              onClick={handleExtractShapeQuantities}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-indigo-950/60 hover:bg-indigo-900/80 text-indigo-300 border border-indigo-600/50 rounded text-xs font-bold transition cursor-pointer shadow-sm"
              title="図面の線分長・面積・個数を自動集計"
            >
              <Shapes className="w-3.5 h-3.5" />
              <span>数量拾い出し</span>
            </button>

            <button
              onClick={() => {
                if (canvas) onUpdateTableData(createPinSummaryTableData(canvas, tableData.title || '部材集計表'));
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-amber-950/60 hover:bg-amber-900/80 text-amber-300 border border-amber-600/50 rounded text-xs font-bold transition cursor-pointer shadow-sm"
              title="配置ピンを集計"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>ピン集計</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1 px-2 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded text-xs transition cursor-pointer border border-zinc-700"
            >
              <Download className="w-3 h-3 text-emerald-400" />
              <span>CSV書出</span>
            </button>

            <label className="flex items-center gap-1 px-2 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded text-xs transition cursor-pointer border border-zinc-700">
              <Upload className="w-3 h-3 text-cyan-400" />
              <span>CSV読込</span>
              <input ref={fileInputRef} type="file" accept=".csv,.txt" onChange={handleImportCsv} className="hidden" />
            </label>

            <button
              onClick={handleSaveAsTemplate}
              className="flex items-center gap-1 px-2 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded text-xs transition cursor-pointer border border-zinc-700"
            >
              <BookmarkPlus className="w-3 h-3 text-purple-400" />
              <span>雛形登録</span>
            </button>

            {savedTemplates.length > 0 && (
              <select
                onChange={(e) => handleLoadTemplate(e.target.value)}
                defaultValue=""
                className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1.5 text-xs text-purple-300 font-bold outline-none cursor-pointer"
              >
                <option value="" disabled>📁 雛形呼出...</option>
                {savedTemplates.map((t) => (
                  <option key={t.name} value={t.name}>{t.name}</option>
                ))}
              </select>
            )}

            <button
              onClick={() => onInsertToCanvas(tableData)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded text-xs font-bold shadow transition cursor-pointer ml-1"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>図面に配置・更新</span>
            </button>

            <button onClick={onClose} className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded transition cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ── 2. サブコントロールバー ── */}
        <div className="flex items-center justify-between px-5 py-2 border-b border-zinc-800 bg-zinc-900/95 text-xs gap-3 overflow-x-auto flex-wrap">
          
          <div className="flex items-center gap-1.5">
            <span className="text-zinc-400 font-medium">表題:</span>
            <input
              type="text"
              value={tableData.title || ''}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="例: 部材数量集計表"
              className="px-2.5 py-1 bg-zinc-800 border border-zinc-700 rounded text-white font-bold outline-none focus:border-blue-500 w-44"
            />
          </div>

          <button
            onClick={handleAutoNumbering}
            className="flex items-center gap-1 px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded text-xs font-semibold cursor-pointer shadow-sm"
          >
            <ListOrdered className="w-3.5 h-3.5 text-cyan-400" />
            <span>自動連番 No</span>
          </button>

          <div className="flex items-center gap-1.5 border-l border-zinc-800 pl-2.5">
            <span className="text-zinc-400 font-medium">罫線:</span>
            <input
              type="color"
              value={tableData.borderColor || '#3f3f46'}
              onChange={(e) => onUpdateTableData({ ...tableData, borderColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border border-zinc-700 bg-transparent p-0"
            />
            <select
              value={tableData.borderDashType || 'solid'}
              onChange={(e) => onUpdateTableData({ ...tableData, borderDashType: e.target.value as BorderLineType })}
              className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1 text-white text-[11px] outline-none cursor-pointer font-bold"
            >
              <option value="solid">実線 ──</option>
              <option value="double">二重線 ══</option>
              <option value="dash">破線 ┈┈</option>
              <option value="dot">点線 ････</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 border-l border-zinc-800 pl-2.5">
            <span className="text-zinc-400 font-medium">ヘッダー:</span>
            <input
              type="color"
              value={tableData.headerBgColor || '#18181b'}
              onChange={(e) => onUpdateTableData({ ...tableData, headerBgColor: e.target.value })}
              className="w-5 h-5 rounded cursor-pointer border border-zinc-700 bg-transparent p-0"
            />
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round((tableData.headerBgOpacity ?? 1) * 100)}
              onChange={(e) => onUpdateTableData({ ...tableData, headerBgOpacity: Number(e.target.value) / 100 })}
              className="w-14 accent-blue-500 cursor-pointer h-1.5 bg-zinc-700 rounded"
              title="ヘッダー透明度"
            />
          </div>

          <div className="flex items-center gap-1.5 border-l border-zinc-800 pl-2.5">
            <label className="flex items-center gap-1 cursor-pointer text-zinc-300 font-medium text-[11px]">
              <input
                type="checkbox"
                checked={tableData.useThousandsSeparator ?? true}
                onChange={(e) => onUpdateTableData({ ...tableData, useThousandsSeparator: e.target.checked })}
                className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
              />
              <Hash className="w-3 h-3 text-cyan-400" />
              <span>3桁区切り</span>
            </label>
          </div>

          {/* ★ 集計機能：デフォルトは未選択。ボタンクリックまたは行表示ONで稼働 */}
          <div className="flex items-center gap-1.5 border-l border-zinc-800 pl-2.5 ml-auto">
            <button
              onClick={() => handleComputeTotals('sum')}
              className="px-2 py-1 bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 rounded text-xs font-bold transition cursor-pointer shadow-sm flex items-center gap-1"
            >
              <Calculator className="w-3 h-3" />
              <span>Σ 合計計算</span>
            </button>

            <button
              onClick={() => handleComputeTotals('avg')}
              className="px-2 py-1 bg-purple-600/30 hover:bg-purple-600/50 text-purple-300 border border-purple-500/40 rounded text-xs font-bold transition cursor-pointer shadow-sm"
            >
              <span>⌀ 平均計算</span>
            </button>

            {/* ★ デフォルトOFFのチェックボックス */}
            <label className="flex items-center gap-1 cursor-pointer text-zinc-400 hover:text-white text-[11px] ml-1">
              <input
                type="checkbox"
                checked={Boolean(tableData.showTotalRow)}
                onChange={(e) => onUpdateTableData({ ...tableData, showTotalRow: e.target.checked })}
                className="w-3.5 h-3.5 accent-blue-600 rounded cursor-pointer"
              />
              <span>行表示</span>
            </label>
          </div>

        </div>

        {/* ── 3. 個別セル書式 ── */}
        {selectedCell && (
          <div className="flex items-center justify-between px-5 py-1.5 bg-blue-950/40 border-b border-blue-900/50 text-xs text-blue-200 animate-in fade-in flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="font-bold text-blue-300">
                セル [{selectedCell.r + 1}行, {tableData.columns[selectedCell.c]?.header}]:
              </span>
              
              <div className="flex items-center gap-1 ml-2">
                <button
                  onClick={handleMergeRight}
                  className="px-2 py-0.5 bg-blue-800 hover:bg-blue-700 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Combine className="w-3 h-3" />
                  <span>右結合</span>
                </button>
                <button
                  onClick={handleMergeDown}
                  className="px-2 py-0.5 bg-blue-800 hover:bg-blue-700 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Combine className="w-3 h-3" />
                  <span>下結合</span>
                </button>
                {(currentCellMeta?.colspan || currentCellMeta?.rowspan) && (
                  <button
                    onClick={handleUnmerge}
                    className="px-2 py-0.5 bg-red-800 hover:bg-red-700 text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <SplitSquareVertical className="w-3 h-3" />
                    <span>結合解除</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-blue-400" />
                <span>文字色:</span>
                <input
                  type="color"
                  value={currentCellMeta?.color || tableData.textColor || '#f4f4f5'}
                  onChange={(e) => handleUpdateCellMeta({ color: e.target.value })}
                  className="w-5 h-5 rounded cursor-pointer border border-zinc-700 bg-transparent p-0"
                />
              </div>

              <div className="flex items-center gap-1">
                <Type className="w-3.5 h-3.5 text-blue-400" />
                <span>サイズ:</span>
                <select
                  value={currentCellMeta?.fontSize || tableData.fontSize || 12}
                  onChange={(e) => handleUpdateCellMeta({ fontSize: Number(e.target.value) })}
                  className="bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-white text-[11px] outline-none cursor-pointer"
                >
                  <option value={10}>10px</option>
                  <option value={12}>12px</option>
                  <option value={14}>14px</option>
                  <option value={16}>16px</option>
                  <option value={18}>18px</option>
                </select>
              </div>

              <button
                onClick={() => handleUpdateCellMeta({ bold: !(currentCellMeta?.bold ?? false) })}
                className={`p-1 rounded cursor-pointer transition ${
                  currentCellMeta?.bold ? 'bg-blue-600 text-white font-bold' : 'bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
                title="太字"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={() => setSelectedCell(null)}
                className="text-[10px] text-zinc-400 hover:text-white underline cursor-pointer ml-2"
              >
                選択解除
              </button>
            </div>
          </div>
        )}

        {/* ── 4. テーブル表示・編集コンテナ ── */}
        <div className="flex-1 p-4 overflow-hidden flex flex-col bg-[#141416]">
          <div className="flex-1 flex flex-col min-h-0 bg-zinc-900 border border-zinc-800 rounded overflow-hidden shadow-inner">
            
            <div className="flex-1 overflow-x-auto overflow-y-auto relative">
              <table className="w-max min-w-full text-xs text-left border-collapse select-text font-sans">
                
                {/* ヘッダー */}
                <thead
                  style={{
                    backgroundColor: tableData.headerBgColor || '#18181b',
                    opacity: tableData.headerBgOpacity ?? 1,
                  }}
                  className="text-zinc-300 border-b border-zinc-800 sticky top-0 z-20 shadow-sm"
                >
                  <tr>
                    <th className="w-10 px-2 py-2 text-center text-zinc-500 font-mono border-r border-zinc-850 sticky left-0 z-30 bg-zinc-950">
                      #
                    </th>
                    {tableData.columns.map((col, colIdx) => (
                      <th
                        key={col.id || colIdx}
                        style={{ width: `${col.width || 120}px`, minWidth: `${col.width || 120}px` }}
                        className="px-2 py-1.5 border-r border-zinc-850 font-bold"
                      >
                        <div className="flex flex-col gap-1.5">
                          <input
                            type="text"
                            value={col.header}
                            onChange={(e) => handleUpdateColumn(colIdx, { header: e.target.value })}
                            className="bg-transparent text-white font-bold outline-none hover:bg-zinc-800/80 px-1 py-0.5 rounded text-xs"
                          />

                          <div className="flex items-center justify-between gap-1">
                            <select
                              value={col.type || 'text'}
                              onChange={(e) => handleUpdateColumn(colIdx, { type: e.target.value as TableColumnType })}
                              className="bg-zinc-800 text-[10px] text-zinc-300 rounded px-1 py-0.5 border border-zinc-700 outline-none cursor-pointer"
                            >
                              <option value="text">テキスト</option>
                              <option value="number">数値</option>
                              <option value="date">日付 📅</option>
                              <option value="checkbox">チェック</option>
                              <option value="slider">スライダー</option>
                            </select>

                            <div className="flex items-center bg-zinc-850 rounded p-0.5 border border-zinc-750">
                              <button
                                onClick={() => handleUpdateColumn(colIdx, { align: 'left' })}
                                className={`p-0.5 rounded ${col.align === 'left' ? 'bg-blue-600 text-white' : 'text-zinc-500'}`}
                                title="左揃え"
                              ><AlignLeft className="w-3 h-3" /></button>
                              <button
                                onClick={() => handleUpdateColumn(colIdx, { align: 'center' })}
                                className={`p-0.5 rounded ${col.align === 'center' ? 'bg-blue-600 text-white' : 'text-zinc-500'}`}
                                title="中央揃え"
                              ><AlignCenter className="w-3 h-3" /></button>
                              <button
                                onClick={() => handleUpdateColumn(colIdx, { align: 'right' })}
                                className={`p-0.5 rounded ${col.align === 'right' ? 'bg-blue-600 text-white' : 'text-zinc-500'}`}
                                title="右揃え"
                              ><AlignRight className="w-3 h-3" /></button>
                            </div>
                          </div>
                        </div>
                      </th>
                    ))}
                    <th className="w-10 px-2 py-2 text-center text-zinc-500">操作</th>
                  </tr>
                </thead>

                {/* データ行 */}
                <tbody className="divide-y divide-zinc-800/80 bg-zinc-900/60">
                  {tableData.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-zinc-800/50 transition">
                      <td className="px-2 py-1.5 text-center text-zinc-500 font-mono border-r border-zinc-850 sticky left-0 z-10 bg-zinc-950/95">
                        {rIdx + 1}
                      </td>

                      {tableData.columns.map((col, cIdx) => {
                        const cellVal = row[cIdx];
                        const meta = tableData.cellMeta?.[`${rIdx}_${cIdx}`];
                        const isSelected = selectedCell?.r === rIdx && selectedCell?.c === cIdx;

                        const hAlign = meta?.align || col.align || (col.type === 'number' ? 'right' : col.type === 'date' ? 'center' : 'left');
                        const vAlign = meta?.valign || col.valign || 'middle';

                        const cellFontSize = meta?.fontSize || tableData.fontSize || 12;
                        const cellColor = meta?.color || tableData.textColor || '#f4f4f5';
                        const isCellBold = meta?.bold ?? false;

                        return (
                          <td
                            key={cIdx}
                            onClick={() => setSelectedCell({ r: rIdx, c: cIdx })}
                            style={{ width: `${col.width || 120}px`, minWidth: `${col.width || 120}px` }}
                            className={`px-2 py-1 border-r border-zinc-850 cursor-pointer transition ${
                              isSelected ? 'bg-blue-600/20 ring-1 ring-inset ring-blue-500' : ''
                            } ${vAlign === 'top' ? 'align-top' : vAlign === 'bottom' ? 'align-bottom' : 'align-middle'}`}
                          >
                            {col.type === 'checkbox' ? (
                              <div className="flex items-center justify-center h-7">
                                <input
                                  type="checkbox"
                                  checked={Boolean(cellVal)}
                                  onChange={(e) => handleCellChange(rIdx, cIdx, e.target.checked)}
                                  className="w-4 h-4 accent-blue-600 rounded cursor-pointer"
                                />
                              </div>
                            ) : col.type === 'slider' ? (
                              <div className="flex items-center gap-2 h-7 px-1">
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  step={5}
                                  value={Number(cellVal) || 0}
                                  onChange={(e) => handleCellChange(rIdx, cIdx, Number(e.target.value))}
                                  className="w-full accent-blue-500 cursor-pointer h-1.5 bg-zinc-700 rounded-lg"
                                />
                                <span className="w-8 text-right font-mono text-[10px] text-blue-400 font-bold">
                                  {Number(cellVal) || 0}%
                                </span>
                              </div>
                            ) : col.type === 'date' ? (
                              <input
                                type="date"
                                value={String(cellVal ?? '')}
                                onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                                style={{ fontSize: `${cellFontSize}px`, color: cellColor, fontWeight: isCellBold ? 'bold' : 'normal' }}
                                className="w-full bg-transparent outline-none cursor-pointer text-center font-mono"
                              />
                            ) : (
                              <input
                                type="text"
                                value={typeof cellVal === 'boolean' ? '' : String(cellVal ?? '')}
                                onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                                placeholder="数式は =SUM(C1:C3) など"
                                style={{ fontSize: `${cellFontSize}px`, color: cellColor, fontWeight: isCellBold ? 'bold' : 'normal' }}
                                className={`w-full px-2 py-1 bg-transparent hover:bg-zinc-800/80 focus:bg-zinc-800 rounded outline-none border border-transparent focus:border-blue-500 ${
                                  hAlign === 'center' ? 'text-center' : hAlign === 'right' ? 'text-right font-mono' : 'text-left'
                                }`}
                              />
                            )}
                          </td>
                        );
                      })}

                      <td className="px-2 py-1 text-center">
                        <button
                          onClick={() => handleDeleteRow(rIdx)}
                          disabled={tableData.rows.length <= 1}
                          className="p-1 hover:text-red-400 text-zinc-500 disabled:opacity-20 cursor-pointer transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>

                {/* 合計行（★ showTotalRow が明示的に true の時だけ表示） */}
                {Boolean(tableData.showTotalRow) && (
                  <tfoot className="bg-zinc-950 font-bold border-t-2 border-zinc-700 text-blue-300 sticky bottom-0 z-20 shadow-md">
                    <tr>
                      <td className="px-2 py-2 text-center text-zinc-500 font-mono border-r border-zinc-850 sticky left-0 z-30 bg-zinc-950">
                        Σ
                      </td>
                      {tableData.columns.map((col, cIdx) => {
                        const totalVal = tableData.totalRowValues?.[cIdx] !== undefined
                          ? tableData.totalRowValues[cIdx]
                          : cIdx === 0 ? (tableData.totalRowLabel || '合計') : '-';

                        return (
                          <td
                            key={cIdx}
                            style={{ width: `${tableData.columns[cIdx]?.width || 120}px`, minWidth: `${tableData.columns[cIdx]?.width || 120}px` }}
                            className={`px-3 py-2 border-r border-zinc-850 font-bold ${
                              cIdx === 0
                                ? 'text-white sticky left-10 z-10 bg-zinc-950 text-center'
                                : col.align === 'right' || col.type === 'number'
                                ? 'text-right font-mono text-cyan-300'
                                : 'text-center text-emerald-300'
                            }`}
                          >
                            {totalVal}
                          </td>
                        );
                      })}
                      <td className="px-2 py-2" />
                    </tr>
                  </tfoot>
                )}

              </table>
            </div>

            {/* 下部 追加バー */}
            <div className="flex items-center justify-between p-2.5 border-t border-zinc-800 bg-zinc-950">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAddRow}
                  className="flex items-center gap-1.5 px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-white rounded text-xs font-semibold cursor-pointer transition shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-blue-400" />
                  <span>行を追加</span>
                </button>
                <button
                  onClick={handleAddColumn}
                  className="flex items-center gap-1.5 px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-white rounded text-xs font-semibold cursor-pointer transition shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>列を追加</span>
                </button>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono">
                {tableData.rows.length} 行 × {tableData.columns.length} 列 (Ctrl + V でExcel貼付可能)
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}

export default TableEditorPanel;