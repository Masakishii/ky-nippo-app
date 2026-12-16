// src/lib/cadTableEngine.ts
import * as fabric from 'fabric';

export type TableColumnType = 'text' | 'number' | 'date' | 'checkbox' | 'slider';
export type HorizontalAlign = 'left' | 'center' | 'right';
export type VerticalAlign = 'top' | 'middle' | 'bottom';
export type BorderLineType = 'solid' | 'dash' | 'dot' | 'double';

export interface TableColumn {
  id: string;
  header: string;
  width?: number;
  type?: TableColumnType;
  align?: HorizontalAlign;
  valign?: VerticalAlign;
  format?: string;
}

export interface TableCellMeta {
  align?: HorizontalAlign;
  valign?: VerticalAlign;
  bold?: boolean;
  color?: string;
  fontSize?: number;
  bg?: string;
  colspan?: number;
  rowspan?: number;
  formula?: string;
}

export interface CadTableData {
  title?: string;
  columns: TableColumn[];
  rows: (string | number | boolean)[][];
  cellMeta?: Record<string, TableCellMeta>;
  showTotalRow?: boolean;
  totalRowLabel?: string;
  totalRowValues?: (string | number)[];
  theme?: 'cad_dark' | 'arch_mono' | 'blueprint' | 'safety';
  // 枠線スタイル
  borderColor?: string;
  borderWidth?: number;
  borderDashType?: BorderLineType;
  // ヘッダー背景色 ＆ 透明度
  headerBgColor?: string;
  headerBgOpacity?: number;
  // 文字全体スタイル
  fontSize?: number;
  textColor?: string;
  // 3桁区切りフラグ
  useThousandsSeparator?: boolean;
}

export type TableData = CadTableData;

export function getDashArray(type?: BorderLineType): number[] | undefined {
  switch (type) {
    case 'dash': return [6, 4];
    case 'dot': return [2, 3];
    default: return undefined;
  }
}

// ──────────────────────────────────────────
// 1. 空テーブル・プリセット生成 (デフォルトは合計OFF)
// ──────────────────────────────────────────

export function createEmptyTable(rows: number = 4, cols: number = 3): CadTableData {
  const columns: TableColumn[] = Array.from({ length: cols }, (_, i) => ({
    id: `col_${i + 1}`,
    header: i === 0 ? 'No' : `項目 ${i + 1}`,
    width: i === 0 ? 60 : 120,
    type: (i === 0 ? 'number' : 'text') as TableColumnType,
    align: (i === 0 ? 'center' : 'left') as HorizontalAlign,
    valign: 'middle' as VerticalAlign,
  }));

  const rowData: (string | number | boolean)[][] = Array.from({ length: rows }, (_, r) =>
    columns.map((col, c) => (c === 0 ? (r + 1).toString() : ''))
  );

  return {
    title: '新規集計表',
    columns,
    rows: rowData,
    showTotalRow: false, // ★ デフォルト非表示
    totalRowLabel: '合計',
    borderColor: '#3f3f46',
    borderWidth: 1,
    borderDashType: 'solid',
    headerBgColor: '#18181b',
    headerBgOpacity: 1,
    fontSize: 12,
    useThousandsSeparator: true,
  };
}

