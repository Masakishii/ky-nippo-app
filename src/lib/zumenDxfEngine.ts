import * as fabric from "fabric";
import type { ZumenPin } from "@/types/zumenMemo";

interface DxfEntity {
  type: string;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  cx?: number;
  cy?: number;
  r?: number;
  startAngle?: number;
  endAngle?: number;
  text?: string;
  height?: number;
  points?: { x: number; y: number }[];
  closed?: boolean;
}

/**
 * DXFファイルをデコード（UTF-8 / Shift_JIS 自動判定）
 */
export async function readDxfFileText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("shift_jis").decode(buf);
  }
}

/**
 * DXFテキストの ENTITIES セクションを解析
 */
export function parseDxfEntities(dxfText: string): DxfEntity[] {
  const lines = dxfText.split(/\r?\n/);
  const entities: DxfEntity[] = [];

  let inEntities = false;
  let current: DxfEntity | null = null;
  let pendingX: number | null = null;

  for (let i = 0; i < lines.length - 1; i += 2) {
    const code = lines[i].trim();
    const val = lines[i + 1].trim();

    if (code === "2" && val === "ENTITIES") {
      inEntities = true;
      continue;
    }
    if (inEntities && code === "0" && val === "ENDSEC") {
      if (current) entities.push(current);
      break;
    }
    if (!inEntities) continue;

    if (code === "0") {
      if (current) entities.push(current);
      if (["LINE", "LWPOLYLINE", "CIRCLE", "ARC", "TEXT", "MTEXT"].includes(val)) {
        current = { type: val, points: [] };
        pendingX = null;
      } else {
        current = null;
      }
      continue;
    }

    if (!current) continue;
    const num = parseFloat(val);

    if (current.type === "LINE") {
      if (code === "10") current.x1 = num;
      else if (code === "20") current.y1 = num;
      else if (code === "11") current.x2 = num;
      else if (code === "21") current.y2 = num;
    } else if (current.type === "LWPOLYLINE") {
      if (code === "70") current.closed = (parseInt(val, 10) & 1) === 1;
      else if (code === "10") pendingX = num;
      else if (code === "20" && pendingX !== null) {
        current.points!.push({ x: pendingX, y: num });
        pendingX = null;
      }
    } else if (current.type === "CIRCLE" || current.type === "ARC") {
      if (code === "10") current.cx = num;
      else if (code === "20") current.cy = num;
      else if (code === "40") current.r = num;
      else if (code === "50") current.startAngle = num;
      else if (code === "51") current.endAngle = num;
    } else if (current.type === "TEXT" || current.type === "MTEXT") {
      if (code === "10") current.x1 = num;
      else if (code === "20") current.y1 = num;
      else if (code === "40") current.height = num;
      else if (code === "1" || code === "3") {
        current.text = (current.text || "") + val.replace(/\\P/g, "\n");
      }
    }
  }

  return entities;
}

/**
 * DXFエンティティを Fabric.js キャンバスへ自動フィット配置
 */
