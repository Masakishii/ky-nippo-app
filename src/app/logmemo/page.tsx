'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  QueuedMemoItem,
  enqueueOfflineMemo,
  getAllQueuedMemos,
  removeQueuedMemo,
  updateQueuedMemoError,
} from '@/lib/logmemo/offlineQueue';

interface Note {
  id: string;
  content: string;
  image_url: string | null;
  image_urls?: string[];
  csv_data?: string | null;
  created_at: string;
}

interface DualImageItem {
  id: string;
  highRes: string; // Discord保存用（高画質・長辺最大2048px）
  aiLite: string;  // Gemini AI解析＆履歴表示用（軽量・長辺最大960px）
}

interface ProgressStepItem {
  label: string;
  state: 'running' | 'ok' | 'warn' | 'skip';
  detail?: string;
}

interface SharedMediaItem {
  media_id: string;
  media_type: string;
  storage_url: string;
  taken_at?: string;
}

type SpaceCategory = 'private' | 'common' | 'site' | 'deleted';

interface SavedSpaceEntry {
  siteKey: string;
  siteName: string;
  category?: SpaceCategory;
  isPrivate?: boolean;
}

interface AppBrowserSettings {
  syncUrl: string;
  aiWorkerUrl: string;
  siteKey: string;
  siteName: string;
  discordWebhookUrl: string;
  todoistToken: string;
  geminiApiKey: string;
  savedSpaces: SavedSpaceEntry[];
}

interface TodoistTask {
  id: string;
  content: string;
  created_at?: string;
  due?: {
    date: string;
  };
}

const STORAGE_KEY_SETTINGS = 'logmemo_browser_settings_v2';
const STORAGE_KEY_LOCAL_NOTES = 'logmemo_local_notes_cache_v1';
const STORAGE_KEY_ANALYZED_MAP = 'logmemo_analyzed_notes_map_v1';
const DEFAULT_SYNC_URL = '';
const DEFAULT_PRIVATE_KEY = 'private_main_2026';
const COMMON_SITE_KEY = 'COMMON_SHARED_POOL';

function buildDefaultSpaces(): SavedSpaceEntry[] {
  return [
    {
      siteKey: DEFAULT_PRIVATE_KEY,
      siteName: '🏠 プライベートメモ',
      category: 'private',
      isPrivate: true,
    },
    {
      siteKey: COMMON_SITE_KEY,
      siteName: '🌐 現場共通メモ',
      category: 'common',
      isPrivate: false,
    },
  ];
}

function normalizeSpaces(rawList?: SavedSpaceEntry[]): SavedSpaceEntry[] {
  const base = buildDefaultSpaces();
  if (!Array.isArray(rawList)) return base;

  const map = new Map<string, SavedSpaceEntry>();
  for (const item of base) {
    map.set(item.siteKey, item);
  }

  for (const sp of rawList) {
    if (!sp || !sp.siteKey) continue;
    let cat: SpaceCategory = sp.category || 'site';
    if (sp.siteKey === DEFAULT_PRIVATE_KEY || sp.isPrivate) cat = 'private';
    else if (sp.siteKey === COMMON_SITE_KEY) cat = 'common';

    map.set(sp.siteKey, {
      siteKey: sp.siteKey,
      siteName: sp.siteName || sp.siteKey,
      category: cat,
      isPrivate: cat === 'private',
    });
  }

  return Array.from(map.values());
}

function extractNoteImages(note: Note): string[] {
  if (Array.isArray(note.image_urls) && note.image_urls.length > 0) {
    return note.image_urls.filter((x) => typeof x === 'string' && x.length > 0);
  }
  if (!note.image_url) return [];
  const trimmed = note.image_url.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((x): x is string => typeof x === 'string' && x.length > 0);
      }
    } catch {
      return [trimmed];
    }
  }
  return [trimmed];
}

async function createDualImagesFromFile(file: File): Promise<DualImageItem> {
  const bitmap = await createImageBitmap(file);
  const renderScaled = (maxDim: number, quality: number) => {
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL('image/jpeg', quality);
  };

  const highRes = renderScaled(2048, 0.9);
  const aiLite = renderScaled(960, 0.75);
  bitmap.close();

  return {
    id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    highRes,
    aiLite,
  };
}

async function createDualImagesFromDataUrl(dataUrl: string): Promise<DualImageItem> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], 'image.png', { type: blob.type || 'image/png' });
  return createDualImagesFromFile(file);
}

function parseTableData(text: string): string[][] | null {
  if (!text) return null;
  const lines = text.trim().split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const rows = lines.map((line) => line.split(/,|\t/).map((cell) => cell.trim()));
  const colCount = rows[0].length;
  if (colCount >= 2 && rows.every((r) => r.length === colCount)) return rows;
  return null;
}

// ---------------------------------------------------------------------------
// 内蔵 簡易キャンバスエディタコンポーネント
// ---------------------------------------------------------------------------
type DrawToolMode =
  | 'pen'
  | 'text'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'cross'
  | 'cloud'
  | 'hatch'
  | 'stamp';

interface PendingShape {
  type: Exclude<DrawToolMode, 'pen'>;
  color: string;
  lineWidth: number;
  lineStyle: 'solid' | 'dashed' | 'dotted';
  hatchType: 'diagonal' | 'cross' | 'dots';
  rotation: number;
  text: string;
  fontSize: number;
  emoji: string;
  emojiSize: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function applyCanvasLineDash(
  context: CanvasRenderingContext2D,
  style: 'solid' | 'dashed' | 'dotted',
  width: number
) {
  if (style === 'dashed') {
    context.setLineDash([width * 3, width * 2]);
  } else if (style === 'dotted') {
    context.setLineDash([width, width * 1.5]);
  } else {
    context.setLineDash([]);
  }
}

function drawCloudOutline(
  context: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number
) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 12 || h < 12) return;

  const stepSize = 24;
  const stepsX = Math.max(1, Math.round(w / stepSize));
  const stepX = w / stepsX;
  const stepsY = Math.max(1, Math.round(h / stepSize));
  const stepY = h / stepsY;

  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i < stepsX; i++) pts.push({ x: minX + i * stepX, y: minY });
  for (let j = 0; j < stepsY; j++) pts.push({ x: maxX, y: minY + j * stepY });
  for (let i = 0; i < stepsX; i++) pts.push({ x: maxX - i * stepX, y: maxY });
  for (let j = 0; j < stepsY; j++) pts.push({ x: minX, y: maxY - j * stepY });

  context.beginPath();
  context.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) continue;
    const nx = dy / dist;
    const ny = -dx / dist;
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const bulge = dist * 0.55;
    context.quadraticCurveTo(mx + nx * bulge, my + ny * bulge, p2.x, p2.y);
  }
  context.closePath();
  context.stroke();
}

function drawHatchBox(
  context: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  hatchType: 'diagonal' | 'cross' | 'dots'
) {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  const w = maxX - minX;
  const h = maxY - minY;
  if (w < 6 || h < 6) return;

  context.save();
  context.setLineDash([]);
  context.beginPath();
  context.rect(minX, minY, w, h);
  context.stroke();
  context.clip();

  context.beginPath();
  const spacing = 12;
  if (hatchType === 'diagonal' || hatchType === 'cross') {
    for (let x = minX - h; x < maxX + h; x += spacing) {
      context.moveTo(x, minY);
      context.lineTo(x + h, maxY);
    }
  }
  if (hatchType === 'cross') {
    for (let x = minX - h; x < maxX + h; x += spacing) {
      context.moveTo(x + h, minY);
      context.lineTo(x, maxY);
    }
  }
  if (hatchType === 'dots') {
    for (let x = minX + 6; x < maxX; x += spacing) {
      for (let y = minY + 6; y < maxY; y += spacing) {
        context.moveTo(x, y);
        context.arc(x, y, 1.6, 0, Math.PI * 2);
      }
    }
  }
  context.stroke();
  context.restore();
}

function renderPendingShapeToContext(context: CanvasRenderingContext2D, shape: PendingShape) {
  context.save();
  context.strokeStyle = shape.color;
  context.fillStyle = shape.color;
  context.lineWidth = shape.lineWidth;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  applyCanvasLineDash(context, shape.lineStyle, shape.lineWidth);

  const { x0, y0, x1, y1 } = shape;

  if (shape.type === 'line' || shape.type === 'arrow') {
    context.beginPath();
    context.moveTo(x0, y0);
    context.lineTo(x1, y1);
    context.stroke();
    if (shape.type === 'arrow') {
      context.setLineDash([]);
      const ang = Math.atan2(y1 - y0, x1 - x0);
      const head = 14 + shape.lineWidth;
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x1 - head * Math.cos(ang - Math.PI / 6), y1 - head * Math.sin(ang - Math.PI / 6));
      context.lineTo(x1 - head * Math.cos(ang + Math.PI / 6), y1 - head * Math.sin(ang + Math.PI / 6));
      context.closePath();
      context.fill();
    }
  } else if (shape.type === 'rect') {
    context.beginPath();
    context.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0));
    context.stroke();
  } else if (shape.type === 'circle') {
    const r = Math.hypot(x1 - x0, y1 - y0);
    context.beginPath();
    context.arc(x0, y0, r, 0, Math.PI * 2);
    context.stroke();
  } else if (shape.type === 'triangle') {
    context.beginPath();
    context.moveTo(x0 + (x1 - x0) / 2, y0);
    context.lineTo(x1, y1);
    context.lineTo(x0, y1);
    context.closePath();
    context.stroke();
  } else if (shape.type === 'cross') {
    context.beginPath();
    context.moveTo(x0, y0);
    context.lineTo(x1, y1);
    context.moveTo(x1, y0);
    context.lineTo(x0, y1);
    context.stroke();
  } else if (shape.type === 'cloud') {
    drawCloudOutline(context, x0, y0, x1, y1);
  } else if (shape.type === 'hatch') {
    drawHatchBox(context, x0, y0, x1, y1, shape.hatchType);
  } else if (shape.type === 'text') {
    context.setLineDash([]);
    context.translate(x0, y0);
    context.rotate((shape.rotation * Math.PI) / 180);
    const fs = shape.fontSize || 32;
    context.font = `bold ${fs}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const outlineColor = shape.color.toLowerCase() === '#ffffff' ? '#000000' : '#ffffff';
    context.strokeStyle = outlineColor;
    context.lineWidth = Math.max(3, fs / 7);
    context.strokeText(shape.text || 'メモ入力', 0, 0);
    context.fillStyle = shape.color;
    context.fillText(shape.text || 'メモ入力', 0, 0);
  } else if (shape.type === 'stamp') {
    context.setLineDash([]);
    context.translate(x0, y0);
    context.rotate((shape.rotation * Math.PI) / 180);
    context.font = `${shape.emojiSize || 48}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(shape.emoji || '⭕', 0, 0);
  }

  context.restore();
}