export function createPresetTable(presetKey: string = 'material_list'): CadTableData {
  if (presetKey === 'finishing' || presetKey === '仕上表') {
    return {
      title: '外部・内部仕上表',
      columns: [
        { id: 'c1', header: '室名・部位', width: 130, type: 'text', align: 'left', valign: 'middle' },
        { id: 'c2', header: '床', width: 140, type: 'text', align: 'left', valign: 'middle' },
        { id: 'c3', header: '巾木', width: 100, type: 'text', align: 'left', valign: 'middle' },
        { id: 'c4', header: '壁', width: 150, type: 'text', align: 'left', valign: 'middle' },
        { id: 'c5', header: '天井', width: 150, type: 'text', align: 'left', valign: 'middle' },
      ],
      rows: [
        ['エントランスホール', '磁器質タイル貼', '同上 H=60', 'PB 12.5mm EP塗装', '化粧石膏ボード貼'],
        ['事務室', 'OAフロア+タイルカーペット', '木製巾木 H=60', 'PB 12.5mm ビニルクロス貼', '岩綿吸音板貼'],
        ['会議室', 'タイルカーペット貼', 'ソフト巾木 H=60', 'PB 12.5mm 吸音クロス貼', '岩綿吸音板貼'],
      ],
      showTotalRow: false, // ★ デフォルト非表示
      borderColor: '#3f3f46',
      borderWidth: 1,
      borderDashType: 'solid',
      headerBgColor: '#18181b',
      headerBgOpacity: 1,
      fontSize: 12,
      useThousandsSeparator: true,
    };
  }

  return {
    title: '材料・部材数量集計表',
    columns: [
      { id: 'c1', header: 'No', width: 50, type: 'number', align: 'center', valign: 'middle' },
      { id: 'c2', header: '品名・仕様', width: 150, type: 'text', align: 'left', valign: 'middle' },
      { id: 'c3', header: '規格・口径', width: 100, type: 'text', align: 'center', valign: 'middle' },
      { id: 'c4', header: '数量', width: 80, type: 'number', align: 'right', valign: 'middle' },
      { id: 'c5', header: '確認', width: 80, type: 'checkbox', align: 'center', valign: 'middle' },
      { id: 'c6', header: '進捗', width: 120, type: 'slider', align: 'center', valign: 'middle' },
    ],
    rows: [
      [1, 'スリーブ配管', 'φ100', 12, true, 100],
      [2, 'アンカーボルト', 'M16', 48, false, 80],
      [3, 'インサート金物', 'M12', 120, true, 100],
    ],
    showTotalRow: false, // ★ デフォルト非表示
    totalRowLabel: '合計',
    borderColor: '#3f3f46',
    borderWidth: 1,
    borderDashType: 'solid',
    headerBgColor: '#18181b',
    headerBgOpacity: 1,
    fontSize: 12,
    useThousandsSeparator: true,
  };
}

// ──────────────────────────────────────────
// 2. Excel風 数式・四則演算エンジン
// ──────────────────────────────────────────

function parseCellAddress(addr: string): { row: number; col: number } | null {
  const match = addr.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  const colLetters = match[1];
  const rowNum = parseInt(match[2], 10) - 1;
  let colNum = 0;
  for (let i = 0; i < colLetters.length; i++) {
    colNum = colNum * 26 + (colLetters.charCodeAt(i) - 64);
  }
  return { row: rowNum, col: colNum - 1 };
}

function parseCellRange(rangeStr: string): { row: number; col: number }[] {
  const parts = rangeStr.split(':');
  if (parts.length === 1) {
    const pt = parseCellAddress(parts[0]);
    return pt ? [pt] : [];
  }
  const start = parseCellAddress(parts[0]);
  const end = parseCellAddress(parts[1]);
  if (!start || !end) return [];

  const minR = Math.min(start.row, end.row);
  const maxR = Math.max(start.row, end.row);
  const minC = Math.min(start.col, end.col);
  const maxC = Math.max(start.col, end.col);

  const cells: { row: number; col: number }[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      cells.push({ row: r, col: c });
    }
  }
  return cells;
}

function getCellNumericValue(rows: (string | number | boolean)[][], r: number, c: number): number {
  if (!rows || r < 0 || r >= rows.length || c < 0 || c >= (rows[r]?.length || 0)) return 0;
  const val = rows[r][c];
  if (typeof val === 'number') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  const clean = String(val).replace(/[,¥円%]/g, '').trim();
  const num = parseFloat(clean);
  return isNaN(num) ? 0 : num;
}

export function evaluateFormula(formula: string, rows: (string | number | boolean)[][]): number {
  if (!formula.startsWith('=')) return 0;
  const expr = formula.substring(1).trim().toUpperCase();

  const sumMatch = expr.match(/^SUM\(([^)]+)\)$/);
  if (sumMatch) {
    const cells = parseCellRange(sumMatch[1]);
    return cells.reduce((acc, cell) => acc + getCellNumericValue(rows, cell.row, cell.col), 0);
  }

  const avgMatch = expr.match(/^AVERAGE\(([^)]+)\)$/);
  if (avgMatch) {
    const cells = parseCellRange(avgMatch[1]);
    if (cells.length === 0) return 0;
    const total = cells.reduce((acc, cell) => acc + getCellNumericValue(rows, cell.row, cell.col), 0);
    return total / cells.length;
  }

  const mathExpr = expr.replace(/([A-Z]+\d+)/g, (match) => {
    const pt = parseCellAddress(match);
    if (!pt) return '0';
    return String(getCellNumericValue(rows, pt.row, pt.col));
  });

  try {
    if (/^[0-9+\-*/().\s]+$/.test(mathExpr)) {
      // eslint-disable-next-line no-new-func
      return Function(`'use strict'; return (${mathExpr})`)();
    }
  } catch {
    return 0;
  }
  return 0;
}