export function importDxfToCanvas(
  canvas: fabric.Canvas,
  dxfText: string,
  strokeColor = "#1e293b"
): number {
  const entities = parseDxfEntities(dxfText);
  if (entities.length === 0) return 0;

  // バウンディングボックス計算
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const pushPt = (x?: number, y?: number) => {
    if (typeof x !== "number" || typeof y !== "number" || isNaN(x) || isNaN(y)) return;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };

  for (const e of entities) {
    if (e.type === "LINE") {
      pushPt(e.x1, e.y1);
      pushPt(e.x2, e.y2);
    } else if (e.type === "LWPOLYLINE" && e.points) {
      e.points.forEach((p) => pushPt(p.x, p.y));
    } else if ((e.type === "CIRCLE" || e.type === "ARC") && e.cx !== undefined && e.cy !== undefined && e.r !== undefined) {
      pushPt(e.cx - e.r, e.cy - e.r);
      pushPt(e.cx + e.r, e.cy + e.r);
    } else if (e.type === "TEXT" || e.type === "MTEXT") {
      pushPt(e.x1, e.y1);
    }
  }

  if (!isFinite(minX) || !isFinite(minY)) return 0;

  const cw = canvas.width || 900;
  const ch = canvas.height || 620;
  const pad = 40;
  const dxfW = Math.max(1, maxX - minX);
  const dxfH = Math.max(1, maxY - minY);
  const scale = Math.min((cw - pad * 2) / dxfW, (ch - pad * 2) / dxfH);
  const offsetX = (cw - dxfW * scale) / 2;
  const offsetY = (ch - dxfH * scale) / 2;

  // DXF座標（Y上向き）→ Canvas座標（Y下向き）
  const tx = (x: number) => offsetX + (x - minX) * scale;
  const ty = (y: number) => offsetY + (maxY - y) * scale;

  let added = 0;
  for (const e of entities) {
    if (e.type === "LINE" && e.x1 !== undefined && e.y1 !== undefined && e.x2 !== undefined && e.y2 !== undefined) {
      canvas.add(
        new fabric.Line([tx(e.x1), ty(e.y1), tx(e.x2), ty(e.y2)], {
          stroke: strokeColor,
          strokeWidth: 1.5,
        })
      );
      added++;
    } else if (e.type === "LWPOLYLINE" && e.points && e.points.length >= 2) {
      const pts = e.points.map((p) => ({ x: tx(p.x), y: ty(p.y) }));
      const poly = e.closed
        ? new fabric.Polygon(pts, { fill: "transparent", stroke: strokeColor, strokeWidth: 1.5 })
        : new fabric.Polyline(pts, { fill: "transparent", stroke: strokeColor, strokeWidth: 1.5 });
      canvas.add(poly);
      added++;
    } else if (e.type === "CIRCLE" && e.cx !== undefined && e.cy !== undefined && e.r !== undefined) {
      const r = Math.max(1, e.r * scale);
      canvas.add(
        new fabric.Circle({
          left: tx(e.cx),
          top: ty(e.cy),
          radius: r,
          originX: "center",
          originY: "center",
          fill: "transparent",
          stroke: strokeColor,
          strokeWidth: 1.5,
        })
      );
      added++;
    } else if (e.type === "ARC" && e.cx !== undefined && e.cy !== undefined && e.r !== undefined) {
      const r = Math.max(1, e.r * scale);
      const a1 = ((e.startAngle || 0) * Math.PI) / 180;
      let a2 = ((e.endAngle || 360) * Math.PI) / 180;
      if (a2 <= a1) a2 += Math.PI * 2;
      const steps = 20;
      const pts: { x: number; y: number }[] = [];
      for (let k = 0; k <= steps; k++) {
        const ang = a1 + ((a2 - a1) * k) / steps;
        pts.push({
          x: tx(e.cx + Math.cos(ang) * e.r),
          y: ty(e.cy + Math.sin(ang) * e.r),
        });
      }
      canvas.add(new fabric.Polyline(pts, { fill: "transparent", stroke: strokeColor, strokeWidth: 1.5 }));
      added++;
    } else if ((e.type === "TEXT" || e.type === "MTEXT") && e.x1 !== undefined && e.y1 !== undefined && e.text) {
      const fs = Math.max(10, Math.min(36, (e.height || 14) * scale));
      canvas.add(
        new fabric.IText(e.text, {
          left: tx(e.x1),
          top: ty(e.y1) - fs,
          fontSize: fs,
          fill: strokeColor,
        })
      );
      added++;
    }
  }

  canvas.requestRenderAll();
  return added;
}

/**
 * Fabric.js キャンバス＋管理ピンを DXF (R12互換) 文字列へエクスポート
 */
