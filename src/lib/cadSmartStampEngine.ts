// src/lib/cadSmartStampEngine.ts
import * as fabric from 'fabric';

export type StampShape = 'circle' | 'double_circle' | 'rect' | 'rounded_rect' | 'none';
export type StampSeparator = 'none' | 'solid' | 'dash' | 'dot' | 'wave';

export interface SmartStampConfig {
  shape: StampShape;
  color: string;
  lineCount: 1 | 2 | 3;
  line1: string;
  line2: string;
  line3: string;
  separator: StampSeparator;
  isDynamicDate: boolean;
  dateFormat: string;
  width?: number;
  height?: number;
}

export interface StampTemplate {
  id: string;
  name: string;
  config: SmartStampConfig;
  createdAt: number;
}

const TEMPLATE_STORAGE_KEY = 'wolf_smart_stamp_templates';

// 日付フォーマット関数
export function formatCurrentDate(format: string = 'YYYY/MM/DD'): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const h = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');

  const reiwa = y - 2018;

  switch (format) {
    case 'YYYY-MM-DD':
      return `${y}-${m}-${d}`;
    case 'YYYY.MM.DD':
      return `${y}.${m}.${d}`;
    case 'YYYY年MM月DD日':
      return `${y}年${m}月${d}日`;
    case 'R.MM.DD':
      return `R${reiwa}.${m}.${d}`;
    case 'YYYY/MM/DD HH:mm':
      return `${y}/${m}/${d} ${h}:${min}`;
    case 'MM/DD HH:mm':
      return `${m}/${d} ${h}:${min}`;
    case 'YYYY/MM/DD':
    default:
      return `${y}/${m}/${d}`;
  }
}

// 波線のSVGパス生成
export function createWavePath(startX: number, y: number, endX: number, wavelength: number = 8, amplitude: number = 2.5): string {
  const width = endX - startX;
  if (width <= 0) return `M ${startX} ${y} L ${endX} ${y}`;

  let d = `M ${startX} ${y}`;
  let curX = startX;
  let up = true;

  while (curX < endX) {
    const nextX = Math.min(curX + wavelength / 2, endX);
    const midX = (curX + nextX) / 2;
    const ctrlY = up ? y - amplitude : y + amplitude;
    d += ` Q ${midX} ${ctrlY} ${nextX} ${y}`;
    curX = nextX;
    up = !up;
  }
  return d;
}

/**
 * Fabric.js のグループとしてスマートスタンプを生成
 */