export function evaluateTableComputations(data: CadTableData): CadTableData {
  if (!data || !data.rows || !Array.isArray(data.rows)) {
    return data || createEmptyTable();
  }

  const newRows = data.rows.map((row) => (Array.isArray(row) ? [...row] : []));
  let hasChanges = false;

  data.rows.forEach((row, r) => {
    if (!Array.isArray(row)) return;
    row.forEach((cellVal, c) => {
      const strVal = String(cellVal ?? '');
      if (strVal.startsWith('=')) {
        const result = evaluateFormula(strVal, newRows);
        newRows[r][c] = Number.isInteger(result) ? result : parseFloat(result.toFixed(2));
        hasChanges = true;
      }
    });
  });

  if (data.cellMeta) {
    Object.entries(data.cellMeta).forEach(([key, meta]) => {
      if (meta.formula) {
        const [rStr, cStr] = key.split('_');
        const r = parseInt(rStr, 10);
        const c = parseInt(cStr, 10);
        if (r < newRows.length && c < (newRows[r]?.length || 0)) {
          const result = evaluateFormula(meta.formula, newRows);
          newRows[r][c] = Number.isInteger(result) ? result : parseFloat(result.toFixed(2));
          hasChanges = true;
        }
      }
    });
  }

  return hasChanges ? { ...data, rows: newRows } : data;
}

export const recalculateTableFormulas = evaluateTableComputations;

// ──────────────────────────────────────────
// 3. 図形からの数量拾い出し
// ──────────────────────────────────────────

export function createShapeQuantityTableData(
  canvas: fabric.Canvas,
  scaleDenominator: number = 100,
  customPxPerMm: number | null = null
): CadTableData {
  const pxPerMm = customPxPerMm || 3.7795;
  const mmPerPx = 1 / pxPerMm;

  const objects = canvas.getObjects().filter((o: any) => !o.isSnapIndicator && !o.isUnderlay && !o.isDraft && o.visible);

  let totalLineLengthM = 0;
  let lineCount = 0;
  let totalRectAreaM2 = 0;
  let totalRectPerimeterM = 0;
  let rectCount = 0;
  let totalCircleAreaM2 = 0;
  let circleCount = 0;
  let pinCount = 0;

  objects.forEach((obj: any) => {
    const t = (obj.type || '').toLowerCase();

    if (t === 'line') {
      const dx = (obj.x2 || 0) - (obj.x1 || 0);
      const dy = (obj.y2 || 0) - (obj.y1 || 0);
      const pxDist = Math.hypot(dx, dy);
      const realM = (pxDist * mmPerPx * scaleDenominator) / 1000;
      totalLineLengthM += realM;
      lineCount += 1;
    } else if (t === 'polyline' || t === 'polygon') {
      const pts = obj.points || [];
      let len = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        len += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      }
      const realM = (len * mmPerPx * scaleDenominator) / 1000;
      totalLineLengthM += realM;
      lineCount += 1;
    } else if (t === 'rect') {
      const wPx = (obj.width || 0) * (obj.scaleX || 1);
      const hPx = (obj.height || 0) * (obj.scaleY || 1);
      const realWM = (wPx * mmPerPx * scaleDenominator) / 1000;
      const realHM = (hPx * mmPerPx * scaleDenominator) / 1000;
      totalRectAreaM2 += realWM * realHM;
      totalRectPerimeterM += (realWM + realHM) * 2;
      rectCount += 1;
    } else if (t === 'circle') {
      const rPx = (obj.radius || 0) * (obj.scaleX || 1);
      const realRM = (rPx * mmPerPx * scaleDenominator) / 1000;
      totalCircleAreaM2 += Math.PI * realRM * realRM;
      circleCount += 1;
    } else if (obj.isPin) {
      pinCount += 1;
    }
  });

  const columns: TableColumn[] = [
    { id: 'c1', header: 'No', width: 50, type: 'number', align: 'center', valign: 'middle' },
    { id: 'c2', header: '工種・項目名', width: 140, type: 'text', align: 'left', valign: 'middle' },
    { id: 'c3', header: '拾い数量', width: 90, type: 'number', align: 'right', valign: 'middle' },
    { id: 'c4', header: '単位', width: 60, type: 'text', align: 'center', valign: 'middle' },
    { id: 'c5', header: '合計延長/周長', width: 110, type: 'number', align: 'right', valign: 'middle' },
    { id: 'c6', header: '合計面積', width: 110, type: 'number', align: 'right', valign: 'middle' },
    { id: 'c7', header: '確認', width: 70, type: 'checkbox', align: 'center', valign: 'middle' },
  ];

  const rows: (string | number | boolean)[][] = [
    [1, '線分・配管・躯体線', lineCount, '本', totalLineLengthM.toFixed(2), '-', true],
    [2, '矩形エリア・開口部', rectCount, '箇所', totalRectPerimeterM.toFixed(2), totalRectAreaM2.toFixed(2), true],
    [3, '円形スリーブ・柱', circleCount, '箇所', '-', totalCircleAreaM2.toFixed(2), true],
    [4, '指摘・設置ピン', pinCount, '個', '-', '-', true],
  ];

  return {
    title: `図面数量拾い出し調書 (S=1/${scaleDenominator})`,
    columns,
    rows,
    showTotalRow: false, // ★ デフォルト非表示
    totalRowLabel: '合計',
    borderColor: '#3f3f46',
    borderWidth: 1,
    borderDashType: 'solid',
    fontSize: 12,
    useThousandsSeparator: true,
  };
}