export function exportCanvasToDxf(canvas: fabric.Canvas, pins: ZumenPin[] = []): string {
  const cw = canvas.width || 900;
  const ch = canvas.height || 620;
  const out: string[] = [];

  const push = (...pairs: (string | number)[]) => {
    for (const v of pairs) out.push(String(v));
  };

  push(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 0, "ENDSEC");
  push(0, "SECTION", 2, "ENTITIES");

  const flipY = (y: number) => Number((ch - y).toFixed(2));
  const fx = (x: number) => Number(x.toFixed(2));

  for (const obj of canvas.getObjects()) {
    if (!obj.visible) continue;
    const t = (obj.type || "").toLowerCase();

    if (t === "line") {
      const l = obj as fabric.Line;
      const m = l.calcTransformMatrix();
      const p1 = fabric.util.transformPoint(new fabric.Point(l.x1 || 0, l.y1 || 0), m);
      const p2 = fabric.util.transformPoint(new fabric.Point(l.x2 || 0, l.y2 || 0), m);
      push(0, "LINE", 8, "ZUMEN", 10, fx(p1.x), 20, flipY(p1.y), 11, fx(p2.x), 21, flipY(p2.y));
    } else if (t === "rect") {
      const b = obj.getBoundingRect();
      const pts = [
        { x: b.left, y: b.top },
        { x: b.left + b.width, y: b.top },
        { x: b.left + b.width, y: b.top + b.height },
        { x: b.left, y: b.top + b.height },
      ];
      for (let i = 0; i < 4; i++) {
        const a = pts[i];
        const next = pts[(i + 1) % 4];
        push(0, "LINE", 8, "ZUMEN", 10, fx(a.x), 20, flipY(a.y), 11, fx(next.x), 21, flipY(next.y));
      }
    } else if (t === "circle") {
      const cObj = obj as fabric.Circle;
      const center = cObj.getCenterPoint();
      const r = (cObj.radius || 20) * (cObj.scaleX || 1);
      push(0, "CIRCLE", 8, "ZUMEN", 10, fx(center.x), 20, flipY(center.y), 40, fx(r));
    } else if (t === "polyline" || t === "polygon") {
      const poly = obj as fabric.Polyline;
      const pts = poly.points || [];
      const m = poly.calcTransformMatrix();
      const offset = poly.pathOffset || { x: 0, y: 0 };
      const world = pts.map((p) => fabric.util.transformPoint(new fabric.Point(p.x - offset.x, p.y - offset.y), m));
      const count = t === "polygon" ? world.length : world.length - 1;
      for (let i = 0; i < count; i++) {
        const a = world[i];
        const b = world[(i + 1) % world.length];
        push(0, "LINE", 8, "ZUMEN", 10, fx(a.x), 20, flipY(a.y), 11, fx(b.x), 21, flipY(b.y));
      }
    } else if (t === "i-text" || t === "text" || t === "textbox") {
      const txt = obj as fabric.IText;
      const left = txt.left || 0;
      const top = txt.top || 0;
      const fs = (txt.fontSize || 16) * (txt.scaleY || 1);
      const clean = (txt.text || "").replace(/\r?\n/g, " ");
      push(0, "TEXT", 8, "TEXT", 10, fx(left), 20, flipY(top + fs), 40, fx(fs), 1, clean);
    } else if (t === "path") {
      // 手描き・雲・ギザギザ等は外接矩形またはセグメント端点を出力
      const b = obj.getBoundingRect();
      const pts = [
        { x: b.left, y: b.top },
        { x: b.left + b.width, y: b.top },
        { x: b.left + b.width, y: b.top + b.height },
        { x: b.left, y: b.top + b.height },
      ];
      for (let i = 0; i < 4; i++) {
        const a = pts[i];
        const next = pts[(i + 1) % 4];
        push(0, "LINE", 8, "MARKUP", 10, fx(a.x), 20, flipY(a.y), 11, fx(next.x), 21, flipY(next.y));
      }
    }
  }

  // 管理ピンも PINS レイヤーへ出力
  for (const pin of pins) {
    const px = (pin.x / 100) * cw;
    const py = (pin.y / 100) * ch;
    push(0, "CIRCLE", 8, "PINS", 10, fx(px), 20, flipY(py), 40, 12);
    push(0, "TEXT", 8, "PINS", 10, fx(px + 14), 20, flipY(py), 40, 12, 1, `${pin.num} ${pin.location}: ${pin.comment}`);
  }

  push(0, "ENDSEC", 0, "EOF");
  return out.join("\r\n");
}