export function createSmartStampGroup(config: SmartStampConfig, cx: number, cy: number): fabric.Group {
  const elements: fabric.Object[] = [];
  const color = config.color || '#ef4444';
  const strokeWidth = 2;

  // サイズ決定
  const isCircle = config.shape === 'circle' || config.shape === 'double_circle';
  const size = isCircle ? 100 : 110;
  const rectW = 120;
  const rectH = config.lineCount === 1 ? 55 : config.lineCount === 2 ? 80 : 105;

  // 1. 背景 ＆ 外枠
  if (config.shape === 'circle') {
    elements.push(new fabric.Circle({
      radius: size / 2,
      fill: 'rgba(255, 255, 255, 0.95)',
      stroke: color,
      strokeWidth,
      originX: 'center',
      originY: 'center',
      selectable: false,
    }));
  } else if (config.shape === 'double_circle') {
    elements.push(new fabric.Circle({
      radius: size / 2,
      fill: 'rgba(255, 255, 255, 0.95)',
      stroke: color,
      strokeWidth,
      originX: 'center',
      originY: 'center',
      selectable: false,
    }));
    elements.push(new fabric.Circle({
      radius: size / 2 - 4,
      fill: 'transparent',
      stroke: color,
      strokeWidth: 1,
      originX: 'center',
      originY: 'center',
      selectable: false,
    }));
  } else if (config.shape === 'rect') {
    elements.push(new fabric.Rect({
      width: rectW,
      height: rectH,
      fill: 'rgba(255, 255, 255, 0.95)',
      stroke: color,
      strokeWidth,
      originX: 'center',
      originY: 'center',
      selectable: false,
    }));
  } else if (config.shape === 'rounded_rect') {
    elements.push(new fabric.Rect({
      width: rectW,
      height: rectH,
      rx: 10,
      ry: 10,
      fill: 'rgba(255, 255, 255, 0.95)',
      stroke: color,
      strokeWidth,
      originX: 'center',
      originY: 'center',
      selectable: false,
    }));
  } else {
    // 枠なし
    elements.push(new fabric.Rect({
      width: rectW,
      height: rectH,
      fill: 'rgba(255, 255, 255, 0.85)',
      stroke: 'transparent',
      originX: 'center',
      originY: 'center',
      selectable: false,
    }));
  }

  // 2. 行テキストとY座標の計算
  const lines: { text: string; y: number; fontSize: number; isDate: boolean }[] = [];
  const currentFormattedDate = formatCurrentDate(config.dateFormat);

  const getLineVal = (val: string, fallback: string) => {
    if (!val) return fallback;
    return val.replace(/\{DATE\}/g, currentFormattedDate);
  };

  if (config.lineCount === 1) {
    lines.push({
      text: getLineVal(config.line1, '承認'),
      y: 0,
      fontSize: 22,
      isDate: config.line1.includes('{DATE}'),
    });
  } else if (config.lineCount === 2) {
    const span = isCircle ? 20 : rectH * 0.24;
    lines.push({
      text: getLineVal(config.line1, '確認済'),
      y: -span,
      fontSize: 16,
      isDate: config.line1.includes('{DATE}'),
    });
    lines.push({
      text: getLineVal(config.line2, currentFormattedDate),
      y: span,
      fontSize: 13,
      isDate: true,
    });
  } else {
    // 3行
    const span = isCircle ? 28 : rectH * 0.32;
    lines.push({
      text: getLineVal(config.line1, '検査済'),
      y: -span,
      fontSize: 15,
      isDate: config.line1.includes('{DATE}'),
    });
    lines.push({
      text: getLineVal(config.line2, currentFormattedDate),
      y: 0,
      fontSize: 12,
      isDate: true,
    });
    lines.push({
      text: getLineVal(config.line3, '担当：山田'),
      y: span,
      fontSize: 14,
      isDate: config.line3.includes('{DATE}'),
    });
  }

  // テキストオブジェクト生成
  const textObjects: fabric.Text[] = [];
  lines.forEach((item) => {
    const t = new fabric.Text(item.text, {
      left: 0,
      top: item.y,
      fontSize: item.fontSize,
      fontFamily: 'sans-serif',
      fontWeight: 'bold',
      fill: color,
      originX: 'center',
      originY: 'center',
      selectable: false,
    });
    (t as any).isDateLine = item.isDate;
    textObjects.push(t);
    elements.push(t);
  });

  // 3. 行間区切り線の生成
  if (config.separator !== 'none' && config.lineCount > 1) {
    const sepYList: number[] = [];
    if (config.lineCount === 2) {
      sepYList.push(0);
    } else {
      const span = isCircle ? 14 : rectH * 0.16;
      sepYList.push(-span, span);
    }

    sepYList.forEach((sy) => {
      let sepW = isCircle ? Math.sqrt(Math.max(0, (size / 2) ** 2 - sy ** 2)) * 1.8 : rectW * 0.85;
      const startX = -sepW / 2;
      const endX = sepW / 2;

      if (config.separator === 'wave') {
        const pathData = createWavePath(startX, sy, endX, 8, 2);
        elements.push(new fabric.Path(pathData, {
          stroke: color,
          strokeWidth: 1.2,
          fill: 'transparent',
          selectable: false,
        }));
      } else {
        let dash: number[] | undefined;
        if (config.separator === 'dash') dash = [4, 3];
        if (config.separator === 'dot') dash = [1.5, 2.5];

        elements.push(new fabric.Line([startX, sy, endX, sy], {
          stroke: color,
          strokeWidth: 1.2,
          strokeDashArray: dash,
          selectable: false,
        }));
      }
    });
  }

  // グループ化
  const group = new fabric.Group(elements, {
    left: cx,
    top: cy,
    originX: 'center',
    originY: 'center',
    selectable: true,
  });

  (group as any).isSmartStamp = true;
  (group as any).smartStampConfig = config;
  (group as any).isDynamicDate = config.isDynamicDate;
  (group as any).dateTextObjects = textObjects.filter((t) => (t as any).isDateLine);

  return group;
}

/**
 * 自動更新スタンプの最新化（出力前や読み込み時に呼ぶ）
 */
export function refreshDynamicStamps(canvas: fabric.Canvas): void {
  const objects = canvas.getObjects();
  let updated = false;

  objects.forEach((obj: any) => {
    if (obj.isSmartStamp && obj.isDynamicDate && obj.smartStampConfig && obj.dateTextObjects) {
      const newDateStr = formatCurrentDate(obj.smartStampConfig.dateFormat);
      obj.dateTextObjects.forEach((t: fabric.Text) => {
        t.set('text', newDateStr);
      });
      obj.setCoords();
      updated = true;
    }
  });

  if (updated) {
    canvas.requestRenderAll();
  }
}

// テンプレート保存・読出（localStorage）
export function getSavedStampTemplates(): StampTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(TEMPLATE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to load stamp templates:', e);
    return [];
  }
}

export function saveStampTemplate(name: string, config: SmartStampConfig): StampTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const current = getSavedStampTemplates();
    const newTmpl: StampTemplate = {
      id: `tmpl_${Date.now()}`,
      name: name.trim() || `テンプレート_${new Date().toLocaleDateString()}`,
      config,
      createdAt: Date.now(),
    };
    const updated = [newTmpl, ...current];
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error('Failed to save stamp template:', e);
    return [];
  }
}

export function deleteStampTemplate(id: string): StampTemplate[] {
  if (typeof window === 'undefined') return [];
  try {
    const current = getSavedStampTemplates();
    const updated = current.filter((t) => t.id !== id);
    localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch (e) {
    console.error('Failed to delete stamp template:', e);
    return [];
  }
}