// ──────────────────────────────────────────
// 4. ピン自動集計エンジン
// ──────────────────────────────────────────

export function createPinSummaryTableData(canvas: fabric.Canvas, title: string = '部材・指摘事項集計表'): CadTableData {
  const summaryMap: Record<string, { customType: string; diameter: string; partNumber: string; count: number; completed: number }> = {};

  canvas.getObjects().forEach((obj: any) => {
    if (obj.isPin && obj.pinData) {
      const p = obj.pinData;
      const key = `${p.customType}__${p.diameter || '-'}__${p.partNumber || '-'}`;
      if (!summaryMap[key]) {
        summaryMap[key] = {
          customType: p.customType,
          diameter: p.diameter || '-',
          partNumber: p.partNumber || '-',
          count: 0,
          completed: 0,
        };
      }
      summaryMap[key].count += 1;
      if (p.status === '完了') summaryMap[key].completed += 1;
    }
  });

  const columns: TableColumn[] = [
    { id: 'c_no', header: 'No', width: 50, type: 'number', align: 'center', valign: 'middle' },
    { id: 'c_type', header: '種別・品名', width: 140, type: 'text', align: 'left', valign: 'middle' },
    { id: 'c_diam', header: '口径・型番', width: 100, type: 'text', align: 'center', valign: 'middle' },
    { id: 'c_date', header: '確認日', width: 110, type: 'date', align: 'center', valign: 'middle' },
    { id: 'c_count', header: '数量', width: 80, type: 'number', align: 'right', valign: 'middle' },
    { id: 'c_check', header: '確認状況', width: 80, type: 'checkbox', align: 'center', valign: 'middle' },
    { id: 'c_prog', header: '施工進捗', width: 120, type: 'slider', align: 'center', valign: 'middle' },
  ];

  let seq = 1;
  const today = new Date().toISOString().split('T')[0];
  const rows: (string | number | boolean)[][] = Object.values(summaryMap).map((item) => [
    seq++,
    item.customType,
    item.diameter !== '-' ? item.diameter : item.partNumber,
    today,
    item.count,
    item.completed >= item.count && item.count > 0,
    item.count > 0 ? Math.round((item.completed / item.count) * 100) : 0,
  ]);

  if (rows.length === 0) {
    rows.push([1, 'スリーブ (例)', 'φ100', today, 10, true, 100]);
    rows.push([2, 'アンカーボルト (例)', 'M16', today, 50, false, 60]);
  }

  return {
    title,
    columns,
    rows,
    showTotalRow: false, // ★ デフォルト非表示
    totalRowLabel: '合計',
    borderColor: '#3f3f46',
    borderWidth: 1,
    borderDashType: 'solid',
    headerBgColor: '#18181b',
    headerBgOpacity: 1,
    fontSize: 12,
    useThousandsSeparator: true,
  };
}

// ──────────────────────────────────────────
// 5. Excel TSV / CSV 入出力
// ──────────────────────────────────────────

export function tableDataToCsv(data: CadTableData): string {
  if (!data || !data.columns) return '';
  const lines: string[] = [];
  if (data.title) lines.push(`"${data.title.replace(/"/g, '""')}"`);
  lines.push(data.columns.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(','));
  (data.rows || []).forEach((row) => {
    lines.push(row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','));
  });
  return lines.join('\r\n');
}

