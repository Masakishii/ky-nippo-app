// @ts-nocheck
import { drawMamezuStamp, MAMEZU_STAMP_CATALOG } from "./stampRenderer";
import { CIRCLED_NUMS, CANVAS_PRESETS, MAMEZU_STYLE_DEFS } from "./constants";

export interface MamezuCallbacks {
  onStateChange?: (snapshot: any) => void;
  onToast?: (msg: string) => void;
}

export function createMamezuEngine(canvas: HTMLCanvasElement, callbacks: MamezuCallbacks = {}) {
  const cleanupFns: (() => void)[] = [];

  const state: any = {
    canvasPreset: "standard",
    zoomFitMode: true,
    zoom: 1.0,
    tool: "select",
    color: "#dc2626",
    leaderTextColor: "",
    leaderFontSize: 21,
    textFontSize: 24,
    strokeWidth: 3.5,
    lineStyle: "solid",
    dashPattern: "none",
    arrowStart: "none",
    arrowEnd: "filled",
    parallelGap: 22,
    hatchPattern: "diag45",
    hatchColor: "#2563eb",
    hatchBgColor: "#fef08a",
    hatchBgFill: false,
    hatchLineStyle: "solid",
    tableRows: 3,
    tableCols: 3,
    dimTextPos: "center",
    dimExtStyle: "tick_short",
    textBoxStyle: "none",
    radiusDimKind: "radius",
    balloonStyle: "circled",
    balloonNext: 1,
    fillTint: false,
    angleSnap: "15",
    cadSnap: true,
    snapOptions: {
      endpoint: true,
      midpoint: true,
      center: true,
      intersection: true,
      perpendicular: true,
      smartGuide: true,
      grid: true,
    },
    activeSnapPt: null,
    activeGuides: [],
    multiSelectMode: false,
    mmPerPx: 5.0,
    bgType: "grid",
    bgTintColor: "#fef9c3",
    bgAlpha: 35,
    objects: [],
    selectedIndex: -1,
    selectedIndices: [],
    tableSelRow: 0,
    tableSelCol: 0,
    undoStack: [],
    redoStack: [],
    dragging: false,
    dragMode: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    currentObj: null,
    activePolyline: null,
    angleStepPts: [],
    marqueeBox: null,
    cropMode: false,
    cropBox: null,
    cropDragHandle: null,
    hudText: "",
    inputLabelText: "",
  };

  function showToast(msg: string) {
    callbacks.onToast?.(msg);
  }

  function syncToolUi() {
    callbacks.onStateChange?.({
      tool: state.tool,
      color: state.color,
      strokeWidth: state.strokeWidth,
      lineStyle: state.lineStyle,
      hatchPattern: state.hatchPattern,
      hatchColor: state.hatchColor,
      hatchBgColor: state.hatchBgColor,
      hatchBgFill: state.hatchBgFill,
      hatchLineStyle: state.hatchLineStyle, hatchColor: state.hatchColor || state.color, hatchLineStyle: state.hatchLineStyle || 'solid', fill: state.hatchBgFill, fillColor: state.hatchBgColor,
      arrowStart: state.arrowStart,
      arrowEnd: state.arrowEnd,
      textBoxStyle: state.textBoxStyle,
      dimExtStyle: state.dimExtStyle,
      cadSnap: state.cadSnap,
      angleSnap: state.angleSnap,
      selectedIndex: state.selectedIndex,
      selectedCount: getSelectedIndicesSet().size,
      selectedType: state.selectedIndex >= 0 && state.objects[state.selectedIndex] ? state.objects[state.selectedIndex].type : null,
      tableRows: state.selectedIndex >= 0 && state.objects[state.selectedIndex]?.type === "table" ? (state.objects[state.selectedIndex].rowHeights?.length || state.tableRows) : state.tableRows,
      tableCols: state.selectedIndex >= 0 && state.objects[state.selectedIndex]?.type === "table" ? (state.objects[state.selectedIndex].colWidths?.length || state.tableCols) : state.tableCols,
      selectedPositionJson: state.selectedIndex >= 0 && state.objects[state.selectedIndex] ? JSON.stringify(getObjectAnchor(state.objects[state.selectedIndex])) : null,
      selectedText: state.selectedIndex >= 0 && state.objects[state.selectedIndex] ? (state.objects[state.selectedIndex].text ?? "") : "",
      selectedTableCells:
        state.selectedIndex >= 0 && state.objects[state.selectedIndex]?.type === "table"
          ? (state.objects[state.selectedIndex].cells || []).map((row: any[]) => row.map((c: any) => c?.text || ""))
          : null,
      objectCount: state.objects.length,
      canUndo: state.undoStack.length > 0,
      canRedo: state.redoStack.length > 0,
    });
  }

  function hexToRgba(hex: string, alpha = 0.14) {
    if (!hex || !hex.startsWith("#")) return `rgba(220,38,38,${alpha})`;
    const h = hex.replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
  }

  function formatBalloonLabel(num: number, style = "circled") {
    if (style === "circled" && num >= 1 && num <= CIRCLED_NUMS.length) return CIRCLED_NUMS[num - 1];
    if (style === "alpha") return String.fromCharCode(64 + (((num - 1) % 26) + 1));
    return String(num);
  }

  function serializeObjects(objs: any[]) {
    return JSON.stringify(objs.map((o) => {
      const copy = { ...o };
      delete copy._imgEl;
      return copy;
    }));
  }

  function getSelectedIndicesSet(): Set<number> {
    const s = new Set<number>();
    if (Array.isArray(state.selectedIndices)) {
      state.selectedIndices.forEach((i: number) => {
        if (i >= 0 && i < state.objects.length) s.add(i);
      });
    }
    if (state.selectedIndex >= 0 && state.selectedIndex < state.objects.length) {
      s.add(state.selectedIndex);
    }
    return s;
  }

  function selectSingleIndex(idx: number) {
    state.selectedIndex = idx;
    state.selectedIndices = idx >= 0 ? [idx] : [];
  }

  function toggleIndexInSelection(idx: number) {
    const set = getSelectedIndicesSet();
    if (set.has(idx)) set.delete(idx);
    else set.add(idx);
    state.selectedIndices = Array.from(set);
    state.selectedIndex = state.selectedIndices.length ? state.selectedIndices[state.selectedIndices.length - 1] : -1;
  }

  function pushUndoSnapshot() {
    state.undoStack.push(serializeObjects(state.objects));
    if (state.undoStack.length > 50) state.undoStack.shift();
    state.redoStack = [];
    syncToolUi();
  }

  function undoAction() {
    if (!state.undoStack.length) return;
    state.redoStack.push(serializeObjects(state.objects));
    state.objects = JSON.parse(state.undoStack.pop());
    selectSingleIndex(-1);
    renderCanvas();
    syncToolUi();
  }

  function redoAction() {
    if (!state.redoStack.length) return;
    state.undoStack.push(serializeObjects(state.objects));
    state.objects = JSON.parse(state.redoStack.pop());
    selectSingleIndex(-1);
    renderCanvas();
    syncToolUi();
  }

  function duplicateSelected() {
    const set = getSelectedIndicesSet();
    if (!set.size) return;
    pushUndoSnapshot();
    const newIndices: number[] = [];
    Array.from(set).sort((a, b) => a - b).forEach((idx) => {
      const orig = state.objects[idx];
      if (!orig) return;
      const copy = JSON.parse(JSON.stringify(orig));
      delete copy._imgEl;
      translateSingleObject(copy, 24, 24);
      state.objects.push(copy);
      newIndices.push(state.objects.length - 1);
    });
    state.selectedIndices = newIndices;
    state.selectedIndex = newIndices[newIndices.length - 1] ?? -1;
    renderCanvas();
    syncToolUi();
    showToast("📋 選択オブジェクトを複製しました");
  }

  function deleteSelected() {
    const set = getSelectedIndicesSet();
    if (!set.size) return;
    pushUndoSnapshot();
    state.objects = state.objects.filter((_: any, i: number) => !set.has(i));
    selectSingleIndex(-1);
    renderCanvas();
    syncToolUi();
    showToast("🗑️ 選択オブジェクトを削除しました");
  }



  function getStyleDefs() {
    const shared = typeof window !== "undefined" ? (window as any).GenbaMamezuShared?.STYLE_DEFS : null;
    return {
      ...MAMEZU_STYLE_DEFS,
      dashPatterns: [
        { id: "none", label: "実線", dash: [] },
        { id: "dashed", label: "破線", dash: [10, 6] },
        { id: "dotted", label: "点線", dash: [3, 5] },
        { id: "dashdot", label: "一点鎖線", dash: [12, 4, 3, 4] },
        { id: "dashdot2", label: "二点鎖線", dash: [12, 4, 3, 4, 3, 4] },
      ],
      ...(shared || {}),
    };
  }



  function getObjectAnchor(o: any) {
    if (!o) return { x: 100, y: 100 };
    if (typeof o.x === "number" && typeof o.y === "number") return { x: Math.round(o.x), y: Math.round(o.y) };
    if (typeof o.x1 === "number" && typeof o.y1 === "number") return { x: Math.round(o.x1), y: Math.round(o.y1) };
    if (typeof o.cx === "number" && typeof o.cy === "number") return { x: Math.round(o.cx), y: Math.round(o.cy) };
    if (Array.isArray(o.points) && o.points[0]) return { x: Math.round(o.points[0].x), y: Math.round(o.points[0].y) };
    return { x: 100, y: 100 };
  }

  function getSingleLineDash(styleId: string, sw = 2) {
    const k = Math.max(1, sw / 2.2);
    switch (styleId) {
      case "dashed": return [10 * k, 6 * k];
      case "dotted": return [2.5 * k, 5.5 * k];
      case "dashed_short": return [5 * k, 5 * k];
      case "dashed_long": return [18 * k, 7 * k];
      case "dashdot": return [14 * k, 4 * k, 3 * k, 4 * k];
      case "dashdot2": return [14 * k, 4 * k, 3 * k, 3.5 * k, 3 * k, 4 * k];
      case "dashdot3": return [14 * k, 4 * k, 2.8 * k, 3 * k, 2.8 * k, 3 * k, 2.8 * k, 4 * k];
      case "long_dash_short": return [18 * k, 4.5 * k, 6 * k, 4.5 * k];
      case "fine_dotted": return [1.2 * k, 3.5 * k];
      case "dense_dash": return [4 * k, 2.8 * k];
      default: return [];
    }
  }

  function isMobileUiActive() {
    return typeof window !== "undefined" && window.innerWidth < 768;
  }

  function autoSaveCanvas() {
    // Next.js側で状態・DB保存を管理するため no-op
  }

  function computeSegmentIntersection(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number) {
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-6) return null;
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return { x: x1 + t * (x2 - x1), y: y1 + t * (y2 - y1) };
    }
    return null;
  }

  function createDefaultTableObject(x: number, y: number) {
    return {
      type: "table",
      x,
      y,
      colWidths: [104, 104, 104],
      rowHeights: [38, 38, 38],
      fontSize: 18,
      borderColor: "#0f172a",
      cells: Array.from({ length: Math.max(1, Math.min(20, Number(state.tableRows) || 3)) }, () => Array.from({ length: Math.max(1, Math.min(20, Number(state.tableCols) || 3)) }, () => ({ text: "", bg: "#ffffff", color: "#0f172a", bold: false, diag: "none" }))
      ),
      opacity: 100,
    };
  }

  // ==================== 抽出コア（mamezu_cad.html 2251〜3645行） ====================
    function projectPointOnSegment(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1) return null;
      const t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
      if (t <= 0.03 || t >= 0.97) return null;
      return { x: Math.round(x1 + t * dx), y: Math.round(y1 + t * dy) };
    }

    function snapPointToGeometry(rawPt, refPt = null) {
      state.activeSnapPt = null;
      if (!state.cadSnap) return rawPt;

      const pts = [];
      const segs = [];
      const pushSeg = (ax, ay, bx, by) => {
        segs.push([ax, ay, bx, by]);
        if (state.snapOptions.endpoint) {
          pts.push({ x: ax, y: ay, kind: 'endpoint', label: '端点' });
          pts.push({ x: bx, y: by, kind: 'endpoint', label: '端点' });
        }
        if (state.snapOptions.midpoint) {
          pts.push({ x: Math.round((ax + bx) / 2), y: Math.round((ay + by) / 2), kind: 'midpoint', label: '中点' });
        }
      };

      state.objects.forEach((o, idx) => {
        if (state.dragging && idx === state.selectedIndex) return;
        if (typeof o.x1 === 'number' && typeof o.x2 === 'number') {
          pushSeg(o.x1, o.y1, o.x2, o.y2);
        } else if (o.type === 'polyline' && Array.isArray(o.points)) {
          for (let i = 0; i < o.points.length - 1; i++) {
            pushSeg(o.points[i].x, o.points[i].y, o.points[i + 1].x, o.points[i + 1].y);
          }
          if (o.closed && o.points.length >= 3) {
            const last = o.points[o.points.length - 1];
            pushSeg(last.x, last.y, o.points[0].x, o.points[0].y);
          }
        } else if (['rect', 'roundrect', 'cloud', 'zigzag_cloud', 'hatch', 'image', 'pdf', 'dxf'].includes(o.type)) {
          const x1 = o.x, y1 = o.y, x2 = o.x + (o.w || 40), y2 = o.y + (o.h || 40);
          pushSeg(x1, y1, x2, y1);
          pushSeg(x2, y1, x2, y2);
          pushSeg(x2, y2, x1, y2);
          pushSeg(x1, y2, x1, y1);
          if (state.snapOptions.center) {
            pts.push({ x: Math.round((x1 + x2) / 2), y: Math.round((y1 + y2) / 2), kind: 'center', label: '中心' });
          }
        } else if (o.type === 'circle') {
          const cx = Math.round(o.x + (o.w || 40) / 2);
          const cy = Math.round(o.y + (o.h || 40) / 2);
          const rx = Math.abs(o.w || 40) / 2;
          const ry = Math.abs(o.h || 40) / 2;
          if (state.snapOptions.center) {
            pts.push({ x: cx, y: cy, kind: 'center', label: '中心' });
            pts.push({ x: Math.round(cx + rx), y: cy, kind: 'center', label: '四分点' });
            pts.push({ x: Math.round(cx - rx), y: cy, kind: 'center', label: '四分点' });
            pts.push({ x: cx, y: Math.round(cy + ry), kind: 'center', label: '四分点' });
            pts.push({ x: cx, y: Math.round(cy - ry), kind: 'center', label: '四分点' });
          }
        }
      });

      if (state.snapOptions.intersection && segs.length >= 2) {
        for (let i = 0; i < segs.length; i++) {
          for (let j = i + 1; j < segs.length; j++) {
            const inter = computeSegmentIntersection(segs[i][0], segs[i][1], segs[i][2], segs[i][3], segs[j][0], segs[j][1], segs[j][2], segs[j][3]);
            if (inter) pts.push({ x: inter.x, y: inter.y, kind: 'intersection', label: '交点' });
          }
        }
      }

      let best = null;
      let bestDist = isMobileUiActive() ? 22 : 16;
      for (const p of pts) {
        const d = Math.hypot(rawPt.x - p.x, rawPt.y - p.y);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (best) {
        state.activeSnapPt = best;
        return { x: best.x, y: best.y };
      }

      if (state.snapOptions.perpendicular) {
        const base = refPt || rawPt;
        for (const [ax, ay, bx, by] of segs) {
          const foot = projectPointOnSegment(base.x, base.y, ax, ay, bx, by);
          if (foot && Math.hypot(rawPt.x - foot.x, rawPt.y - foot.y) < 12) {
            state.activeSnapPt = { x: foot.x, y: foot.y, kind: 'perpendicular', label: '垂線' };
            return foot;
          }
        }
      }

      if (state.snapOptions.grid) {
        const gx = Math.round(rawPt.x / 14) * 14;
        const gy = Math.round(rawPt.y / 14) * 14;
        if (Math.hypot(rawPt.x - gx, rawPt.y - gy) < 7) {
          state.activeSnapPt = { x: gx, y: gy, kind: 'grid', label: 'グリッド' };
          return { x: gx, y: gy };
        }
      }

      return rawPt;
    }

    function applyAngleSnap(x1, y1, x2, y2, shiftKey = false) {
      const mode = shiftKey && state.angleSnap === 'off' ? '15' : state.angleSnap;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy);
      if (dist < 2 || mode === 'off') {
        const deg = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360);
        return { x: x2, y: y2, dist: Math.round(dist), deg };
      }
      const stepDeg = mode === '90' ? 90 : 15;
      const stepRad = (stepDeg * Math.PI) / 180;
      const snapRad = Math.round(Math.atan2(dy, dx) / stepRad) * stepRad;
      const deg = Math.round(((snapRad * 180) / Math.PI + 360) % 360);
      return {
        x: Math.round(x1 + dist * Math.cos(snapRad)),
        y: Math.round(y1 + dist * Math.sin(snapRad)),
        dist: Math.round(dist),
        deg
      };
    }

    // ==================== Canvas 2D 高精細ベクター描画エンジン ====================
    function getDashArrayForObject(obj, sw) {
      const defs = getStyleDefs();
      if (obj.dashPattern && obj.dashPattern !== 'none') {
        const found = (defs.dashPatterns || []).find(d => d.id === obj.dashPattern);
        if (found && Array.isArray(found.mult)) return found.mult.map(m => m * sw);
      }
      if (obj.lineStyle === 'dashed') return [sw * 3.5, sw * 2.2];
      if (obj.lineStyle === 'dashdot') return [sw * 5.5, sw * 1.6, sw * 0.8, sw * 1.6];
      return [];
    }

    function getArrowTrimOffset(type, sw) {
      if (!type || type === 'none' || type === 'arch_tick' || type === 'bar') return 0;
      const s = Math.max(11, sw * 3.2);
      if (type === 'filled') return s * 0.65;
      if (type === 'open') return s * 0.95;
      if (type === 'stealth') return s * 0.72;
      if (type === 'harpoon') return s * 0.75;
      if (type === 'double_arrow') return s * 1.1;
      if (type === 'open_circle') return s * 0.38;
      if (type === 'circle') return s * 0.2;
      if (type === 'square') return s * 0.25;
      if (type === 'diamond') return s * 0.3;
      if (type === 'sharp') return Math.max(3, sw * 0.7);
      return 0;
    }

    function drawArrowMarker(ctx, type, x, y, ang, col, sw) {
      if (!type || type === 'none') return;
      const sz = Math.max(10, (Number(sw) || 3) * 3.6);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = Math.max(1.8, (Number(sw) || 3) * 0.7);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.setLineDash([]);

      if (type === 'filled') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-sz, -sz * 0.45);
        ctx.lineTo(-sz * 0.82, 0);
        ctx.lineTo(-sz, sz * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'open') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-sz, -sz * 0.45);
        ctx.lineTo(-sz, sz * 0.45);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
      } else if (type === 'vee') {
        ctx.beginPath();
        ctx.moveTo(-sz, -sz * 0.48);
        ctx.lineTo(0, 0);
        ctx.lineTo(-sz, sz * 0.48);
        ctx.stroke();
      } else if (type === 'sharp') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-sz * 1.35, -sz * 0.34);
        ctx.lineTo(-sz * 0.95, 0);
        ctx.lineTo(-sz * 1.35, sz * 0.34);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'wide') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-sz * 0.85, -sz * 0.68);
        ctx.lineTo(-sz * 0.85, sz * 0.68);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'double_arrow') {
        for (const ox of [0, -sz * 0.55]) {
          ctx.beginPath();
          ctx.moveTo(ox - sz * 0.65, -sz * 0.44);
          ctx.lineTo(ox, 0);
          ctx.lineTo(ox - sz * 0.65, sz * 0.44);
          ctx.stroke();
        }
      } else if (type === 'dot') {
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.34, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'circle_open') {
        ctx.beginPath();
        ctx.arc(0, 0, sz * 0.36, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
      } else if (type === 'square') {
        const r = sz * 0.34;
        ctx.fillRect(-r, -r, r * 2, r * 2);
      } else if (type === 'square_open') {
        const r = sz * 0.34;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.strokeRect(-r, -r, r * 2, r * 2);
      } else if (type === 'diamond') {
        const r = sz * 0.44;
        ctx.beginPath();
        ctx.moveTo(r, 0); ctx.lineTo(0, -r * 0.75); ctx.lineTo(-r, 0); ctx.lineTo(0, r * 0.75);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'diamond_open') {
        const r = sz * 0.44;
        ctx.beginPath();
        ctx.moveTo(r, 0); ctx.lineTo(0, -r * 0.75); ctx.lineTo(-r, 0); ctx.lineTo(0, r * 0.75);
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.stroke();
      } else if (type === 'slash') {
        const r = sz * 0.48;
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, r * 0.7);
        ctx.lineTo(r * 0.7, -r * 0.7);
        ctx.stroke();
      } else if (type === 'bar') {
        const r = sz * 0.52;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(0, r);
        ctx.stroke();
      } else if (type === 'cross_x') {
        const r = sz * 0.4;
        ctx.beginPath();
        ctx.moveTo(-r, -r); ctx.lineTo(r, r);
        ctx.moveTo(-r, r); ctx.lineTo(r, -r);
        ctx.stroke();
      } else if (type === 'half_up') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-sz, -sz * 0.48);
        ctx.lineTo(-sz * 0.82, 0);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'half_down') {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-sz, sz * 0.48);
        ctx.lineTo(-sz * 0.82, 0);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'rev_filled') {
        ctx.beginPath();
        ctx.moveTo(-sz, 0);
        ctx.lineTo(0, -sz * 0.45);
        ctx.lineTo(0, sz * 0.45);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'tail_feather') {
        for (const ox of [0, -sz * 0.36]) {
          ctx.beginPath();
          ctx.moveTo(ox, -sz * 0.42);
          ctx.lineTo(ox - sz * 0.42, 0);
          ctx.lineTo(ox, sz * 0.42);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawStyledSegment(ctx, x1, y1, x2, y2, obj) {
      const _ls = obj?.lineStyle || 'solid';
      if (['dotted','dashed_short','dashed_long','dashdot3','long_dash_short','fine_dotted','dense_dash'].includes(_ls)) {
        const _sw = Number(obj?.width) || 3;
        ctx.save();
        ctx.strokeStyle = obj?.color || '#dc2626';
        ctx.lineWidth = _ls === 'fine_dotted' ? Math.max(1.2, _sw * 0.65) : _sw;
        ctx.lineCap = (_ls === 'dotted' || _ls === 'fine_dotted') ? 'round' : 'butt';
        ctx.setLineDash(getSingleLineDash(_ls, _sw));
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
        return;
      }
      if (window.GenbaMamezuShared?.Renderer?.drawStyledSegment) {
        return window.GenbaMamezuShared.Renderer.drawStyledSegment(ctx, x1, y1, x2, y2, obj);
      }
      const col = obj.color || '#dc2626';
      const sw = obj.strokeWidth || 3.5;
      const ls = obj.lineStyle || 'solid';
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 1) return;

      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const nx = -uy;
      const ny = ux;
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = sw;
      ctx.setLineDash(getDashArrayForObject(obj, sw));

      if (ls === 'double') {
        const g = Math.max(3, sw * 1.1);
        ctx.lineWidth = Math.max(1.5, sw * 0.65);
        ctx.beginPath(); ctx.moveTo(x1 + nx * g, y1 + ny * g); ctx.lineTo(x2 + nx * g, y2 + ny * g); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1 - nx * g, y1 - ny * g); ctx.lineTo(x2 - nx * g, y2 - ny * g); ctx.stroke();
      } else if (ls === 'triple') {
        const g = Math.max(4, sw * 1.3);
        ctx.lineWidth = Math.max(1.3, sw * 0.55);
        for (const m of [-1, 0, 1]) {
          ctx.beginPath(); ctx.moveTo(x1 + nx * g * m, y1 + ny * g * m); ctx.lineTo(x2 + nx * g * m, y2 + ny * g * m); ctx.stroke();
        }
      } else if (ls === 'wavy' || ls === 'zigzag' || ls === 'scallop') {
        const step = 14;
        const amp = Math.max(4, sw * 1.5);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        const steps = Math.max(1, Math.floor(len / step));
        for (let i = 0; i < steps; i++) {
          const t1 = (i + 0.5) / steps;
          const t2 = (i + 1) / steps;
          const mx = x1 + (x2 - x1) * t1;
          const my = y1 + (y2 - y1) * t1;
          const ex = x1 + (x2 - x1) * t2;
          const ey = y1 + (y2 - y1) * t2;
          const side = ls === 'scallop' ? 1 : (i % 2 === 0 ? 1 : -1);
          if (ls === 'zigzag') {
            ctx.lineTo(mx + nx * amp * side, my + ny * amp * side);
            ctx.lineTo(ex, ey);
          } else {
            ctx.quadraticCurveTo(mx + nx * amp * 1.4 * side, my + ny * amp * 1.4 * side, ex, ey);
          }
        }
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    function drawHatchArea(ctx, o) {
      const borderCol = o.color || '#dc2626';
      const col = o.hatchColor || borderCol;
      const bgCol = o.fillColor || col;
      const pat = o.hatchPattern || 'diag45';
      const x = Math.min(o.x, o.x + o.w);
      const y = Math.min(o.y, o.y + o.h);
      const w = Math.max(4, Math.abs(o.w));
      const h = Math.max(4, Math.abs(o.h));

      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();

      if (o.fill) {
        ctx.fillStyle = hexToRgba(bgCol, 0.22);
        ctx.fillRect(x, y, w, h);
      }

      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      const hLs = o.hatchLineStyle || 'solid';
      ctx.lineWidth = hLs === 'fine_dotted' ? 1.0 : 1.4;
      ctx.lineCap = (hLs === 'dotted' || hLs === 'fine_dotted') ? 'round' : 'butt';
      ctx.setLineDash(getSingleLineDash(hLs, 1.4));

      const step = 12;

      if (pat === 'diag45' || pat === 'cross') {
        ctx.beginPath();
        for (let d = -h; d <= w + h; d += step) {
          ctx.moveTo(x + d, y);
          ctx.lineTo(x + d - h, y + h);
        }
        ctx.stroke();
      }
      if (pat === 'diag135' || pat === 'cross') {
        ctx.beginPath();
        for (let d = -h; d <= w + h; d += step) {
          ctx.moveTo(x + d, y);
          ctx.lineTo(x + d + h, y + h);
        }
        ctx.stroke();
      }
      if (pat === 'horiz' || pat === 'grid') {
        ctx.beginPath();
        for (let yy = y + step; yy < y + h; yy += step) {
          ctx.moveTo(x, yy);
          ctx.lineTo(x + w, yy);
        }
        ctx.stroke();
      }
      if (pat === 'vert' || pat === 'grid') {
        ctx.beginPath();
        for (let xx = x + step; xx < x + w; xx += step) {
          ctx.moveTo(xx, y);
          ctx.lineTo(xx, y + h);
        }
        ctx.stroke();
      }
      if (pat === 'dots') {
        for (let yy = y + 6; yy < y + h; yy += 10) {
          for (let xx = x + 6; xx < x + w; xx += 10) {
            ctx.beginPath();
            ctx.arc(xx, yy, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      if (pat === 'concrete') {
        // ⑧ コンクリート（三角骨材＋砂点描）
        const cell = 24;
        for (let row = 0, yy = y; yy < y + h + cell; row++, yy += cell) {
          for (let colIdx = 0, xx = x; xx < x + w + cell; colIdx++, xx += cell) {
            const ox = ((row * 7 + colIdx * 13) % 11) - 5;
            const oy = ((row * 11 + colIdx * 5) % 11) - 5;
            const tx = xx + 10 + ox;
            const ty = yy + 10 + oy;
            // 小三角（粗骨材）
            ctx.beginPath();
            ctx.moveTo(tx, ty - 4);
            ctx.lineTo(tx + 4.5, ty + 3);
            ctx.lineTo(tx - 3.5, ty + 2.5);
            ctx.closePath();
            ctx.stroke();
            // 点描（細骨材）
            ctx.fillRect(xx + 3, yy + 18, 1.8, 1.8);
            ctx.fillRect(xx + 18, yy + 5, 1.8, 1.8);
            ctx.fillRect(xx + 14, yy + 19, 1.6, 1.6);
          }
        }
      }
      if (pat === 'brick') {
        // ⑨ レンガ積み
        const bh = 12;
        const bw = 24;
        ctx.beginPath();
        for (let row = 0, yy = y; yy <= y + h; row++, yy += bh) {
          ctx.moveTo(x, yy);
          ctx.lineTo(x + w, yy);
          const offset = (row % 2) * (bw / 2);
          for (let xx = x + offset; xx <= x + w; xx += bw) {
            ctx.moveTo(xx, yy);
            ctx.lineTo(xx, yy + bh);
          }
        }
        ctx.stroke();
      }
      if (pat === 'insulation') {
        // ⑩ 断熱材（連続波）
        const bandH = Math.min(28, Math.max(14, h));
        const amp = bandH * 0.38;
        const waveStep = 14;
        for (let cy = y + bandH / 2; cy < y + h + bandH / 2; cy += bandH) {
          ctx.beginPath();
          let first = true;
          for (let xx = x; xx <= x + w + waveStep; xx += 2) {
            const phase = ((xx - x) / waveStep) * Math.PI * 2;
            const py = cy + Math.sin(phase) * amp;
            if (first) { ctx.moveTo(xx, py); first = false; }
            else ctx.lineTo(xx, py);
          }
          ctx.stroke();
        }
      }
      if (pat === 'gravel') {
        // ⑪ 砕石・割栗石（三角礫）
        const cell = 18;
        for (let row = 0, yy = y; yy < y + h + cell; row++, yy += cell) {
          for (let colIdx = 0, xx = x; xx < x + w + cell; colIdx++, xx += cell) {
            const flip = (row + colIdx) % 2 === 0;
            const cx = xx + (row % 2) * 6;
            const cy = yy + 4;
            ctx.beginPath();
            if (flip) {
              ctx.moveTo(cx + 2, cy + 10);
              ctx.lineTo(cx + 8, cy + 1);
              ctx.lineTo(cx + 15, cy + 11);
            } else {
              ctx.moveTo(cx + 1, cy + 3);
              ctx.lineTo(cx + 14, cy + 2);
              ctx.lineTo(cx + 8, cy + 12);
            }
            ctx.closePath();
            ctx.stroke();
          }
        }
      }
      if (pat === 'wood') {
        // ⑫ 木材・合板（木目）
        const gap = 10;
        for (let i = 0, yy = y + 5; yy < y + h + gap; i++, yy += gap) {
          ctx.beginPath();
          for (let xx = x; xx <= x + w; xx += 6) {
            const wave = Math.sin((xx - x) * 0.045 + i * 0.9) * 2.6;
            if (xx === x) ctx.moveTo(xx, yy + wave);
            else ctx.lineTo(xx, yy + wave);
          }
          ctx.stroke();
        }
      }

      if (pat === 'soil') {
        // ⑬ 土砂・地盤（三本線交互）
        const cell = 28;
        for (let row = 0, yy = y; yy < y + h + cell; row++, yy += cell) {
          for (let colIdx = 0, xx = x; xx < x + w + cell; colIdx++, xx += cell) {
            const horiz = (row + colIdx) % 2 === 0;
            ctx.beginPath();
            if (horiz) {
              for (let k = 0; k < 3; k++) {
                ctx.moveTo(xx + 4, yy + 6 + k * 6);
                ctx.lineTo(xx + cell - 4, yy + 6 + k * 6);
              }
            } else {
              for (let k = 0; k < 3; k++) {
                ctx.moveTo(xx + 6 + k * 6, yy + 4);
                ctx.lineTo(xx + 6 + k * 6, yy + cell - 4);
              }
            }
            ctx.stroke();
          }
        }
      }
      if (pat === 'water') {
        // ⑭ 水面・液面（連続波線）
        for (let yy = y + 8; yy < y + h; yy += 12) {
          ctx.beginPath();
          for (let xx = x; xx <= x + w; xx += 4) {
            const wy = yy + Math.sin((xx - x) * 0.25) * 2.5;
            if (xx === x) ctx.moveTo(xx, wy); else ctx.lineTo(xx, wy);
          }
          ctx.stroke();
        }
      }
      if (pat === 'steel') {
        // ⑮ 鋼材・金属（二重斜線）
        ctx.beginPath();
        for (let d = -h; d <= w + h; d += 18) {
          ctx.moveTo(x + d, y); ctx.lineTo(x + d - h, y + h);
          ctx.moveTo(x + d + 4, y); ctx.lineTo(x + d + 4 - h, y + h);
        }
        ctx.stroke();
      }
      if (pat === 'mortar') {
        // ⑯ モルタル・砂（微細点描）
        for (let yy = y + 3; yy < y + h; yy += 6) {
          for (let xx = x + 3; xx < x + w; xx += 6) {
            const ox = ((xx * 3 + yy * 7) % 5) - 2;
            const oy = ((xx * 5 + yy * 3) % 5) - 2;
            ctx.fillRect(xx + ox, yy + oy, 1.3, 1.3);
          }
        }
      }
      if (pat === 'tile') {
        // ⑰ タイル・ブロック（正方形目地）
        const sz = 18;
        ctx.beginPath();
        for (let yy = y; yy <= y + h; yy += sz) { ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); }
        for (let xx = x; xx <= x + w; xx += sz) { ctx.moveTo(xx, y); ctx.lineTo(xx, y + h); }
        ctx.stroke();
      }
      if (pat === 'stone') {
        // ⑱ 石積み・玉石
        const cell = 22;
        for (let row = 0, yy = y; yy < y + h + cell; row++, yy += cell) {
          for (let colIdx = 0, xx = x; xx < x + w + cell; colIdx++, xx += cell) {
            const cx = xx + (row % 2) * 10 + 10;
            const cy = yy + 10;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 8, 5.5, ((row + colIdx) % 3) * 0.25, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      if (pat === 'mesh') {
        // ⑲ 金網・メッシュ（ひし形）
        const s2 = 16;
        ctx.beginPath();
        for (let d = -h; d <= w + h; d += s2) {
          ctx.moveTo(x + d, y); ctx.lineTo(x + d - h * 0.6, y + h);
          ctx.moveTo(x + d, y); ctx.lineTo(x + d + h * 0.6, y + h);
        }
        ctx.stroke();
      }
      if (pat === 'solid_tint') {
        // ⑳ ベタ塗り（半透明）
        ctx.fillStyle = hexToRgba(col, 0.28);
        ctx.fillRect(x, y, w, h);
      }

      ctx.restore();
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = Math.max(1.2, Number(o.width) || 2);
      ctx.strokeRect(x, y, w, h);
    }

    function drawTextWithBox(ctx, o) {
      const col = o.color || '#dc2626';
      const fs = Number(o.fontSize) || 24;
      const boxSt = o.textBoxStyle || 'none';
      const txt = String(o.text || '');
      ctx.font = `bold ${fs}px sans-serif`;
      const tw = Math.max(30, ctx.measureText(txt).width);
      const padX = 12;
      const padY = 6;
      const bx = o.x - padX;
      const by = o.y - fs - padY + 3;
      const bw = tw + padX * 2;
      const bh = fs + padY * 2;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      if (boxSt === 'solid') {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
      } else if (boxSt === 'double') {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      } else if (boxSt === 'dashed' || boxSt === 'dotted') {
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fillRect(bx, by, bw, bh);
        ctx.setLineDash(boxSt === 'dotted' ? [2, 4] : [6, 4]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
      } else if (boxSt === 'pill' || boxSt === 'cloud', 'zigzag_cloud' || boxSt === 'zigzag' || boxSt === 'callout') {
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, boxSt === 'pill' ? bh / 2 : 10);
        else ctx.rect(bx, by, bw, bh);
        ctx.fill();
        ctx.stroke();
      } else if (boxSt === 'bracket') {
        const arm = 10;
        ctx.beginPath();
        ctx.moveTo(bx, by + arm); ctx.lineTo(bx, by); ctx.lineTo(bx + arm, by);
        ctx.moveTo(bx + bw - arm, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + arm);
        ctx.moveTo(bx + bw, by + bh - arm); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw - arm, by + bh);
        ctx.moveTo(bx + arm, by + bh); ctx.lineTo(bx, by + bh); ctx.lineTo(bx, by + bh - arm);
        ctx.stroke();
      } else if (boxSt === 'badge') {
        ctx.fillStyle = col;
        ctx.fillRect(bx, by, bw, bh);
      }

      if (boxSt === 'none') {
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.strokeText(txt, o.x, o.y);
      }
      ctx.fillStyle = boxSt === 'badge' ? '#ffffff' : col;
      ctx.fillText(txt, o.x, o.y);
      ctx.restore();
    }

    function renderCanvas(cleanExport = false) {
      // canvas is provided via createMamezuEngine(canvas)
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);

      if (state.bgType === 'tint') {
        ctx.fillStyle = hexToRgba(state.bgTintColor, (state.bgAlpha ?? 35) / 100);
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
      }
      if (state.bgType === 'grid') {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= W; x += 28) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y <= H; y += 28) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      } else if (state.bgType === 'dots') {
        ctx.fillStyle = 'rgba(71, 85, 105, 0.40)';
        for (let x = 14; x < W; x += 28) {
          for (let y = 14; y < H; y += 28) {
            ctx.beginPath(); ctx.arc(x, y, 1.5, 0, Math.PI * 2); ctx.fill();
          }
        }
      }

      const list = state.currentObj ? [...state.objects, state.currentObj] : state.objects;
      const selSet = getSelectedIndicesSet();

      list.forEach((o, idx) => {
        const col = o.color || '#dc2626';
        const sw = o.strokeWidth || 3.5;
        ctx.save();
        ctx.globalAlpha = (o.opacity ?? 100) / 100;
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        if (o.type === 'pen' && Array.isArray(o.points)) {
          ctx.lineWidth = sw;
          ctx.beginPath();
          o.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.stroke();
        } else if (o.type === 'polyline' && Array.isArray(o.points) && o.points.length > 0) {
          if (o.closed && o.fillTint && o.points.length >= 3) {
            ctx.fillStyle = hexToRgba(col, 0.14);
            ctx.beginPath();
            o.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.closePath();
            ctx.fill();
          }
          for (let i = 0; i < o.points.length - 1; i++) {
            drawStyledSegment(ctx, o.points[i].x, o.points[i].y, o.points[i + 1].x, o.points[i + 1].y, o);
          }
          if (o.closed && o.points.length >= 3) {
            const last = o.points[o.points.length - 1];
            drawStyledSegment(ctx, last.x, last.y, o.points[0].x, o.points[0].y, o);
          } else if (o.points.length >= 2) {
            const p0 = o.points[0], p1 = o.points[1];
            const pn1 = o.points[o.points.length - 2], pn = o.points[o.points.length - 1];
            drawArrowMarker(ctx, o.arrowStart, p0.x, p0.y, Math.atan2(p0.y - p1.y, p0.x - p1.x), col, sw);
            drawArrowMarker(ctx, o.arrowEnd, pn.x, pn.y, Math.atan2(pn.y - pn1.y, pn.x - pn1.x), col, sw);
          }
        } else if (o.type === 'line' || o.type === 'arrow') {
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const len = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
          const trim1 = Math.min(len * 0.4, getArrowTrimOffset(o.arrowStart, sw));
          const trim2 = Math.min(len * 0.4, getArrowTrimOffset(o.arrowEnd, sw));
          drawStyledSegment(ctx, o.x1 + Math.cos(ang) * trim1, o.y1 + Math.sin(ang) * trim1, o.x2 - Math.cos(ang) * trim2, o.y2 - Math.sin(ang) * trim2, o);
          drawArrowMarker(ctx, o.arrowStart, o.x1, o.y1, ang + Math.PI, col, sw);
          drawArrowMarker(ctx, o.arrowEnd, o.x2, o.y2, ang, col, sw);
        } else if (o.type === 'parallel') {
          const gap = Number(o.gap) || 22;
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const nx = -Math.sin(ang) * (gap / 2);
          const ny = Math.cos(ang) * (gap / 2);
          drawStyledSegment(ctx, o.x1 + nx, o.y1 + ny, o.x2 + nx, o.y2 + ny, o);
          drawStyledSegment(ctx, o.x1 - nx, o.y1 - ny, o.x2 - nx, o.y2 - ny, o);
        } else if (o.type === 'leader') {
          const dir = o.x2 >= o.x1 ? 1 : -1;
          const fs = Number(o.fontSize) || 21;
          ctx.font = `bold ${fs}px sans-serif`;
          const txt = o.text || '確認箇所';
          const shelfW = Math.max(70, ctx.measureText(txt).width + 20);
          const x3 = o.x2 + dir * shelfW;
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const len = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
          const trim1 = Math.min(len * 0.4, getArrowTrimOffset(o.arrowStart, sw));
          const trim2 = Math.min(shelfW * 0.4, getArrowTrimOffset(o.arrowEnd, sw));
          drawStyledSegment(ctx, o.x1 + Math.cos(ang) * trim1, o.y1 + Math.sin(ang) * trim1, o.x2, o.y2, o);
          drawStyledSegment(ctx, o.x2, o.y2, x3 - dir * trim2, o.y2, o);
          drawArrowMarker(ctx, o.arrowStart, o.x1, o.y1, ang + Math.PI, col, sw);
          drawArrowMarker(ctx, o.arrowEnd, x3, o.y2, dir > 0 ? 0 : Math.PI, col, sw);
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillRect(dir > 0 ? o.x2 + 2 : x3, o.y2 - fs - 7, shelfW - 4, fs + 5);
          ctx.fillStyle = o.textColor || col;
          ctx.textAlign = dir > 0 ? 'left' : 'right';
          ctx.fillText(txt, o.x2 + dir * 6, o.y2 - 7);
          ctx.textAlign = 'left';
        } else if (o.type === 'dimension') {
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const nx = -Math.sin(ang);
          const ny = Math.cos(ang);
          const off = Number(o.dimOffset) || 0;
          const p1x = o.x1 + nx * off, p1y = o.y1 + ny * off;
          const p2x = o.x2 + nx * off, p2y = o.y2 + ny * off;
          if (Math.abs(off) > 2) {
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(o.x1, o.y1); ctx.lineTo(p1x + nx * Math.sign(off) * 8, p1y + ny * Math.sign(off) * 8);
            ctx.moveTo(o.x2, o.y2); ctx.lineTo(p2x + nx * Math.sign(off) * 8, p2y + ny * Math.sign(off) * 8);
            ctx.stroke();
          }
          // 寸法線本体に16種の線種を適用（補助線はそのまま）
          drawStyledSegment(ctx, p1x, p1y, p2x, p2y, { ...o, width: o.width || 2.2 });
          const dStyle = o.dimExtStyle || state.dimExtStyle || 'tick_short';
          const markerMap = {
            tick_short: { m: 'slash', inv: false },
            tick_long: { m: 'slash', inv: false },
            arrow_out: { m: 'filled', inv: false },
            arrow_in: { m: 'filled', inv: true },
            open_arrow: { m: 'open', inv: false },
            dot_ext: { m: 'dot', inv: false },
            circle_open: { m: 'circle_open', inv: false },
            bar_ext: { m: 'bar', inv: false },
            center_ext: { m: 'bar', inv: false },
            none_ext: { m: 'none', inv: false },
            vee_out: { m: 'vee', inv: false },
            vee_in: { m: 'vee', inv: true },
            sharp_out: { m: 'sharp', inv: false },
            wide_out: { m: 'wide', inv: false },
            double_arrow: { m: 'double_arrow', inv: false },
            square_filled: { m: 'square', inv: false },
            square_open: { m: 'square_open', inv: false },
            diamond_filled: { m: 'diamond', inv: false },
            diamond_open: { m: 'diamond_open', inv: false },
            cross_x: { m: 'cross_x', inv: false },
          };
          const cfg = markerMap[dStyle] || { m: 'slash', inv: false };
          if (cfg.m !== 'none') {
            const a1 = cfg.inv ? ang : ang + Math.PI;
            const a2 = cfg.inv ? ang + Math.PI : ang;
            drawArrowMarker(ctx, cfg.m, p1x, p1y, a1, col, 2.5);
            drawArrowMarker(ctx, cfg.m, p2x, p2y, a2, col, 2.5);
          }
          const pxDist = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
          const label = (o.text && o.text.trim()) ? o.text.trim() : `${Math.round(pxDist * state.mmPerPx)}mm`;
          let lx = (p1x + p2x) / 2 + (Number(o.labelOffsetX) || 0);
          let ly = (p1y + p2y) / 2 + (Number(o.labelOffsetY) || 0) - 8;
          if (o.textPos === 'below') ly += 26;
          ctx.font = 'bold 19px sans-serif';
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.fillRect(lx - tw / 2 - 4, ly - 17, tw + 8, 21);
          ctx.fillStyle = col;
          ctx.textAlign = 'center';
          ctx.fillText(label, lx, ly);
          ctx.textAlign = 'left';
        } else if (o.type === 'angle_dim') {
          const r = Number(o.arcR) || 68;
          const a1 = Math.atan2(o.y1 - o.cy, o.x1 - o.cx);
          const a2 = Math.atan2(o.y2 - o.cy, o.x2 - o.cx);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(o.cx, o.cy); ctx.lineTo(o.x1, o.y1);
          ctx.moveTo(o.cx, o.cy); ctx.lineTo(o.x2, o.y2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(o.cx, o.cy, r, a1, a2, !!o.useReflex);
          ctx.stroke();
          let diff = ((a2 - a1) * 180) / Math.PI;
          while (diff < 0) diff += 360;
          if (!o.useReflex && diff > 180) diff = 360 - diff;
          if (o.useReflex && diff < 180) diff = 360 - diff;
          const midA = (a1 + a2) / 2 + (o.useReflex ? Math.PI : 0);
          const tx = o.cx + Math.cos(midA) * (r + 18);
          const ty = o.cy + Math.sin(midA) * (r + 18);
          ctx.font = 'bold 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(o.text || `${diff.toFixed(1)}°`, tx, ty);
          ctx.textAlign = 'left';
        } else if (o.type === 'radius_dim') {
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const rPx = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
          const mmVal = Math.round(rPx * state.mmPerPx * (o.dimKind === 'diameter' ? 2 : 1));
          const prefix = o.dimKind === 'diameter' ? '⌀' : 'R';
          const label = (o.text && o.text.trim()) ? o.text.trim() : `${prefix}${mmVal}`;
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke();
          drawArrowMarker(ctx, 'filled', o.x2, o.y2, ang, col, 2.5);
          ctx.font = 'bold 19px sans-serif';
          ctx.fillText(label, o.x2 + 8, o.y2 - 6);
        } else if (o.type === 'zigzag_cloud') {
          ctx.lineWidth = sw;
          ctx.setLineDash(getDashArrayForObject(o, sw));
          const rx = Math.min(o.x, o.x + o.w);
          const ry = Math.min(o.y, o.y + o.h);
          const rw = Math.max(12, Math.abs(o.w));
          const rh = Math.max(12, Math.abs(o.h));
          const step = Math.max(12, Math.min(22, Math.min(rw, rh) * 0.28));
          const amp = Math.max(5, Math.min(10, step * 0.42));
          const edges = [
            { x1: rx, y1: ry, x2: rx + rw, y2: ry, nx: 0, ny: -1 },
            { x1: rx + rw, y1: ry, x2: rx + rw, y2: ry + rh, nx: 1, ny: 0 },
            { x1: rx + rw, y1: ry + rh, x2: rx, y2: ry + rh, nx: 0, ny: 1 },
            { x1: rx, y1: ry + rh, x2: rx, y2: ry, nx: -1, ny: 0 },
          ];
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          edges.forEach((e) => {
            const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
            const cnt = Math.max(2, Math.round(len / step));
            for (let i = 0; i < cnt; i++) {
              const tMid = (i + 0.5) / cnt;
              const tEnd = (i + 1) / cnt;
              const mx = e.x1 + (e.x2 - e.x1) * tMid + e.nx * amp;
              const my = e.y1 + (e.y2 - e.y1) * tMid + e.ny * amp;
              const ex = e.x1 + (e.x2 - e.x1) * tEnd;
              const ey = e.y1 + (e.y2 - e.y1) * tEnd;
              ctx.lineTo(mx, my);
              ctx.lineTo(ex, ey);
            }
          });
          ctx.closePath();
          if (o.fill) {
            ctx.fillStyle = hexToRgba(col, 0.14);
            ctx.fill();
          }
          ctx.stroke();
        } else if (o.type === 'cloud') {
          ctx.lineWidth = sw;
          ctx.setLineDash(getDashArrayForObject(o, sw));
          const rx = Math.min(o.x, o.x + o.w);
          const ry = Math.min(o.y, o.y + o.h);
          const rw = Math.max(8, Math.abs(o.w));
          const rh = Math.max(8, Math.abs(o.h));
          const targetArc = Math.max(18, Math.min(34, Math.min(rw, rh) * 0.38));
          const edges = [
            [rx, ry, rx + rw, ry],
            [rx + rw, ry, rx + rw, ry + rh],
            [rx + rw, ry + rh, rx, ry + rh],
            [rx, ry + rh, rx, ry],
          ];
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          for (const [x1, y1, x2, y2] of edges) {
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.hypot(dx, dy);
            const steps = Math.max(2, Math.round(len / targetArc));
            for (let i = 0; i < steps; i++) {
              const sx = x1 + (dx * i) / steps;
              const sy = y1 + (dy * i) / steps;
              const ex = x1 + (dx * (i + 1)) / steps;
              const ey = y1 + (dy * (i + 1)) / steps;
              const mx = (sx + ex) / 2;
              const my = (sy + ey) / 2;
              const r = Math.hypot(ex - sx, ey - sy) / 2;
              const a1 = Math.atan2(sy - my, sx - mx);
              const a2 = Math.atan2(ey - my, ex - mx);
              ctx.arc(mx, my, r, a1, a2, false);
            }
          }
          ctx.closePath();
          if (o.fillTint) {
            ctx.fillStyle = hexToRgba(col, 0.14);
            ctx.fill();
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (typeof (o as any).type === 'string' && String((o as any).type).startsWith('stamp_')) {
          const rx = o.w >= 0 ? o.x : o.x + o.w;
          const ry = o.h >= 0 ? o.y : o.y + o.h;
          const rw = Math.max(14, Math.abs(o.w || 76));
          const rh = Math.max(14, Math.abs(o.h || 76));
          drawMamezuStamp(ctx, String((o as any).type), rx, ry, rw, rh, col, sw);
        } else if (o.type === 'rect' || o.type === 'roundrect') {
          ctx.lineWidth = sw;
          ctx.setLineDash(getDashArrayForObject(o, sw));
          if (o.fillTint) {
            ctx.fillStyle = hexToRgba(col, 0.14);
            ctx.fillRect(o.x, o.y, o.w, o.h);
          }
          ctx.beginPath();
          if (ctx.roundRect && o.type === 'roundrect') {
            ctx.roundRect(o.x, o.y, o.w, o.h, 14);
          } else {
            ctx.rect(o.x, o.y, o.w, o.h);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (o.type === 'circle') {
          ctx.lineWidth = sw;
          ctx.setLineDash(getDashArrayForObject(o, sw));
          ctx.beginPath();
          ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.abs(o.w) / 2, Math.abs(o.h) / 2, 0, 0, Math.PI * 2);
          if (o.fillTint) {
            ctx.fillStyle = hexToRgba(col, 0.14);
            ctx.fill();
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (o.type === 'hatch') {
          drawHatchArea(ctx, o);
        } else if (o.type === 'balloon') {
          const label = o.text || formatBalloonLabel(o.num || 1, o.balloonStyle);
          ctx.fillStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(o.x, o.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = 'bold 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, o.x, o.y + 1);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
        } else if (o.type === 'level') {
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(o.x, o.y); ctx.lineTo(o.x - 10, o.y - 16); ctx.lineTo(o.x + 10, o.y - 16); ctx.closePath();
          ctx.stroke();
          ctx.beginPath(); ctx.moveTo(o.x - 14, o.y); ctx.lineTo(o.x + 95, o.y); ctx.stroke();
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText(o.text || 'GL±0', o.x + 14, o.y - 5);
        } else if (o.type === 'slope') {
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.lineTo(o.x2, o.y1); ctx.closePath();
          ctx.stroke();
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText(o.text || '1/100', (o.x1 + o.x2) / 2 - 20, Math.min(o.y1, o.y2) - 8);
        } else if (o.type === 'breakline') {
          const mx = (o.x1 + o.x2) / 2, my = (o.y1 + o.y2) / 2;
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const nx = -Math.sin(ang) * 12, ny = Math.cos(ang) * 12;
          const ux = Math.cos(ang) * 8, uy = Math.sin(ang) * 8;
          ctx.lineWidth = sw;
          ctx.beginPath();
          ctx.moveTo(o.x1, o.y1);
          ctx.lineTo(mx - ux, my - uy);
          ctx.lineTo(mx - ux * 0.3 + nx, my - uy * 0.3 + ny);
          ctx.lineTo(mx + ux * 0.3 - nx, my + uy * 0.3 - ny);
          ctx.lineTo(mx + ux, my + uy);
          ctx.lineTo(o.x2, o.y2);
          ctx.stroke();
        } else if (o.type === 'camera') {
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const r = Math.max(40, Math.hypot(o.x2 - o.x1, o.y2 - o.y1));
          ctx.fillStyle = hexToRgba(col, 0.16);
          ctx.beginPath();
          ctx.moveTo(o.x1, o.y1);
          ctx.arc(o.x1, o.y1, r, ang - 0.42, ang + 0.42);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath(); ctx.arc(o.x1, o.y1, 10, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        } else if (o.type === 'compass') {
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(o.x1, o.y1, 22, 0, Math.PI * 2); ctx.stroke();
          drawArrowMarker(ctx, 'filled', o.x1 + Math.cos(ang) * 28, o.y1 + Math.sin(ang) * 28, ang, col, 2.5);
          ctx.font = 'bold 16px sans-serif';
          ctx.fillText('N', o.x1 + Math.cos(ang) * 34 - 6, o.y1 + Math.sin(ang) * 34 + 5);
        } else if (o.type === 'text') {
          drawTextWithBox(ctx, o);
        } else if (o.type === 'table') {
          let cy = o.y;
          o.rowHeights.forEach((rh, r) => {
            let cx = o.x;
            o.colWidths.forEach((cw, c) => {
              const cell = o.cells?.[r]?.[c] || { text: '', bg: '#ffffff', color: '#0f172a', bold: false, diag: 'none' };
              ctx.fillStyle = cell.bg || '#ffffff';
              ctx.fillRect(cx, cy, cw, rh);
              ctx.strokeStyle = o.borderColor || '#0f172a';
              ctx.lineWidth = 2;
              ctx.strokeRect(cx, cy, cw, rh);
              if (cell.diag === 'tl-br') {
                ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + cw, cy + rh); ctx.stroke();
              } else if (cell.diag === 'bl-tr') {
                ctx.beginPath(); ctx.moveTo(cx, cy + rh); ctx.lineTo(cx + cw, cy); ctx.stroke();
              }
              if (cell.text) {
                ctx.fillStyle = cell.color || '#0f172a';
                ctx.font = `${cell.bold ? 'bold ' : ''}${o.fontSize || 18}px sans-serif`;
                ctx.fillText(cell.text, cx + 6, cy + rh / 2 + 6);
              }
              cx += cw;
            });
            cy += rh;
          });
        } else if (['image', 'pdf', 'dxf'].includes(o.type)) {
          if (o._img) {
            ctx.drawImage(o._img, o.x, o.y, o.w, o.h);
          } else if (o.dataUrl) {
            const im = new Image();
            im.onload = () => { o._img = im; renderCanvas(); };
            im.src = o.dataUrl;
          }
        }
        ctx.restore();

        // 選択枠・操作ハンドル（スマホ時は大きく指で掴みやすく描画）
        if (!cleanExport && !state.currentObj && selSet.has(idx)) {
          const b = getObjectBounds(o);
          ctx.save();
          ctx.strokeStyle = idx === state.selectedIndex ? '#2563eb' : '#f59e0b';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(b.x - 4, b.y - 4, b.w + 8, b.h + 8);
          ctx.setLineDash([]);

          if (idx === state.selectedIndex) {
            const handleR = isMobileUiActive() ? 11.5 : 6.5;
            const drawHandle = (hx, hy, fill) => {
              ctx.fillStyle = fill;
              ctx.beginPath(); ctx.arc(hx, hy, handleR, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
            };
            if (typeof o.x1 === 'number' && typeof o.x2 === 'number') {
              drawHandle(o.x1, o.y1, '#2563eb');
              drawHandle(o.x2, o.y2, '#dc2626');
            }
            if (o.type === 'dimension') {
              const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
              const nx = -Math.sin(ang), ny = Math.cos(ang);
              const off = Number(o.dimOffset) || 0;
              const p1x = o.x1 + nx * off, p1y = o.y1 + ny * off;
              const p2x = o.x2 + nx * off, p2y = o.y2 + ny * off;
              drawHandle((p1x + p2x) / 2 + (Number(o.labelOffsetX) || 0), (p1y + p2y) / 2 + (Number(o.labelOffsetY) || 0) - 16, '#10b981');
              drawHandle((p1x + p2x) / 2, (p1y + p2y) / 2 + 16, '#f59e0b');
            }
            if (o.type === 'polyline' && Array.isArray(o.points)) {
              o.points.forEach(pt => drawHandle(pt.x, pt.y, '#2563eb'));
            }
            if (['rect', 'roundrect', 'circle', 'cloud', 'zigzag_cloud', 'hatch', 'image', 'pdf', 'dxf'].includes(o.type)) {
              drawHandle(o.x, o.y, '#2563eb');
              drawHandle(o.x + o.w, o.y, '#2563eb');
              drawHandle(o.x, o.y + o.h, '#2563eb');
              drawHandle(o.x + o.w, o.y + o.h, '#2563eb');
            }
          }
          ctx.restore();
        }
      });

      if (!cleanExport && state.activePolyline && state.activePolyline.points.length > 0) {
        const pts = state.activePolyline.points;
        ctx.save();
        ctx.strokeStyle = state.color;
        ctx.lineWidth = state.strokeWidth;
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.fillStyle = '#10b981';
        ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      if (!cleanExport && state.marqueeBox) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
        ctx.setLineDash([4, 3]);
        ctx.fillRect(state.marqueeBox.x, state.marqueeBox.y, state.marqueeBox.w, state.marqueeBox.h);
        ctx.strokeRect(state.marqueeBox.x, state.marqueeBox.y, state.marqueeBox.w, state.marqueeBox.h);
        ctx.restore();
      }

      if (!cleanExport && state.cropMode && state.cropBox) {
        const cb = state.cropBox;
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(cb.x, cb.y, cb.w, cb.h);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f59e0b';
        [[cb.x, cb.y], [cb.x + cb.w, cb.y], [cb.x, cb.y + cb.h], [cb.x + cb.w, cb.y + cb.h]].forEach(([hx, hy]) => {
          ctx.fillRect(hx - 8, hy - 8, 16, 16);
        });
        ctx.restore();
      }

      if (!cleanExport && state.activeSnapPt) {
        const sp = state.activeSnapPt;
        ctx.save();
        ctx.strokeStyle = '#10b981';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.lineWidth = 2;
        ctx.strokeRect(sp.x - 6, sp.y - 6, 12, 12);
        ctx.fillRect(sp.x + 10, sp.y - 18, 56, 18);
        ctx.fillStyle = '#6ee7b7';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(sp.label || 'スナップ', sp.x + 14, sp.y - 5);
        ctx.restore();
      }

      if (!cleanExport && state.hudText) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(W - 190, 12, 178, 26);
        ctx.strokeStyle = '#fbbf24';
        ctx.strokeRect(W - 190, 12, 178, 26);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(state.hudText, W - 101, 29);
        ctx.restore();
      }
    }

    // ==================== オブジェクト境界・移動・キャンバスイベント ====================
    function getObjectBounds(o) {
      if (!o) return { x: 0, y: 0, w: 20, h: 20 };
      if (o.type === 'pen' && Array.isArray(o.points) && o.points.length > 0) {
        const xs = o.points.map(p => p.x);
        const ys = o.points.map(p => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        return { x: minX, y: minY, w: Math.max(20, Math.max(...xs) - minX), h: Math.max(20, Math.max(...ys) - minY) };
      }
      if (o.type === 'polyline' && Array.isArray(o.points) && o.points.length > 0) {
        const xs = o.points.map(p => p.x);
        const ys = o.points.map(p => p.y);
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        return { x: minX, y: minY, w: Math.max(20, Math.max(...xs) - minX), h: Math.max(20, Math.max(...ys) - minY) };
      }
      if (o.type === 'angle_dim') {
        const xs = [o.cx, o.x1, o.x2];
        const ys = [o.cy, o.y1, o.y2];
        const minX = Math.min(...xs);
        const minY = Math.min(...ys);
        return { x: minX, y: minY, w: Math.max(24, Math.max(...xs) - minX), h: Math.max(24, Math.max(...ys) - minY) };
      }
      if (typeof o.x1 === 'number' && typeof o.x2 === 'number') {
        const minX = Math.min(o.x1, o.x2);
        const minY = Math.min(o.y1, o.y2);
        return { x: minX, y: minY, w: Math.max(20, Math.abs(o.x2 - o.x1)), h: Math.max(20, Math.abs(o.y2 - o.y1)) };
      }
      if (o.type === 'balloon') {
        return { x: o.x - 22, y: o.y - 22, w: 44, h: 44 };
      }
      if (o.type === 'level') {
        return { x: o.x - 16, y: o.y - 22, w: 112, h: 28 };
      }
      if (o.type === 'text') {
        const fs = Number(o.fontSize) || 24;
        const w = Math.max(40, String(o.text || 'メモ').length * (fs * 0.9));
        return { x: o.x - 6, y: o.y - fs, w: w + 12, h: fs + 8 };
      }
      if (o.type === 'table') {
        const tw = (o.colWidths || [104, 104, 104]).reduce((a, b) => a + b, 0);
        const th = (o.rowHeights || [38, 38, 38]).reduce((a, b) => a + b, 0);
        return { x: o.x, y: o.y, w: tw, h: th };
      }
      return {
        x: Math.min(o.x, o.x + (o.w || 40)),
        y: Math.min(o.y, o.y + (o.h || 40)),
        w: Math.max(16, Math.abs(o.w || 40)),
        h: Math.max(16, Math.abs(o.h || 40))
      };
    }

    function translateSingleObject(o, dx, dy) {
      if (!o) return;
      if (o.type === 'pen' || o.type === 'polyline') {
        (o.points || []).forEach(p => { p.x += dx; p.y += dy; });
      } else if (o.type === 'angle_dim') {
        o.cx += dx; o.cy += dy; o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy;
      } else if (typeof o.x1 === 'number' && typeof o.x2 === 'number') {
        o.x1 += dx; o.y1 += dy; o.x2 += dx; o.y2 += dy;
      } else {
        o.x += dx; o.y += dy;
      }
    }

    function finishActivePolyline(closed = false) {
      if (!state.activePolyline) return;
      if (state.activePolyline.points.length >= 2) {
        pushUndoSnapshot();
        state.activePolyline.closed = closed;
        state.objects.push(state.activePolyline);
        selectSingleIndex(state.objects.length - 1);
        autoSaveCanvas();
      }
      state.activePolyline = null;
      syncToolUi();
      renderCanvas();
    }

    function initCanvasEvents() {
      // canvas is provided via createMamezuEngine(canvas)
      if (!canvas) return;

      const getPt = e => {
        const rect = canvas.getBoundingClientRect();
        const src = e.touches ? e.touches[0] : e;
        return {
          x: Math.round(((src.clientX - rect.left) / rect.width) * canvas.width),
          y: Math.round(((src.clientY - rect.top) / rect.height) * canvas.height)
        };
      };

      const onDown = e => {
        e.preventDefault();
        const rawPt = getPt(e);
        const pt = state.tool === 'select' ? rawPt : snapPointToGeometry(rawPt);
        state.startX = state.lastX = pt.x;
        state.startY = state.lastY = pt.y;
        state.dragging = true;

        if (state.cropMode && state.cropBox) {
          const cb = state.cropBox;
          const corners = [
            ['nw', cb.x, cb.y],
            ['ne', cb.x + cb.w, cb.y],
            ['sw', cb.x, cb.y + cb.h],
            ['se', cb.x + cb.w, cb.y + cb.h]
          ];
          for (const [k, hx, hy] of corners) {
            if (Math.hypot(rawPt.x - hx, rawPt.y - hy) <= 22) {
              state.cropDragHandle = k;
              return;
            }
          }
          if (rawPt.x >= cb.x && rawPt.x <= cb.x + cb.w && rawPt.y >= cb.y && rawPt.y <= cb.y + cb.h) {
            state.cropDragHandle = 'move';
            return;
          }
          state.dragging = false;
          return;
        }

        if (state.tool === 'select') {
          if (state.selectedIndex >= 0 && state.objects[state.selectedIndex]) {
            const cur = state.objects[state.selectedIndex];
            const hitR = isMobileUiActive() ? 26 : 14;
            if (cur.type === 'dimension') {
              const ang = Math.atan2(cur.y2 - cur.y1, cur.x2 - cur.x1);
              const nx = -Math.sin(ang);
              const ny = Math.cos(ang);
              const off = Number(cur.dimOffset) || 0;
              const p1x = cur.x1 + nx * off, p1y = cur.y1 + ny * off;
              const p2x = cur.x2 + nx * off, p2y = cur.y2 + ny * off;
              const lx = (p1x + p2x) / 2 + (Number(cur.labelOffsetX) || 0);
              const ly = (p1y + p2y) / 2 + (Number(cur.labelOffsetY) || 0) - 16;
              if (Math.hypot(rawPt.x - lx, rawPt.y - ly) <= hitR) { state.dragMode = 'dim-label'; return; }
              const ox = (p1x + p2x) / 2, oy = (p1y + p2y) / 2 + 16;
              if (Math.hypot(rawPt.x - ox, rawPt.y - oy) <= hitR) { state.dragMode = 'dim-offset'; return; }
            }
            if (typeof cur.x1 === 'number' && typeof cur.x2 === 'number') {
              if (Math.hypot(rawPt.x - cur.x1, rawPt.y - cur.y1) <= hitR) { pushUndoSnapshot(); state.dragMode = 'end1'; return; }
              if (Math.hypot(rawPt.x - cur.x2, rawPt.y - cur.y2) <= hitR) { pushUndoSnapshot(); state.dragMode = 'end2'; return; }
            }
            if (cur.type === 'polyline' && Array.isArray(cur.points)) {
              for (let pi = 0; pi < cur.points.length; pi++) {
                if (Math.hypot(rawPt.x - cur.points[pi].x, rawPt.y - cur.points[pi].y) <= hitR) {
                  pushUndoSnapshot();
                  state.dragMode = `poly_${pi}`;
                  return;
                }
              }
            }
            if (['rect', 'roundrect', 'circle', 'cloud', 'zigzag_cloud', 'hatch', 'image', 'pdf', 'dxf'].includes(cur.type)) {
              const corners = [
                ['nw', cur.x, cur.y],
                ['ne', cur.x + cur.w, cur.y],
                ['sw', cur.x, cur.y + cur.h],
                ['se', cur.x + cur.w, cur.y + cur.h]
              ];
              for (const [k, hx, hy] of corners) {
                if (Math.hypot(rawPt.x - hx, rawPt.y - hy) <= hitR) {
                  pushUndoSnapshot();
                  state.dragMode = `resize_${k}`;
                  return;
                }
              }
            }
          }

          const padHit = isMobileUiActive() ? 18 : 8;
          let hit = -1;
          for (let i = state.objects.length - 1; i >= 0; i--) {
            const b = getObjectBounds(state.objects[i]);
            if (rawPt.x >= b.x - padHit && rawPt.x <= b.x + b.w + padHit && rawPt.y >= b.y - padHit && rawPt.y <= b.y + b.h + padHit) {
              hit = i;
              break;
            }
          }

          if (hit >= 0) {
            if (state.multiSelectMode || e.shiftKey) {
              toggleIndexInSelection(hit);
              state.dragging = false;
            } else {
              if (!getSelectedIndicesSet().has(hit)) selectSingleIndex(hit);
              const hitObj = state.objects[hit];
              if (hitObj && hitObj.type === 'table') {
                let cy = hitObj.y;
                hitObj.rowHeights.forEach((rh, r) => {
                  let cx = hitObj.x;
                  hitObj.colWidths.forEach((cw, c) => {
                    if (rawPt.x >= cx && rawPt.x <= cx + cw && rawPt.y >= cy && rawPt.y <= cy + rh) {
                      state.tableSelRow = r;
                      state.tableSelCol = c;
                    }
                    cx += cw;
                  });
                  cy += rh;
                });
              }
              pushUndoSnapshot();
              state.dragMode = 'move';
            }
          } else {
            state.selectedIndex = -1;
            state.selectedIndices = [];
            state.dragMode = 'marquee';
            state.marqueeBox = { x: rawPt.x, y: rawPt.y, w: 0, h: 0 };
          }
          syncToolUi();
          renderCanvas();
          return;
        }

        if (state.tool === 'polyline') {
          state.dragging = false;
          if (!state.activePolyline) {
            state.activePolyline = {
              type: 'polyline',
              points: [{ x: pt.x, y: pt.y }],
              closed: false,
              color: state.color,
              strokeWidth: state.strokeWidth,
              lineStyle: state.lineStyle,
              dashPattern: state.dashPattern,
              arrowStart: state.arrowStart,
              arrowEnd: state.arrowEnd,
              fillTint: state.fillTint,
              opacity: 100
            };
          } else {
            const first = state.activePolyline.points[0];
            if (state.activePolyline.points.length >= 3 && Math.hypot(pt.x - first.x, pt.y - first.y) <= 18) {
              finishActivePolyline(true);
              return;
            }
            state.activePolyline.points.push({ x: pt.x, y: pt.y });
          }
          syncToolUi();
          renderCanvas();
          return;
        }

        if (state.tool === 'angle_dim') {
          state.dragging = false;
          state.angleStepPts.push({ x: pt.x, y: pt.y });
          if (state.angleStepPts.length === 1) {
            showToast('∠ 1辺目の方向をタップしてください');
          } else if (state.angleStepPts.length === 2) {
            showToast('∠ 2辺目の方向をタップしてください');
          } else if (state.angleStepPts.length >= 3) {
            const [p0, p1, p2] = state.angleStepPts;
            pushUndoSnapshot();
            state.objects.push({
              type: 'angle_dim',
              cx: p0.x, cy: p0.y,
              x1: p1.x, y1: p1.y,
              x2: p2.x, y2: p2.y,
              arcR: 68,
              useReflex: false,
              color: state.color,
              strokeWidth: 2.5,
              opacity: 100
            });
            state.angleStepPts = [];
            selectSingleIndex(state.objects.length - 1);
            syncToolUi();
            renderCanvas();
            autoSaveCanvas();
          }
          return;
        }

        if (state.tool === 'text') {
          state.dragging = false;
          const txt = (state.inputLabelText || '').trim() || '確認メモ';
          pushUndoSnapshot();
          state.objects.push({
            type: 'text',
            x: pt.x,
            y: pt.y,
            text: txt,
            fontSize: state.textFontSize || 24,
            textBoxStyle: state.textBoxStyle,
            color: state.color,
            opacity: 100
          });
          selectSingleIndex(state.objects.length - 1);
          setTool('select');
          autoSaveCanvas();
          return;
        }
        if (state.tool === 'balloon') {
          state.dragging = false;
          const num = state.balloonNext++;
          pushUndoSnapshot();
          state.objects.push({
            type: 'balloon',
            x: pt.x,
            y: pt.y,
            num,
            balloonStyle: state.balloonStyle,
            text: formatBalloonLabel(num, state.balloonStyle),
            color: state.color,
            opacity: 100
          });
          selectSingleIndex(state.objects.length - 1);
          syncToolUi();
          renderCanvas();
          autoSaveCanvas();
          return;
        }
        if (state.tool === 'level') {
          state.dragging = false;
          const txt = (state.inputLabelText || '').trim() || 'GL±0';
          pushUndoSnapshot();
          state.objects.push({
            type: 'level',
            x: pt.x,
            y: pt.y,
            text: txt,
            color: state.color,
            opacity: 100
          });
          selectSingleIndex(state.objects.length - 1);
          setTool('select');
          autoSaveCanvas();
          return;
        }
        if (state.tool === 'table') {
          state.dragging = false;
          pushUndoSnapshot();
          state.objects.push(createDefaultTableObject(pt.x, pt.y));
          selectSingleIndex(state.objects.length - 1);
          setTool('select');
          autoSaveCanvas();
          return;
        }

        state.dragMode = 'draw';
        const labelTxt = (state.inputLabelText || '').trim();
        if (state.tool === 'pen') {
          state.currentObj = { type: 'pen', points: [pt], color: state.color, strokeWidth: state.strokeWidth, opacity: 100 };
        } else if (['line', 'parallel', 'arrow', 'dimension', 'radius_dim', 'breakline', 'slope', 'camera', 'compass'].includes(state.tool)) {
          state.currentObj = {
            type: state.tool,
            x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y,
            gap: state.parallelGap,
            dimOffset: 0,
            textPos: state.dimTextPos,
            dimExtStyle: state.dimExtStyle,
            dimKind: state.radiusDimKind,
            text: labelTxt,
            color: state.color,
            strokeWidth: state.strokeWidth,
            lineStyle: state.lineStyle,
            dashPattern: state.dashPattern,
            arrowStart: state.arrowStart,
            arrowEnd: state.tool === 'arrow' && state.arrowEnd === 'none' ? 'filled' : state.arrowEnd,
            opacity: 100
          };
        } else if (state.tool === 'leader') {
          state.currentObj = {
            type: 'leader',
            x1: pt.x, y1: pt.y, x2: pt.x + 40, y2: pt.y - 30,
            text: labelTxt || '確認箇所',
            color: state.color,
            textColor: state.leaderTextColor,
            fontSize: state.leaderFontSize,
            strokeWidth: state.strokeWidth,
            lineStyle: state.lineStyle,
            dashPattern: state.dashPattern,
            arrowStart: state.arrowStart === 'none' ? 'filled' : state.arrowStart,
            arrowEnd: state.arrowEnd,
            opacity: 100
          };
        } else {
          state.currentObj = {
            type: state.tool,
            x: pt.x, y: pt.y, w: 1, h: 1,
            color: state.color,
            strokeWidth: state.strokeWidth,
            lineStyle: state.lineStyle,
            dashPattern: state.dashPattern,
            hatchPattern: state.hatchPattern,
            fillTint: state.fillTint,
            opacity: 100
          };
        }
        renderCanvas();
      };

      const onMove = e => {
        const rawPt = getPt(e);
        if (!state.dragging) {
          if (state.tool !== 'select') {
            snapPointToGeometry(rawPt);
            renderCanvas();
          }
          return;
        }

        e.preventDefault();
        const dx = rawPt.x - state.lastX;
        const dy = rawPt.y - state.lastY;
        state.lastX = rawPt.x;
        state.lastY = rawPt.y;

        if (state.cropMode && state.cropBox && state.cropDragHandle) {
          const cb = state.cropBox;
          const h = state.cropDragHandle;
          if (h === 'move') { cb.x += dx; cb.y += dy; }
          if (h.includes('e')) cb.w = Math.max(20, cb.w + dx);
          if (h.includes('s')) cb.h = Math.max(20, cb.h + dy);
          if (h.includes('w')) { cb.x += dx; cb.w = Math.max(20, cb.w - dx); }
          if (h.includes('n')) { cb.y += dy; cb.h = Math.max(20, cb.h - dy); }
          renderCanvas();
          return;
        }

        if (state.dragMode === 'marquee' && state.marqueeBox) {
          state.marqueeBox.w = rawPt.x - state.startX;
          state.marqueeBox.h = rawPt.y - state.startY;
          renderCanvas();
          return;
        }

        if (state.dragMode === 'move') {
          getSelectedIndicesSet().forEach(idx => translateSingleObject(state.objects[idx], dx, dy));
          renderCanvas();
          return;
        }

        const sel = state.objects[state.selectedIndex];
        if (sel) {
          if (state.dragMode === 'dim-label') {
            sel.labelOffsetX = (Number(sel.labelOffsetX) || 0) + dx;
            sel.labelOffsetY = (Number(sel.labelOffsetY) || 0) + dy;
            renderCanvas();
            return;
          }
          if (state.dragMode === 'dim-offset') {
            const ang = Math.atan2(sel.y2 - sel.y1, sel.x2 - sel.x1);
            const nx = -Math.sin(ang);
            const ny = Math.cos(ang);
            sel.dimOffset = Math.round((Number(sel.dimOffset) || 0) + dx * nx + dy * ny);
            renderCanvas();
            return;
          }
          if (state.dragMode === 'end1' || state.dragMode === 'end2') {
            const isEnd1 = state.dragMode === 'end1';
            const ax = isEnd1 ? sel.x2 : sel.x1;
            const ay = isEnd1 ? sel.y2 : sel.y1;
            const snapped = snapPointToGeometry(rawPt, { x: ax, y: ay });
            const angled = applyAngleSnap(ax, ay, snapped.x, snapped.y, e.shiftKey);
            if (isEnd1) { sel.x1 = angled.x; sel.y1 = angled.y; }
            else { sel.x2 = angled.x; sel.y2 = angled.y; }
            state.hudText = `${angled.dist}px / ${angled.deg}°`;
            renderCanvas();
            return;
          }
          if (state.dragMode && state.dragMode.startsWith('poly_')) {
            const pi = Number(state.dragMode.split('_')[1]);
            const snapped = snapPointToGeometry(rawPt);
            if (sel.points?.[pi]) {
              sel.points[pi].x = snapped.x;
              sel.points[pi].y = snapped.y;
            }
            renderCanvas();
            return;
          }
          if (state.dragMode && state.dragMode.startsWith('resize_')) {
            const c = state.dragMode.split('_')[1];
            if (c.includes('e')) sel.w = Math.max(16, sel.w + dx);
            if (c.includes('s')) sel.h = Math.max(16, sel.h + dy);
            if (c.includes('w')) { sel.x += dx; sel.w = Math.max(16, sel.w - dx); }
            if (c.includes('n')) { sel.y += dy; sel.h = Math.max(16, sel.h - dy); }
            renderCanvas();
            return;
          }
        }

        if (state.dragMode === 'draw' && state.currentObj) {
          const o = state.currentObj;
          if (o.type === 'pen') {
            o.points.push(rawPt);
          } else if (typeof o.x1 === 'number') {
            const snapped = snapPointToGeometry(rawPt, { x: o.x1, y: o.y1 });
            const angled = applyAngleSnap(o.x1, o.y1, snapped.x, snapped.y, e.shiftKey);
            o.x2 = angled.x;
            o.y2 = angled.y;
            state.hudText = `${angled.dist}px / ${angled.deg}°`;
          } else {
            const snapped = snapPointToGeometry(rawPt);
            o.w = snapped.x - state.startX;
            o.h = snapped.y - state.startY;
            state.hudText = `${Math.abs(o.w)} × ${Math.abs(o.h)}`;
          }
          renderCanvas();
        }
      };

      const onUp = () => {
        if (!state.dragging) return;
        state.dragging = false;
        state.hudText = '';
        state.cropDragHandle = null;

        if (state.dragMode === 'marquee' && state.marqueeBox) {
          const mb = state.marqueeBox;
          const rx = mb.w < 0 ? mb.x + mb.w : mb.x;
          const ry = mb.h < 0 ? mb.y + mb.h : mb.y;
          const rw = Math.abs(mb.w);
          const rh = Math.abs(mb.h);
          if (rw > 6 && rh > 6) {
            const hits = [];
            state.objects.forEach((o, i) => {
              const b = getObjectBounds(o);
              if (b.x >= rx && b.x + b.w <= rx + rw && b.y >= ry && b.y + b.h <= ry + rh) hits.push(i);
            });
            state.selectedIndices = hits;
            state.selectedIndex = hits[hits.length - 1] ?? -1;
          }
          state.marqueeBox = null;
          state.dragMode = null;
          syncToolUi();
          renderCanvas();
          return;
        }

        if (state.dragMode === 'draw' && state.currentObj) {
          const o = state.currentObj;
          if (['rect', 'roundrect', 'circle', 'cloud', 'zigzag_cloud', 'hatch'].includes(o.type)) {
            if (o.w < 0) { o.x += o.w; o.w = Math.abs(o.w); }
            if (o.h < 0) { o.y += o.h; o.h = Math.abs(o.h); }
          }
          pushUndoSnapshot();
          state.objects.push(o);
          state.currentObj = null;
          selectSingleIndex(state.objects.length - 1);
          if (o.type !== 'pen') state.tool = 'select';
          syncToolUi();
          renderCanvas();
          autoSaveCanvas();
          return;
        }

        state.dragMode = null;
        syncToolUi();
        renderCanvas();
        autoSaveCanvas();
      };

      canvas.addEventListener('mousedown', onDown);
      canvas.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp); cleanupFns.push(() => window.removeEventListener('mouseup', onUp));
      canvas.addEventListener('dblclick', () => {
        if (state.tool === 'polyline' && state.activePolyline) {
          finishActivePolyline(false);
          return;
        }
        const o = state.objects[state.selectedIndex];
        if (o && (o.type === 'text' || o.type === 'leader' || o.type === 'dimension')) {
          const inp = null;
          if (inp) { inp.focus(); inp.select(); }
        }
      });

      canvas.addEventListener('touchstart', onDown, { passive: false });
      canvas.addEventListener('touchmove', onMove, { passive: false });
      window.addEventListener('touchend', onUp); cleanupFns.push(() => window.removeEventListener('touchend', onUp));
    }

    // ==================== 外部ファイル読込（画像/SVG・PDF・DXF）＆ トリミング ====================
    let loadedPdfDoc = null;

  // ==================== 抽出コア終端 ====================

  initCanvasEvents();
  renderCanvas();
  syncToolUi();


  function applyToSelected(updater: (obj: any) => void) {
    const set = getSelectedIndicesSet();
    if (!set.size) return;
    pushUndoSnapshot();
    set.forEach((idx) => {
      if (state.objects[idx]) updater(state.objects[idx]);
    });
  }


  function onCanvasDblClick(e: MouseEvent) {
    const pt = getCanvasPoint(e);
    const hitIdx = findObjectAt(pt.x, pt.y);
    if (hitIdx < 0) return;
    selectSingleIndex(hitIdx);
    const o = state.objects[hitIdx];
    if (!o) return;
    if (["text", "leader", "dimension", "angle_dim", "radius_dim"].includes(o.type)) {
      const label = o.type === "dimension" ? "寸法値を入力（空欄で自動mm）" : "テキストを入力";
      const res = window.prompt(label, o.text || "");
      if (res !== null) {
        pushUndoSnapshot();
        o.text = res;
        renderCanvas();
        syncToolUi();
      }
    } else if (o.type === "table") {
      // クリック位置のセルを特定して編集
      let cy = o.y;
      for (let r = 0; r < (o.rowHeights || []).length; r++) {
        const rh = o.rowHeights[r];
        let cx = o.x;
        for (let c = 0; c < (o.colWidths || []).length; c++) {
          const cw = o.colWidths[c];
          if (pt.x >= cx && pt.x <= cx + cw && pt.y >= cy && pt.y <= cy + rh) {
            const cur = o.cells?.[r]?.[c]?.text || "";
            const res = window.prompt(`表セル (${r + 1}行 ${c + 1}列) の文字`, cur);
            if (res !== null) {
              pushUndoSnapshot();
              o.cells[r][c].text = res;
              renderCanvas();
              syncToolUi();
            }
            return;
          }
          cx += cw;
        }
        cy += rh;
      }
    }
  }
  canvas.addEventListener("dblclick", onCanvasDblClick);

  return {
    state,
    render: (cleanExport = false) => renderCanvas(cleanExport),
    setTool: (toolId: string) => { state.tool = toolId; renderCanvas(); syncToolUi(); },
    setColor: (hex: string) => {
      state.color = hex;
      applyToSelected((o) => { o.color = hex; });
      renderCanvas(); syncToolUi();
    },
    setStrokeWidth: (w: number) => {
      state.strokeWidth = w;
      applyToSelected((o) => { o.width = w; });
      renderCanvas(); syncToolUi();
    },
    setLineStyle: (ls: string) => {
      state.lineStyle = ls;
      applyToSelected((o) => { o.lineStyle = ls; });
      renderCanvas(); syncToolUi();
    },
    setHatchLineStyle: (ls: string) => {
      state.hatchLineStyle = ls;
      applyToSelected((o) => { if (o.type === "hatch") o.hatchLineStyle = ls; });
      renderCanvas(); syncToolUi();
    },
    setHatchColor: (hex: string) => {
      state.hatchColor = hex;
      applyToSelected((o) => { if (o.type === "hatch") o.hatchColor = hex; });
      renderCanvas(); syncToolUi();
    },
    setHatchBgColor: (hex: string) => {
      state.hatchBgColor = hex;
      state.hatchBgFill = true;
      applyToSelected((o) => { if (o.type === "hatch") { o.fill = true; o.fillColor = hex; } });
      renderCanvas(); syncToolUi();
    },
    toggleHatchBgFill: () => {
      state.hatchBgFill = !state.hatchBgFill;
      applyToSelected((o) => { if (o.type === "hatch") { o.fill = state.hatchBgFill; o.fillColor = state.hatchBgColor; } });
      renderCanvas(); syncToolUi();
    },
    setHatchPattern: (hp: string) => {
      state.hatchPattern = hp;
      applyToSelected((o) => { if (o.type === "hatch") o.hatchPattern = hp; });
      renderCanvas(); syncToolUi();
    },
    setArrowStart: (st: string) => {
      state.arrowStart = st;
      applyToSelected((o) => { if (["arrow", "line", "leader", "polyline"].includes(o.type)) o.arrowStart = st; });
      renderCanvas(); syncToolUi();
    },
    setArrowEnd: (st: string) => {
      state.arrowEnd = st;
      applyToSelected((o) => { if (["arrow", "line", "leader", "polyline"].includes(o.type)) o.arrowEnd = st; });
      renderCanvas(); syncToolUi();
    },
    swapArrowEnds: () => {
      const tmp = state.arrowStart;
      state.arrowStart = state.arrowEnd;
      state.arrowEnd = tmp;
      applyToSelected((o) => {
        const t = o.arrowStart || "none";
        o.arrowStart = o.arrowEnd || "none";
        o.arrowEnd = t;
      });
      renderCanvas(); syncToolUi();
    },
    setDimExtStyle: (st: string) => {
      state.dimExtStyle = st;
      applyToSelected((o) => { if (o.type === "dimension") o.dimExtStyle = st; });
      renderCanvas(); syncToolUi();
    },
    setTextBoxStyle: (st: string) => {
      state.textBoxStyle = st;
      applyToSelected((o) => { if (o.type === "text" || o.type === "leader") o.textBoxStyle = st; });
      renderCanvas(); syncToolUi();
    },
    addStamp: (stampId: string) => {
      const meta = (MAMEZU_STAMP_CATALOG as any[]).find((s) => s.id === stampId);
      const w = meta ? meta.w : 80;
      const h = meta ? meta.h : 80;
      pushUndoSnapshot();
      const off = (state.objects.length % 6) * 18;
      state.objects.push({
        type: "stamp_" + stampId,
        x: Math.round(canvas.width / 2 - w / 2 + off - 36),
        y: Math.round(canvas.height / 2 - h / 2 + off - 36),
        w,
        h,
        color: state.color || "#0f172a",
        strokeWidth: state.strokeWidth || 2.5,
      } as any);
      state.tool = "select";
      selectSingleIndex(state.objects.length - 1);
      renderCanvas();
      syncToolUi();
    },
    addStickyNote: (text = "確認メモ") => {
      pushUndoSnapshot();
      state.objects.push({
        type: "text",
        x: 120 + (state.objects.length % 5) * 24,
        y: 120 + (state.objects.length % 5) * 24,
        text,
        color: "#b45309",
        fontSize: 20,
        textBoxStyle: "badge",
        fill: true,
        fillColor: "#fef08a",
      });
      selectSingleIndex(state.objects.length - 1);
      state.tool = "select";
      renderCanvas(); syncToolUi();
      showToast("📝 付箋を追加しました");
    },
    setTableGridSize: (rowsInput: number, colsInput: number) => {
      const rows = Math.max(1, Math.min(20, Math.round(Number(rowsInput) || 1)));
      const cols = Math.max(1, Math.min(20, Math.round(Number(colsInput) || 1)));
      state.tableRows = rows;
      state.tableCols = cols;
      const sel = state.objects[state.selectedIndex];
      if (sel && sel.type === "table") {
        pushUndoSnapshot();
        const oldRows = sel.rowHeights || [];
        const oldCols = sel.colWidths || [];
        const oldCells = sel.cells || [];
        const defaultH = oldRows[0] || 42;
        const defaultW = oldCols[0] || 110;
        sel.rowHeights = Array.from({ length: rows }, (_, r) => oldRows[r] ?? defaultH);
        sel.colWidths = Array.from({ length: cols }, (_, c) => oldCols[c] ?? defaultW);
        sel.cells = Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) =>
            oldCells[r]?.[c] ? { ...oldCells[r][c] } : { text: "", bg: "#ffffff", color: "#0f172a", bold: false, diag: "none" }
          )
        );
      }
      renderCanvas();
      syncToolUi();
    },
    applyPositionJson: (jsonStr: string) => {
      const sel = state.objects[state.selectedIndex];
      if (!sel) return { ok: false, message: "移動する図形を先に選択してください" };
      let parsed: any;
      try {
        parsed = JSON.parse(jsonStr);
      } catch {
        return { ok: false, message: 'JSON形式が正しくありません（例: { "x": 100, "y": 100 }）' };
      }
      const nx = Number(parsed?.x);
      const ny = Number(parsed?.y);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) {
        return { ok: false, message: "x と y に数値を指定してください" };
      }
      const cur = getObjectAnchor(sel);
      const dx = nx - cur.x;
      const dy = ny - cur.y;
      pushUndoSnapshot();
      if (typeof sel.x === "number") sel.x += dx;
      if (typeof sel.y === "number") sel.y += dy;
      if (typeof sel.x1 === "number") sel.x1 += dx;
      if (typeof sel.y1 === "number") sel.y1 += dy;
      if (typeof sel.x2 === "number") sel.x2 += dx;
      if (typeof sel.y2 === "number") sel.y2 += dy;
      if (typeof sel.cx === "number") sel.cx += dx;
      if (typeof sel.cy === "number") sel.cy += dy;
      if (Array.isArray(sel.points)) {
        sel.points = sel.points.map((pt: any) => ({ ...pt, x: pt.x + dx, y: pt.y + dy }));
      }
      renderCanvas();
      syncToolUi();
      return { ok: true, message: `座標 (${nx}, ${ny}) に適用しました` };
    },
    exportJsonData: () => {
      return JSON.stringify(
        {
          version: "mamezu-native-v1",
          width: canvas.width,
          height: canvas.height,
          mmPerPx: state.mmPerPx,
          objects: state.objects,
        },
        null,
        2
      );
    },
    exportPngDataUrl: () => {
      const prevSel = state.selectedIndex;
      const prevSet = new Set(state.selectedIndices || []);
      state.selectedIndex = -1;
      state.selectedIndices = [];
      renderCanvas();
      const url = canvas.toDataURL("image/png");
      state.selectedIndex = prevSel;
      state.selectedIndices = Array.from(prevSet);
      renderCanvas();
      return url;
    },
    updateSelectedText: (txt: string) => {
      state.inputLabelText = txt;
      const sel = state.objects[state.selectedIndex];
      if (sel && ["text", "leader", "dimension", "angle_dim", "radius_dim"].includes(sel.type)) {
        sel.text = txt;
        renderCanvas();
        syncToolUi();
      }
    },
    updateSelectedTableCell: (row: number, col: number, txt: string) => {
      const sel = state.objects[state.selectedIndex];
      if (!sel || sel.type !== "table") return;
      if (sel.cells?.[row]?.[col]) {
        sel.cells[row][col].text = txt;
        renderCanvas();
        syncToolUi();
      }
    },
    setInputLabelText: (txt: string) => { state.inputLabelText = txt; },
    toggleCadSnap: () => { state.cadSnap = !state.cadSnap; renderCanvas(); syncToolUi(); },
    undo: undoAction,
    redo: redoAction,
    duplicateSelected,
    deleteSelected,
    getObjects: () => JSON.parse(serializeObjects(state.objects)),
    loadObjects: (objs: any[]) => {
      state.objects = Array.isArray(objs) ? JSON.parse(JSON.stringify(objs)) : [];
      selectSingleIndex(-1);
      renderCanvas();
      syncToolUi();
    },
    exportPngDataUrl: () => {
      renderCanvas(true);
      const url = canvas.toDataURL("image/png");
      renderCanvas(false);
      return url;
    },
    destroy: () => {
      canvas.removeEventListener("dblclick", onCanvasDblClick);
      cleanupFns.forEach((fn) => fn());
    },
  };
}