function InlineCanvasEditor({
  baseImage,
  onSave,
  onCancel,
}: {
  baseImage?: string | null;
  onSave: (dataUrl: string) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ctx, setCtx] = useState<CanvasRenderingContext2D | null>(null);
  const [zoom, setZoom] = useState(1);
  const [mode, setMode] = useState<DrawToolMode>('pen');
  const [lineStyle, setLineStyle] = useState<'solid' | 'dashed' | 'dotted'>('solid');
  const [hatchType, setHatchType] = useState<'diagonal' | 'cross' | 'dots'>('diagonal');
  const [color, setColor] = useState('#ef4444');
  const [lineWidth, setLineWidth] = useState(3);
  const [selectedEmoji, setSelectedEmoji] = useState('⭕');

  const [history, setHistory] = useState<ImageData[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });

  const [pendingShape, setPendingShape] = useState<PendingShape | null>(null);
  const [isDraggingShape, setIsDraggingShape] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    setCtx(context);

    canvas.width = 800;
    canvas.height = 600;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    if (baseImage) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        context.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        setHistory([context.getImageData(0, 0, canvas.width, canvas.height)]);
      };
      img.src = baseImage;
    } else {
      setHistory([context.getImageData(0, 0, canvas.width, canvas.height)]);
    }
  }, [baseImage]);

  const getCoords = (e: React.PointerEvent<HTMLElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  const redrawWithPending = (shape: PendingShape | null) => {
    if (!ctx) return;
    const last = history[history.length - 1];
    if (last) ctx.putImageData(last, 0, 0);
    if (shape && shape.type !== 'text' && shape.type !== 'stamp') {
      renderPendingShapeToContext(ctx, shape);
    }
  };

  const commitPendingShape = () => {
    if (!pendingShape || !ctx || !canvasRef.current) return;
    const last = history[history.length - 1];
    if (last) ctx.putImageData(last, 0, 0);
    renderPendingShapeToContext(ctx, pendingShape);
    setHistory((prev) => [...prev, ctx.getImageData(0, 0, canvasRef.current!.width, canvasRef.current!.height)]);
    setPendingShape(null);
  };

  const cancelPendingShape = () => {
    if (!ctx) return;
    const last = history[history.length - 1];
    if (last) ctx.putImageData(last, 0, 0);
    setPendingShape(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pendingShape) return;
    if (!ctx || !canvasRef.current) return;
    const { x, y } = getCoords(e);

    if (mode === 'text') {
      setPendingShape({
        type: 'text',
        color,
        lineWidth,
        lineStyle: 'solid',
        hatchType,
        rotation: 0,
        text: 'メモ入力',
        fontSize: 32,
        emoji: selectedEmoji,
        emojiSize: 48,
        x0: x,
        y0: y,
        x1: x,
        y1: y,
      });
      return;
    }

    if (mode === 'stamp') {
      setPendingShape({
        type: 'stamp',
        color,
        lineWidth,
        lineStyle: 'solid',
        hatchType,
        rotation: 0,
        text: '',
        fontSize: 32,
        emoji: selectedEmoji,
        emojiSize: 52,
        x0: x,
        y0: y,
        x1: x,
        y1: y,
      });
      return;
    }

    setIsDrawing(true);
    setStartPos({ x, y });
    if (mode === 'pen') {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      applyCanvasLineDash(ctx, lineStyle, lineWidth);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !ctx || !canvasRef.current) return;
    const { x, y } = getCoords(e);
    if (mode === 'pen') {
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      const preview: PendingShape = {
        type: mode,
        color,
        lineWidth,
        lineStyle,
        hatchType,
        rotation: 0,
        text: '',
        fontSize: 32,
        emoji: selectedEmoji,
        emojiSize: 48,
        x0: startPos.x,
        y0: startPos.y,
        x1: x,
        y1: y,
      };
      redrawWithPending(preview);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing || !ctx || !canvasRef.current) return;
    setIsDrawing(false);
    const { x, y } = getCoords(e);

    if (mode === 'pen') {
      ctx.closePath();
      ctx.setLineDash([]);
      setHistory((prev) => [...prev, ctx.getImageData(0, 0, canvasRef.current!.width, canvasRef.current!.height)]);
    } else {
      if (Math.hypot(x - startPos.x, y - startPos.y) < 6) {
        const last = history[history.length - 1];
        if (last) ctx.putImageData(last, 0, 0);
        return;
      }
      const created: PendingShape = {
        type: mode,
        color,
        lineWidth,
        lineStyle,
        hatchType,
        rotation: 0,
        text: '',
        fontSize: 32,
        emoji: selectedEmoji,
        emojiSize: 48,
        x0: startPos.x,
        y0: startPos.y,
        x1: x,
        y1: y,
      };
      setPendingShape(created);
      redrawWithPending(created);
    }
  };

  const handlePendingDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    setIsDraggingShape(true);
    setDragStart(getCoords(e));
  };

  const handlePendingDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingShape || !pendingShape) return;
    const pt = getCoords(e);
    const dx = pt.x - dragStart.x;
    const dy = pt.y - dragStart.y;
    const next: PendingShape = {
      ...pendingShape,
      x0: pendingShape.x0 + dx,
      y0: pendingShape.y0 + dy,
      x1: pendingShape.x1 + dx,
      y1: pendingShape.y1 + dy,
    };
    setPendingShape(next);
    setDragStart(pt);
    redrawWithPending(next);
  };

  const handlePendingDragEnd = () => {
    setIsDraggingShape(false);
  };

  const undo = () => {
    if (pendingShape) {
      cancelPendingShape();
      return;
    }
    if (history.length <= 1 || !ctx) return;
    const next = history.slice(0, -1);
    ctx.putImageData(next[next.length - 1], 0, 0);
    setHistory(next);
  };

  const handleFinalSave = () => {
    if (!canvasRef.current) return;
    if (pendingShape && ctx) {
      const last = history[history.length - 1];
      if (last) ctx.putImageData(last, 0, 0);
      renderPendingShapeToContext(ctx, pendingShape);
    }
    onSave(canvasRef.current.toDataURL('image/png'));
  };

  const getPendingBounds = () => {
    if (!pendingShape) return null;
    if (pendingShape.type === 'stamp') {
      const s = pendingShape.emojiSize;
      return { left: pendingShape.x0 - s / 2, top: pendingShape.y0 - s / 2, width: s, height: s };
    }
    const minX = Math.min(pendingShape.x0, pendingShape.x1);
    const minY = Math.min(pendingShape.y0, pendingShape.y1);
    const maxX = Math.max(pendingShape.x0, pendingShape.x1);
    const maxY = Math.max(pendingShape.y0, pendingShape.y1);
    const pad = Math.max(12, pendingShape.lineWidth * 2);
    return {
      left: minX - pad,
      top: minY - pad,
      width: Math.max(24, maxX - minX + pad * 2),
      height: Math.max(24, maxY - minY + pad * 2),
    };
  };

  const bounds = getPendingBounds();

  return (
    <div className="fixed inset-0 z-50 bg-gray-950 text-white flex flex-col select-none">
      <div className="p-2.5 bg-gray-900 border-b border-gray-800 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onCancel} className="px-3 py-1 bg-gray-800 hover:bg-gray-700 rounded text-xs">
          ✕ 閉じる
        </button>
        <button
          type="button"
          onClick={undo}
          disabled={history.length <= 1 && !pendingShape}
          className="px-3 py-1 bg-gray-800 hover:bg-gray-700 rounded text-xs disabled:opacity-40"
        >
          ↩️ 戻す
        </button>

        <div className="flex items-center gap-1.5 text-xs bg-gray-800 px-2 py-1 rounded">
          <span>🔍</span>
          <input
            type="range"
            min="0.6"
            max="2.2"
            step="0.1"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="w-16"
          />
          <span className="w-8 text-right font-mono">{Math.round(zoom * 100)}%</span>
        </div>

        <div className="flex-grow" />
        <button
          type="button"
          onClick={handleFinalSave}
          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-lg shadow"
        >
          ✅ 画像を確定
        </button>
      </div>

      <div className="p-2 bg-gray-900 border-b border-gray-800 flex flex-wrap items-center gap-2 text-xs">
        <select
          value={mode}
          onChange={(e) => {
            if (pendingShape) commitPendingShape();
            setMode(e.target.value as DrawToolMode);
          }}
          className="bg-gray-800 px-2 py-1.5 rounded border border-gray-700 font-bold"
        >
          <option value="pen">✏️ ペン</option>
          <option value="text">🔤 文字入力</option>
          <option value="cloud">☁️ 雲マーク</option>
          <option value="hatch">🏁 ハッチング</option>
          <option value="line">📏 直線</option>
          <option value="arrow">↗️ 矢印</option>
          <option value="rect">🔲 四角形</option>
          <option value="circle">⭕ 丸</option>
          <option value="triangle">🔺 三角形</option>
          <option value="cross">❌ バツ</option>
          <option value="stamp">💮 スタンプ</option>
        </select>

        {mode !== 'text' && mode !== 'stamp' && mode !== 'hatch' && (
          <select
            value={lineStyle}
            onChange={(e) => setLineStyle(e.target.value as 'solid' | 'dashed' | 'dotted')}
            className="bg-gray-800 px-2 py-1.5 rounded border border-gray-700"
          >
            <option value="solid">実線 ――</option>
            <option value="dashed">破線 ╌╌</option>
            <option value="dotted">点線 ┈┈</option>
          </select>
        )}

        {mode === 'hatch' && (
          <select
            value={hatchType}
            onChange={(e) => {
              const nextHt = e.target.value as 'diagonal' | 'cross' | 'dots';
              setHatchType(nextHt);
              if (pendingShape && pendingShape.type === 'hatch') {
                const updated = { ...pendingShape, hatchType: nextHt };
                setPendingShape(updated);
                redrawWithPending(updated);
              }
            }}
            className="bg-gray-800 px-2 py-1.5 rounded border border-gray-700 text-amber-200 font-bold"
          >
            <option value="diagonal">斜線（45°）</option>
            <option value="cross">クロス（格子）</option>
            <option value="dots">ドット（点）</option>
          </select>
        )}

        {mode === 'stamp' && (
          <div className="flex gap-1">
            {['⭕', '❌', '⚠️', '🚧', '📍', '✅', '🔧', '💡'].map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setSelectedEmoji(em)}
                className={`px-2 py-1 rounded ${selectedEmoji === em ? 'bg-blue-600' : 'bg-gray-800'}`}
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {mode !== 'text' && mode !== 'stamp' && (
          <div className="flex items-center gap-1 bg-gray-800 px-2 py-1 rounded">
            <span>太さ:</span>
            <input
              type="range"
              min="1"
              max="16"
              value={lineWidth}
              onChange={(e) => setLineWidth(Number(e.target.value))}
              className="w-16"
            />
          </div>
        )}

        <div className="flex gap-1.5 ml-auto">
          {['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#000000', '#ffffff'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                if (pendingShape) {
                  const updated = { ...pendingShape, color: c };
                  setPendingShape(updated);
                  redrawWithPending(updated);
                }
              }}
              className={`w-5 h-5 rounded-full border ${color === c ? 'border-white scale-110' : 'border-gray-600'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>

      {pendingShape && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-gray-900/95 border border-blue-500 text-white px-3.5 py-2 rounded-xl shadow-2xl flex flex-wrap items-center gap-2.5 z-30 max-w-[95vw] text-xs">
          {pendingShape.type === 'text' && (
            <>
              <input
                type="text"
                value={pendingShape.text}
                placeholder="文字を入力..."
                onChange={(e) => setPendingShape({ ...pendingShape, text: e.target.value })}
                className="bg-gray-800 border border-gray-600 rounded px-2.5 py-1 text-white outline-none focus:border-blue-400 w-36 sm:w-48 font-bold"
              />
              <div className="flex items-center gap-1 text-gray-300">
                <span>サイズ:</span>
                <input
                  type="range"
                  min="16"
                  max="72"
                  value={pendingShape.fontSize}
                  onChange={(e) => setPendingShape({ ...pendingShape, fontSize: Number(e.target.value) })}
                  className="w-16"
                />
              </div>
              <div className="flex items-center gap-1 text-gray-300">
                <span>角度:</span>
                <input
                  type="range"
                  min="-180"
                  max="180"
                  step="5"
                  value={pendingShape.rotation}
                  onChange={(e) => setPendingShape({ ...pendingShape, rotation: Number(e.target.value) })}
                  className="w-16"
                />
              </div>
            </>
          )}

          {pendingShape.type === 'stamp' && (
            <div className="flex items-center gap-1 text-gray-300">
              <span>大きさ:</span>
              <input
                type="range"
                min="24"
                max="140"
                value={pendingShape.emojiSize}
                onChange={(e) => setPendingShape({ ...pendingShape, emojiSize: Number(e.target.value) })}
                className="w-20"
              />
            </div>
          )}

          {pendingShape.type !== 'text' && pendingShape.type !== 'stamp' && (
            <span className="text-gray-300">ドラッグで位置微調整</span>
          )}

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={commitPendingShape}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded shadow"
            >
              ✅ 確定
            </button>
            <button
              type="button"
              onClick={cancelPendingShape}
              className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded"
            >
              取消
            </button>
          </div>
        </div>
      )}

      <div className="flex-grow overflow-auto flex items-center justify-center p-2 relative touch-none">
        <div
          style={{
            position: 'relative',
            transform: `scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <canvas
            ref={canvasRef}
            className="bg-white max-w-full max-h-full touch-none shadow-2xl cursor-crosshair"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
          />

          {pendingShape && pendingShape.type === 'text' && (
            <div
              className="absolute cursor-move select-none flex items-center justify-center p-1.5 border-2 border-dashed border-blue-400 bg-blue-500/10 rounded"
              style={{
                left: pendingShape.x0,
                top: pendingShape.y0,
                transform: `translate(-50%, -50%) rotate(${pendingShape.rotation}deg)`,
                touchAction: 'none',
              }}
              onPointerDown={handlePendingDragStart}
              onPointerMove={handlePendingDragMove}
              onPointerUp={handlePendingDragEnd}
            >
              <span
                style={{
                  fontSize: `${pendingShape.fontSize}px`,
                  fontWeight: 'bold',
                  color: pendingShape.color,
                  WebkitTextStroke: `${Math.max(2, pendingShape.fontSize / 7)}px ${
                    pendingShape.color.toLowerCase() === '#ffffff' ? '#000000' : '#ffffff'
                  }`,
                  paintOrder: 'stroke fill',
                  whiteSpace: 'nowrap',
                  lineHeight: 1,
                }}
              >
                {pendingShape.text || 'メモ入力'}
              </span>
            </div>
          )}

          {pendingShape && pendingShape.type === 'stamp' && (
            <div
              className="absolute cursor-move select-none flex items-center justify-center border-2 border-dashed border-blue-400 bg-blue-500/10 rounded"
              style={{
                left: pendingShape.x0,
                top: pendingShape.y0,
                width: pendingShape.emojiSize,
                height: pendingShape.emojiSize,
                transform: `translate(-50%, -50%) rotate(${pendingShape.rotation}deg)`,
                touchAction: 'none',
                fontSize: `${pendingShape.emojiSize * 0.8}px`,
              }}
              onPointerDown={handlePendingDragStart}
              onPointerMove={handlePendingDragMove}
              onPointerUp={handlePendingDragEnd}
            >
              {pendingShape.emoji}
            </div>
          )}

          {pendingShape && pendingShape.type !== 'text' && pendingShape.type !== 'stamp' && bounds && (
            <div
              className="absolute cursor-move border-2 border-dashed border-blue-500 bg-blue-500/10 rounded-sm"
              style={{
                left: bounds.left,
                top: bounds.top,
                width: bounds.width,
                height: bounds.height,
                touchAction: 'none',
              }}
              onPointerDown={handlePendingDragStart}
              onPointerMove={handlePendingDragMove}
              onPointerUp={handlePendingDragEnd}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 内蔵 Todoist タスク一括整理パネル
// ---------------------------------------------------------------------------
function InlineTodoistPanel({
  todoistToken = '',
  syncUrl = '',
  siteKey = '',
}: {
  todoistToken?: string;
  syncUrl?: string;
  siteKey?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [tasks, setTasks] = useState<TodoistTask[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'close' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buildHeaders = () => {
    const headers: Record<string, string> = {};
    if (todoistToken.trim()) headers['X-Todoist-Token'] = todoistToken.trim();
    if (syncUrl.trim()) headers['X-Sync-Url'] = syncUrl.trim();
    if (siteKey.trim()) headers['X-Site-Key'] = siteKey.trim();
    return headers;
  };

  const fetchTasks = async () => {
    setLoading(true);
    setError(null);
    setConfirmAction(null);
    try {
      const res = await fetch('/api/todoist', {
        headers: buildHeaders(),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || `HTTPエラー [${res.status}]`);
      }

      let taskList: TodoistTask[] = [];
      if (Array.isArray(data)) taskList = data;
      else if (Array.isArray(data?.items)) taskList = data.items;
      else if (Array.isArray(data?.tasks)) taskList = data.tasks;
      else if (Array.isArray(data?.results)) taskList = data.results;

      setTasks(taskList);
      setSelectedIds([]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'タスクを取得できませんでした';
      setError(msg);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAccordion = () => {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && tasks.length === 0) {
      fetchTasks();
    }
  };

  const handleSelectAll = () => {
    if (!Array.isArray(tasks)) return;
    if (selectedIds.length === tasks.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(tasks.map((t) => t.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const executeBatchAction = async (action: 'close' | 'delete') => {
    if (selectedIds.length === 0) return;
    setConfirmAction(null);
    setProcessing(true);
    try {
      const res = await fetch('/api/todoist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildHeaders(),
        },
        body: JSON.stringify({ taskIds: selectedIds, action }),
      });

      if (!res.ok) throw new Error('一括処理に失敗しました');
      await fetchTasks();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '処理エラー');
    } finally {
      setProcessing(false);
    }
  };

  const safeTasks = Array.isArray(tasks) ? tasks : [];

  return (
    <div className="mt-6 rounded-xl overflow-hidden shadow-sm border border-slate-700 bg-white">
      <button
        type="button"
        onClick={handleToggleAccordion}
        className="w-full px-5 py-3.5 flex items-center justify-between text-left font-semibold text-white bg-[#253243] hover:bg-[#1e2938] transition"
      >
        <span className="flex items-center gap-2 text-sm tracking-wide">
          <span>📋</span>
          <span>Todoist タスク一括整理</span>
          {safeTasks.length > 0 && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-red-500 text-white font-bold ml-1">
              {safeTasks.length}件
            </span>
          )}
        </span>
        <span className="text-gray-300 text-xs font-normal">
          {isOpen ? '▲ 閉じる' : '▼ 開く'}
        </span>
      </button>

      {isOpen && (
        <div className="p-4 border-t border-gray-200 bg-gray-50/50">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSelectAll}
                disabled={safeTasks.length === 0}
                className="text-xs px-3 py-1.5 rounded bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 transition"
              >
                {selectedIds.length === safeTasks.length && safeTasks.length > 0 ? '全解除' : '全選択'}
              </button>
              <button
                type="button"
                onClick={fetchTasks}
                disabled={loading}
                className="text-xs px-3 py-1.5 rounded bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 transition flex items-center gap-1"
              >
                🔄 再読み込み
              </button>
            </div>

            <div className="flex items-center gap-2">
              {confirmAction ? (
                <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-lg">
                  <span className="text-[11px] font-bold text-amber-800">
                    {selectedIds.length}件を{confirmAction === 'close' ? '完了' : '削除'}しますか？
                  </span>
                  <button
                    type="button"
                    onClick={() => executeBatchAction(confirmAction)}
                    className="text-[11px] px-2 py-0.5 rounded bg-rose-600 text-white font-bold"
                  >
                    実行
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="text-[11px] px-2 py-0.5 rounded bg-white border text-gray-600"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('close')}
                    disabled={selectedIds.length === 0 || processing}
                    className="text-xs px-3 py-1.5 rounded bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-40 transition shadow-sm"
                  >
                    ✅ 選択分を一括完了 ({selectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction('delete')}
                    disabled={selectedIds.length === 0 || processing}
                    className="text-xs px-3 py-1.5 rounded bg-rose-600 text-white font-medium hover:bg-rose-700 disabled:opacity-40 transition shadow-sm"
                  >
                    🗑️ 削除
                  </button>
                </>
              )}
            </div>
          </div>

          {error && (
            <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 p-2.5 rounded-lg mb-3">
              ⚠️ {error}
            </div>
          )}

          {loading ? (
            <div className="text-center py-6 text-xs text-gray-500">Todoistからタスクを取得中...</div>
          ) : safeTasks.length === 0 ? (
            <div className="text-center py-6 text-xs text-gray-400">未完了タスクはありません</div>
          ) : (
            <ul className="divide-y divide-gray-200 bg-white rounded-lg border border-gray-200 max-h-72 overflow-y-auto">
              {safeTasks.map((task) => (
                <li
                  key={task.id}
                  onClick={() => toggleSelect(task.id)}
                  className={`py-2 px-3 flex items-center justify-between cursor-pointer transition text-sm ${
                    selectedIds.includes(task.id) ? 'bg-blue-50 text-blue-900 font-medium' : 'hover:bg-gray-50 text-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(task.id)}
                      onChange={() => {}}
                      className="rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <span>{task.content}</span>
                  </div>
                  {task.due?.date && (
                    <span className="text-[11px] text-gray-400 shrink-0 ml-2">
                      📅 {task.due.date}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// メイン画面（LogMemo）
// ---------------------------------------------------------------------------
export default function App() {
  const [settings, setSettings] = useState<AppBrowserSettings>({
    syncUrl: DEFAULT_SYNC_URL,
    aiWorkerUrl: '',
    siteKey: DEFAULT_PRIVATE_KEY,
    siteName: '🏠 プライベートメモ',
    discordWebhookUrl: '',
    todoistToken: '',
    geminiApiKey: '',
    savedSpaces: buildDefaultSpaces(),
  });
  const [draftSettings, setDraftSettings] = useState<AppBrowserSettings>(settings);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showSecrets, setShowSecrets] = useState(false);

  // ネットワーク・オフライン送信キュー状態
  const [isOnline, setIsOnline] = useState(true);
  const [offlineQueue, setOfflineQueue] = useState<QueuedMemoItem[]>([]);
  const [flushingQueue, setFlushingQueue] = useState(false);
  const flushingRef = useRef(false);

  const [notes, setNotes] = useState<Note[]>([]);
  const [analyzedMap, setAnalyzedMap] = useState<Record<string, string>>({});
  const [analyzingNoteIds, setAnalyzingNoteIds] = useState<string[]>([]);
  const [pushingStickyIds, setPushingStickyIds] = useState<string[]>([]);
  const [batchAnalyzing, setBatchAnalyzing] = useState(false);

  const [content, setContent] = useState('');
  const [images, setImages] = useState<DualImageItem[]>([]);
  const [enableAiSpinout, setEnableAiSpinout] = useState(true);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [progressSteps, setProgressSteps] = useState<ProgressStepItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [lightboxState, setLightboxState] = useState<{ urls: string[]; index: number } | null>(null);

  const [showTableEditor, setShowTableEditor] = useState(false);
  const [showCanvasEditor, setShowCanvasEditor] = useState(false);
  const [showMamezuModal, setShowMamezuModal] = useState(false);
  const [mamezuList, setMamezuList] = useState<SharedMediaItem[]>([]);
  const [loadingMamezu, setLoadingMamezu] = useState(false);

  const [tableRows, setTableRows] = useState<string[][]>([
    ['項目', '内容・メモ', '備考'],
    ['', '', ''],
    ['', '', ''],
  ]);

  // PWA Service Worker 登録 ＆ 初期オフラインキュー読込
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsOnline(navigator.onLine);
      if ('serviceWorker' in navigator) {
        Promise.resolve().catch(() => {});
      }
    }
    getAllQueuedMemos().then(setOfflineQueue).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      const analyzedRaw = localStorage.getItem(STORAGE_KEY_ANALYZED_MAP);
      if (analyzedRaw) {
        setAnalyzedMap(JSON.parse(analyzedRaw));
      }
    } catch {
      // ignore
    }

    try {
      const savedRaw = localStorage.getItem(STORAGE_KEY_SETTINGS);
      let loaded: AppBrowserSettings = {
        syncUrl: DEFAULT_SYNC_URL,
        aiWorkerUrl: '',
        siteKey: DEFAULT_PRIVATE_KEY,
        siteName: '🏠 プライベートメモ',
        discordWebhookUrl: '',
        todoistToken: '',
        geminiApiKey: '',
        savedSpaces: buildDefaultSpaces(),
      };

      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        loaded = {
          ...loaded,
          ...parsed,
          savedSpaces: normalizeSpaces(parsed.savedSpaces),
        };
      }

      for (const k of ['mamezu_studio_cloud_cfg_v1', 'genba_cloud_sync_config_v1', 'genba_fieldnote_cloud_sync_v1']) {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const p = JSON.parse(raw);
        if (!loaded.syncUrl && (p.apiUrl || p.activeUrl)) {
          loaded.syncUrl = p.apiUrl || p.activeUrl;
        }
        if (!loaded.discordWebhookUrl && p.discordUrl) {
          loaded.discordWebhookUrl = p.discordUrl;
        }
        if (Array.isArray(p.savedSites)) {
          p.savedSites.forEach((st: { siteKey?: string; siteName?: string }) => {
            if (
              st.siteKey &&
              st.siteKey !== COMMON_SITE_KEY &&
              !loaded.savedSpaces.some((x) => x.siteKey === st.siteKey)
            ) {
              loaded.savedSpaces.push({
                siteKey: st.siteKey,
                siteName: `🏗️ ${st.siteName || st.siteKey}`,
                category: 'site',
                isPrivate: false,
              });
            }
          });
        }
      }

      loaded.savedSpaces = normalizeSpaces(loaded.savedSpaces);
      setSettings(loaded);
      setDraftSettings(loaded);
    } catch {
      // ignore
    }
  }, []);

  const markNoteAnalyzed = useCallback((noteId: string, modeLabel: string) => {
    setAnalyzedMap((prev) => {
      const next = { ...prev, [noteId]: modeLabel };
      try {
        localStorage.setItem(STORAGE_KEY_ANALYZED_MAP, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const persistSettings = (next: AppBrowserSettings) => {
    const normalizedNext = {
      ...next,
      savedSpaces: normalizeSpaces(next.savedSpaces),
    };
    setSettings(normalizedNext);
    setDraftSettings(normalizedNext);
    try {
      localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(normalizedNext));
    } catch {
      // ignore
    }
  };

  const buildApiHeaders = useCallback(
    (targetSettings: AppBrowserSettings = settings) => {
      const headers: Record<string, string> = {
        'X-Site-Key': targetSettings.siteKey.trim() || DEFAULT_PRIVATE_KEY,
        'X-Site-Name': encodeURIComponent(targetSettings.siteName.trim() || 'プライベートメモ'),
      };
      if (targetSettings.syncUrl.trim()) {
        headers['X-Sync-Url'] = targetSettings.syncUrl.trim();
      }
      if (targetSettings.aiWorkerUrl.trim()) {
        headers['X-Ai-Worker-Url'] = targetSettings.aiWorkerUrl.trim();
      }
      if (targetSettings.discordWebhookUrl.trim()) {
        headers['X-Discord-Webhook'] = targetSettings.discordWebhookUrl.trim();
      }
      if (targetSettings.todoistToken.trim()) {
        headers['X-Todoist-Token'] = targetSettings.todoistToken.trim();
      }
      if (targetSettings.geminiApiKey.trim()) {
        headers['X-Gemini-Key'] = targetSettings.geminiApiKey.trim();
      }
      return headers;
    },
    [settings]
  );

  const fetchNotes = useCallback(
    async (targetSettings: AppBrowserSettings = settings) => {
      const activeUrl = targetSettings.syncUrl.trim();
      const activeKey = targetSettings.siteKey.trim() || DEFAULT_PRIVATE_KEY;

      const loadLocalCache = () => {
        try {
          const rawLocal = localStorage.getItem(`${STORAGE_KEY_LOCAL_NOTES}_${activeKey}`);
          setNotes(rawLocal ? JSON.parse(rawLocal) : []);
        } catch {
          setNotes([]);
        }
      };

      if (!activeUrl || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        loadLocalCache();
        setFetching(false);
        return;
      }

      setFetching(true);
      try {
        const res = await fetch('/api/notes', {
          headers: buildApiHeaders(targetSettings),
          cache: 'no-store',
        });
        if (!res.ok) {
          loadLocalCache();
          return;
        }
        const data = await res.json();
        if (Array.isArray(data)) {
          setNotes(data);
          try {
            localStorage.setItem(`${STORAGE_KEY_LOCAL_NOTES}_${activeKey}`, JSON.stringify(data.slice(0, 30)));
          } catch {
            // ignore
          }
        }
      } catch {
        loadLocalCache();
      } finally {
        setFetching(false);
      }
    },
    [buildApiHeaders, settings]
  );

  useEffect(() => {
    fetchNotes(settings);
  }, [fetchNotes, settings]);

  const runAiSpinout = useCallback(
    async (
      savedContent: string,
      liteImages: string[],
      csvPayload: string | null,
      snapshotSettings: AppBrowserSettings,
      targetNoteId?: string
    ): Promise<boolean> => {
      if (targetNoteId) {
        setAnalyzingNoteIds((prev) => [...prev, targetNoteId]);
      }
      setProgressSteps((prev) => [
        ...prev.filter((s) => !s.label.startsWith('🤖 AI')),
        { label: '🤖 AI解析', state: 'running', detail: snapshotSettings.aiWorkerUrl ? 'VPS解析中...' : '解析中...' },
      ]);

      try {
        const aiRes = await fetch('/api/notes/analyze', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...buildApiHeaders(snapshotSettings),
          },
          body: JSON.stringify({
            content: savedContent,
            liteImages,
            csvData: csvPayload,
          }),
        });

        const aiData = await aiRes.json().catch(() => ({}));
        const sec = ((aiData.totalMs || aiData.durationMs || 0) / 1000).toFixed(2);
        const hostTag = aiData.executedOn === 'vps' ? 'VPS:' : '';

        if (aiData?.ok) {
          const modeTag = String(aiData.mode || 'DONE').toUpperCase();
          const todoTag = aiData.todosCount > 0 ? ` / ToDo${aiData.todosCount}件` : '';
          if (targetNoteId) {
            markNoteAnalyzed(targetNoteId, modeTag);
          }
          setProgressSteps((prev) => [
            ...prev.filter((s) => !s.label.startsWith('🤖 AI')),
            { label: '🤖 AI解析', state: 'ok', detail: `${hostTag}${modeTag}${todoTag} (${sec}s)` },
          ]);
          return true;
        } else if (aiData?.skipped) {
          setProgressSteps((prev) => [
            ...prev.filter((s) => !s.label.startsWith('🤖 AI')),
            { label: '🤖 AI解析', state: 'skip', detail: 'キー未設定' },
          ]);
          return false;
        } else {
          setProgressSteps((prev) => [
            ...prev.filter((s) => !s.label.startsWith('🤖 AI')),
            { label: '🤖 AI停止', state: 'warn', detail: `${hostTag}${String(aiData?.error || '解析エラー').slice(0, 48)} (${sec}s)` },
          ]);
          return false;
        }
      } catch (err) {
        setProgressSteps((prev) => [
          ...prev.filter((s) => !s.label.startsWith('🤖 AI')),
          { label: '🤖 AI停止', state: 'warn', detail: err instanceof Error ? err.message : '通信エラー' },
        ]);
        return false;
      } finally {
        if (targetNoteId) {
          setAnalyzingNoteIds((prev) => prev.filter((id) => id !== targetNoteId));
        }
      }
    },
    [buildApiHeaders, markNoteAnalyzed]
  );

  // オフライン送信キューの自動フラッシュ（オンライン復帰時・手動実行時）
  const flushOfflineQueue = useCallback(async () => {
    if (flushingRef.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;

    const queued = await getAllQueuedMemos();
    setOfflineQueue(queued);
    if (queued.length === 0) return;

    flushingRef.current = true;
    setFlushingQueue(true);
    let sentCount = 0;

    try {
      for (const item of queued) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) break;

        const itemSettings: AppBrowserSettings = {
          ...settings,
          siteKey: item.siteKey,
          siteName: item.siteName,
        };

        try {
          const res = await fetch('/api/notes', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...buildApiHeaders(itemSettings),
            },
            body: JSON.stringify({
              content: item.content,
              images: item.highResImages,
              liteImages: item.liteImages,
              csvData: item.csvData,
            }),
          });

          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }

          const resData = await res.json().catch(() => ({}));
          const savedId = String(resData?.id || item.id);

          // サーバー側でDiscord未送信ならブラウザ直接送信をフォールバック
          if (!resData?.discordSent && itemSettings.discordWebhookUrl.trim()) {
            try {
              const fd = new FormData();
              const bodyMsg = item.content
                ? `📝 **【${item.siteName}】**\n${item.content}`
                : `📷 **【${item.siteName} 画像 (${item.highResImages.length}枚)】**`;
              fd.append('content', bodyMsg);
              for (let i = 0; i < item.highResImages.length; i++) {
                const imgBlob = await (await fetch(item.highResImages[i])).blob();
                fd.append(`files[${i}]`, imgBlob, `memo-image-${i + 1}.jpg`);
              }
              await fetch(itemSettings.discordWebhookUrl.trim(), { method: 'POST', body: fd });
            } catch {
              // ignore
            }
          }

          await removeQueuedMemo(item.id);
          sentCount++;

          if (item.enableAi) {
            void runAiSpinout(item.content, item.liteImages, item.csvData, itemSettings, savedId);
          }
        } catch (err) {
          await updateQueuedMemoError(
            item.id,
            err instanceof Error ? err.message : '送信リトライ待ち'
          );
        }
      }

      const remaining = await getAllQueuedMemos();
      setOfflineQueue(remaining);

      if (sentCount > 0) {
        setStatusBanner({
          type: 'ok',
          text: `📶 オンライン復帰：オフライン待機中のメモ ${sentCount}件を自動送信しました`,
        });
        await fetchNotes(settings);
      }
    } finally {
      flushingRef.current = false;
      setFlushingQueue(false);
    }
  }, [buildApiHeaders, fetchNotes, runAiSpinout, settings]);

  // オンライン・オフライン切り替え監視と自動送信トリガー
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (navigator.onLine) {
      void flushOfflineQueue();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushOfflineQueue]);

  const handleQuickSwitchSpace = (nextKey: string) => {
    if (nextKey === '__OPEN_SETTINGS__') {
      setDraftSettings(settings);
      setShowSettingsModal(true);
      return;
    }
    const found = settings.savedSpaces.find((s) => s.siteKey === nextKey);
    const nextSettings: AppBrowserSettings = {
      ...settings,
      siteKey: nextKey,
      siteName: found ? found.siteName : nextKey,
    };
    persistSettings(nextSettings);
  };

  const handleSaveSettingsModal = () => {
    const cleanUrl = draftSettings.syncUrl.trim().replace(/\/+$/, '');
    const cleanWorkerUrl = draftSettings.aiWorkerUrl.trim().replace(/\/+$/, '');
    const cleanKey = draftSettings.siteKey.trim() || DEFAULT_PRIVATE_KEY;
    const cleanName = draftSettings.siteName.trim() || cleanKey;

    let defaultCat: SpaceCategory = 'site';
    if (cleanKey === DEFAULT_PRIVATE_KEY) defaultCat = 'private';
    else if (cleanKey === COMMON_SITE_KEY) defaultCat = 'common';

    const updatedSpaces = [...draftSettings.savedSpaces];
    const existingIdx = updatedSpaces.findIndex((s) => s.siteKey === cleanKey);
    if (existingIdx >= 0) {
      updatedSpaces[existingIdx] = {
        ...updatedSpaces[existingIdx],
        siteName: cleanName,
      };
    } else {
      updatedSpaces.push({
        siteKey: cleanKey,
        siteName: cleanName,
        category: defaultCat,
        isPrivate: defaultCat === 'private',
      });
    }

    const nextSettings: AppBrowserSettings = {
      ...draftSettings,
      syncUrl: cleanUrl,
      aiWorkerUrl: cleanWorkerUrl,
      siteKey: cleanKey,
      siteName: cleanName,
      savedSpaces: normalizeSpaces(updatedSpaces),
    };
    persistSettings(nextSettings);
    setShowSettingsModal(false);
  };

  const handleSyncSpacesFromCloud = async () => {
    const base = draftSettings.syncUrl.trim().replace(/\/+$/, '');
    if (!base) return;
    try {
      const res = await fetch(`${base}/api/sites`);
      const data = await res.json();
      if (!data?.ok || !Array.isArray(data.sites)) return;

      const activeCloudKeys = new Set<string>(
        data.sites
          .map((s: { site_key?: string }) => String(s.site_key || '').trim())
          .filter(Boolean)
      );

      const updated = draftSettings.savedSpaces.map((sp) => {
        if (sp.category === 'private' || sp.category === 'common') return sp;
        if (sp.siteKey === DEFAULT_PRIVATE_KEY || sp.siteKey === COMMON_SITE_KEY) return sp;

        if (!activeCloudKeys.has(sp.siteKey)) {
          const cleanLabel = sp.siteName.replace(/^(🏗️|📦)\s*/, '');
          return {
            ...sp,
            siteName: `📦 ${cleanLabel}（削除済）`,
            category: 'deleted' as SpaceCategory,
          };
        }
        return sp;
      });

      data.sites.forEach((s: { site_key?: string; site_name?: string; kouban_no?: string }) => {
        const key = String(s.site_key || '').trim();
        if (!key || key === COMMON_SITE_KEY || key === DEFAULT_PRIVATE_KEY) return;

        const existing = updated.find((x) => x.siteKey === key);
        const label = `🏗️ ${s.site_name || key}`;
        if (!existing) {
          updated.push({
            siteKey: key,
            siteName: label,
            category: 'site',
            isPrivate: false,
          });
        } else if (existing.category === 'deleted') {
          existing.category = 'site';
          existing.siteName = label;
        }
      });

      setDraftSettings({
        ...draftSettings,
        savedSpaces: normalizeSpaces(updated),
      });
    } catch {
      // ignore
    }
  };

  const toggleSpaceArchiveStatus = (targetKey: string) => {
    const updated = draftSettings.savedSpaces.map((sp) => {
      if (sp.siteKey !== targetKey) return sp;
      if (sp.category === 'private' || sp.category === 'common') return sp;

      const nextCat: SpaceCategory = sp.category === 'deleted' ? 'site' : 'deleted';
      const baseLabel = sp.siteName.replace(/^(🏗️|📦)\s*/, '').replace(/（削除済）$/, '');
      return {
        ...sp,
        category: nextCat,
        siteName: nextCat === 'deleted' ? `📦 ${baseLabel}（削除済）` : `🏗️ ${baseLabel}`,
      };
    });

    setDraftSettings({
      ...draftSettings,
      savedSpaces: normalizeSpaces(updated),
    });
  };

  const openMamezuPicker = async () => {
    setShowMamezuModal(true);
    const base = settings.syncUrl.trim().replace(/\/+$/, '');
    if (!base) {
      setMamezuList([]);
      setLoadingMamezu(false);
      return;
    }
    setLoadingMamezu(true);
    try {
      const res = await fetch(`${base}/api/media`, {
        headers: { 'X-Site-Key': settings.siteKey.trim() || DEFAULT_PRIVATE_KEY },
      });
      const data = await res.json();
      setMamezuList(Array.isArray(data?.media) ? data.media : []);
    } catch {
      setMamezuList([]);
    } finally {
      setLoadingMamezu(false);
    }
  };

  const startListening = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'ja-JP';
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (e: any) =>
      setContent((prev) => (prev ? prev + '\n' + e.results[0][0].transcript : e.results[0][0].transcript));
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const converted = await Promise.all(files.map((f) => createDualImagesFromFile(f)));
    setImages((prev) => [...prev, ...converted]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeImageItem = (id: string) => {
    setImages((prev) => prev.filter((item) => item.id !== id));
  };

  const updateCell = (rIdx: number, cIdx: number, val: string) => {
    setTableRows(tableRows.map((row, r) => (r === rIdx ? row.map((cell, c) => (c === cIdx ? val : cell)) : row)));
  };
  const addTableRow = () => setTableRows([...tableRows, Array(tableRows[0].length).fill('')]);
  const removeTableRow = () => {
    if (tableRows.length > 1) setTableRows(tableRows.slice(0, -1));
  };
  const addTableCol = () => setTableRows(tableRows.map((row) => [...row, '']));
  const removeTableCol = () => {
    if (tableRows[0].length > 1) setTableRows(tableRows.map((row) => row.slice(0, -1)));
  };

  // 現場付箋ボード（POST /api/sticky/push）へワンタップ送信
  const handlePushToStickyBoard = async (params: {
    trackingId?: string;
    content: string;
    imageUrl?: string;
    csvData?: string | null;
  }) => {
    const trackId = params.trackingId || 'draft_form';
    if (pushingStickyIds.includes(trackId)) return;

    const baseUrl = (settings.syncUrl.trim() || 'https://genba-sync.thanksadd.workers.dev').replace(/\/+$/, '');
    const isPrivate =
      currentSpace?.category === 'private' ||
      settings.siteKey === DEFAULT_PRIVATE_KEY ||
      settings.siteKey.toUpperCase() === 'PRIVATE';

    const resolvedSiteKey = isPrivate ? 'PRIVATE' : settings.siteKey.trim();
    // 表示名から工番（A2026-01等）を抽出、なければ siteKey を使用
    const koubanMatch = settings.siteName.match(/([A-Z]\d{4}-[0-9A-Z]{2})/);
    const resolvedKouban = isPrivate
      ? 'PRIVATE'
      : (koubanMatch ? koubanMatch[1] : resolvedSiteKey);

    const bodyLines = [params.content.trim(), params.csvData ? `【表データ】\n${params.csvData}` : '']
      .filter(Boolean)
      .join('\n\n');

    if (!bodyLines && !params.imageUrl) return;

    const firstLine = (params.content.trim().split(/\r?\n/)[0] || 'LogMemo 現場メモ').slice(0, 28);

    setPushingStickyIds((prev) => [...prev, trackId]);
    try {
      await fetch('/api/sticky/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ site_key: resolvedSiteKey, kouban_no: resolvedKouban, boardId: isPrivate ? 'PRIVATE' : undefined, source_app: 'logmemo', title: firstLine, body: bodyLines || "（画像メモ）", media_url: params.imageUrl || "", ref_id: params.trackingId || "" }) }).catch(() => {});
      const res = await fetch(`${baseUrl}/api/sticky/push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(resolvedSiteKey ? { 'X-Site-Key': resolvedSiteKey } : {}),
        },
        body: JSON.stringify({
          site_key: resolvedSiteKey,
          kouban_no: resolvedKouban,
          boardId: isPrivate ? 'PRIVATE' : undefined,
          source_app: 'logmemo',
          title: firstLine,
          body: bodyLines || '（画像メモ）',
          media_url: params.imageUrl || '',
          ref_id: params.trackingId || '',
          priority: 'normal',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      setStatusBanner({
        type: 'ok',
        text: `📌 付箋ボード（${data.boardId || resolvedKouban}）へ付箋を起票しました！`,
      });
    } catch (err) {
      setStatusBanner({
        type: 'warn',
        text: `⚠️ 付箋ボードへの送信に失敗しました: ${err instanceof Error ? err.message : '通信エラー'}`,
      });
    } finally {
      setPushingStickyIds((prev) => prev.filter((id) => id !== trackId));
    }
  };

  const handleRetroAnalyzeNote = async (note: Note) => {
    if (analyzingNoteIds.includes(note.id)) return;
    const noteImgs = extractNoteImages(note);
    await runAiSpinout(note.content || '', noteImgs, note.csv_data || null, settings, note.id);
  };

  const handleBatchAnalyzeUnprocessed = async () => {
    const targets = safeNotes.filter((n) => !analyzedMap[n.id]);
    if (targets.length === 0 || batchAnalyzing) return;
    setBatchAnalyzing(true);
    try {
      for (const note of targets) {
        const noteImgs = extractNoteImages(note);
        await runAiSpinout(note.content || '', noteImgs, note.csv_data || null, settings, note.id);
      }
    } finally {
      setBatchAnalyzing(false);
    }
  };

  // オフラインキューへ保存して即座に入力欄を復帰させるヘルパー
  const saveToOfflineQueueAndReset = async (
    savedContent: string,
    highResList: string[],
    liteList: string[],
    csvPayload: string | null,
    shouldRunAi: boolean,
    snapshotSettings: AppBrowserSettings
  ) => {
    const queueId = `offline_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    await enqueueOfflineMemo({
      id: queueId,
      siteKey: snapshotSettings.siteKey.trim() || DEFAULT_PRIVATE_KEY,
      siteName: snapshotSettings.siteName.trim() || 'プライベートメモ',
      content: savedContent,
      highResImages: highResList,
      liteImages: liteList,
      csvData: csvPayload,
      enableAi: shouldRunAi,
      createdAt: nowIso,
      retryCount: 0,
    });

    const updatedQueue = await getAllQueuedMemos();
    setOfflineQueue(updatedQueue);

    setProgressSteps([
      { label: '📴 圏外キュー保存', state: 'ok', detail: `待機 ${updatedQueue.length}件` },
      { label: '📶 復帰後自動送信', state: 'running', detail: '電波回復待ち' },
    ]);

    setContent('');
    setImages([]);
    setShowTableEditor(false);
    setTableRows([
      ['項目', '内容・メモ', '備考'],
      ['', '', ''],
      ['', '', ''],
    ]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let csvPayload: string | null = null;
    if (showTableEditor) {
      const filledRows = tableRows.filter((r) => r.some((c) => c.trim().length > 0));
      if (filledRows.length > 0) csvPayload = filledRows.map((r) => r.join(',')).join('\n');
    }
    if (!content.trim() && images.length === 0 && !csvPayload) return;

    const snapshotSettings = { ...settings };
    const activeUrl = snapshotSettings.syncUrl.trim();
    const activeKey = snapshotSettings.siteKey.trim() || DEFAULT_PRIVATE_KEY;
    const savedContent = content.trim();
    const highResList = images.map((im) => im.highRes);
    const liteList = images.map((im) => im.aiLite);
    const shouldRunAi = enableAiSpinout;
    const fallbackLocalId = `local_${Date.now()}`;

    setLoading(true);
    setStatusBanner(null);

    // オフライン状態なら即座に IndexedDB キューへ保存
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await saveToOfflineQueueAndReset(
        savedContent,
        highResList,
        liteList,
        csvPayload,
        shouldRunAi,
        snapshotSettings
      );
      return;
    }

    setProgressSteps([
      { label: '💾 保存・送信', state: 'running', detail: '実行中...' },
      shouldRunAi
        ? { label: '🤖 AI解析', state: 'running', detail: '待機中' }
        : { label: '🤖 AI解析', state: 'skip', detail: 'OFF(後追い可)' },
    ]);

    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...buildApiHeaders(snapshotSettings),
        },
        body: JSON.stringify({
          content: savedContent,
          images: highResList,
          liteImages: liteList,
          csvData: csvPayload,
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const resData = await res.json().catch(() => ({}));
      const savedNoteId = String(resData?.id || fallbackLocalId);

      let discordOk = !!resData?.discordSent;
      if (!discordOk && snapshotSettings.discordWebhookUrl.trim()) {
        try {
          const fd = new FormData();
          const bodyMsg = savedContent
            ? `📝 **【${snapshotSettings.siteName}】**\n${savedContent}`
            : `📷 **【${snapshotSettings.siteName} 画像 (${highResList.length}枚)】**`;
          fd.append('content', bodyMsg);
          for (let i = 0; i < highResList.length; i++) {
            const imgBlob = await (await fetch(highResList[i])).blob();
            fd.append(`files[${i}]`, imgBlob, `memo-image-${i + 1}.jpg`);
          }
          const directRes = await fetch(snapshotSettings.discordWebhookUrl.trim(), { method: 'POST', body: fd });
          if (directRes.ok) discordOk = true;
        } catch {
          // ignore
        }
      }

      if (activeUrl) {
        fetchNotes(snapshotSettings);
      } else {
        const nextList: Note[] = [
          {
            id: savedNoteId,
            content: savedContent || (highResList.length > 0 ? `（写真 ${highResList.length}枚）` : '（表データ）'),
            image_url: liteList[0] || null,
            image_urls: liteList,
            csv_data: csvPayload,
            created_at: new Date().toISOString(),
          },
          ...notes,
        ].slice(0, 30);
        setNotes(nextList);
        try {
          localStorage.setItem(`${STORAGE_KEY_LOCAL_NOTES}_${activeKey}`, JSON.stringify(nextList));
        } catch {
          // ignore
        }
      }

      const syncSec = ((resData?.syncMs || 0) / 1000).toFixed(2);
      const discSec = ((resData?.discordMs || 0) / 1000).toFixed(2);

      setProgressSteps([
        resData?.syncError
          ? { label: '☁️ D1停止', state: 'warn', detail: `${resData.syncError} (${syncSec}s)` }
          : { label: '💾 保存', state: 'ok', detail: `${syncSec}s` },
        discordOk
          ? { label: '🚀 Discord', state: 'ok', detail: `${highResList.length > 0 ? `${highResList.length}枚 ` : ''}${discSec}s` }
          : snapshotSettings.discordWebhookUrl.trim()
            ? { label: '🚀 Discord停止', state: 'warn', detail: `送信失敗 (${discSec}s)` }
            : { label: '🚀 Discord', state: 'skip', detail: '未設定' },
        shouldRunAi
          ? { label: '🤖 AI解析', state: 'running', detail: '裏側で解析中...' }
          : { label: '🤖 AI解析', state: 'skip', detail: 'OFF(後追い可)' },
      ]);

      setContent('');
      setImages([]);
      setShowTableEditor(false);
      setTableRows([
        ['項目', '内容・メモ', '備考'],
        ['', '', ''],
        ['', '', ''],
      ]);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setLoading(false);

      if (shouldRunAi) {
        void runAiSpinout(savedContent, liteList, csvPayload, snapshotSettings, savedNoteId);
      }
    } catch {
      // 送信時の通信エラー（トンネル・地下での瞬断）も自動的にオフラインキューへ退避
      await saveToOfflineQueueAndReset(
        savedContent,
        highResList,
        liteList,
        csvPayload,
        shouldRunAi,
        snapshotSettings
      );
    }
  };

  const handleDeleteNote = async (id: string) => {
    setDeletingNoteId(null);
    const activeKey = settings.siteKey.trim() || DEFAULT_PRIVATE_KEY;
    const nextList = notes.filter((n) => n.id !== id);
    setNotes(nextList);
    try {
      localStorage.setItem(`${STORAGE_KEY_LOCAL_NOTES}_${activeKey}`, JSON.stringify(nextList));
      await fetch(`/api/notes?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: buildApiHeaders(settings),
      });
    } catch {
      // ignore
    }
  };

  const handleRemoveQueuedItem = async (id: string) => {
    await removeQueuedMemo(id);
    setOfflineQueue(await getAllQueuedMemos());
  };

  const safeNotes = Array.isArray(notes) ? notes : [];
  const unprocessedCount = safeNotes.filter((n) => !analyzedMap[n.id]).length;
  const configuredApiCount = [
    settings.discordWebhookUrl,
    settings.todoistToken,
    settings.geminiApiKey,
  ].filter((v) => v.trim().length > 0).length;

  const privateSpaces = settings.savedSpaces.filter((s) => s.category === 'private');
  const commonSpaces = settings.savedSpaces.filter((s) => s.category === 'common');
  const activeSiteSpaces = settings.savedSpaces.filter((s) => s.category === 'site' || !s.category);
  const deletedSiteSpaces = settings.savedSpaces.filter((s) => s.category === 'deleted');
  const currentSpace = settings.savedSpaces.find((s) => s.siteKey === settings.siteKey);
  const isDeletedSpace = currentSpace?.category === 'deleted';

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 min-h-screen text-gray-800 bg-white">
      {showCanvasEditor && (
        <InlineCanvasEditor
          baseImage={images[0]?.highRes || null}
          onSave={async (dataUrl) => {
            const dual = await createDualImagesFromDataUrl(dataUrl);
            setImages((prev) => (prev.length > 0 ? [dual, ...prev.slice(1)] : [dual]));
            setShowCanvasEditor(false);
          }}
          onCancel={() => setShowCanvasEditor(false)}
        />
      )}

      {/* 複数画像の拡大スライドモーダル */}
      {lightboxState && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4 select-none"
          onClick={() => setLightboxState(null)}
        >
          <div className="w-full max-w-3xl flex items-center justify-between text-white text-xs mb-3">
            <span className="font-mono">
              📷 {lightboxState.index + 1} / {lightboxState.urls.length} 枚目
            </span>
            <button
              type="button"
              onClick={() => setLightboxState(null)}
              className="px-3 py-1 rounded bg-white/15 hover:bg-white/25 text-white font-bold"
            >
              ✕ 閉じる
            </button>
          </div>

          <div
            className="relative flex items-center justify-center w-full max-w-3xl max-h-[78vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {lightboxState.urls.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxState({
                    ...lightboxState,
                    index: (lightboxState.index - 1 + lightboxState.urls.length) % lightboxState.urls.length,
                  })
                }
                className="absolute left-2 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center text-base border border-white/20"
              >
                ◀
              </button>
            )}

            <img
              src={lightboxState.urls[lightboxState.index]}
              alt="拡大画像"
              className="max-h-[75vh] max-w-full rounded-xl object-contain shadow-2xl"
            />

            {lightboxState.urls.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxState({
                    ...lightboxState,
                    index: (lightboxState.index + 1) % lightboxState.urls.length,
                  })
                }
                className="absolute right-2 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center text-base border border-white/20"
              >
                ▶
              </button>
            )}
          </div>
        </div>
      )}

      <header className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">LogMemo</h1>
            {!isOnline && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold">
                📴 圏外（オフライン保存）
              </span>
            )}
            {settings.aiWorkerUrl.trim() && (
              <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                VPS接続中
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 mt-0.5">プライベート ＆ 現場共通 ＆ 現場別メモハブ</p>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={settings.siteKey}
            onChange={(e) => handleQuickSwitchSpace(e.target.value)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold max-w-[195px] truncate outline-none cursor-pointer ${
              isDeletedSpace
                ? 'bg-amber-50 border-amber-300 text-amber-900'
                : currentSpace?.category === 'common'
                  ? 'bg-cyan-50 border-cyan-300 text-cyan-900'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            }`}
            title="プライベート用・現場共通・現場ごとのメモスペースを切り替え"
          >
            <optgroup label="── プライベート ──">
              {privateSpaces.map((sp) => (
                <option key={sp.siteKey} value={sp.siteKey}>
                  {sp.siteName}
                </option>
              ))}
            </optgroup>

            <optgroup label="── 現場共通 ──">
              {commonSpaces.map((sp) => (
                <option key={sp.siteKey} value={sp.siteKey}>
                  {sp.siteName}
                </option>
              ))}
            </optgroup>

            {activeSiteSpaces.length > 0 && (
              <optgroup label="── 現場ごとのメモ ──">
                {activeSiteSpaces.map((sp) => (
                  <option key={sp.siteKey} value={sp.siteKey}>
                    {sp.siteName}
                  </option>
                ))}
              </optgroup>
            )}

            {deletedSiteSpaces.length > 0 && (
              <optgroup label="── 削除・完了した現場 ──">
                {deletedSiteSpaces.map((sp) => (
                  <option key={sp.siteKey} value={sp.siteKey}>
                    {sp.siteName}
                  </option>
                ))}
              </optgroup>
            )}

            <optgroup label="── 管理 ──">
              <option value="__OPEN_SETTINGS__">＋ 新しいIDを追加・管理...</option>
            </optgroup>
          </select>

          <button
            type="button"
            onClick={() => {
              setDraftSettings(settings);
              setShowSettingsModal(true);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 shrink-0 shadow-2xs"
            title="APIキー・Webhook・スペースID・VPS設定"
          >
            <span>⚙️ 設定</span>
            <span className="px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[10px]">
              {configuredApiCount}/3
            </span>
          </button>
        </div>
      </header>

      {isDeletedSpace && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between">
          <span>📦 この現場は「削除・完了した現場」としてアーカイブ保管中です</span>
        </div>
      )}

      {/* オフライン未送信キューバナー */}
      {offlineQueue.length > 0 && (
        <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-amber-900">
              📤 オフライン送信待ちキュー（{offlineQueue.length}件）
              {!isOnline && ' ※電波回復で自動送信'}
            </span>
            <button
              type="button"
              onClick={() => flushOfflineQueue()}
              disabled={!isOnline || flushingQueue}
              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold disabled:opacity-40 transition"
            >
              {flushingQueue ? '⏳ 送信中...' : '🚀 今すぐ一括送信'}
            </button>
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {offlineQueue.map((q) => (
              <div
                key={q.id}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="truncate text-gray-700">
                  <span className="font-bold text-amber-800 mr-1.5">[{q.siteName}]</span>
                  <span>{q.content || `写真 ${q.highResImages.length}枚`}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveQueuedItem(q.id)}
                  className="text-gray-400 hover:text-rose-600 shrink-0"
                  title="キューから削除"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200 space-y-3">
        {statusBanner && (
          <div
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between gap-2 ${
              statusBanner.type === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-300'
            }`}
          >
            <span>{statusBanner.text}</span>
            <button type="button" onClick={() => setStatusBanner(null)} className="text-xs opacity-60 hover:opacity-100">
              ✕
            </button>
          </div>
        )}

        <div className="relative">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={`「${settings.siteName}」にメモを入力...（圏外でも保存可・オンライン復帰で自動送信）`}
            rows={3}
            className="w-full p-3 pr-11 rounded-xl border border-gray-100 bg-gray-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 resize-none text-sm placeholder:text-gray-400"
          />
          <button
            type="button"
            onClick={startListening}
            className={`absolute bottom-3 right-3 w-7 h-7 flex items-center justify-center rounded-full shadow-sm transition border ${
              isListening ? 'bg-red-500 text-white border-red-600 animate-pulse' : 'bg-white border-gray-200 text-gray-500 hover:text-gray-700'
            }`}
          >
            <span className="text-xs">{isListening ? '🔴' : '🎤'}</span>
          </button>
        </div>

        {showTableEditor && (
          <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 space-y-2">
            <div className="flex justify-between text-xs text-gray-600 font-medium">
              <span>📊 テーブル入力</span>
              <button type="button" onClick={() => setShowTableEditor(false)} className="text-gray-400 hover:text-gray-600">
                ✕ 閉じる
              </button>
            </div>
            <div className="flex gap-2 mb-2">
              <button type="button" onClick={addTableRow} className="px-2 py-1 text-[11px] bg-white border border-gray-300 rounded hover:bg-gray-100">
                行＋
              </button>
              <button type="button" onClick={removeTableRow} className="px-2 py-1 text-[11px] bg-white border border-gray-300 rounded hover:bg-gray-100">
                行－
              </button>
              <button type="button" onClick={addTableCol} className="px-2 py-1 text-[11px] bg-white border border-gray-300 rounded ml-4 hover:bg-gray-100">
                列＋
              </button>
              <button type="button" onClick={removeTableCol} className="px-2 py-1 text-[11px] bg-white border border-gray-300 rounded hover:bg-gray-100">
                列－
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-gray-300 text-xs bg-white">
                <tbody>
                  {tableRows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="border border-gray-300 p-1">
                          <input
                            type="text"
                            value={cell}
                            placeholder={rIdx === 0 ? `列${cIdx + 1}` : ''}
                            onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                            className={`w-full p-1 outline-none text-xs ${rIdx === 0 ? 'font-semibold bg-gray-50' : ''}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {images.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {images.map((item, idx) => (
              <div key={item.id} className="relative inline-block">
                <img
                  src={item.aiLite}
                  alt={`添付${idx + 1}`}
                  className="h-16 w-16 rounded-lg border border-gray-200 object-cover"
                />
                <span className="absolute bottom-0.5 left-0.5 bg-black/60 text-white text-[9px] px-1 rounded">
                  #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeImageItem(item.id)}
                  className="absolute -top-1.5 -right-1.5 bg-gray-700 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-black"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="cursor-pointer text-xs px-2.5 py-1.5 rounded-lg border bg-white text-gray-700 flex items-center gap-1 shadow-2xs hover:bg-gray-50">
              <span>📷 写真{images.length > 0 ? `(${images.length})` : ''}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={openMamezuPicker}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-cyan-200 bg-cyan-50/70 hover:bg-cyan-100 text-cyan-800 flex items-center gap-1 shadow-2xs"
            >
              <span>📐 豆図読込</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCanvasEditor(true);
                setShowTableEditor(false);
              }}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 flex items-center gap-1 shadow-2xs"
            >
              <span>✍️ {images.length > 0 ? '書込' : '描画'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTableEditor(!showTableEditor);
              }}
              className={`text-xs px-2.5 py-1.5 rounded-lg border flex gap-1 shadow-2xs ${
                showTableEditor ? 'border-blue-400 bg-blue-50 text-blue-700' : 'bg-white hover:bg-gray-50'
              }`}
            >
              <span>📊 表</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => setEnableAiSpinout((v) => !v)}
              title="急ぎで連続メモ・連写したい時はOFFで爆速保存のみ実行（後からAI解析可能）"
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                enableAiSpinout
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-gray-100 border-gray-200 text-gray-500'
              }`}
            >
              {enableAiSpinout ? '🤖 AI:ON' : '⚡ AI:OFF'}
            </button>
                        <button
              type="button"
              disabled={pushingStickyIds.includes('draft_form') || !isOnline || (!content.trim() && images.length === 0)}
              onClick={() =>
                handlePushToStickyBoard({
                  trackingId: 'draft_form',
                  content,
                  imageUrl: images[0]?.aiLite || '',
                })
              }
              title="入力中の内容をそのまま現場付箋ボードへタスク起票します"
              className="px-2.5 py-1.5 text-xs font-bold rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 disabled:opacity-40 transition"
            >
              {pushingStickyIds.includes('draft_form') ? '送信中...' : '📌 付箋へ送る'}
            </button>            <button
              type="submit"
              disabled={loading || (!content.trim() && images.length === 0 && !showTableEditor)}
              className={`px-4 py-1.5 text-sm font-semibold rounded-lg text-white disabled:opacity-40 transition ${
                isOnline ? 'bg-[#537cf4] hover:bg-[#436ce0]' : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              {loading ? '保存中...' : isOnline ? 'メモ保存' : '📴 圏外保存'}
            </button>
          </div>
        </div>

        {/* 小さく表示される進捗・処理時間・停止箇所トラッカー */}
        {progressSteps.length > 0 && (
          <div className="pt-1.5 border-t border-gray-100 flex flex-wrap items-center gap-1.5 text-[10px] text-gray-600">
            {progressSteps.map((st, idx) => (
              <React.Fragment key={st.label}>
                {idx > 0 && <span className="text-gray-300">›</span>}
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono ${
                    st.state === 'ok'
                      ? 'bg-emerald-50 text-emerald-700'
                      : st.state === 'warn'
                        ? 'bg-rose-50 text-rose-700 font-bold'
                        : st.state === 'running'
                          ? 'bg-blue-50 text-blue-700 animate-pulse'
                          : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <span>{st.label}</span>
                  {st.detail && <span>({st.detail})</span>}
                </span>
              </React.Fragment>
            ))}
            <button
              type="button"
              onClick={() => setProgressSteps([])}
              className="ml-auto text-gray-300 hover:text-gray-500 px-1"
              title="進捗表示を消す"
            >
              ✕
            </button>
          </div>
        )}
      </form>

      <InlineTodoistPanel
        todoistToken={settings.todoistToken}
        syncUrl={settings.syncUrl}
        siteKey={settings.siteKey}
      />

      <section className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
          <span className="font-medium text-gray-500">
            メモ履歴（{settings.siteName}）
          </span>
          <div className="flex items-center gap-2">
            {unprocessedCount > 0 && (
              <button
                type="button"
                onClick={handleBatchAnalyzeUnprocessed}
                disabled={batchAnalyzing || !isOnline}
                className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 font-bold text-[11px] disabled:opacity-50 transition"
              >
                {batchAnalyzing
                  ? '🤖 一括AI解析中...'
                  : `🤖 未解析をまとめてAI解析 (${unprocessedCount}件)`}
              </button>
            )}
            <button type="button" onClick={() => fetchNotes(settings)} className="text-blue-600 hover:underline">
              🔄 再読込
            </button>
          </div>
        </div>

        {fetching ? (
          <div className="text-center py-8 text-xs text-gray-400">読み込み中...</div>
        ) : safeNotes.length === 0 ? (
          <div className="text-center py-8 text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl">
            「{settings.siteName}」（{settings.siteKey}）にはまだメモがありません
          </div>
        ) : (
          <div className="space-y-3">
            {safeNotes.map((note) => {
              const tableData = parseTableData(note.content || note.csv_data || '');
              const noteImages = extractNoteImages(note);
              const analyzedMode = analyzedMap[note.id];
              const isAnalyzingThis = analyzingNoteIds.includes(note.id);

              return (
                <div key={note.id} className="p-4 bg-white rounded-xl border border-gray-200/90 shadow-2xs space-y-2.5">
                  <div className="flex justify-between gap-2">
                    <div className="space-y-2 w-full">
                      {note.content && !tableData && (
                        <p className="text-sm whitespace-pre-wrap leading-relaxed text-gray-800">{note.content}</p>
                      )}
                      {tableData && (
                        <div className="space-y-1.5">
                          {note.content && note.csv_data && <p className="text-sm font-medium">{note.content}</p>}
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse border border-gray-300 text-xs">
                              <thead>
                                <tr>
                                  {tableData[0].map((th, i) => (
                                    <th key={i} className="border border-gray-300 bg-gray-50/80 p-2 text-left font-semibold">
                                      {th}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {tableData.slice(1).map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {row.map((td, cIdx) => (
                                      <td key={cIdx} className="border border-gray-300 p-2">
                                        {td}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                    {deletingNoteId === note.id ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteNote(note.id)}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold"
                        >
                          削除確定
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingNoteId(null)}
                          className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[11px]"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeletingNoteId(note.id)}
                        className="text-xs text-gray-300 hover:text-rose-500 p-1 shrink-0"
                      >
                        🗑️
                      </button>
                    )}
                  </div>

                  {noteImages.length > 0 && (
                    <div className="pt-1 space-y-1">
                      {noteImages.length > 1 && (
                        <div className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                          <span>📷 添付写真 {noteImages.length}枚（タップで拡大・スワイプ切替）</span>
                        </div>
                      )}
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {noteImages.map((imgSrc, imgIdx) => (
                          <div
                            key={`${note.id}_img_${imgIdx}`}
                            onClick={() => setLightboxState({ urls: noteImages, index: imgIdx })}
                            className="relative shrink-0 cursor-zoom-in group"
                          >
                            <img
                              src={imgSrc}
                              alt={`添付${imgIdx + 1}`}
                              className={`${
                                noteImages.length > 1 ? 'h-32 w-32' : 'max-h-48 w-auto'
                              } rounded-lg border border-gray-200 object-cover group-hover:opacity-90 transition`}
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                            />
                            {noteImages.length > 1 && (
                              <span className="absolute bottom-1 right-1 bg-black/65 text-white text-[10px] px-1.5 py-0.2 rounded font-mono">
                                {imgIdx + 1}/{noteImages.length}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-gray-50">
                    <span className="text-[11px] text-gray-400">
                      {new Date(note.created_at).toLocaleString('ja-JP')}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {analyzedMode ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                          ✅ AI済 ({analyzedMode})
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-bold">
                          未解析
                        </span>
                      )}

                                            <button
                        type="button"
                        onClick={() =>
                          handlePushToStickyBoard({
                            trackingId: note.id,
                            content: note.content || '',
                            imageUrl: noteImages[0] || '',
                            csvData: note.csv_data || null,
                          })
                        }
                        disabled={pushingStickyIds.includes(note.id) || !isOnline}
                        className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold disabled:opacity-50 transition"
                      >
                        {pushingStickyIds.includes(note.id) ? '⏳ 送信中...' : '📌 付箋へ送る'}
                      </button>                      <button
                        type="button"
                        onClick={() => handleRetroAnalyzeNote(note)}
                        disabled={isAnalyzingThis || batchAnalyzing || !isOnline}
                        className="px-2 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-[11px] font-bold disabled:opacity-50 transition"
                      >
                        {isAnalyzingThis ? '⏳ 解析中...' : analyzedMode ? '🔄 再解析' : '🤖 後追いAI解析'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* APIキー ＆ 4区分スペース ＆ 将来VPS 設定モーダル */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm">⚙️ スペース管理（プライベート・共通・現場別・削除済）＆ API設定</h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="text-slate-300 hover:text-white px-2"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">1. 保存先スペースの選択・追加・削除済みアーカイブ管理</span>
                  <button
                    type="button"
                    onClick={handleSyncSpacesFromCloud}
                    className="px-2 py-1 rounded bg-cyan-600 text-white text-[11px] font-bold hover:bg-cyan-700"
                  >
                    🔄 クラウドから現場ID同期
                  </button>
                </div>

                <div className="max-h-44 overflow-y-auto divide-y divide-gray-200 bg-white rounded-xl border border-gray-200">
                  {draftSettings.savedSpaces.map((sp) => {
                    const isSelected = draftSettings.siteKey === sp.siteKey;
                    const catLabel =
                      sp.category === 'private'
                        ? 'プライベート'
                        : sp.category === 'common'
                          ? '現場共通'
                          : sp.category === 'deleted'
                            ? '削除済アーカイブ'
                            : '稼働現場';
                    const catBadgeClass =
                      sp.category === 'private'
                        ? 'bg-slate-100 text-slate-700'
                        : sp.category === 'common'
                          ? 'bg-cyan-100 text-cyan-800'
                          : sp.category === 'deleted'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800';

                    return (
                      <div
                        key={sp.siteKey}
                        onClick={() =>
                          setDraftSettings({
                            ...draftSettings,
                            siteKey: sp.siteKey,
                            siteName: sp.siteName,
                          })
                        }
                        className={`px-3 py-2 flex items-center justify-between gap-2 cursor-pointer ${
                          isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-gray-800 truncate">{sp.siteName}</div>
                          <div className="text-[10px] font-mono text-gray-400 truncate">{sp.siteKey}</div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${catBadgeClass}`}>
                            {catLabel}
                          </span>
                          {sp.category !== 'private' && sp.category !== 'common' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSpaceArchiveStatus(sp.siteKey);
                              }}
                              className="px-2 py-0.5 rounded border border-gray-300 bg-white hover:bg-gray-100 text-[10px] font-bold text-gray-600"
                              title="稼働現場と削除済み現場を切り替え"
                            >
                              {sp.category === 'deleted' ? '↩️ 稼働に戻す' : '📦 削除済へ'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[11px] text-gray-500 mb-1">スペースIDキー（新規入力で追加可）</label>
                    <input
                      type="text"
                      value={draftSettings.siteKey}
                      onChange={(e) => setDraftSettings({ ...draftSettings, siteKey: e.target.value })}
                      placeholder="例: site_2026_01"
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 font-mono font-bold text-gray-900 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-500 mb-1">表示名（ラベル）</label>
                    <input
                      type="text"
                      value={draftSettings.siteName}
                      onChange={(e) => setDraftSettings({ ...draftSettings, siteName: e.target.value })}
                      placeholder="例: 🏗️ ○○新築工事"
                      className="w-full border border-gray-300 rounded-xl px-3 py-2 text-gray-900 bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">2. 連携 APIキー ＆ Webhook（この端末に保存）</span>
                  <button
                    type="button"
                    onClick={() => setShowSecrets(!showSecrets)}
                    className="text-[11px] text-blue-700 font-bold hover:underline"
                  >
                    {showSecrets ? '🙈 キーを隠す' : '👁️ 入力内容を表示'}
                  </button>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    🤖 Gemini API キー（AI解析・自動タスク＆予定抽出用）
                  </label>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={draftSettings.geminiApiKey}
                    onChange={(e) => setDraftSettings({ ...draftSettings, geminiApiKey: e.target.value })}
                    placeholder="AIzaSy..."
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 font-mono text-gray-800 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    ✅ Todoist API トークン（タスク一覧 ＆ AI自動登録用）
                  </label>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={draftSettings.todoistToken}
                    onChange={(e) => setDraftSettings({ ...draftSettings, todoistToken: e.target.value })}
                    placeholder="Todoist の API トークン"
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 font-mono text-gray-800 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    🚀 Discord Webhook URL（メモ・画像・AI解析通知用）
                  </label>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={draftSettings.discordWebhookUrl}
                    onChange={(e) => setDraftSettings({ ...draftSettings, discordWebhookUrl: e.target.value })}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 font-mono text-gray-800 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-600 mb-1">
                    ☁️ Cloudflare 同期サーバーURL（未入力時は端末保存のみ）
                  </label>
                  <input
                    type="url"
                    value={draftSettings.syncUrl}
                    onChange={(e) => setDraftSettings({ ...draftSettings, syncUrl: e.target.value })}
                    placeholder="https://...（必要な場合のみ入力）"
                    className="w-full border border-gray-300 rounded-xl px-3 py-2 font-mono text-gray-700 bg-white"
                  />
                </div>

                <div className="pt-2 border-t border-blue-200/70">
                  <label className="block font-bold text-purple-800 mb-1">
                    🖥️ 将来VPS AIワーカー接続先URL（X-Ai-Worker-Url / 空欄時はCloudflare実行）
                  </label>
                  <input
                    type="url"
                    value={draftSettings.aiWorkerUrl}
                    onChange={(e) => setDraftSettings({ ...draftSettings, aiWorkerUrl: e.target.value })}
                    placeholder="https://ai-worker.example.com（VPS構築後にここへ入力）"
                    className="w-full border border-purple-200 rounded-xl px-3 py-2 font-mono text-gray-800 bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-gray-50 border-t border-gray-200 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="px-4 py-2 rounded-xl bg-white border border-gray-300 text-xs font-bold text-gray-700"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleSaveSettingsModal}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
              >
                💾 設定を保存して適用
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 豆図スタジオ・クラウド共有プール読込モーダル */}
      {showMamezuModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">📐 クラウド写真・豆図プールから読込（ID: {settings.siteKey}）</h3>
              <button type="button" onClick={() => setShowMamezuModal(false)} className="text-slate-300 hover:text-white px-2">
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              {loadingMamezu ? (
                <div className="text-center py-10 text-xs text-gray-400">読み込み中...</div>
              ) : !settings.syncUrl.trim() ? (
                <div className="text-center py-10 text-xs text-gray-400">
                  「⚙️ 設定」で Cloudflare 同期サーバーURL を入力すると豆図・写真プールを読み込めます
                </div>
              ) : mamezuList.length === 0 ? (
                <div className="text-center py-10 text-xs text-gray-400">
                  このIDで共有されている豆図・写真はまだありません
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {mamezuList.map((item) => (
                    <button
                      key={item.media_id}
                      type="button"
                      onClick={async () => {
                        const dual = await createDualImagesFromDataUrl(item.storage_url);
                        setImages((prev) => [...prev, dual]);
                        setShowMamezuModal(false);
                      }}
                      className="border border-gray-200 hover:border-blue-500 rounded-xl p-2 bg-gray-50 text-left space-y-1.5"
                    >
                      <img src={item.storage_url} alt={item.media_id} className="w-full h-28 object-contain bg-white rounded border" />
                      <div className="text-[10px] font-bold text-gray-700 truncate">
                        {item.media_type === 'mamezu' ? '📐 豆図' : '📷 現場写真'} {item.taken_at || ''}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}