export function downloadTableAsCsv(data: CadTableData, filename: string = 'cad_table.csv') {
  const csvContent = tableDataToCsv(data);
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseTsvToTableData(tsvText: string, currentData: CadTableData, startCell?: { r: number; c: number }): CadTableData {
  const lines = tsvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return currentData;

  const pasteMatrix = lines.map((l) => l.split('\t'));

  if (startCell) {
    const newRows = (currentData.rows || []).map((r) => [...r]);
    for (let r = 0; r < pasteMatrix.length; r++) {
      const targetR = startCell.r + r;
      if (!newRows[targetR]) {
        newRows[targetR] = new Array(currentData.columns.length).fill('');
      }
      for (let c = 0; c < pasteMatrix[r].length; c++) {
        const targetC = startCell.c + c;
        if (targetC < currentData.columns.length) {
          const rawVal = pasteMatrix[r][c].trim();
          newRows[targetR][targetC] = !isNaN(Number(rawVal)) && rawVal !== '' ? Number(rawVal) : rawVal;
        }
      }
    }
    return { ...currentData, rows: newRows };
  }

  const headerRow = pasteMatrix[0];
  const dataRows = pasteMatrix.slice(1);

  const columns: TableColumn[] = headerRow.map((h, i) => ({
    id: `col_${i + 1}`,
    header: h || `列 ${i + 1}`,
    width: Math.max(80, Math.min(220, (h.length + 4) * 12)),
    type: 'text',
    align: 'left',
    valign: 'middle',
  }));

  const rows = dataRows.map((r) =>
    columns.map((_, cIdx) => {
      const v = r[cIdx] ?? '';
      return !isNaN(Number(v)) && v !== '' ? Number(v) : v;
    })
  );

  return {
    ...currentData,
    columns,
    rows: rows.length > 0 ? rows : [['']],
  };
}

export function parseCSVToTableData(csvText: string, defaultTitle: string = 'インポート集計表'): CadTableData {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return createEmptyTable();

  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (c === ',' && !inQuotes) {
        result.push(cur.trim());
        cur = '';
      } else {
        cur += c;
      }
    }
    result.push(cur.trim());
    return result;
  };

  const parsed = lines.map(parseCsvLine);
  let headerRow = parsed[0];
  let dataRows = parsed.slice(1);
  let title = defaultTitle;

  if (parsed[0].length === 1 && parsed.length > 2) {
    title = parsed[0][0];
    headerRow = parsed[1];
    dataRows = parsed.slice(2);
  }

  const columns: TableColumn[] = headerRow.map((h, i) => {
    const sampleVal = dataRows[0]?.[i] ?? '';
    const isNum = !isNaN(Number(sampleVal)) && sampleVal !== '';
    const isBool = sampleVal.toLowerCase() === 'true' || sampleVal.toLowerCase() === 'false';
    const isDate = /^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(sampleVal);

    return {
      id: `col_${i + 1}`,
      header: h || `列 ${i + 1}`,
      width: Math.max(80, Math.min(220, (h.length + 4) * 12)),
      type: (isDate ? 'date' : isBool ? 'checkbox' : isNum ? 'number' : 'text') as TableColumnType,
      align: (isNum ? 'right' : isBool || isDate ? 'center' : 'left') as HorizontalAlign,
      valign: 'middle' as VerticalAlign,
    };
  });

  const rows = dataRows.map((r) =>
    columns.map((col, cIdx) => {
      const v = r[cIdx] ?? '';
      if (col.type === 'number') return Number(v) || 0;
      if (col.type === 'checkbox') return v.toLowerCase() === 'true' || v === '1' || v === '済';
      return v;
    })
  );

  return {
    title,
    columns,
    rows,
    showTotalRow: false, // ★ デフォルト非表示
    totalRowLabel: '合計',
    borderColor: '#3f3f46',
    borderWidth: 1,
    borderDashType: 'solid',
    headerBgColor: '#18181b',
    headerBgOpacity: 1,
    fontSize: 12,
    useThousandsSeparator: true,
  };
}

export const csvToTableData = parseCSVToTableData;

export function extractTableDataFromCanvas(canvas: fabric.Canvas): CadTableData {
  if (!canvas) return createEmptyTable();
  const active = canvas.getActiveObject();
  if (active && (active as any).isCadTable && (active as any).tableData) {
    return JSON.parse(JSON.stringify((active as any).tableData));
  }
  const existingTable = canvas.getObjects().find((o: any) => o.isCadTable && o.tableData);
  if (existingTable) {
    return JSON.parse(JSON.stringify((existingTable as any).tableData));
  }
  const pins = canvas.getObjects().filter((o: any) => o.isPin && o.pinData);
  if (pins.length > 0) {
    return createPinSummaryTableData(canvas);
  }
  return createEmptyTable();
}

// ──────────────────────────────────────────
// 6. Fabric オブジェクト生成
// ──────────────────────────────────────────

export interface CreateTableObjectOptions {
  left?: number;
  top?: number;
  fontSize?: number;
  strokeColor?: string;
}

export function createCadTableObject(
  rawTableData: CadTableData,
  options: CreateTableObjectOptions = {}
): fabric.Group {
  const safeData = (!rawTableData || !rawTableData.rows || !Array.isArray(rawTableData.rows) || !rawTableData.columns)
    ? createEmptyTable()
    : rawTableData;

  const data = evaluateTableComputations(safeData);

  const baseFontSize = options.fontSize || data.fontSize || 12;
  const rowHeight = baseFontSize * 2.3;
  const headerHeight = baseFontSize * 2.5;
  const titleHeight = data.title ? baseFontSize * 2.7 : 0;

  const strokeColor = options.strokeColor || data.borderColor || '#3f3f46';
  const strokeWidth = data.borderWidth || 1;
  const isDoubleBorder = data.borderDashType === 'double';
  const strokeDashArray = isDoubleBorder ? undefined : getDashArray(data.borderDashType);

  const headerBgColor = data.headerBgColor || '#18181b';
  const headerBgOpacity = typeof data.headerBgOpacity === 'number' ? data.headerBgOpacity : 1;
  const defaultTextColor = data.textColor || '#f4f4f5';

  const colWidths = data.columns.map((c) => Math.max(50, c.width || 120));
  const totalTableWidth = colWidths.reduce((a, b) => a + b, 0);

  const elements: fabric.Object[] = [];
  let currentY = 0;

  // 1. 表題
  if (data.title) {
    const titleBg = new fabric.Rect({
      left: 0,
      top: currentY,
      width: totalTableWidth,
      height: titleHeight,
      fill: '#09090b',
      stroke: strokeColor,
      strokeWidth,
      strokeDashArray,
      selectable: false,
    });
    elements.push(titleBg);

    if (isDoubleBorder) {
      const insetTitle = new fabric.Rect({
        left: 2,
        top: currentY + 2,
        width: Math.max(1, totalTableWidth - 4),
        height: Math.max(1, titleHeight - 4),
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 1,
        selectable: false,
      });
      elements.push(insetTitle);
    }

    const titleText = new fabric.Text(data.title, {
      left: totalTableWidth / 2,
      top: currentY + titleHeight / 2,
      fontSize: baseFontSize * 1.15,
      fontWeight: 'bold',
      fontFamily: 'sans-serif',
      fill: '#ffffff',
      originX: 'center',
      originY: 'center',
      selectable: false,
    });
    elements.push(titleText);
    currentY += titleHeight;
  }

  // 2. ヘッダー
  let colX = 0;
  data.columns.forEach((col, idx) => {
    const colW = colWidths[idx];

    const cellBg = new fabric.Rect({
      left: colX,
      top: currentY,
      width: colW,
      height: headerHeight,
      fill: headerBgColor,
      opacity: headerBgOpacity,
      stroke: strokeColor,
      strokeWidth,
      strokeDashArray,
      selectable: false,
    });
    elements.push(cellBg);

    if (isDoubleBorder) {
      const insetH = new fabric.Rect({
        left: colX + 2,
        top: currentY + 2,
        width: Math.max(1, colW - 4),
        height: Math.max(1, headerHeight - 4),
        fill: 'transparent',
        stroke: strokeColor,
        strokeWidth: 1,
        selectable: false,
      });
      elements.push(insetH);
    }

    const headerText = new fabric.Text(col.header, {
      left: colX + colW / 2,
      top: currentY + headerHeight / 2,
      fontSize: baseFontSize,
      fontWeight: 'bold',
      fontFamily: 'sans-serif',
      fill: '#e4e4e7',
      originX: 'center',
      originY: 'center',
      selectable: false,
    });
    elements.push(headerText);
    colX += colW;
  });
  currentY += headerHeight;

  // 3. データ行
  const coveredCells = new Set<string>();

  data.rows.forEach((row, rIdx) => {
    let rowX = 0;
    const isZebra = rIdx % 2 === 1;

    data.columns.forEach((col, cIdx) => {
      const cellKey = `${rIdx}_${cIdx}`;
      if (coveredCells.has(cellKey)) {
        rowX += colWidths[cIdx];
        return;
      }

      const meta = data.cellMeta?.[cellKey];
      const colspan = meta?.colspan || 1;
      const rowspan = meta?.rowspan || 1;

      let cellW = 0;
      for (let cs = 0; cs < colspan; cs++) {
        cellW += colWidths[cIdx + cs] || colWidths[cIdx];
      }
      const cellH = rowHeight * rowspan;

      for (let rs = 0; rs < rowspan; rs++) {
        for (let cs = 0; cs < colspan; cs++) {
          if (rs > 0 || cs > 0) {
            coveredCells.add(`${rIdx + rs}_${cIdx + cs}`);
          }
        }
      }

      const val = row[cIdx];
      const bgFill = meta?.bg || (isZebra ? '#27272a' : '#18181b');

      const cellBg = new fabric.Rect({
        left: rowX,
        top: currentY,
        width: cellW,
        height: cellH,
        fill: bgFill,
        stroke: strokeColor,
        strokeWidth,
        strokeDashArray,
        selectable: false,
      });
      elements.push(cellBg);

      if (isDoubleBorder) {
        const insetCell = new fabric.Rect({
          left: rowX + 2,
          top: currentY + 2,
          width: Math.max(1, cellW - 4),
          height: Math.max(1, cellH - 4),
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: 1,
          selectable: false,
        });
        elements.push(insetCell);
      }

      if (col.type === 'checkbox') {
        const isChecked = val === true || val === 'true';
        const cbText = new fabric.Text(isChecked ? '☑ 済' : '☐ 未', {
          left: rowX + cellW / 2,
          top: currentY + cellH / 2,
          fontSize: baseFontSize * 0.95,
          fontFamily: 'sans-serif',
          fontWeight: isChecked ? 'bold' : 'normal',
          fill: isChecked ? '#22c55e' : '#71717a',
          originX: 'center',
          originY: 'center',
          selectable: false,
        });
        elements.push(cbText);
      } else if (col.type === 'slider') {
        const pct = Math.min(100, Math.max(0, Number(val) || 0));
        const barW = cellW * 0.55;
        const barH = Math.max(5, baseFontSize * 0.45);
        const barX = rowX + 8;
        const barY = currentY + cellH / 2 - barH / 2;

        const bgBar = new fabric.Rect({
          left: barX, top: barY, width: barW, height: barH,
          fill: '#3f3f46', rx: 2, ry: 2, selectable: false,
        });
        elements.push(bgBar);

        const fillBar = new fabric.Rect({
          left: barX, top: barY, width: (barW * pct) / 100, height: barH,
          fill: pct >= 100 ? '#22c55e' : '#3b82f6', rx: 2, ry: 2, selectable: false,
        });
        elements.push(fillBar);

        const pctText = new fabric.Text(`${pct}%`, {
          left: rowX + cellW - 8,
          top: currentY + cellH / 2,
          fontSize: baseFontSize * 0.85,
          fontFamily: 'monospace',
          fontWeight: 'bold',
          fill: pct >= 100 ? '#4ade80' : '#60a5fa',
          originX: 'right',
          originY: 'center',
          selectable: false,
        });
        elements.push(pctText);
      } else {
        let textStr = String(val ?? '');

        if (col.type === 'number' || data.useThousandsSeparator) {
          const rawNum = Number(textStr.replace(/[,¥円]/g, '').trim());
          if (!isNaN(rawNum) && textStr.trim() !== '') {
            textStr = Number.isInteger(rawNum) ? rawNum.toLocaleString() : rawNum.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
          }
        }

        if (col.type === 'date') {
          textStr = textStr.replace(/-/g, '/');
        }

        const cellFontSize = meta?.fontSize || baseFontSize;
        const cellColor = meta?.color || defaultTextColor;
        const isCellBold = meta?.bold ?? false;

        const hAlign: HorizontalAlign = meta?.align || col.align || (col.type === 'number' ? 'right' : col.type === 'date' ? 'center' : 'left');
        const vAlign: VerticalAlign = meta?.valign || col.valign || 'middle';

        const textX = hAlign === 'right' ? rowX + cellW - 8 : hAlign === 'center' ? rowX + cellW / 2 : rowX + 8;
        const textY = vAlign === 'top' ? currentY + 5 : vAlign === 'bottom' ? currentY + cellH - 5 : currentY + cellH / 2;
        const originY = vAlign === 'top' ? 'top' : vAlign === 'bottom' ? 'bottom' : 'center';

        const cellText = new fabric.Text(textStr, {
          left: textX,
          top: textY,
          fontSize: cellFontSize * 0.9,
          fontFamily: col.type === 'number' ? 'monospace' : 'sans-serif',
          fontWeight: isCellBold ? 'bold' : 'normal',
          fill: cellColor,
          originX: hAlign === 'right' ? 'right' : hAlign === 'center' ? 'center' : 'left',
          originY: originY as any,
          selectable: false,
        });
        elements.push(cellText);
      }

      rowX += colWidths[cIdx];
    });
    currentY += rowHeight;
  });

  // 4. 合計行 (★ showTotalRow が true の場合のみ描画)
  if (data.showTotalRow === true) {
    let totalX = 0;

    data.columns.forEach((col, cIdx) => {
      const colW = colWidths[cIdx];

      const totalCellBg = new fabric.Rect({
        left: totalX,
        top: currentY,
        width: colW,
        height: rowHeight * 1.15,
        fill: '#09090b',
        stroke: strokeColor,
        strokeWidth: strokeWidth + 0.5,
        strokeDashArray,
        selectable: false,
      });
      elements.push(totalCellBg);

      if (isDoubleBorder) {
        const insetTot = new fabric.Rect({
          left: totalX + 2,
          top: currentY + 2,
          width: Math.max(1, colW - 4),
          height: Math.max(1, rowHeight * 1.15 - 4),
          fill: 'transparent',
          stroke: strokeColor,
          strokeWidth: 1,
          selectable: false,
        });
        elements.push(insetTot);
      }

      let totalStr = data.totalRowValues?.[cIdx] !== undefined ? String(data.totalRowValues[cIdx]) : '-';
      let fontColor = '#93c5fd';

      if (cIdx === 0) {
        totalStr = data.totalRowLabel || '合計';
        fontColor = '#ffffff';
      } else if (col.type === 'checkbox') {
        const checkedCount = data.rows.filter((r) => r[cIdx] === true || r[cIdx] === 'true').length;
        totalStr = `${checkedCount}/${data.rows.length} 済`;
        fontColor = '#4ade80';
      } else if (col.type === 'slider') {
        const values = data.rows.map((r) => Number(r[cIdx]) || 0);
        const avg = values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : 0;
        totalStr = `平均 ${avg}%`;
        fontColor = '#60a5fa';
      } else if (totalStr === '-') {
        const numbers = data.rows
          .map((r) => Number(String(r[cIdx] ?? '').replace(/[,¥円]/g, '').trim()))
          .filter((n) => !isNaN(n));
        if (numbers.length > 0 && numbers.length === data.rows.length) {
          const sum = numbers.reduce((a, b) => a + b, 0);
          totalStr = Number.isInteger(sum) ? sum.toLocaleString() : sum.toFixed(2);
        }
      }

      const hAlign = cIdx === 0 ? 'center' : col.align || (col.type === 'number' ? 'right' : 'center');
      const textX = hAlign === 'right' ? totalX + colW - 8 : hAlign === 'center' ? totalX + colW / 2 : totalX + 8;

      const totalText = new fabric.Text(totalStr, {
        left: textX,
        top: currentY + (rowHeight * 1.15) / 2,
        fontSize: baseFontSize * 0.95,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: fontColor,
        originX: hAlign === 'right' ? 'right' : hAlign === 'center' ? 'center' : 'left',
        originY: 'center',
        selectable: false,
      });
      elements.push(totalText);

      totalX += colW;
    });
  }

  const group = new fabric.Group(elements, {
    left: options.left || 100,
    top: options.top || 100,
    selectable: true,
    evented: true,
  });

  (group as any).isCadTable = true;
  (group as any).tableData = data;
  group.setCoords();

  return group;
}

export function renderTableToCanvas(firstArg: any, secondArg?: any, thirdArg?: any): fabric.Group {
  if (firstArg && typeof firstArg === 'object' && 'columns' in firstArg) {
    const data = firstArg as CadTableData;
    const left = typeof secondArg === 'number' ? secondArg : 120;
    const top = typeof thirdArg === 'number' ? thirdArg : 120;
    return createCadTableObject(data, { left, top });
  }

  const canvas = firstArg as fabric.Canvas;
  const data = secondArg as CadTableData;
  const existingObj = thirdArg as fabric.Object | null;

  let left = 120;
  let top = 120;

  if (existingObj) {
    left = existingObj.left || 120;
    top = existingObj.top || 120;
    if (canvas && typeof canvas.remove === 'function') {
      canvas.remove(existingObj);
    }
  }

  const tableObj = createCadTableObject(data, { left, top });
  if (canvas && typeof canvas.add === 'function') {
    canvas.add(tableObj);
    canvas.setActiveObject(tableObj);
    canvas.requestRenderAll();
  }
  return tableObj;
}

export default createCadTableObject;