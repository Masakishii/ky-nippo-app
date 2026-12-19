/**
 * 豆図スタジオ Pro 専用ユニークスタンプ描画エンジン (Complete Edition: 全140種＋棒人間36種＝全176種完全個別)
 * 各項目名と1対1で完全対応するベクター図形を描画します
 */
(function (global) {
  "use strict";

  function drawHead(c, type, tipX, tipY, angle, size, col, sw) {
    c.save();
    c.translate(tipX, tipY);
    c.rotate(angle);
    c.setLineDash([]);
    c.lineJoin = "miter";
    c.lineCap = "round";
    c.strokeStyle = col;
    c.fillStyle = col;
    c.lineWidth = sw;

    if (type === "filled") {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-size, -size * 0.52);
      c.lineTo(-size, size * 0.52);
      c.closePath();
      c.fill();
    } else if (type === "open_tri") {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-size, -size * 0.55);
      c.lineTo(-size, size * 0.55);
      c.closePath();
      c.fillStyle = "#ffffff";
      c.fill();
      c.stroke();
    } else if (type === "stealth") {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(-size * 1.15, -size * 0.55);
      c.lineTo(-size * 0.78, 0);
      c.lineTo(-size * 1.15, size * 0.55);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawBottomCaption(c, txt, cx, bottomY, col) {
    c.save();
    c.setLineDash([]);
    c.font = 'bold 8.5px "Noto Sans JP", sans-serif';
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillStyle = col;
    c.fillText(txt, cx, bottomY);
    c.restore();
  }

  function drawProhibitRing(c, cx, cy, r, sw) {
    c.save();
    c.lineWidth = sw * 1.15;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
  function drawProhibitSlash(c, cx, cy, r, sw) {
    c.save();
    c.lineWidth = sw * 1.25;
    c.beginPath();
    c.moveTo(cx - r * 0.71, cy - r * 0.71);
    c.lineTo(cx + r * 0.71, cy + r * 0.71);
    c.stroke();
    c.restore();
  }
  function drawWarnTriangle(c, cx, topY, w, bh, sw) {
    c.save();
    c.lineWidth = sw * 1.1;
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(cx, topY + 2);
    c.lineTo(cx + w * 0.43, topY + bh - 3);
    c.lineTo(cx - w * 0.43, topY + bh - 3);
    c.closePath();
    c.stroke();
    c.restore();
  }
  function drawMandatoryRing(c, cx, cy, r, sw) {
    c.save();
    c.lineWidth = sw * 1.1;
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
    c.lineWidth = Math.max(1, sw * 0.55);
    c.beginPath(); c.arc(cx, cy, r * 0.84, 0, Math.PI * 2); c.stroke();
    c.restore();
  }
  function drawDot(c, px, py, r, col) {
    c.beginPath();
    c.arc(px, py, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  function drawTrack(c, x0, y0, tw, th, col) {
    const r = th / 2;
    c.beginPath();
    c.moveTo(x0 + r, y0);
    c.lineTo(x0 + tw - r, y0);
    c.arc(x0 + tw - r, y0 + r, r, -Math.PI / 2, Math.PI / 2);
    c.lineTo(x0 + r, y0 + th);
    c.arc(x0 + r, y0 + r, r, Math.PI / 2, -Math.PI / 2);
    c.closePath();
    c.fillStyle = "#ffffff";
    c.fill();
    c.stroke();
    drawDot(c, x0 + r + 1, y0 + r, 1.4, col);
    drawDot(c, x0 + tw - r - 1, y0 + r, 1.4, col);
  }
  function drawWheel(c, wx, wy, r, col) {
    c.beginPath(); c.arc(wx, wy, r, 0, Math.PI * 2);
    c.fillStyle = "#ffffff"; c.fill(); c.stroke();
    drawDot(c, wx, wy, Math.max(1.2, r * 0.35), col);
  }

  // ==========================================================================
  // 02. 矢印・動線記号（全25種）
  // ==========================================================================
  const ARROW_RENDERERS = {
    "標準直進矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(9, Math.min(w, h) * 0.34);
      c.beginPath(); c.moveTo(x + 6, cy); c.lineTo(x + w - 6 - hs * 0.7, cy); c.stroke();
      drawHead(c, "filled", x + w - 5, cy, 0, hs, col, sw);
    },
    "太線強調矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, bh = Math.max(8, h * 0.28), hw = Math.max(14, w * 0.28), hh = Math.max(16, h * 0.64);
      c.beginPath();
      c.moveTo(x + 5, cy - bh / 2); c.lineTo(x + w - 5 - hw, cy - bh / 2);
      c.lineTo(x + w - 5 - hw, cy - hh / 2); c.lineTo(x + w - 4, cy);
      c.lineTo(x + w - 5 - hw, cy + hh / 2); c.lineTo(x + w - 5 - hw, cy + bh / 2);
      c.lineTo(x + 5, cy + bh / 2); c.closePath();
      c.fillStyle = col; c.fill();
    },
    "白抜き三角": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(11, Math.min(w, h) * 0.40);
      c.beginPath(); c.moveTo(x + 6, cy); c.lineTo(x + w - 5 - hs, cy); c.stroke();
      drawHead(c, "open_tri", x + w - 5, cy, 0, hs, col, sw);
    },
    "ステルス矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(11, Math.min(w, h) * 0.38);
      c.beginPath(); c.moveTo(x + 6, cy); c.lineTo(x + w - 5 - hs * 0.75, cy); c.stroke();
      drawHead(c, "stealth", x + w - 4, cy, 0, hs, col, sw);
    },
    "片羽根矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h * 0.58, hs = Math.max(12, Math.min(w, h) * 0.42);
      c.beginPath();
      c.moveTo(x + 6, cy); c.lineTo(x + w - 5, cy); c.lineTo(x + w - 5 - hs, cy - hs * 0.58);
      c.stroke();
    },
    "二重進行矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(9, Math.min(w, h) * 0.34);
      c.beginPath(); c.moveTo(x + 6, cy); c.lineTo(x + w - 6 - hs * 1.55, cy); c.stroke();
      drawHead(c, "filled", x + w - 5 - hs * 0.82, cy, 0, hs, col, sw);
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "両向き離隔矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(8.5, Math.min(w, h) * 0.32);
      c.beginPath(); c.moveTo(x + 5 + hs * 0.75, cy); c.lineTo(x + w - 5 - hs * 0.75, cy); c.stroke();
      drawHead(c, "filled", x + 4, cy, Math.PI, hs, col, sw);
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "寸法止線両矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(8, Math.min(w, h) * 0.28), barH = Math.max(10, h * 0.56);
      c.beginPath();
      c.moveTo(x + 6, cy - barH / 2); c.lineTo(x + 6, cy + barH / 2);
      c.moveTo(x + w - 6, cy - barH / 2); c.lineTo(x + w - 6, cy + barH / 2);
      c.moveTo(x + 6 + hs * 0.75, cy); c.lineTo(x + w - 6 - hs * 0.75, cy);
      c.stroke();
      drawHead(c, "filled", x + 7, cy, Math.PI, hs, col, sw);
      drawHead(c, "filled", x + w - 7, cy, 0, hs, col, sw);
    },
    "建築斜線両矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, tk = Math.max(6, Math.min(w, h) * 0.24), ext = Math.max(8, h * 0.44);
      const x1 = x + 12, x2 = x + w - 12;
      c.beginPath();
      c.moveTo(x + 4, cy); c.lineTo(x + w - 4, cy);
      c.moveTo(x1, cy - ext / 2); c.lineTo(x1, cy + ext / 2);
      c.moveTo(x2, cy - ext / 2); c.lineTo(x2, cy + ext / 2);
      c.stroke();
      c.save(); c.lineWidth = sw * 1.35;
      c.beginPath();
      c.moveTo(x1 - tk * 0.65, cy + tk * 0.65); c.lineTo(x1 + tk * 0.65, cy - tk * 0.65);
      c.moveTo(x2 - tk * 0.65, cy + tk * 0.65); c.lineTo(x2 + tk * 0.65, cy - tk * 0.65);
      c.stroke(); c.restore();
    },
    "始点黒丸矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, r = Math.max(4, Math.min(w, h) * 0.14), hs = Math.max(9, Math.min(w, h) * 0.34);
      c.beginPath(); c.arc(x + 8 + r, cy, r, 0, Math.PI * 2); c.fillStyle = col; c.fill();
      c.beginPath(); c.moveTo(x + 8 + r * 2, cy); c.lineTo(x + w - 5 - hs * 0.75, cy); c.stroke();
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "始点白丸矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, r = Math.max(4.5, Math.min(w, h) * 0.15), hs = Math.max(9, Math.min(w, h) * 0.34);
      c.beginPath(); c.moveTo(x + 8 + r * 2, cy); c.lineTo(x + w - 5 - hs * 0.75, cy); c.stroke();
      c.beginPath(); c.arc(x + 8 + r, cy, r, 0, Math.PI * 2);
      c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "始点四角矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, s = Math.max(8, Math.min(w, h) * 0.28), hs = Math.max(9, Math.min(w, h) * 0.34);
      c.fillStyle = col; c.fillRect(x + 6, cy - s / 2, s, s);
      c.beginPath(); c.moveTo(x + 6 + s, cy); c.lineTo(x + w - 5 - hs * 0.75, cy); c.stroke();
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "破線予定動線": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(9, Math.min(w, h) * 0.34);
      c.save(); c.setLineDash([6, 4]);
      c.beginPath(); c.moveTo(x + 6, cy); c.lineTo(x + w - 6 - hs * 0.75, cy); c.stroke();
      c.restore();
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "一点鎖線移動": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(9, Math.min(w, h) * 0.34);
      c.save(); c.setLineDash([10, 3.5, 2, 3.5]);
      c.beginPath(); c.moveTo(x + 6, cy); c.lineTo(x + w - 6 - hs * 0.75, cy); c.stroke();
      c.restore();
      drawHead(c, "open_tri", x + w - 4, cy, 0, hs, col, sw);
    },
    "波線振動矢印": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(9, Math.min(w, h) * 0.34);
      const xStart = x + 6, xEnd = x + w - 6 - hs * 0.75, span = Math.max(12, xEnd - xStart), amp = Math.max(4.5, h * 0.22);
      c.beginPath();
      for (let i = 0; i <= 28; i++) {
        const t = i / 28, px = xStart + span * t, py = cy + Math.sin(t * Math.PI * 5) * amp;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.lineTo(xEnd, cy); c.stroke();
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "ジグザグ衝撃": (c, x, y, w, h, col, sw) => {
      const cy = y + h / 2, hs = Math.max(9.5, Math.min(w, h) * 0.35);
      const xStart = x + 6, xEnd = x + w - 6 - hs * 0.75, amp = Math.max(6, h * 0.28);
      const pts = [[0, 0], [0.16, -1], [0.32, 1], [0.48, -1], [0.64, 1], [0.80, -0.7], [0.92, 0], [1, 0]];
      c.beginPath();
      pts.forEach(([u, v], idx) => {
        const px = xStart + (xEnd - xStart) * u, py = cy + amp * v;
        if (idx === 0) c.moveTo(px, py); else c.lineTo(px, py);
      });
      c.stroke();
      drawHead(c, "filled", x + w - 4, cy, 0, hs, col, sw);
    },
    "上向き揚重矢印": (c, x, y, w, h, col, sw) => {
      const cx = x + w / 2, hs = Math.max(10, Math.min(w, h) * 0.26);
      c.beginPath();
      c.moveTo(cx - w * 0.24, y + h - 6); c.lineTo(cx + w * 0.24, y + h - 6);
      c.moveTo(cx, y + h - 6); c.lineTo(cx, y + 6 + hs * 0.75);
      c.stroke();
      drawHead(c, "filled", cx, y + 5, -Math.PI / 2, hs, col, sw);
    },
    "下向き落下矢印": (c, x, y, w, h, col, sw) => {
      const cx = x + w / 2, hs = Math.max(10, Math.min(w, h) * 0.26);
      c.beginPath();
      c.moveTo(cx, y + 6); c.lineTo(cx, y + h - 6 - hs * 0.75);
      c.moveTo(cx - w * 0.20, y + 10); c.lineTo(cx - w * 0.20, y + h * 0.44);
      c.moveTo(cx + w * 0.20, y + 14); c.lineTo(cx + w * 0.20, y + h * 0.48);
      c.stroke();
      drawHead(c, "filled", cx, y + h - 5, Math.PI / 2, hs, col, sw);
    },
    "右斜め上矢印": (c, x, y, w, h, col, sw) => {
      const x1 = x + 8, y1 = y + h - 8, x2 = x + w - 8, y2 = y + 8;
      const ang = Math.atan2(y2 - y1, x2 - x1), hs = Math.max(10, Math.min(w, h) * 0.26);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(ang) * hs * 0.75, y2 - Math.sin(ang) * hs * 0.75); c.stroke();
      drawHead(c, "filled", x2, y2, ang, hs, col, sw);
    },
    "右斜め下矢印": (c, x, y, w, h, col, sw) => {
      const x1 = x + 8, y1 = y + 8, x2 = x + w - 8, y2 = y + h - 8;
      const ang = Math.atan2(y2 - y1, x2 - x1), hs = Math.max(10, Math.min(w, h) * 0.26);
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(ang) * hs * 0.75, y2 - Math.sin(ang) * hs * 0.75); c.stroke();
      drawHead(c, "filled", x2, y2, ang, hs, col, sw);
    },
    "右カーブ旋回": (c, x, y, w, h, col, sw) => {
      const hs = Math.max(10, Math.min(w, h) * 0.25), sx = x + w * 0.24, sy = y + h - 7, r = Math.min(w, h) * 0.36;
      const ty = y + h * 0.28, ex = x + w - 7 - hs * 0.75;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, ty + r); c.quadraticCurveTo(sx, ty, sx + r, ty); c.lineTo(ex, ty); c.stroke();
      drawHead(c, "filled", x + w - 6, ty, 0, hs, col, sw);
    },
    "左カーブ旋回": (c, x, y, w, h, col, sw) => {
      const hs = Math.max(10, Math.min(w, h) * 0.25), sx = x + w * 0.76, sy = y + h - 7, r = Math.min(w, h) * 0.36;
      const ty = y + h * 0.28, ex = x + 7 + hs * 0.75;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx, ty + r); c.quadraticCurveTo(sx, ty, sx - r, ty); c.lineTo(ex, ty); c.stroke();
      drawHead(c, "filled", x + 6, ty, Math.PI, hs, col, sw);
    },
    "円弧回転矢印": (c, x, y, w, h, col, sw) => {
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) * 0.34, hs = Math.max(9.5, Math.min(w, h) * 0.24);
      const startAng = Math.PI * 0.75, endAng = Math.PI * 2.22;
      c.beginPath(); c.arc(cx, cy, r, startAng, endAng); c.stroke();
      drawDot(c, cx, cy, 2.2, col);
      drawHead(c, "filled", cx + Math.cos(endAng) * r, cy + Math.sin(endAng) * r, endAng + Math.PI / 2, hs, col, sw);
    },
    "往復反復矢印": (c, x, y, w, h, col, sw) => {
      const yTop = y + h * 0.34, yBot = y + h * 0.68, hs = Math.max(8, Math.min(w, h) * 0.26);
      c.beginPath();
      c.moveTo(x + 7, yTop); c.lineTo(x + w - 7 - hs * 0.75, yTop);
      c.moveTo(x + w - 7, yBot); c.lineTo(x + 7 + hs * 0.75, yBot);
      c.stroke();
      drawHead(c, "filled", x + w - 6, yTop, 0, hs, col, sw);
      drawHead(c, "filled", x + 6, yBot, Math.PI, hs, col, sw);
    },
    "Uターン折返し": (c, x, y, w, h, col, sw) => {
      const yTop = y + h * 0.28, yBot = y + h * 0.74, r = (yBot - yTop) / 2;
      const xRight = x + w - 8 - r, hs = Math.max(9, Math.min(w, h) * 0.24);
      c.beginPath();
      c.moveTo(x + 8, yTop); c.lineTo(xRight, yTop);
      c.arc(xRight, yTop + r, r, -Math.PI / 2, Math.PI / 2);
      c.lineTo(x + 8 + hs * 0.75, yBot);
      c.stroke();
      drawHead(c, "filled", x + 7, yBot, Math.PI, hs, col, sw);
    }
  };

  // ==========================================================================
  // 03. 区画・配管・ライン部材（全15種）
  // ==========================================================================
  const LINE_PART_RENDERERS = {
    "仮囲いパネル": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, top = y + 4, bot = y + bh;
      c.beginPath(); c.moveTo(x + 3, bot); c.lineTo(x + w - 3, bot); c.stroke();
      const panels = 3, pw = (w - 12) / panels;
      for (let i = 0; i < panels; i++) {
        const px = x + 6 + i * pw;
        c.strokeRect(px, top, pw, bot - top);
        c.save(); c.lineWidth = Math.max(1, sw * 0.55);
        c.beginPath();
        c.moveTo(px + pw * 0.33, top + 2); c.lineTo(px + pw * 0.33, bot - 2);
        c.moveTo(px + pw * 0.66, top + 2); c.lineTo(px + pw * 0.66, bot - 2);
        c.stroke(); c.restore();
      }
      drawBottomCaption(c, "仮囲い", x + w / 2, y + h - 2, col);
    },
    "単管バリケード": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, top = y + 6, bot = y + bh, lx = x + 13, rx = x + w - 13;
      c.beginPath();
      c.moveTo(lx - 7, bot); c.lineTo(lx, top); c.lineTo(lx + 7, bot);
      c.moveTo(rx - 7, bot); c.lineTo(rx, top); c.lineTo(rx + 7, bot);
      c.rect(lx - 3, top + 3, rx - lx + 6, 6);
      c.moveTo(lx - 4, top + (bot - top) * 0.58); c.lineTo(rx + 4, top + (bot - top) * 0.58);
      c.stroke();
      c.save(); c.beginPath(); c.rect(lx - 3, top + 3, rx - lx + 6, 6); c.clip();
      for (let sx = lx - 6; sx < rx + 8; sx += 8) {
        c.beginPath(); c.moveTo(sx, top + 9); c.lineTo(sx + 5, top + 3); c.stroke();
      }
      c.restore();
      drawBottomCaption(c, "単管バリケード", x + w / 2, y + h - 2, col);
    },
    "コーンバー連結": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, bot = y + bh, top = y + 6, lx = x + 14, rx = x + w - 14;
      [lx, rx].forEach((cx) => {
        c.beginPath(); c.moveTo(cx, top); c.lineTo(cx + 8, bot - 2); c.lineTo(cx - 8, bot - 2); c.closePath(); c.stroke();
        c.beginPath(); c.moveTo(cx - 10, bot - 1); c.lineTo(cx + 10, bot - 1); c.stroke();
      });
      const barY = top + 5;
      c.fillStyle = "#ffffff"; c.fillRect(lx, barY, rx - lx, 5.5); c.strokeRect(lx, barY, rx - lx, 5.5);
      for (let sx = lx + 4; sx < rx - 3; sx += 9) { c.fillStyle = col; c.fillRect(sx, barY, 4.5, 5.5); }
      drawBottomCaption(c, "コーンバー", x + w / 2, y + h - 2, col);
    },
    "親綱ライフライン": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, bot = y + bh, top = y + 5, lx = x + 10, rx = x + w - 10;
      c.beginPath();
      c.moveTo(lx, top); c.lineTo(lx, bot); c.moveTo(lx - 5, bot); c.lineTo(lx + 5, bot);
      c.moveTo(rx, top); c.lineTo(rx, bot); c.moveTo(rx - 5, bot); c.lineTo(rx + 5, bot);
      c.moveTo(lx, top + 4); c.quadraticCurveTo(x + w / 2, top + 13, rx, top + 4);
      c.stroke();
      c.beginPath(); c.arc(x + w / 2, top + 12, 3.5, 0, Math.PI * 2); c.stroke();
      drawBottomCaption(c, "親綱", x + w / 2, y + h - 2, col);
    },
    "安全ネット帯": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, rx0 = x + 6, ry0 = y + 5, rw = w - 12, rh = bh - 7;
      c.strokeRect(rx0, ry0, rw, rh);
      c.save(); c.beginPath(); c.rect(rx0, ry0, rw, rh); c.clip();
      c.lineWidth = Math.max(1, sw * 0.55);
      for (let d = -rh; d < rw + rh; d += 9) {
        c.beginPath();
        c.moveTo(rx0 + d, ry0); c.lineTo(rx0 + d + rh, ry0 + rh);
        c.moveTo(rx0 + d + rh, ry0); c.lineTo(rx0 + d, ry0 + rh);
        c.stroke();
      }
      c.restore();
      drawBottomCaption(c, "安全ネット", x + w / 2, y + h - 2, col);
    },
    "立入禁止テープ": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, bandH = Math.max(10, bh * 0.42), ry0 = y + (bh - bandH) / 2;
      c.strokeRect(x + 5, ry0, w - 10, bandH);
      c.save(); c.beginPath(); c.rect(x + 5, ry0, w - 10, bandH); c.clip();
      for (let sx = x - 6; sx < x + w + 8; sx += 11) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(sx, ry0 + bandH); c.lineTo(sx + 5.5, ry0 + bandH);
        c.lineTo(sx + 10.5, ry0); c.lineTo(sx + 5, ry0);
        c.closePath(); c.fill();
      }
      c.restore();
      drawBottomCaption(c, "立入禁止帯", x + w / 2, y + h - 2, col);
    },
    "給水管ライン": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, cx = x + w / 2, r = 8.5;
      c.beginPath(); c.moveTo(x + 5, cy); c.lineTo(cx - r, cy); c.moveTo(cx + r, cy); c.lineTo(x + w - 5, cy); c.stroke();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.font = "bold 10px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = col; c.fillText("W", cx, cy + 0.5);
      drawBottomCaption(c, "給水管(W)", cx, y + h - 2, col);
    },
    "排水管ライン": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, cx = x + w / 2, r = 8.5;
      c.save(); c.setLineDash([6, 3.5]);
      c.beginPath(); c.moveTo(x + 5, cy); c.lineTo(cx - r, cy); c.moveTo(cx + r, cy); c.lineTo(x + w - 5, cy); c.stroke();
      c.restore();
      c.strokeRect(cx - r, cy - r * 0.85, r * 2, r * 1.7);
      c.font = "bold 10px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = col; c.fillText("D", cx, cy + 0.5);
      drawBottomCaption(c, "排水管(D)", cx, y + h - 2, col);
    },
    "ガス管ライン": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, cx = x + w / 2, r = 10;
      c.beginPath(); c.moveTo(x + 5, cy); c.lineTo(cx - r, cy); c.moveTo(cx + r, cy); c.lineTo(x + w - 5, cy); c.stroke();
      c.beginPath(); c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy); c.closePath();
      c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.font = "bold 9.5px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = col; c.fillText("G", cx, cy + 0.5);
      drawBottomCaption(c, "ガス管(G)", cx, y + h - 2, col);
    },
    "電気配線ライン": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, cx = x + w / 2;
      c.beginPath(); c.moveTo(x + 5, cy); c.lineTo(x + w - 5, cy); c.stroke();
      c.beginPath();
      [-14, -9, -4].forEach((dx) => { c.moveTo(cx + dx - 3, cy + 6); c.lineTo(cx + dx + 3, cy - 6); });
      c.moveTo(cx + 12, cy - 8); c.lineTo(cx + 7, cy); c.lineTo(cx + 13, cy); c.lineTo(cx + 8, cy + 8);
      c.stroke();
      drawBottomCaption(c, "電気配線", cx, y + h - 2, col);
    },
    "隅肉溶接ビード": (c, x, y, w, h, col, sw) => {
      const bh = h - 12, baseY = y + bh - 4;
      c.beginPath(); c.moveTo(x + 5, baseY); c.lineTo(x + w - 5, baseY); c.stroke();
      for (let px = x + 8; px + 11 <= x + w - 6; px += 11) {
        c.beginPath(); c.moveTo(px, baseY); c.lineTo(px, baseY - 9); c.lineTo(px + 9.3, baseY); c.closePath();
        c.fillStyle = col; c.fill();
      }
      drawBottomCaption(c, "隅肉溶接", x + w / 2, y + h - 2, col);
    },
    "地盤GLライン": (c, x, y, w, h, col, sw) => {
      const glY = y + (h - 12) * 0.42;
      c.save(); c.lineWidth = sw * 1.25;
      c.beginPath(); c.moveTo(x + 4, glY); c.lineTo(x + w - 4, glY); c.stroke();
      c.restore();
      c.font = "bold 9px sans-serif"; c.fillStyle = col; c.textAlign = "left"; c.fillText("GL", x + 5, glY - 3);
      c.save(); c.lineWidth = Math.max(1.1, sw * 0.6);
      for (let gx = x + 10; gx < x + w - 12; gx += 18) {
        for (let k = 0; k < 3; k++) {
          c.beginPath(); c.moveTo(gx + k * 3.5, glY); c.lineTo(gx + k * 3.5 - 6, glY + 8); c.stroke();
        }
      }
      c.restore();
      drawBottomCaption(c, "地盤(GL)", x + w / 2, y + h - 2, col);
    },
    "破断省略ライン": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, cx = x + w / 2;
      c.beginPath();
      c.moveTo(x + 5, cy); c.lineTo(cx - 9, cy); c.lineTo(cx - 4.5, cy - 10);
      c.lineTo(cx + 4.5, cy + 10); c.lineTo(cx + 9, cy); c.lineTo(x + w - 5, cy);
      c.stroke();
      drawBottomCaption(c, "破断線", cx, y + h - 2, col);
    },
    "通り芯センター": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, r = 9;
      c.beginPath(); c.arc(x + 6 + r, cy, r, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.font = "bold 8.5px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = col; c.fillText("X1", x + 6 + r, cy + 0.5);
      c.save(); c.setLineDash([10, 3, 2, 3]);
      c.beginPath(); c.moveTo(x + 6 + r * 2, cy); c.lineTo(x + w - 5, cy); c.stroke();
      c.restore();
      drawBottomCaption(c, "通り芯", x + w / 2, y + h - 2, col);
    },
    "敷地境界線": (c, x, y, w, h, col, sw) => {
      const cy = y + (h - 10) / 2, cx = x + w / 2;
      c.save(); c.setLineDash([10, 2.5, 2, 2.5, 2, 2.5]);
      c.beginPath(); c.moveTo(x + 5, cy); c.lineTo(x + w - 5, cy); c.stroke();
      c.restore();
      const s = 11;
      c.fillStyle = "#ffffff"; c.fillRect(cx - s / 2, cy - s / 2, s, s); c.strokeRect(cx - s / 2, cy - s / 2, s, s);
      c.beginPath();
      c.moveTo(cx - 3.5, cy - 3.5); c.lineTo(cx + 3.5, cy + 3.5);
      c.moveTo(cx + 3.5, cy - 3.5); c.lineTo(cx - 3.5, cy + 3.5);
      c.stroke();
      drawBottomCaption(c, "敷地境界", cx, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 04. 安全標識・注意マーク（全15種）
  // ==========================================================================
  const SIGN_MARK_RENDERERS = {
    "立入禁止標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.42;
      drawProhibitRing(c, cx, cy, r, sw);
      drawDot(c, cx, cy - r * 0.45, r * 0.16, col);
      c.beginPath();
      c.moveTo(cx, cy - r * 0.25); c.lineTo(cx, cy + r * 0.22);
      c.moveTo(cx - r * 0.32, cy - r * 0.08); c.lineTo(cx + r * 0.32, cy - r * 0.08);
      c.moveTo(cx, cy + r * 0.22); c.lineTo(cx - r * 0.22, cy + r * 0.62);
      c.moveTo(cx, cy + r * 0.22); c.lineTo(cx + r * 0.22, cy + r * 0.62);
      c.stroke();
      drawProhibitSlash(c, cx, cy, r, sw);
      drawBottomCaption(c, "立入禁止", cx, y + h - 2, col);
    },
    "火気厳禁標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.42;
      drawProhibitRing(c, cx, cy, r, sw);
      c.beginPath();
      c.moveTo(cx, cy - r * 0.58);
      c.quadraticCurveTo(cx + r * 0.46, cy - r * 0.10, cx + r * 0.30, cy + r * 0.36);
      c.quadraticCurveTo(cx + r * 0.12, cy + r * 0.56, cx, cy + r * 0.56);
      c.quadraticCurveTo(cx - r * 0.36, cy + r * 0.54, cx - r * 0.34, cy + r * 0.14);
      c.quadraticCurveTo(cx - r * 0.32, cy - r * 0.16, cx - r * 0.12, cy - r * 0.28);
      c.quadraticCurveTo(cx - r * 0.06, cy - r * 0.05, cx + r * 0.04, cy - r * 0.12);
      c.closePath(); c.stroke();
      drawProhibitSlash(c, cx, cy, r, sw);
      drawBottomCaption(c, "火気厳禁", cx, y + h - 2, col);
    },
    "感電注意標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      drawWarnTriangle(c, cx, y, w, bh, sw);
      c.beginPath();
      c.moveTo(cx + 2, y + bh * 0.28); c.lineTo(cx - 5, y + bh * 0.58);
      c.lineTo(cx + 1, y + bh * 0.58); c.lineTo(cx - 3, y + bh * 0.86);
      c.lineTo(cx + 6, y + bh * 0.52); c.lineTo(cx, y + bh * 0.52);
      c.closePath(); c.fill();
      drawBottomCaption(c, "感電注意", cx, y + h - 2, col);
    },
    "墜落注意標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      drawWarnTriangle(c, cx, y, w, bh, sw);
      c.beginPath(); c.moveTo(cx - w * 0.24, y + bh * 0.66); c.lineTo(cx - 2, y + bh * 0.66); c.lineTo(cx - 2, y + bh * 0.88); c.stroke();
      drawDot(c, cx + 6, y + bh * 0.44, 2.5, col);
      c.beginPath();
      c.moveTo(cx + 5, y + bh * 0.50); c.lineTo(cx + 1, y + bh * 0.68);
      c.moveTo(cx + 4, y + bh * 0.55); c.lineTo(cx + 11, y + bh * 0.50);
      c.moveTo(cx + 1, y + bh * 0.68); c.lineTo(cx + 7, y + bh * 0.83);
      c.stroke();
      drawBottomCaption(c, "墜落注意", cx, y + h - 2, col);
    },
    "頭上注意標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      drawWarnTriangle(c, cx, y, w, bh, sw);
      c.fillRect(cx - 4, y + bh * 0.32, 8, 6);
      c.beginPath();
      c.moveTo(cx, y + bh * 0.42); c.lineTo(cx, y + bh * 0.62);
      c.moveTo(cx - 3.5, y + bh * 0.56); c.lineTo(cx, y + bh * 0.63); c.lineTo(cx + 3.5, y + bh * 0.56);
      c.stroke();
      c.beginPath(); c.arc(cx, y + bh * 0.83, 6.5, Math.PI, 0); c.closePath(); c.stroke();
      drawBottomCaption(c, "頭上注意", cx, y + h - 2, col);
    },
    "足元注意標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      drawWarnTriangle(c, cx, y, w, bh, sw);
      c.beginPath(); c.moveTo(cx - w * 0.25, y + bh * 0.84); c.lineTo(cx + w * 0.25, y + bh * 0.84); c.stroke();
      c.fillRect(cx - 3, y + bh * 0.75, 6, 5);
      drawDot(c, cx + 5, y + bh * 0.44, 2.5, col);
      c.beginPath();
      c.moveTo(cx + 4, y + bh * 0.49); c.lineTo(cx - 2, y + bh * 0.66);
      c.moveTo(cx - 2, y + bh * 0.66); c.lineTo(cx - 7, y + bh * 0.82);
      c.moveTo(cx - 2, y + bh * 0.66); c.lineTo(cx + 6, y + bh * 0.78);
      c.stroke();
      drawBottomCaption(c, "足元注意", cx, y + h - 2, col);
    },
    "開口部注意": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      drawWarnTriangle(c, cx, y, w, bh, sw);
      const fy = y + bh * 0.72;
      c.beginPath();
      c.moveTo(cx - w * 0.24, fy); c.lineTo(cx - 6, fy); c.lineTo(cx - 6, fy + 8);
      c.moveTo(cx + w * 0.24, fy); c.lineTo(cx + 6, fy); c.lineTo(cx + 6, fy + 8);
      c.moveTo(cx, y + bh * 0.38); c.lineTo(cx, fy + 4);
      c.moveTo(cx - 3.5, fy - 1); c.lineTo(cx, fy + 5); c.lineTo(cx + 3.5, fy - 1);
      c.stroke();
      drawBottomCaption(c, "開口部注意", cx, y + h - 2, col);
    },
    "重機接触注意": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      drawWarnTriangle(c, cx, y, w, bh, sw);
      c.strokeRect(cx - 12, y + bh * 0.70, 9, 7);
      c.beginPath(); c.moveTo(cx - 4, y + bh * 0.70); c.lineTo(cx + 2, y + bh * 0.48); c.lineTo(cx + 6, y + bh * 0.62); c.stroke();
      drawDot(c, cx + 10, y + bh * 0.56, 2.2, col);
      c.beginPath(); c.moveTo(cx + 10, y + bh * 0.60); c.lineTo(cx + 10, y + bh * 0.80); c.stroke();
      drawBottomCaption(c, "重機接触", cx, y + h - 2, col);
    },
    "クレーン下禁止": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.42;
      drawProhibitRing(c, cx, cy, r, sw);
      c.beginPath();
      c.moveTo(cx, cy - r * 0.82); c.lineTo(cx, cy - r * 0.42);
      c.moveTo(cx, cy - r * 0.42); c.lineTo(cx - 6, cy - r * 0.16);
      c.moveTo(cx, cy - r * 0.42); c.lineTo(cx + 6, cy - r * 0.16);
      c.stroke();
      c.strokeRect(cx - 7, cy - r * 0.16, 14, 7);
      drawDot(c, cx, cy + r * 0.34, 2.4, col);
      c.beginPath(); c.moveTo(cx, cy + r * 0.42); c.lineTo(cx, cy + r * 0.76); c.stroke();
      drawProhibitSlash(c, cx, cy, r, sw);
      drawBottomCaption(c, "吊荷下禁止", cx, y + h - 2, col);
    },
    "ヘルメット着用": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.42;
      drawMandatoryRing(c, cx, cy, r, sw);
      const hy = cy + 2, hr = r * 0.48;
      c.beginPath(); c.arc(cx - 1, hy, hr, Math.PI, 0); c.lineTo(cx + hr + 4, hy + 2); c.lineTo(cx - hr - 2, hy + 2); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(cx - hr * 0.55, hy + 2); c.lineTo(cx, hy + hr * 0.65); c.lineTo(cx + hr * 0.45, hy + 2); c.stroke();
      drawBottomCaption(c, "保護帽着用", cx, y + h - 2, col);
    },
    "安全帯使用": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.42;
      drawMandatoryRing(c, cx, cy, r, sw);
      c.strokeRect(cx - 9, cy - 2, 10, 5);
      c.beginPath();
      c.moveTo(cx - 7, cy - 9); c.lineTo(cx - 7, cy + 5);
      c.moveTo(cx - 1, cy - 9); c.lineTo(cx - 1, cy + 5);
      c.moveTo(cx + 1, cy + 1); c.quadraticCurveTo(cx + 6, cy + 9, cx + 8, cy - 3);
      c.stroke();
      c.beginPath(); c.arc(cx + 8, cy - 6, 3.2, -Math.PI * 0.8, Math.PI * 0.65); c.stroke();
      drawBottomCaption(c, "安全帯使用", cx, y + h - 2, col);
    },
    "保護メガネ着用": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.42;
      drawMandatoryRing(c, cx, cy, r, sw);
      const lw = r * 0.46, lh = r * 0.34;
      c.strokeRect(cx - lw - 2, cy - lh / 2, lw, lh);
      c.strokeRect(cx + 2, cy - lh / 2, lw, lh);
      c.beginPath();
      c.moveTo(cx - 2, cy); c.lineTo(cx + 2, cy);
      c.moveTo(cx - lw - 2, cy - 2); c.lineTo(cx - lw - 5, cy - 5);
      c.moveTo(cx + lw + 2, cy - 2); c.lineTo(cx + lw + 5, cy - 5);
      c.stroke();
      drawBottomCaption(c, "保護メガネ", cx, y + h - 2, col);
    },
    "消火器標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, pad = 7;
      c.strokeRect(x + pad, y + 3, w - pad * 2, bh - 5);
      const bx = cx - 4.5, by = y + bh * 0.36, bw = 9, bht = bh * 0.48;
      c.strokeRect(bx, by, bw, bht);
      c.beginPath();
      c.moveTo(cx, by); c.lineTo(cx, by - 5);
      c.moveTo(cx - 3, by - 5); c.lineTo(cx + 6, by - 7);
      c.moveTo(cx - 3, by - 3); c.quadraticCurveTo(bx - 5, by + 2, bx - 4, by + bht * 0.65);
      c.stroke();
      drawBottomCaption(c, "消火器", cx, y + h - 2, col);
    },
    "AED設置標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.50, pad = 6;
      c.strokeRect(x + pad, y + 3, w - pad * 2, bh - 5);
      const hr = Math.min(w, bh) * 0.25;
      c.beginPath();
      c.moveTo(cx, cy + hr * 0.95);
      c.bezierCurveTo(cx - hr * 1.4, cy + hr * 0.1, cx - hr * 1.2, cy - hr * 0.95, cx, cy - hr * 0.35);
      c.bezierCurveTo(cx + hr * 1.2, cy - hr * 0.95, cx + hr * 1.4, cy + hr * 0.1, cx, cy + hr * 0.95);
      c.stroke();
      c.beginPath();
      c.moveTo(cx + 1, cy - 4); c.lineTo(cx - 2.5, cy + 1); c.lineTo(cx + 1.5, cy + 1); c.lineTo(cx - 1, cy + 6);
      c.stroke();
      drawBottomCaption(c, "AED", cx, y + h - 2, col);
    },
    "救急箱標識": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.56, pad = 7;
      const kw = w - pad * 2, kh = bh * 0.62, ky = y + bh * 0.25;
      c.strokeRect(x + pad, ky, kw, kh);
      c.beginPath(); c.moveTo(cx - 5, ky); c.lineTo(cx - 5, ky - 4.5); c.lineTo(cx + 5, ky - 4.5); c.lineTo(cx + 5, ky); c.stroke();
      const arm = Math.min(kw, kh) * 0.26, th = Math.max(3.5, arm * 0.55);
      c.fillStyle = col;
      c.fillRect(cx - arm, cy - th / 2, arm * 2, th);
      c.fillRect(cx - th / 2, cy - arm, th, arm * 2);
      drawBottomCaption(c, "救急箱", cx, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 05. 仮設足場・安全設備（全15種）
  // ==========================================================================
  const TEMP_SAFETY_RENDERERS = {
    "枠組足場スパン": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, lx = x + 9, rx = x + w - 9, top = y + 5, bot = y + bh - 2;
      c.beginPath();
      c.moveTo(lx, top); c.lineTo(lx, bot); c.moveTo(lx - 4, bot); c.lineTo(lx + 4, bot);
      c.moveTo(rx, top); c.lineTo(rx, bot); c.moveTo(rx - 4, bot); c.lineTo(rx + 4, bot);
      c.moveTo(lx, top + 2); c.lineTo(rx, top + 2);
      c.moveTo(lx, (top + bot) / 2); c.lineTo(rx, (top + bot) / 2);
      c.rect(lx, bot - 6, rx - lx, 3.5);
      c.moveTo(lx, top + 4); c.lineTo(rx, bot - 6);
      c.moveTo(rx, top + 4); c.lineTo(lx, bot - 6);
      c.stroke();
      drawBottomCaption(c, "枠組足場", x + w / 2, y + h - 2, col);
    },
    "ローリングタワー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, lx = x + 13, rx = x + w - 13, top = y + 4, bot = y + bh - 7;
      const mid1 = top + (bot - top) * 0.28, mid2 = top + (bot - top) * 0.64;
      c.beginPath();
      c.rect(lx, top, rx - lx, bot - top);
      c.moveTo(lx, mid1); c.lineTo(rx, mid1);
      c.moveTo(lx, mid2); c.lineTo(rx, mid2);
      c.moveTo(lx, mid1); c.lineTo(rx, mid2); c.moveTo(rx, mid1); c.lineTo(lx, mid2);
      c.moveTo(lx, mid2); c.lineTo(rx, bot); c.moveTo(rx, mid2); c.lineTo(lx, bot);
      c.moveTo(lx, mid2 + 3); c.lineTo(lx - 6, bot + 2);
      c.moveTo(rx, mid2 + 3); c.lineTo(rx + 6, bot + 2);
      c.stroke();
      c.beginPath(); c.arc(lx, bot + 3.5, 3, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(rx, bot + 3.5, 3, 0, Math.PI * 2); c.stroke();
      drawBottomCaption(c, "ローリング", x + w / 2, y + h - 2, col);
    },
    "単管パイプ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh / 2, x1 = x + 11, y1 = cy + 8, x2 = x + w - 9, y2 = cy - 8;
      const ang = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(ang) * 4.5, ny = Math.cos(ang) * 4.5;
      c.beginPath();
      c.moveTo(x1 + nx, y1 + ny); c.lineTo(x2 + nx, y2 + ny);
      c.moveTo(x1 - nx, y1 - ny); c.lineTo(x2 - nx, y2 - ny);
      c.stroke();
      c.beginPath(); c.ellipse(x1, y1, 3, 5, ang, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      drawDot(c, x1, y1, 1.4, col);
      c.beginPath(); c.ellipse(x2, y2, 2.5, 4.8, ang, -Math.PI / 2, Math.PI / 2); c.stroke();
      drawBottomCaption(c, "単管φ48.6", x + w / 2, y + h - 2, col);
    },
    "直交クランプ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2 + 1, r = Math.min(w, bh) * 0.25;
      c.beginPath(); c.arc(cx - 2, cy + 1, r * 1.25, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx - 2, cy + 1, r * 0.78, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(cx + r * 0.7, cy - r * 0.9); c.lineTo(cx + r * 1.65, cy - r * 1.55);
      c.moveTo(cx + r * 1.05, cy - r * 0.35); c.lineTo(cx + r * 1.85, cy - r * 1.0);
      c.stroke();
      c.strokeRect(cx + r * 1.35, cy - r * 1.55, 5, 5);
      drawDot(c, cx - r * 1.2, cy + r * 0.5, 2.2, col);
      drawBottomCaption(c, "直交クランプ", cx, y + h - 2, col);
    },
    "ジャッキベース": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, bot = y + bh - 3, top = y + 4;
      c.strokeRect(cx - 14, bot - 3.5, 28, 3.5);
      c.strokeRect(cx - 3, top, 6, bot - top - 3.5);
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      for (let ty = top + 5; ty < bot - 6; ty += 4) {
        c.beginPath(); c.moveTo(cx - 3, ty); c.lineTo(cx + 3, ty); c.stroke();
      }
      c.restore();
      const ny = top + (bot - top) * 0.48;
      c.fillStyle = "#ffffff"; c.fillRect(cx - 6, ny - 2.5, 12, 5); c.strokeRect(cx - 6, ny - 2.5, 12, 5);
      c.beginPath();
      c.moveTo(cx - 6, ny); c.lineTo(cx - 13, ny - 2);
      c.moveTo(cx + 6, ny); c.lineTo(cx + 13, ny - 2);
      c.stroke();
      drawBottomCaption(c, "ジャッキ", cx, y + h - 2, col);
    },
    "壁つなぎ金具": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh / 2;
      c.strokeRect(x + 5, y + 5, 8, bh - 8);
      c.beginPath();
      c.moveTo(x + 5, y + 11); c.lineTo(x + 13, y + 5);
      c.moveTo(x + 5, y + 20); c.lineTo(x + 13, y + 14);
      c.moveTo(x + 5, y + 29); c.lineTo(x + 13, y + 23);
      c.moveTo(x + 13, cy); c.lineTo(x + 20, cy);
      c.stroke();
      c.strokeRect(x + 20, cy - 4, w - 37, 8);
      c.beginPath(); c.moveTo(x + w - 17, cy); c.lineTo(x + w - 12, cy); c.stroke();
      c.beginPath(); c.arc(x + w - 8.5, cy, 4, 0, Math.PI * 2); c.stroke();
      drawBottomCaption(c, "壁つなぎ", x + w / 2, y + h - 2, col);
    },
    "落下物防護棚": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, wallX = x + 11, top = y + 4, bot = y + bh - 2;
      const hingeY = y + bh * 0.56, tipX = x + w - 6, tipY = y + 9;
      c.beginPath();
      c.moveTo(wallX, top); c.lineTo(wallX, bot);
      c.moveTo(wallX - 4, top + 8); c.lineTo(wallX, top + 8);
      c.moveTo(wallX - 4, bot - 8); c.lineTo(wallX, bot - 8);
      c.moveTo(wallX, hingeY); c.lineTo(tipX, tipY);
      c.moveTo(wallX, hingeY + 4); c.lineTo(tipX + 1, tipY + 4);
      c.moveTo(wallX, bot - 4); c.lineTo((wallX + tipX) * 0.62, (hingeY + tipY) * 0.52 + 4);
      c.stroke();
      drawBottomCaption(c, "防護棚(朝顔)", x + w / 2, y + h - 2, col);
    },
    "敷鉄板養生": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 6, ry0 = y + 7, rw = w - 12, rh = bh - 12;
      c.strokeRect(rx0, ry0, rw, rh);
      [[rx0 + 4.5, ry0 + 4.5], [rx0 + rw - 4.5, ry0 + 4.5], [rx0 + 4.5, ry0 + rh - 4.5], [rx0 + rw - 4.5, ry0 + rh - 4.5]].forEach(([hx, hy]) => {
        c.beginPath(); c.arc(hx, hy, 1.8, 0, Math.PI * 2); c.stroke();
      });
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      for (let gx = rx0 + 11; gx < rx0 + rw - 9; gx += 9) {
        c.beginPath();
        c.moveTo(gx, ry0 + 7); c.lineTo(gx + 4, ry0 + 11);
        c.moveTo(gx + 4, ry0 + rh - 11); c.lineTo(gx, ry0 + rh - 7);
        c.stroke();
      }
      c.restore();
      drawBottomCaption(c, "敷鉄板", x + w / 2, y + h - 2, col);
    },
    "プラシキ養生": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 6, ry0 = y + 7, rw = w - 12, rh = bh - 12;
      c.strokeRect(rx0, ry0, rw, rh);
      c.strokeRect(rx0 + 3.5, ry0 + 3.5, rw - 7, rh - 7);
      c.save(); c.lineWidth = Math.max(0.9, sw * 0.5);
      for (let i = 1; i < 4; i++) {
        const px = rx0 + 3.5 + ((rw - 7) / 4) * i;
        c.beginPath(); c.moveTo(px, ry0 + 3.5); c.lineTo(px, ry0 + rh - 3.5); c.stroke();
      }
      for (let j = 1; j < 3; j++) {
        const py = ry0 + 3.5 + ((rh - 7) / 3) * j;
        c.beginPath(); c.moveTo(rx0 + 3.5, py); c.lineTo(rx0 + rw - 3.5, py); c.stroke();
      }
      c.restore();
      drawBottomCaption(c, "プラシキ", x + w / 2, y + h - 2, col);
    },
    "仮設分電盤": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, bx = x + 12, bw = w - 24, by = y + 8, bht = bh - 16;
      c.beginPath(); c.moveTo(bx - 3, by); c.lineTo(cx, y + 4); c.lineTo(bx + bw + 3, by); c.closePath(); c.stroke();
      c.strokeRect(bx, by, bw, bht);
      const my = by + bht / 2;
      c.beginPath();
      c.moveTo(bx + 3, by + bht); c.lineTo(bx + 1, y + bh - 2);
      c.moveTo(bx + bw - 3, by + bht); c.lineTo(bx + bw - 1, y + bh - 2);
      c.moveTo(cx + 2, my - 7); c.lineTo(cx - 3, my); c.lineTo(cx + 2, my); c.lineTo(cx - 2, my + 7);
      c.stroke();
      drawBottomCaption(c, "仮設分電盤", cx, y + h - 2, col);
    },
    "電工ドラム": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2 - 2, cy = y + bh / 2 + 2, r = Math.min(w, bh) * 0.30;
      c.beginPath();
      c.moveTo(cx - 6, cy - r); c.lineTo(cx - 6, y + 4); c.lineTo(cx + 6, y + 4); c.lineTo(cx + 6, cy - r);
      c.moveTo(cx - r * 0.6, cy + r * 0.8); c.lineTo(cx - r - 3, y + bh - 2);
      c.moveTo(cx + r * 0.6, cy + r * 0.8); c.lineTo(cx + r + 3, y + bh - 2);
      c.stroke();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.beginPath(); c.arc(cx, cy, r * 0.45, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(cx + r * 0.8, cy + r * 0.55); c.quadraticCurveTo(x + w - 9, cy + r, x + w - 6, cy + 2); c.stroke();
      c.fillRect(x + w - 8, cy - 2, 4, 4);
      drawBottomCaption(c, "電工ドラム", x + w / 2, y + h - 2, col);
    },
    "回転灯保安灯": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, baseY = y + bh - 5, domeR = Math.min(w, bh) * 0.22;
      c.strokeRect(cx - domeR - 3, baseY - 4, (domeR + 3) * 2, 4);
      c.beginPath();
      c.moveTo(cx - domeR, baseY - 4); c.lineTo(cx - domeR * 0.85, baseY - 4 - domeR * 1.1);
      c.arc(cx, baseY - 4 - domeR * 1.1, domeR * 0.85, Math.PI, 0);
      c.lineTo(cx + domeR, baseY - 4); c.closePath(); c.stroke();
      const ly = baseY - 4 - domeR * 1.1;
      [-Math.PI * 0.85, -Math.PI * 0.68, -Math.PI * 0.5, -Math.PI * 0.32, -Math.PI * 0.15].forEach((ang) => {
        c.beginPath();
        c.moveTo(cx + Math.cos(ang) * (domeR + 3), ly + Math.sin(ang) * (domeR + 3));
        c.lineTo(cx + Math.cos(ang) * (domeR + 8.5), ly + Math.sin(ang) * (domeR + 8.5));
        c.stroke();
      });
      drawBottomCaption(c, "回転灯", cx, y + h - 2, col);
    },
    "工事黒板": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 6, ry0 = y + 5, rw = w - 12, rh = bh - 9;
      c.strokeRect(rx0, ry0, rw, rh);
      c.strokeRect(rx0 + 2.5, ry0 + 2.5, rw - 5, rh - 5);
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      const xSplit = rx0 + rw * 0.34;
      c.beginPath();
      c.moveTo(rx0 + 3, ry0 + rh * 0.34); c.lineTo(rx0 + rw - 3, ry0 + rh * 0.34);
      c.moveTo(rx0 + 3, ry0 + rh * 0.62); c.lineTo(rx0 + rw - 3, ry0 + rh * 0.62);
      c.moveTo(xSplit, ry0 + 3); c.lineTo(xSplit, ry0 + rh - 3);
      c.stroke(); c.restore();
      drawBottomCaption(c, "工事黒板", x + w / 2, y + h - 2, col);
    },
    "朝礼指揮台": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 3, deckY = y + bh * 0.56, railY = y + 7;
      const dx1 = x + 19, dx2 = x + w - 7, stepMid = (deckY + bot) / 2;
      c.strokeRect(dx1, deckY, dx2 - dx1, bot - deckY);
      c.beginPath();
      c.moveTo(dx1 + 2, deckY); c.lineTo(dx1 + 2, railY); c.lineTo(dx2 - 2, railY); c.lineTo(dx2 - 2, deckY);
      c.moveTo(dx1 + 2, (railY + deckY) / 2); c.lineTo(dx2 - 2, (railY + deckY) / 2);
      c.rect(x + 12, stepMid, 7, bot - stepMid);
      c.rect(x + 6, stepMid + (bot - stepMid) / 2, 6, (bot - stepMid) / 2);
      c.stroke();
      drawBottomCaption(c, "朝礼指揮台", x + w / 2, y + h - 2, col);
    },
    "カラーコーン": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, top = y + 5, bot = y + bh - 3;
      const baseHalf = Math.min(w * 0.36, 17), coneHalf = baseHalf * 0.74;
      c.strokeRect(cx - baseHalf, bot - 3.5, baseHalf * 2, 3.5);
      c.beginPath();
      c.moveTo(cx - 2.2, top); c.lineTo(cx + 2.2, top);
      c.lineTo(cx + coneHalf, bot - 3.5); c.lineTo(cx - coneHalf, bot - 3.5);
      c.closePath(); c.stroke();
      const hSpan = bot - 3.5 - top;
      [0.36, 0.56].forEach((t) => {
        const py = top + hSpan * t, hw = 2.2 + (coneHalf - 2.2) * t;
        c.beginPath(); c.moveTo(cx - hw, py); c.lineTo(cx + hw, py); c.stroke();
      });
      drawBottomCaption(c, "カラーコーン", cx, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 06. 建築・RC躯体・配筋（全15種）
  // ==========================================================================
  const ARCH_RC_RENDERERS = {
    "RC柱断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, s = Math.min(w - 14, bh - 8), x0 = x + (w - s) / 2, y0 = y + (bh - s) / 2;
      c.strokeRect(x0, y0, s, s);
      const cov = Math.max(4.5, s * 0.16);
      c.save(); c.lineWidth = Math.max(1.1, sw * 0.65);
      c.strokeRect(x0 + cov, y0 + cov, s - cov * 2, s - cov * 2);
      const hx = x0 + s - cov, hy = y0 + cov;
      c.beginPath(); c.moveTo(hx, hy + 4); c.lineTo(hx - 6, hy + 6); c.moveTo(hx - 4, hy); c.lineTo(hx - 6, hy + 6); c.stroke();
      c.restore();
      const r = Math.max(1.9, s * 0.055);
      const xs = [x0 + cov + 1.5, x0 + s / 2, x0 + s - cov - 1.5], ys = [y0 + cov + 1.5, y0 + s / 2, y0 + s - cov - 1.5];
      xs.forEach((px, xi) => ys.forEach((py, yi) => { if (!(xi === 1 && yi === 1)) drawDot(c, px, py, r, col); }));
      drawBottomCaption(c, "RC柱断面", x + w / 2, y + h - 2, col);
    },
    "RC梁T型断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, sx1 = x + 5, sx2 = x + w - 5, sy1 = y + 4, sy2 = y + 12;
      const bx1 = cx - w * 0.21, bx2 = cx + w * 0.21, by2 = y + bh - 3;
      c.beginPath();
      c.moveTo(sx1, sy1); c.lineTo(sx2, sy1); c.lineTo(sx2, sy2); c.lineTo(bx2, sy2);
      c.lineTo(bx2, by2); c.lineTo(bx1, by2); c.lineTo(bx1, sy2); c.lineTo(sx1, sy2); c.closePath(); c.stroke();
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.strokeRect(bx1 + 3.5, sy1 + 3.5, (bx2 - bx1) - 7, (by2 - sy1) - 7);
      c.restore();
      [bx1 + 5.5, cx, bx2 - 5.5].forEach((px) => { drawDot(c, px, sy1 + 5.5, 1.8, col); drawDot(c, px, by2 - 5.5, 1.8, col); });
      drawBottomCaption(c, "RC梁(T型)", cx, y + h - 2, col);
    },
    "独立フーチング": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, bot = y + bh - 4, fw = w - 12, fh = bh * 0.34, fx = x + 6, fy = bot - fh;
      const cw = w * 0.28, cx0 = cx - cw / 2, cy0 = y + 4;
      c.beginPath();
      c.moveTo(cx0, cy0); c.lineTo(cx0, fy - 4); c.lineTo(fx, fy); c.lineTo(fx, bot);
      c.lineTo(fx + fw, bot); c.lineTo(fx + fw, fy); c.lineTo(cx0 + cw, fy - 4); c.lineTo(cx0 + cw, cy0);
      c.stroke();
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath();
      c.moveTo(fx + 4, bot - 3.5); c.lineTo(fx + fw - 4, bot - 3.5);
      c.moveTo(cx0 + 3.5, cy0 + 2); c.lineTo(cx0 + 3.5, bot - 3.5);
      c.moveTo(cx0 + cw - 3.5, cy0 + 2); c.lineTo(cx0 + cw - 3.5, bot - 3.5);
      c.stroke(); c.restore();
      drawBottomCaption(c, "独立基礎", cx, y + h - 2, col);
    },
    "布基礎断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, bot = y + bh - 3, stemW = 9, baseH = 8;
      const sx = cx - stemW / 2, top = y + 4, by = bot - baseH;
      c.beginPath();
      c.moveTo(sx, top); c.lineTo(sx + stemW, top); c.lineTo(sx + stemW, by); c.lineTo(x + w - 7, by);
      c.lineTo(x + w - 7, bot); c.lineTo(x + 7, bot); c.lineTo(x + 7, by); c.lineTo(sx, by); c.closePath(); c.stroke();
      const glY = top + (by - top) * 0.55;
      c.save(); c.setLineDash([4, 2.5]); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath(); c.moveTo(x + 4, glY); c.lineTo(sx, glY); c.moveTo(sx + stemW, glY); c.lineTo(x + w - 4, glY); c.stroke();
      c.restore();
      drawBottomCaption(c, "布基礎", cx, y + h - 2, col);
    },
    "べた基礎耐圧盤": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 3, top = y + 5, lx = x + 6, rx = x + w - 6, stemW = 8, slabH = 11;
      c.beginPath();
      c.moveTo(lx, top); c.lineTo(lx + stemW, top); c.lineTo(lx + stemW, bot - slabH - 4);
      c.lineTo(lx + stemW + 5, bot - slabH); c.lineTo(rx, bot - slabH); c.lineTo(rx, bot);
      c.lineTo(lx + 4, bot); c.lineTo(lx, bot - 4); c.closePath(); c.stroke();
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath();
      c.moveTo(lx + stemW + 4, bot - slabH + 3); c.lineTo(rx - 3, bot - slabH + 3);
      c.moveTo(lx + 5, bot - 3); c.lineTo(rx - 3, bot - 3);
      c.stroke(); c.restore();
      for (let px = lx + stemW + 7; px < rx - 4; px += 7) {
        drawDot(c, px, bot - slabH + 4.5, 1.3, col); drawDot(c, px, bot - 4.5, 1.3, col);
      }
      drawBottomCaption(c, "べた基礎", x + w / 2, y + h - 2, col);
    },
    "既製杭断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, rOut = Math.min(w, bh) * 0.40, rIn = rOut * 0.56;
      c.beginPath(); c.arc(cx, cy, rOut, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, rIn, 0, Math.PI * 2); c.stroke();
      const rBar = (rOut + rIn) / 2;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        drawDot(c, cx + Math.cos(a) * rBar, cy + Math.sin(a) * rBar, 1.6, col);
      }
      c.save(); c.lineWidth = Math.max(0.9, sw * 0.45); c.setLineDash([5, 2, 1.5, 2]);
      c.beginPath(); c.moveTo(cx - rOut - 3, cy); c.lineTo(cx + rOut + 3, cy); c.moveTo(cx, cy - rOut - 3); c.lineTo(cx, cy + rOut + 3); c.stroke();
      c.restore();
      drawBottomCaption(c, "既製杭断面", cx, y + h - 2, col);
    },
    "スラブ配筋": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh / 2, sh = Math.max(18, bh * 0.48), y1 = cy - sh / 2, y2 = cy + sh / 2;
      c.beginPath(); c.moveTo(x + 5, y1); c.lineTo(x + w - 5, y1); c.moveTo(x + 5, y2); c.lineTo(x + w - 5, y2); c.stroke();
      c.save(); c.lineWidth = Math.max(1.1, sw * 0.65);
      c.beginPath(); c.moveTo(x + 6, y1 + 4); c.lineTo(x + w - 6, y1 + 4); c.moveTo(x + 6, y2 - 4); c.lineTo(x + w - 6, y2 - 4); c.stroke();
      c.restore();
      for (let px = x + 10; px <= x + w - 10; px += 7.5) { drawDot(c, px, y1 + 6.2, 1.6, col); drawDot(c, px, y2 - 6.2, 1.6, col); }
      drawBottomCaption(c, "スラブ配筋", x + w / 2, y + h - 2, col);
    },
    "鉄筋D16断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.44, r = Math.min(w, bh) * 0.28;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      c.fillRect(cx - r - 2.5, cy - 2, 2.5, 4); c.fillRect(cx + r, cy - 2, 2.5, 4);
      c.fillRect(cx - 2, cy - r - 2, 4, 2); c.fillRect(cx - 2, cy + r, 4, 2);
      c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
      c.lineWidth = Math.max(1, sw * 0.55);
      for (let d = -r * 2; d <= r * 2; d += 5) { c.beginPath(); c.moveTo(cx + d - r, cy + r); c.lineTo(cx + d + r, cy - r); c.stroke(); }
      c.restore();
      c.font = "bold 8.5px sans-serif"; c.textAlign = "center"; c.fillStyle = col; c.fillText("D16", cx, y + bh - 1);
      drawBottomCaption(c, "異形鉄筋", cx, y + h - 2, col);
    },
    "鉄筋重ね継手": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh * 0.48, lapX1 = x + w * 0.26, lapX2 = x + w * 0.74;
      c.save(); c.lineWidth = sw * 1.25;
      c.beginPath();
      c.moveTo(x + 5, cy - 2.5); c.lineTo(lapX2, cy - 2.5); c.lineTo(lapX2, cy - 6);
      c.moveTo(lapX1, cy + 6); c.lineTo(lapX1, cy + 2.5); c.lineTo(x + w - 5, cy + 2.5);
      c.stroke(); c.restore();
      [lapX1 + 6, lapX2 - 6].forEach((bx) => { c.beginPath(); c.moveTo(bx - 2, cy - 6); c.lineTo(bx + 2, cy + 6); c.stroke(); });
      const dy = y + 9;
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath(); c.moveTo(lapX1, dy - 3); c.lineTo(lapX1, cy - 5); c.moveTo(lapX2, dy - 3); c.lineTo(lapX2, cy - 5); c.moveTo(lapX1, dy); c.lineTo(lapX2, dy); c.stroke();
      c.restore();
      drawBottomCaption(c, "重ね継手", x + w / 2, y + h - 2, col);
    },
    "ガス圧接継手": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, barH = 5.5, bulbR = 7.5;
      c.strokeRect(x + 5, cy - barH / 2, cx - bulbR - x - 4, barH);
      c.strokeRect(cx + bulbR - 1, cy - barH / 2, x + w - 5 - (cx + bulbR - 1), barH);
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      for (let px = x + 9; px < cx - bulbR - 2; px += 4.5) { c.beginPath(); c.moveTo(px, cy - barH / 2); c.lineTo(px + 1.5, cy + barH / 2); c.stroke(); }
      for (let px = cx + bulbR + 2; px < x + w - 7; px += 4.5) { c.beginPath(); c.moveTo(px, cy - barH / 2); c.lineTo(px + 1.5, cy + barH / 2); c.stroke(); }
      c.restore();
      c.beginPath(); c.ellipse(cx, cy, bulbR * 0.85, bulbR, 0, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.beginPath(); c.moveTo(cx, cy - bulbR); c.lineTo(cx, cy + bulbR); c.stroke();
      drawBottomCaption(c, "ガス圧接", cx, y + h - 2, col);
    },
    "馬スペーサー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, bot = y + bh - 5, top = y + bh * 0.36;
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath(); c.moveTo(x + 4, bot); c.lineTo(x + w - 4, bot); c.stroke();
      c.restore();
      c.beginPath();
      c.moveTo(x + 8, bot); c.lineTo(x + 13, bot); c.lineTo(x + 18, top); c.lineTo(x + w - 18, top);
      c.lineTo(x + w - 13, bot); c.lineTo(x + w - 8, bot); c.moveTo(cx, top); c.lineTo(cx, bot);
      c.stroke();
      drawDot(c, cx - 6, top - 2.5, 2.2, col); drawDot(c, cx + 6, top - 2.5, 2.2, col);
      drawBottomCaption(c, "馬スペーサ", cx, y + h - 2, col);
    },
    "L型擁壁断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 3, top = y + 4, lx = x + 9, wallT = 8, baseH = 7.5, rx = x + w - 7;
      c.beginPath();
      c.moveTo(lx, top); c.lineTo(lx + wallT, top); c.lineTo(lx + wallT + 2, bot - baseH);
      c.lineTo(rx, bot - baseH); c.lineTo(rx, bot); c.lineTo(lx - 3, bot);
      c.lineTo(lx - 3, bot - baseH); c.lineTo(lx, bot - baseH); c.closePath(); c.stroke();
      const soilY = top + 6;
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath(); c.moveTo(lx + wallT + 1, soilY); c.lineTo(rx, soilY); c.stroke();
      for (let sx = lx + wallT + 6; sx < rx - 2; sx += 7) { c.beginPath(); c.moveTo(sx, soilY); c.lineTo(sx - 4, soilY + 6); c.stroke(); }
      const wy = bot - baseH - 7;
      c.beginPath(); c.moveTo(lx - 1, wy + 1.5); c.lineTo(lx + wallT + 2, wy - 1); c.stroke();
      c.restore();
      drawBottomCaption(c, "L型擁壁", x + w / 2, y + h - 2, col);
    },
    "CBブロック壁": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 5, rw = w - 10, rh = Math.min(22, bh * 0.56), ry0 = y + (bh - rh) / 2;
      c.strokeRect(rx0, ry0, rw, rh);
      const pad = 3.5, gap = 3, coreW = (rw - pad * 2 - gap * 2) / 3, coreH = rh - pad * 2;
      for (let i = 0; i < 3; i++) c.strokeRect(rx0 + pad + i * (coreW + gap), ry0 + pad, coreW, coreH);
      drawDot(c, rx0 + pad + 2 * (coreW + gap) + coreW / 2, ry0 + rh / 2, 2.1, col);
      drawBottomCaption(c, "CBブロック", x + w / 2, y + h - 2, col);
    },
    "屋上パラペット": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 3, top = y + 6, wx = x + 11, wallT = 9, slabY = bot - 8;
      c.beginPath();
      c.moveTo(wx, bot); c.lineTo(wx, top + 3); c.lineTo(wx + wallT, top + 3);
      c.lineTo(wx + wallT, slabY); c.lineTo(x + w - 6, slabY); c.lineTo(x + w - 6, bot); c.stroke();
      c.beginPath(); c.moveTo(wx - 3, top + 6); c.lineTo(wx - 3, top); c.lineTo(wx + wallT + 3.5, top + 1.5); c.lineTo(wx + wallT + 3.5, top + 6.5); c.stroke();
      c.save(); c.setLineDash([3, 2]); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath(); c.moveTo(wx + wallT + 3, top + 8); c.lineTo(wx + wallT + 3, slabY - 3); c.lineTo(x + w - 7, slabY - 3); c.stroke();
      c.restore();
      drawBottomCaption(c, "パラペット", x + w / 2, y + h - 2, col);
    },
    "片開きドア軌跡": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, wallY = y + bh - 6, hx = x + 12, doorR = Math.min(w - 22, bh - 11);
      c.save(); c.lineWidth = sw * 1.25;
      c.beginPath(); c.moveTo(x + 4, wallY); c.lineTo(hx, wallY); c.moveTo(hx + doorR, wallY); c.lineTo(x + w - 4, wallY); c.stroke();
      c.restore();
      c.strokeRect(hx, wallY - doorR, 3.2, doorR);
      c.save(); c.setLineDash([3.5, 2.5]); c.lineWidth = Math.max(1, sw * 0.65);
      c.beginPath(); c.arc(hx, wallY, doorR, -Math.PI / 2, 0); c.stroke();
      c.restore();
      drawBottomCaption(c, "片開き戸", x + w / 2, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 07. 鉄骨・溶接・金物（全15種）
  // ==========================================================================
  const STEEL_WELD_RENDERERS = {
    "H形鋼断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, hw = Math.min(w - 16, 30), hh = bh - 8, x0 = cx - hw / 2, y0 = y + 4, tf = 4.5, tw = 4.5;
      c.beginPath();
      c.moveTo(x0, y0); c.lineTo(x0 + hw, y0); c.lineTo(x0 + hw, y0 + tf);
      c.lineTo(cx + tw / 2, y0 + tf); c.lineTo(cx + tw / 2, y0 + hh - tf);
      c.lineTo(x0 + hw, y0 + hh - tf); c.lineTo(x0 + hw, y0 + hh);
      c.lineTo(x0, y0 + hh); c.lineTo(x0, y0 + hh - tf);
      c.lineTo(cx - tw / 2, y0 + hh - tf); c.lineTo(cx - tw / 2, y0 + tf);
      c.lineTo(x0, y0 + tf); c.closePath(); c.stroke();
      drawBottomCaption(c, "H形鋼", cx, y + h - 2, col);
    },
    "C形チャンネル": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cw = Math.min(w - 20, 24), ch = bh - 8, x0 = cx - cw / 2, y0 = y + 4, t = 4.8;
      c.beginPath();
      c.moveTo(x0, y0); c.lineTo(x0 + cw, y0); c.lineTo(x0 + cw, y0 + t);
      c.lineTo(x0 + t, y0 + t); c.lineTo(x0 + t, y0 + ch - t);
      c.lineTo(x0 + cw, y0 + ch - t); c.lineTo(x0 + cw, y0 + ch);
      c.lineTo(x0, y0 + ch); c.closePath(); c.stroke();
      drawBottomCaption(c, "C形鋼(溝形)", cx, y + h - 2, col);
    },
    "L形アングル": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, s = Math.min(w - 18, bh - 8), x0 = cx - s / 2, y0 = y + 4, t = 5.2;
      c.beginPath();
      c.moveTo(x0, y0); c.lineTo(x0 + t, y0); c.lineTo(x0 + t, y0 + s - t);
      c.lineTo(x0 + s, y0 + s - t); c.lineTo(x0 + s, y0 + s); c.lineTo(x0, y0 + s); c.closePath(); c.stroke();
      drawBottomCaption(c, "L形アングル", cx, y + h - 2, col);
    },
    "角形鋼管コラム": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, s = Math.min(w - 16, bh - 8), t = 4.5;
      const drawRB = (bx, by, bs, r) => {
        c.beginPath(); c.moveTo(bx + r, by);
        c.arcTo(bx + bs, by, bx + bs, by + bs, r); c.arcTo(bx + bs, by + bs, bx, by + bs, r);
        c.arcTo(bx, by + bs, bx, by, r); c.arcTo(bx, by, bx + bs, by, r); c.closePath(); c.stroke();
      };
      drawRB(cx - s / 2, cy - s / 2, s, 6); drawRB(cx - s / 2 + t, cy - s / 2 + t, s - t * 2, 3.2);
      drawBottomCaption(c, "角形コラム", cx, y + h - 2, col);
    },
    "丸鋼管パイプ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, rOut = Math.min(w, bh) * 0.39, rIn = rOut * 0.72;
      c.beginPath(); c.arc(cx, cy, rOut, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, rIn, 0, Math.PI * 2); c.stroke();
      c.save(); c.beginPath(); c.arc(cx, cy, rOut, 0, Math.PI * 2); c.arc(cx, cy, rIn, 0, Math.PI * 2, true); c.clip();
      c.lineWidth = Math.max(1, sw * 0.5);
      for (let d = -rOut * 2; d <= rOut * 2; d += 6) { c.beginPath(); c.moveTo(cx + d - rOut, cy + rOut); c.lineTo(cx + d + rOut, cy - rOut); c.stroke(); }
      c.restore();
      drawBottomCaption(c, "丸鋼管", cx, y + h - 2, col);
    },
    "高力ボルト接合": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh / 2, cx = x + w / 2;
      c.strokeRect(x + 5, cy - 3, cx - x - 6.5, 6);
      c.strokeRect(cx + 1.5, cy - 3, x + w - 5 - (cx + 1.5), 6);
      c.strokeRect(x + 10, cy - 6.5, w - 20, 3.5);
      c.strokeRect(x + 10, cy + 3, w - 20, 3.5);
      [cx - 8, cx + 8].forEach((bx) => {
        c.fillStyle = "#ffffff";
        c.fillRect(bx - 3, cy - 10, 6, 3.5); c.strokeRect(bx - 3, cy - 10, 6, 3.5);
        c.fillRect(bx - 3, cy + 6.5, 6, 3.5); c.strokeRect(bx - 3, cy + 6.5, 6, 3.5);
        c.beginPath(); c.moveTo(bx, cy - 10); c.lineTo(bx, cy + 13); c.stroke();
      });
      drawBottomCaption(c, "高力ボルト", cx, y + h - 2, col);
    },
    "アンカーボルト": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, top = y + 4, bot = y + bh - 4, concY = y + bh * 0.42;
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath(); c.moveTo(x + 6, concY); c.lineTo(x + w - 6, concY); c.stroke();
      c.restore();
      c.fillStyle = "#ffffff"; c.fillRect(cx - 5.5, concY - 4, 11, 4); c.strokeRect(cx - 5.5, concY - 4, 11, 4);
      c.save(); c.lineWidth = sw * 1.15;
      c.beginPath(); c.moveTo(cx - 2, top); c.lineTo(cx - 2, bot - 6); c.arc(cx + 3.5, bot - 6, 5.5, Math.PI, 0, true); c.lineTo(cx + 9, bot - 11); c.stroke();
      c.restore();
      drawBottomCaption(c, "アンカーB", cx, y + h - 2, col);
    },
    "頭付きスタッド": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, baseY = y + bh - 7, shW = 5.5, topY = y + 9;
      c.strokeRect(x + 8, baseY, w - 16, 4.5);
      c.strokeRect(cx - shW / 2, topY + 4.5, shW, baseY - (topY + 4.5));
      c.fillStyle = "#ffffff"; c.fillRect(cx - 7.5, topY, 15, 4.5); c.strokeRect(cx - 7.5, topY, 15, 4.5);
      c.beginPath(); c.moveTo(cx - 5.5, baseY); c.quadraticCurveTo(cx, baseY - 4.5, cx + 5.5, baseY); c.fillStyle = col; c.fill();
      drawBottomCaption(c, "スタッド", cx, y + h - 2, col);
    },
    "デッキプレート": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, yTop = y + bh * 0.36, yBot = y + bh * 0.72, u = (w - 10) / 10;
      c.save(); c.setLineDash([3, 2.5]); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath(); c.moveTo(x + 5, y + 7); c.lineTo(x + w - 5, y + 7); c.stroke();
      c.restore();
      c.save(); c.lineWidth = sw * 1.15;
      c.beginPath();
      c.moveTo(x + 5, yBot); c.lineTo(x + 5 + u * 1.2, yBot); c.lineTo(x + 5 + u * 2.2, yTop);
      c.lineTo(x + 5 + u * 4.2, yTop); c.lineTo(x + 5 + u * 5.2, yBot); c.lineTo(x + 5 + u * 6.8, yBot);
      c.lineTo(x + 5 + u * 7.8, yTop); c.lineTo(x + 5 + u * 9.5, yTop); c.lineTo(x + w - 5, yTop + (yBot - yTop) * 0.5);
      c.stroke(); c.restore();
      drawBottomCaption(c, "デッキ板", x + w / 2, y + h - 2, col);
    },
    "貫通スリーブ丸": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, r = Math.min(w, bh) * 0.22, d = r * 1.75;
      c.strokeRect(x + 6, y + 4, w - 12, bh - 7);
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      c.save(); c.lineWidth = Math.max(1.1, sw * 0.65);
      c.beginPath(); c.moveTo(cx, cy - d); c.lineTo(cx + d, cy); c.lineTo(cx, cy + d); c.lineTo(cx - d, cy); c.closePath(); c.stroke();
      c.restore();
      drawBottomCaption(c, "丸スリーブ", cx, y + h - 2, col);
    },
    "角スリーブ開口": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, ow = w * 0.42, oh = bh * 0.40, ox = cx - ow / 2, oy = cy - oh / 2;
      c.strokeRect(x + 6, y + 4, w - 12, bh - 7);
      c.strokeRect(ox, oy, ow, oh);
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath();
      c.moveTo(ox, oy); c.lineTo(ox + ow, oy + oh); c.moveTo(ox + ow, oy); c.lineTo(ox, oy + oh);
      c.moveTo(ox - 5, oy + 4); c.lineTo(ox + 4, oy - 5); c.moveTo(ox + ow - 4, oy - 5); c.lineTo(ox + ow + 5, oy + 4);
      c.moveTo(ox - 5, oy + oh - 4); c.lineTo(ox + 4, oy + oh + 5); c.moveTo(ox + ow - 4, oy + oh + 5); c.lineTo(ox + ow + 5, oy + oh - 4);
      c.stroke(); c.restore();
      drawBottomCaption(c, "角スリーブ", cx, y + h - 2, col);
    },
    "ガセットプレート": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, colX = x + 10, top = y + 4, bot = y + bh - 3;
      c.strokeRect(colX - 4, top, 5, bot - top);
      c.beginPath();
      c.moveTo(colX + 1, bot - 2); c.lineTo(colX + 1, top + 9); c.lineTo(x + w - 14, top + 9);
      c.lineTo(x + w - 7, top + 20); c.lineTo(colX + 14, bot - 2); c.closePath(); c.stroke();
      c.beginPath(); c.moveTo(x + w - 5, top + 3); c.lineTo(colX + 14, top + 20); c.moveTo(x + w - 2, top + 10); c.lineTo(colX + 19, top + 26); c.stroke();
      [[colX + 11, top + 20], [colX + 15, top + 16], [colX + 19, top + 12], [colX + 15, top + 25], [colX + 19, top + 21], [colX + 23, top + 17]].forEach(([bx, by]) => drawDot(c, bx, by, 1.3, col));
      drawBottomCaption(c, "ガセットPL", x + w / 2, y + h - 2, col);
    },
    "ターンバックル": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2;
      c.save(); c.translate(cx, cy); c.rotate(-Math.PI / 7);
      c.strokeRect(-10, -4.5, 20, 9); c.strokeRect(-6.5, -2, 13, 4);
      c.beginPath(); c.moveTo(-19, 0); c.lineTo(-10, 0); c.moveTo(10, 0); c.lineTo(19, 0); c.stroke();
      c.beginPath(); c.arc(-22, 0, 3, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(22, 0, 3, 0, Math.PI * 2); c.stroke();
      c.restore();
      drawBottomCaption(c, "ターンバックル", cx, y + h - 2, col);
    },
    "ベースプレート": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, s = Math.min(w - 14, bh - 7), x0 = cx - s / 2, y0 = cy - s / 2, off = 5.5;
      c.strokeRect(x0, y0, s, s);
      [[x0 + off, y0 + off], [x0 + s - off, y0 + off], [x0 + off, y0 + s - off], [x0 + s - off, y0 + s - off]].forEach(([ax, ay]) => {
        c.beginPath(); c.arc(ax, ay, 2.3, 0, Math.PI * 2); c.stroke();
      });
      const hs = s * 0.42;
      c.beginPath();
      c.moveTo(cx - hs / 2, cy - hs / 2); c.lineTo(cx + hs / 2, cy - hs / 2);
      c.moveTo(cx - hs / 2, cy + hs / 2); c.lineTo(cx + hs / 2, cy + hs / 2);
      c.moveTo(cx, cy - hs / 2); c.lineTo(cx, cy + hs / 2);
      c.stroke();
      drawBottomCaption(c, "ベースPL", cx, y + h - 2, col);
    },
    "溶接記号隅肉": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, refY = y + bh * 0.44, tipX = x + 7, tipY = y + bh - 4, kneeX = x + 18;
      c.beginPath(); c.moveTo(tipX, tipY); c.lineTo(kneeX, refY); c.lineTo(x + w - 5, refY); c.stroke();
      drawHead(c, "filled", tipX, tipY, Math.atan2(tipY - refY, tipX - kneeX), 7.5, col, sw);
      const symX = kneeX + 12, triS = 9.5;
      c.beginPath(); c.moveTo(symX, refY); c.lineTo(symX, refY + triS); c.lineTo(symX + triS, refY); c.closePath(); c.stroke();
      c.font = "bold 9px sans-serif"; c.textAlign = "right"; c.fillStyle = col; c.fillText("6", symX - 2.5, refY + triS - 0.5);
      drawBottomCaption(c, "溶接記号", x + w / 2, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 08. 重機・クレーン・工事車両（全15種・完全個別図形）
  // ==========================================================================
  const HEAVY_MACHINE_RENDERERS = {
    "クローラクレーン": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // クローラ足回り＋旋回キャブ＋トラスラチスブーム＋吊フック
      drawTrack(c, x + 5, bot - 7, w * 0.46, 6.5, col);
      c.strokeRect(x + 7, bot - 16, w * 0.36, 9);
      const bx0 = x + w * 0.36, by0 = bot - 15, tx = x + w - 7, ty = y + 4;
      c.beginPath();
      c.moveTo(bx0 - 2, by0); c.lineTo(tx, ty);
      c.moveTo(bx0 + 3, by0 + 2); c.lineTo(tx + 2, ty + 3);
      // ラチス斜材＋バックステー＋吊ワイヤ
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      for (let i = 1; i <= 4; i++) {
        const t1 = (i - 1) / 4, t2 = i / 4;
        c.moveTo(bx0 - 2 + (tx - bx0 + 2) * t1, by0 + (ty - by0) * t1);
        c.lineTo(bx0 + 3 + (tx - bx0 - 1) * t2, by0 + 2 + (ty + 1 - by0) * t2);
      }
      c.moveTo(x + 8, bot - 16); c.lineTo(tx, ty);
      c.moveTo(tx + 1, ty + 3); c.lineTo(tx + 1, y + bh * 0.52);
      c.stroke(); c.restore();
      c.beginPath(); c.arc(tx + 1, y + bh * 0.56, 2.8, -Math.PI * 0.3, Math.PI * 1.1); c.stroke();
      drawBottomCaption(c, "クローラクレーン", x + w / 2, y + h - 2, col);
    },
    "ラフタークレーン": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // 車体＋大径タイヤ2輪＋前後アウトリガー接地＋3段テレスコ伸縮ブーム＋フック
      c.strokeRect(x + 6, bot - 14, w * 0.52, 7.5);
      c.strokeRect(x + 14, bot - 21, w * 0.24, 7);
      drawWheel(c, x + 14, bot - 5, 4.5, col);
      drawWheel(c, x + 28, bot - 5, 4.5, col);
      // アウトリガー
      c.beginPath();
      c.moveTo(x + 6, bot - 8); c.lineTo(x + 3, bot - 1); c.moveTo(x + 1, bot - 1); c.lineTo(x + 6, bot - 1);
      c.moveTo(x + 6 + w * 0.52, bot - 8); c.lineTo(x + 9 + w * 0.52, bot - 1); c.moveTo(x + 6 + w * 0.52, bot - 1); c.lineTo(x + 12 + w * 0.52, bot - 1);
      // 3段テレスコブーム
      c.moveTo(x + 20, bot - 19); c.lineTo(x + w - 16, y + 10);
      c.moveTo(x + 23, bot - 15); c.lineTo(x + w - 14, y + 13);
      c.moveTo(x + w - 15, y + 11.5); c.lineTo(x + w - 6, y + 5);
      c.moveTo(x + w - 6, y + 5); c.lineTo(x + w - 6, y + 19);
      c.stroke();
      c.beginPath(); c.arc(x + w - 6, y + 21.5, 2.5, 0, Math.PI * 1.2); c.stroke();
      drawBottomCaption(c, "ラフター", x + w / 2, y + h - 2, col);
    },
    "タワークレーン": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2, mx = x + w * 0.34, jibY = y + 12;
      // 垂直マスト＋頂部Aフレーム＋水平ジブ＋左カウンターウェイト＋右トロリ＆フック
      c.strokeRect(mx - 3, jibY, 6, bot - jibY);
      c.beginPath();
      c.moveTo(mx - 9, bot); c.lineTo(mx + 9, bot);
      // カウンタージブ＆ウェイト
      c.moveTo(x + 5, jibY); c.lineTo(x + w - 5, jibY);
      c.moveTo(mx, jibY - 7); c.lineTo(mx - 3, jibY); c.moveTo(mx, jibY - 7); c.lineTo(mx + 3, jibY);
      c.moveTo(mx, jibY - 7); c.lineTo(x + 9, jibY);
      c.moveTo(mx, jibY - 7); c.lineTo(x + w - 10, jibY);
      c.stroke();
      c.fillRect(x + 5, jibY, 6, 6);
      // トロリ＆吊荷フック
      const tx = x + w - 12;
      c.fillRect(tx - 2.5, jibY, 5, 3);
      c.beginPath(); c.moveTo(tx, jibY + 3); c.lineTo(tx, jibY + 16); c.stroke();
      c.beginPath(); c.arc(tx, jibY + 18.5, 2.6, 0, Math.PI * 1.2); c.stroke();
      drawBottomCaption(c, "タワークレーン", x + w / 2, y + h - 2, col);
    },
    "クレーンフック": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      // 上部ワイヤ2本＋滑車シーブケース＋スイベル首＋肉厚Jフック＆外れ止め金具
      c.beginPath();
      c.moveTo(cx - 4, y + 3); c.lineTo(cx - 4, y + 11);
      c.moveTo(cx + 4, y + 3); c.lineTo(cx + 4, y + 11);
      c.stroke();
      // シーブブロック
      c.beginPath();
      c.moveTo(cx - 7, y + 11); c.lineTo(cx + 7, y + 11);
      c.lineTo(cx + 5, y + 22); c.lineTo(cx - 5, y + 22); c.closePath();
      c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      drawDot(c, cx, y + 16.5, 2, col);
      // フック本体＋外れ止めラッチ
      c.save(); c.lineWidth = sw * 1.3;
      c.beginPath();
      c.moveTo(cx, y + 22); c.lineTo(cx, y + 27);
      c.arc(cx + 2, y + 33, 6.5, -Math.PI * 0.65, Math.PI * 0.88);
      c.stroke(); c.restore();
      // 外れ止め斜線
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath(); c.moveTo(cx, y + 27.5); c.lineTo(cx - 4.5, y + 34); c.stroke();
      c.restore();
      drawBottomCaption(c, "フック", cx, y + h - 2, col);
    },
    "玉掛け2本吊り": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, ringY = y + 9, boxY = y + bh - 12, boxW = w - 18;
      // 親リング＋60°開きの2本吊りワイヤ＋下部吊り荷ブロック
      c.beginPath(); c.arc(cx, ringY, 4, 0, Math.PI * 2); c.stroke();
      c.beginPath();
      c.moveTo(cx, y + 2); c.lineTo(cx, ringY - 4);
      c.moveTo(cx - 2, ringY + 3.5); c.lineTo(cx - boxW / 2 + 4, boxY);
      c.moveTo(cx + 2, ringY + 3.5); c.lineTo(cx + boxW / 2 - 4, boxY);
      c.stroke();
      c.strokeRect(cx - boxW / 2, boxY, boxW, 9);
      drawDot(c, cx - boxW / 2 + 4, boxY, 1.6, col);
      drawDot(c, cx + boxW / 2 - 4, boxY, 1.6, col);
      drawBottomCaption(c, "玉掛2本吊", cx, y + h - 2, col);
    },
    "チェーンブロック": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2 - 2, cy = y + bh * 0.42, r = 8;
      // 上フック＋丸型ギアボディ＋中央ロードチェーン＆下フック＋右ハンドチェーン輪
      c.beginPath(); c.arc(cx, y + 6, 2.5, -Math.PI * 0.2, Math.PI); c.stroke();
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.beginPath(); c.arc(cx, cy, r * 0.45, 0, Math.PI * 2); c.stroke();
      // ロードチェーン（破線）＋下フック
      c.save(); c.setLineDash([2.5, 2]);
      c.beginPath(); c.moveTo(cx, cy + r); c.lineTo(cx, y + bh - 8); c.stroke();
      // 右側手引きチェーンループ
      c.lineWidth = Math.max(1, sw * 0.65);
      c.beginPath();
      c.moveTo(cx + r - 1, cy + 2);
      c.quadraticCurveTo(cx + r + 8, y + bh - 3, cx + 5, y + bh - 4);
      c.quadraticCurveTo(cx + 3, cy + r + 4, cx + 4, cy + r - 1);
      c.stroke(); c.restore();
      c.beginPath(); c.arc(cx, y + bh - 5.5, 2.8, 0, Math.PI * 1.15); c.stroke();
      drawBottomCaption(c, "チェーンB", x + w / 2, y + h - 2, col);
    },
    "バックホウ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // クローラ＋上部旋回体・運転席＋山型ブーム＋アーム＋内向き掘削バケット
      drawTrack(c, x + 5, bot - 7, w * 0.48, 6.5, col);
      c.strokeRect(x + 7, bot - 17, w * 0.36, 10);
      c.strokeRect(x + 15, bot - 24, w * 0.18, 7);
      // 関節ブーム＆アーム＆バケット
      const bx = x + 7 + w * 0.36, by = bot - 15;
      const kx = x + w * 0.68, ky = y + 6, ax = x + w - 7, ay = y + bh * 0.56;
      c.save(); c.lineWidth = sw * 1.2;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(kx, ky); c.lineTo(ax, ay); c.stroke();
      c.restore();
      // バケット爪
      c.beginPath();
      c.moveTo(ax, ay); c.lineTo(ax - 2, ay + 8); c.lineTo(ax - 10, ay + 7); c.lineTo(ax - 7, ay + 1); c.closePath();
      c.fillStyle = col; c.fill();
      drawBottomCaption(c, "バックホウ", x + w / 2, y + h - 2, col);
    },
    "ブルドーザー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // 大型クローラ＋エンジンフード＆キャブ＋前方排土ブレード（右向き）
      drawTrack(c, x + 6, bot - 9, w * 0.60, 8, col);
      c.strokeRect(x + 9, bot - 23, w * 0.24, 14); // キャブ
      c.strokeRect(x + 9 + w * 0.24, bot - 18, w * 0.26, 9); // ボンネット
      // プッシュアーム＋湾曲ブレード
      const bladeX = x + w - 9;
      c.beginPath(); c.moveTo(x + w * 0.45, bot - 5); c.lineTo(bladeX - 2, bot - 5); c.stroke();
      c.save(); c.lineWidth = sw * 1.35;
      c.beginPath();
      c.moveTo(bladeX + 2, bot - 19);
      c.quadraticCurveTo(bladeX - 4, bot - 10, bladeX + 3, bot - 1);
      c.stroke(); c.restore();
      drawBottomCaption(c, "ブルドーザ", x + w / 2, y + h - 2, col);
    },
    "ホイールローダー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // 前後大型タイヤ＋後部キャブ＋前方リフトアーム＋大形バケット上向き
      c.strokeRect(x + 7, bot - 17, w * 0.46, 8);
      c.strokeRect(x + 12, bot - 25, w * 0.22, 8);
      drawWheel(c, x + 14, bot - 6, 5.5, col);
      drawWheel(c, x + 7 + w * 0.40, bot - 6, 5.5, col);
      // リフトアーム＆大型スクープバケット
      const ax = x + 7 + w * 0.46, ay = bot - 15, bx = x + w - 13, by = bot - 12;
      c.beginPath(); c.moveTo(ax - 3, ay); c.lineTo(bx, by); c.stroke();
      c.beginPath();
      c.moveTo(bx, by - 9); c.lineTo(bx, by + 3); c.lineTo(x + w - 4, by + 3); c.lineTo(x + w - 6, by - 5); c.closePath();
      c.stroke();
      drawBottomCaption(c, "ローダー", x + w / 2, y + h - 2, col);
    },
    "フォークリフト": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // カウンターボディ＋ヘッドガード枠＋2輪＋右側垂直マスト＋L字フォーク爪
      const bx = x + 6, bw = w * 0.48;
      c.strokeRect(bx, bot - 14, bw, 8);
      c.beginPath();
      c.moveTo(bx + 4, bot - 14); c.lineTo(bx + 6, bot - 25);
      c.lineTo(bx + bw - 3, bot - 25); c.lineTo(bx + bw - 2, bot - 14);
      c.stroke();
      drawWheel(c, bx + 6, bot - 4.5, 4, col);
      drawWheel(c, bx + bw - 5, bot - 4.5, 4, col);
      // 垂直マスト＋L型フォーク
      const mx = bx + bw + 3;
      c.save(); c.lineWidth = sw * 1.2;
      c.beginPath();
      c.moveTo(mx, y + 5); c.lineTo(mx, bot - 2);
      c.moveTo(mx + 3, bot - 16); c.lineTo(mx + 3, bot - 4); c.lineTo(x + w - 4, bot - 4);
      c.stroke(); c.restore();
      drawBottomCaption(c, "フォークリフト", x + w / 2, y + h - 2, col);
    },
    "高所作業車": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // トラック車台＋タイヤ＋伸縮ブーム＋右上ゴンドラバケット（手すり付）
      c.strokeRect(x + 5, bot - 12, w * 0.48, 6.5);
      c.strokeRect(x + 5, bot - 18, 9, 6);
      drawWheel(c, x + 11, bot - 4, 3.8, col);
      drawWheel(c, x + 25, bot - 4, 3.8, col);
      // ブーム＋上部バケット
      const gx = x + w - 16, gy = y + 5;
      c.save(); c.lineWidth = sw * 1.15;
      c.beginPath(); c.moveTo(x + 21, bot - 12); c.lineTo(gx, gy + 9); c.stroke();
      c.restore();
      c.strokeRect(gx, gy, 11, 11);
      c.beginPath(); c.moveTo(gx, gy + 5); c.lineTo(gx + 11, gy + 5); c.stroke();
      drawBottomCaption(c, "高所作業車", x + w / 2, y + h - 2, col);
    },
    "シザースリフト": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2, lx = x + 11, rx = x + w - 11;
      // 下部車輪台車＋2段Xパンタグラフリンク＋上部手すり付き作業床
      c.strokeRect(lx - 2, bot - 8, rx - lx + 4, 4);
      drawWheel(c, lx + 2, bot - 2.5, 2.5, col);
      drawWheel(c, rx - 2, bot - 2.5, 2.5, col);
      const y1 = bot - 8, y2 = y + 14, ym = (y1 + y2) / 2;
      c.beginPath();
      c.moveTo(lx + 2, y1); c.lineTo(rx - 2, ym); c.moveTo(rx - 2, y1); c.lineTo(lx + 2, ym);
      c.moveTo(lx + 2, ym); c.lineTo(rx - 2, y2); c.moveTo(rx - 2, ym); c.lineTo(lx + 2, y2);
      // 上部作業デッキ＆手すり
      c.rect(lx - 2, y2 - 2.5, rx - lx + 4, 2.5);
      c.moveTo(lx - 1, y2 - 2.5); c.lineTo(lx - 1, y + 5); c.lineTo(rx + 1, y + 5); c.lineTo(rx + 1, y2 - 2.5);
      c.moveTo(lx - 1, y + 9); c.lineTo(rx + 1, y + 9);
      c.stroke();
      drawBottomCaption(c, "シザース", x + w / 2, y + h - 2, col);
    },
    "ダンプトラック": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // 左キャブ＋シャシー＆3輪＋右上がりに傾転ダンプアップしたベッセル荷台＋油圧シリンダ
      c.strokeRect(x + 5, bot - 19, 11, 12); // キャブ
      c.beginPath(); c.moveTo(x + 5, bot - 7); c.lineTo(x + w - 6, bot - 7); c.stroke();
      drawWheel(c, x + 11, bot - 4, 3.8, col);
      drawWheel(c, x + w - 18, bot - 4, 3.8, col);
      drawWheel(c, x + w - 9, bot - 4, 3.8, col);
      // 傾転ダンプ荷台（右端ヒンジで左前方が持ち上がった形状）
      c.save();
      c.translate(x + w - 7, bot - 9);
      c.rotate(Math.PI / 8);
      c.strokeRect(-27, -10, 27, 9);
      c.restore();
      // シリンダ棒
      c.beginPath(); c.moveTo(x + 23, bot - 7); c.lineTo(x + 20, bot - 17); c.stroke();
      drawBottomCaption(c, "ダンプ車", x + w / 2, y + h - 2, col);
    },
    "ユニック車": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // 左キャブ＋右平ボディ荷台＋タイヤ＋キャブ後部ポスト＆後方斜めクレーンブーム＋吊フック
      c.strokeRect(x + 5, bot - 18, 11, 11); // キャブ
      c.strokeRect(x + 20, bot - 12, w - 26, 5); // 平荷台
      drawWheel(c, x + 11, bot - 4, 3.8, col);
      drawWheel(c, x + w - 12, bot - 4, 3.8, col);
      // キャブバッククレーンポスト＋ブーム
      const px = x + 18;
      c.strokeRect(px - 1.5, bot - 22, 3, 15);
      c.save(); c.lineWidth = sw * 1.15;
      c.beginPath(); c.moveTo(px, bot - 22); c.lineTo(x + w - 8, y + 6); c.stroke();
      c.restore();
      c.beginPath(); c.moveTo(x + w - 8, y + 6); c.lineTo(x + w - 8, y + 15); c.stroke();
      c.beginPath(); c.arc(x + w - 8, y + 17, 2.2, 0, Math.PI * 1.2); c.stroke();
      drawBottomCaption(c, "ユニック車", x + w / 2, y + h - 2, col);
    },
    "生コンミキサー車": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, bot = y + bh - 2;
      // 左キャブ＋シャシー・タイヤ＋傾斜した卵型ミキサードラム（螺旋ライン入り）＋右後部ホッパ
      c.strokeRect(x + 5, bot - 18, 11, 11);
      c.beginPath(); c.moveTo(x + 5, bot - 7); c.lineTo(x + w - 5, bot - 7); c.stroke();
      drawWheel(c, x + 11, bot - 4, 3.8, col);
      drawWheel(c, x + w - 18, bot - 4, 3.8, col);
      drawWheel(c, x + w - 9, bot - 4, 3.8, col);
      // 傾斜ミキサードラム
      c.save();
      c.translate(x + 31, bot - 16);
      c.rotate(-0.18);
      c.beginPath(); c.ellipse(0, 0, 14, 7.5, 0, 0, Math.PI * 2);
      c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath();
      c.moveTo(-7, -6.5); c.lineTo(-3, 6.5);
      c.moveTo(1, -7); c.lineTo(5, 6.5);
      c.stroke();
      c.restore();
      drawBottomCaption(c, "生コン車", x + w / 2, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 09. 給排水・空調・電気設備（全15種・完全個別図形）
  // ==========================================================================
  const MEP_ELEC_RENDERERS = {
    "給水管VP": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh / 2, ph = 11;
      // 左側TS受口ソケット段付き＋厚肉二重線表現の硬質塩ビ給水管VP
      c.strokeRect(x + 6, cy - ph / 2 - 2, 8, ph + 4);
      c.strokeRect(x + 14, cy - ph / 2, w - 22, ph);
      // 右端管断面楕円
      c.beginPath(); c.ellipse(x + w - 8, cy, 2.5, ph / 2, 0, 0, Math.PI * 2);
      c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.font = "bold 8px sans-serif"; c.textAlign = "center"; c.fillStyle = col;
      c.fillText("VP", x + 14 + (w - 24) / 2, cy + 3);
      drawBottomCaption(c, "給水管VP", x + w / 2, y + h - 2, col);
    },
    "排水管VU": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh / 2, ph = 12;
      // 右下がり勾配の薄肉排水管VU＋内部流向矢印＋上部勾配記号
      c.save();
      c.translate(x + w / 2, cy + 2);
      c.rotate(0.10); // 自然流下勾配
      c.strokeRect(-w / 2 + 6, -ph / 2 - 1.5, 6, ph + 3);
      c.strokeRect(-w / 2 + 12, -ph / 2, w - 20, ph);
      // 管内流れ矢印
      c.lineWidth = Math.max(1, sw * 0.65);
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(10, 0);
      c.moveTo(6, -3); c.lineTo(10, 0); c.lineTo(6, 3);
      c.stroke();
      c.restore();
      c.font = "bold 7.5px sans-serif"; c.textAlign = "center"; c.fillStyle = col;
      c.fillText("1/100", x + w / 2, y + 9);
      drawBottomCaption(c, "排水管VU", x + w / 2, y + h - 2, col);
    },
    "配管エルボ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11;
      // 左から入り下へ曲がる90°エルボ継手（外R・内R二重円弧＋両端ソケットカラー）
      const cx0 = x + 14, cy0 = y + bh - 8, rIn = 8, rOut = 21;
      c.beginPath();
      c.arc(cx0, cy0, rOut, -Math.PI / 2, 0);
      c.lineTo(cx0 + rIn, cy0);
      c.arc(cx0, cy0, rIn, 0, -Math.PI / 2, true);
      c.closePath();
      c.stroke();
      // 両端受口バンド
      c.strokeRect(cx0 - 4, cy0 - rOut - 1, 4, rOut - rIn + 2);
      c.strokeRect(cx0 + rIn - 1, cy0, rOut - rIn + 2, 4);
      drawBottomCaption(c, "90°エルボ", x + w / 2, y + h - 2, col);
    },
    "配管チーズ分岐": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, by = y + bh - 17, pw = 11;
      // 水平本管＋上向き分岐のT字チーズ継手＋3箇所の受口フランジ耳
      c.beginPath();
      c.moveTo(x + 8, by); c.lineTo(cx - pw / 2, by); c.lineTo(cx - pw / 2, y + 7);
      c.lineTo(cx + pw / 2, y + 7); c.lineTo(cx + pw / 2, by); c.lineTo(x + w - 8, by);
      c.lineTo(x + w - 8, by + pw); c.lineTo(x + 8, by + pw); c.closePath();
      c.stroke();
      // 3端ソケットリング
      c.strokeRect(x + 6, by - 1.5, 3, pw + 3);
      c.strokeRect(x + w - 9, by - 1.5, 3, pw + 3);
      c.strokeRect(cx - pw / 2 - 1.5, y + 5, pw + 3, 3);
      drawBottomCaption(c, "チーズ分岐", cx, y + h - 2, col);
    },
    "仕切弁バルブ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.62, bw = 13, bht = 8;
      // JIS仕切弁（ゲートバルブ）：左右配管＋蝶ネクタイ三角＋上部スピンドル＆Tハンドル
      c.beginPath();
      c.moveTo(x + 5, cy); c.lineTo(cx - bw, cy);
      c.moveTo(cx + bw, cy); c.lineTo(x + w - 5, cy);
      c.moveTo(cx - bw, cy - bht); c.lineTo(cx + bw, cy + bht);
      c.lineTo(cx + bw, cy - bht); c.lineTo(cx - bw, cy + bht); c.closePath();
      // ハンドル軸
      c.moveTo(cx, cy); c.lineTo(cx, y + 7);
      c.moveTo(cx - 9, y + 7); c.lineTo(cx + 9, y + 7);
      c.stroke();
      drawBottomCaption(c, "仕切弁", cx, y + h - 2, col);
    },
    "逆止弁チャッキ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.56, sz = 11;
      // JIS逆止弁（チャッキバルブ）：片側三角＋右端ストッパ縦線＋上部流向小矢印
      c.beginPath();
      c.moveTo(x + 5, cy); c.lineTo(cx - sz, cy);
      c.moveTo(cx + sz, cy); c.lineTo(x + w - 5, cy);
      c.moveTo(cx - sz, cy - sz * 0.75); c.lineTo(cx + sz, cy); c.lineTo(cx - sz, cy + sz * 0.75); c.closePath();
      c.moveTo(cx + sz, cy - sz * 0.85); c.lineTo(cx + sz, cy + sz * 0.85);
      c.stroke();
      drawDot(c, cx - sz, cy - sz * 0.75, 2, col);
      // 上部流れ方向矢印
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath(); c.moveTo(cx - 9, y + 7); c.lineTo(cx + 9, y + 7);
      c.moveTo(cx + 5, y + 4.5); c.lineTo(cx + 9, y + 7); c.lineTo(cx + 5, y + 9.5);
      c.stroke(); c.restore();
      drawBottomCaption(c, "逆止弁", cx, y + h - 2, col);
    },
    "圧力計ゲージ": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.42, r = Math.min(w, bh) * 0.31;
      // JIS圧力計：丸形ゲージ＋目盛り＋斜め指針＋下部取付短管＆コック
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      // 指針
      c.beginPath();
      c.moveTo(cx - 2, cy + 2); c.lineTo(cx + r * 0.58, cy - r * 0.58);
      // 下部取出管
      c.moveTo(cx, cy + r); c.lineTo(cx, y + bh - 2);
      c.moveTo(cx - 4, y + bh - 6); c.lineTo(cx + 4, y + bh - 6);
      c.stroke();
      drawDot(c, cx, cy, 1.8, col);
      // 目盛ティック3点
      [-Math.PI * 0.75, -Math.PI * 0.5, -Math.PI * 0.25].forEach((a) => {
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * (r - 3.5), cy + Math.sin(a) * (r - 3.5));
        c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        c.stroke();
      });
      drawBottomCaption(c, "圧力計", cx, y + h - 2, col);
    },
    "受水槽タンク": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 7, ry0 = y + 7, rw = w - 14, rh = bh - 11;
      // FRPパネル受水槽（マンホール蓋突起＋パネル分割格子＋水面波線＆▽マーク）
      c.strokeRect(rx0, ry0, rw, rh);
      c.strokeRect(rx0 + rw * 0.62, ry0 - 3, rw * 0.24, 3); // 上部マンホールハッチ
      const wlY = ry0 + rh * 0.38;
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath();
      c.moveTo(rx0 + 2, wlY);
      for (let px = rx0 + 6; px < rx0 + rw - 2; px += 6) {
        c.quadraticCurveTo(px - 1.5, wlY - 2, px + 1.5, wlY);
      }
      // ▽水面記号
      const tx = rx0 + rw * 0.35;
      c.moveTo(tx, wlY); c.lineTo(tx - 3.5, wlY - 5.5); c.lineTo(tx + 3.5, wlY - 5.5); c.closePath();
      // 基礎架台脚
      c.moveTo(rx0 + 4, ry0 + rh); c.lineTo(rx0 + 4, ry0 + rh + 3);
      c.moveTo(rx0 + rw - 4, ry0 + rh); c.lineTo(rx0 + rw - 4, ry0 + rh + 3);
      c.stroke(); c.restore();
      drawBottomCaption(c, "受水槽", x + w / 2, y + h - 2, col);
    },
    "マンホール桝": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2, rOut = Math.min(w, bh) * 0.40, rIn = rOut * 0.78;
      // 鋳鉄マンホール丸蓋平面図（二重円＋内部ワッフル格子＋左右引上げ鍵穴）
      c.beginPath(); c.arc(cx, cy, rOut, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(cx, cy, rIn, 0, Math.PI * 2); c.stroke();
      c.save();
      c.beginPath(); c.arc(cx, cy, rIn - 1.5, 0, Math.PI * 2); c.clip();
      c.lineWidth = Math.max(0.9, sw * 0.5);
      for (let d = -rIn; d <= rIn; d += 6.5) {
        c.beginPath();
        c.moveTo(cx - rIn, cy + d); c.lineTo(cx + rIn, cy + d);
        c.moveTo(cx + d, cy - rIn); c.lineTo(cx + d, cy + rIn);
        c.stroke();
      }
      c.restore();
      drawDot(c, cx - rIn + 2.5, cy, 1.7, col);
      drawDot(c, cx + rIn - 2.5, cy, 1.7, col);
      drawBottomCaption(c, "マンホール", cx, y + h - 2, col);
    },
    "U字側溝断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, top = y + 6, bot = y + bh - 3;
      const ow = Math.min(w - 16, 32), t = 5, x0 = cx - ow / 2;
      // U字コンクリート側溝断面＋上端グレーチング蓋（縦スリット）＋底部水面
      c.beginPath();
      c.moveTo(x0, top); c.lineTo(x0, bot); c.lineTo(x0 + ow, bot); c.lineTo(x0 + ow, top);
      c.lineTo(x0 + ow - t, top); c.lineTo(x0 + ow - t, bot - t);
      c.lineTo(x0 + t, bot - t); c.lineTo(x0 + t, top); c.closePath();
      c.stroke();
      // 上部グレーチング格子
      c.strokeRect(x0 + t, top, ow - t * 2, 4);
      c.save(); c.lineWidth = Math.max(0.9, sw * 0.5);
      for (let gx = x0 + t + 4; gx < x0 + ow - t; gx += 4) {
        c.beginPath(); c.moveTo(gx, top); c.lineTo(gx, top + 4); c.stroke();
      }
      // 底部流水ライン
      c.beginPath(); c.moveTo(x0 + t + 1, bot - t - 5); c.lineTo(x0 + ow - t - 1, bot - t - 5); c.stroke();
      c.restore();
      drawBottomCaption(c, "U字側溝", cx, y + h - 2, col);
    },
    "角ダクト断面": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 7, rw = w - 14, rh = Math.min(24, bh - 10), ry0 = y + (bh - rh) / 2;
      // 空調角ダクト断面（四隅フランジ耳突起＋薄板補強の対角ブレーク破線×印）
      c.strokeRect(rx0, ry0, rw, rh);
      // 四隅共板フランジ耳
      [[rx0 - 2, ry0 - 2], [rx0 + rw - 1, ry0 - 2], [rx0 - 2, ry0 + rh - 1], [rx0 + rw - 1, ry0 + rh - 1]].forEach(([fx, fy]) => {
        c.fillRect(fx, fy, 3, 3);
      });
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      c.beginPath();
      c.moveTo(rx0, ry0); c.lineTo(rx0 + rw, ry0 + rh);
      c.moveTo(rx0 + rw, ry0); c.lineTo(rx0, ry0 + rh);
      c.stroke(); c.restore();
      drawBottomCaption(c, "角ダクト", x + w / 2, y + h - 2, col);
    },
    "防火ダンパー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, rx0 = x + 7, rw = w - 14, rh = 20, ry0 = y + bh - rh - 3;
      // JIS防火ダンパー(FD)：ダクト枠＋斜めダンパー羽根＋中央ヒューズ丸＋上部FD丸記号
      c.strokeRect(rx0, ry0, rw, rh);
      c.beginPath(); c.moveTo(rx0 + 4, ry0 + rh - 3); c.lineTo(rx0 + rw - 4, ry0 + 3); c.stroke();
      c.beginPath(); c.arc(cx, ry0 + rh / 2, 3, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      // 上部FD表示丸
      const fdY = y + 9;
      c.beginPath(); c.moveTo(cx, ry0); c.lineTo(cx, fdY + 5.5); c.stroke();
      c.beginPath(); c.arc(cx, fdY, 5.5, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      c.font = "bold 6.5px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = col; c.fillText("FD", cx, fdY + 0.5);
      drawBottomCaption(c, "防火ダンパ", cx, y + h - 2, col);
    },
    "空調室外機": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, rx0 = x + 6, ry0 = y + 6, rw = w - 12, rh = bh - 11;
      // 室外機筐体＋左大径プロペラファングリル＋右電装ルーバー＋下部防振架台脚
      c.strokeRect(rx0, ry0, rw, rh);
      const fcx = rx0 + rw * 0.37, fcy = ry0 + rh / 2, fr = Math.min(rw * 0.28, rh * 0.38);
      c.beginPath(); c.arc(fcx, fcy, fr, 0, Math.PI * 2); c.stroke();
      // プロペラ羽根十字＋中心ハブ
      c.save(); c.lineWidth = Math.max(1, sw * 0.6);
      c.beginPath();
      c.moveTo(fcx - fr * 0.7, fcy - fr * 0.7); c.lineTo(fcx + fr * 0.7, fcy + fr * 0.7);
      c.moveTo(fcx + fr * 0.7, fcy - fr * 0.7); c.lineTo(fcx - fr * 0.7, fcy + fr * 0.7);
      const splitX = rx0 + rw * 0.72;
      c.moveTo(splitX, ry0); c.lineTo(splitX, ry0 + rh);
      c.moveTo(splitX + 2.5, ry0 + 5); c.lineTo(rx0 + rw - 2.5, ry0 + 5);
      c.moveTo(splitX + 2.5, ry0 + 9); c.lineTo(rx0 + rw - 2.5, ry0 + 9);
      c.stroke(); c.restore();
      drawDot(c, fcx, fcy, 2, col);
      // 据付脚
      c.fillRect(rx0 + 4, ry0 + rh, 5, 3);
      c.fillRect(rx0 + rw - 9, ry0 + rh, 5, 3);
      drawBottomCaption(c, "空調室外機", x + w / 2, y + h - 2, col);
    },
    "スプリンクラー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, ceilY = y + 6, defY = y + 20;
      // 天井ライン＋ヘッドフレーム＋デフレクタ散水板＋放射状5本シャワー破線
      c.beginPath();
      c.moveTo(x + 8, ceilY); c.lineTo(x + w - 8, ceilY);
      c.rect(cx - 4, ceilY, 8, 4);
      // フレーム＆デフレクタ円盤
      c.moveTo(cx - 3, ceilY + 4); c.lineTo(cx - 4, defY);
      c.moveTo(cx + 3, ceilY + 4); c.lineTo(cx + 4, defY);
      c.moveTo(cx - 8, defY); c.lineTo(cx + 8, defY);
      c.stroke();
      // 放射状散水シャワー破線
      c.save(); c.setLineDash([2.5, 2]); c.lineWidth = Math.max(1.1, sw * 0.65);
      [-16, -8, 0, 8, 16].forEach((dx) => {
        c.beginPath(); c.moveTo(cx + dx * 0.25, defY + 2); c.lineTo(cx + dx, y + bh - 3); c.stroke();
      });
      c.restore();
      drawBottomCaption(c, "スプリンクラ", cx, y + h - 2, col);
    },
    "コンセント2口": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.52, r = Math.min(w, bh) * 0.26;
      // JIS電気配線図記号の壁付2口コンセント（壁底線＋黒塗り/太枠半円＋2本ツノ＋添字2）
      const baseY = cy + r * 0.65;
      c.save(); c.lineWidth = sw * 1.2;
      c.beginPath(); c.moveTo(cx - r * 1.45, baseY); c.lineTo(cx + r * 1.45, baseY); c.stroke();
      c.beginPath(); c.arc(cx, baseY, r, Math.PI, 0); c.closePath();
      c.fillStyle = col; c.fill();
      // 上部2本並行ピン
      c.beginPath();
      c.moveTo(cx - 4, baseY - r); c.lineTo(cx - 4, y + 6);
      c.moveTo(cx + 4, baseY - r); c.lineTo(cx + 4, y + 6);
      c.stroke(); c.restore();
      c.font = "bold 10px sans-serif"; c.textAlign = "left"; c.fillStyle = col;
      c.fillText("2", cx + r + 2, baseY - 3);
      drawBottomCaption(c, "コンセント2口", cx, y + h - 2, col);
    }
  };

  // ==========================================================================
  // 10. 測量記号・電動工具（全10種・完全個別図形）
  // ==========================================================================
  const SURVEY_TOOL_RENDERERS = {
    "仮ベンチマークKBM": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, baseY = y + bh - 5;
      // 基準水平線＋黒塗り逆三角▽＋頂部十字ターゲット＋KBM文字
      c.beginPath(); c.moveTo(x + 6, baseY); c.lineTo(x + w - 6, baseY); c.stroke();
      c.beginPath();
      c.moveTo(cx, baseY); c.lineTo(cx - 8, baseY - 13); c.lineTo(cx + 8, baseY - 13); c.closePath();
      c.stroke();
      // KBMラベル
      c.font = "bold 9.5px sans-serif"; c.textAlign = "center"; c.fillStyle = col;
      c.fillText("KBM", cx, y + 13);
      drawDot(c, cx, baseY, 2, col);
      drawBottomCaption(c, "仮BM(KBM)", cx, y + h - 2, col);
    },
    "レベル基準高GL": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, glY = y + bh * 0.62;
      // 太GL地盤線＋地盤斜線ハッチ＋▽引出線と±0表記
      c.save(); c.lineWidth = sw * 1.3;
      c.beginPath(); c.moveTo(x + 4, glY); c.lineTo(x + w - 4, glY); c.stroke();
      c.restore();
      c.save(); c.lineWidth = Math.max(1, sw * 0.55);
      for (let gx = x + 9; gx < x + w - 8; gx += 12) {
        c.beginPath();
        c.moveTo(gx, glY); c.lineTo(gx - 5, glY + 7);
        c.moveTo(gx + 3.5, glY); c.lineTo(gx - 1.5, glY + 7);
        c.stroke();
      }
      c.restore();
      // ▽レベル記号＋水平旗線
      const tx = x + 16;
      c.beginPath();
      c.moveTo(tx, glY); c.lineTo(tx - 5, glY - 9); c.lineTo(tx + 5, glY - 9); c.closePath();
      c.moveTo(tx + 5, glY - 9); c.lineTo(x + w - 6, glY - 9);
      c.stroke();
      c.font = "bold 8.5px sans-serif"; c.textAlign = "left"; c.fillStyle = col;
      c.fillText("GL±0", tx + 7, glY - 11);
      drawBottomCaption(c, "基準高GL", x + w / 2, y + h - 2, col);
    },
    "水勾配三角記号": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, baseY = y + bh - 8;
      // 水下へ向かう矢印＋その上に乗る直角三角形の水勾配ウエッジ記号
      const x1 = x + 7, x2 = x + w - 7;
      c.beginPath(); c.moveTo(x1, baseY); c.lineTo(x2 - 6, baseY); c.stroke();
      drawHead(c, "filled", x2, baseY, 0, 8, col, sw);
      // 直角勾配三角（左が高く右へ下るスロープ）
      c.beginPath();
      c.moveTo(x1 + 3, baseY - 4);
      c.lineTo(x1 + 3, y + 10);
      c.lineTo(x2 - 8, baseY - 4);
      c.closePath();
      c.stroke();
      drawBottomCaption(c, "水勾配", x + w / 2, y + h - 2, col);
    },
    "方位記号N": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh * 0.56, r = Math.min(w, bh) * 0.30;
      // コンパス外円＋東西基準線＋右半分黒塗りのシャープな北向き指針＋上端N文字
      c.beginPath(); c.arc(cx, cy, r * 0.78, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(cx - r * 1.1, cy); c.lineTo(cx + r * 1.1, cy); c.stroke();
      const topY = cy - r * 1.25, botY = cy + r * 1.05, hw = r * 0.44;
      // 左半分（白塗り）
      c.beginPath(); c.moveTo(cx, topY); c.lineTo(cx - hw, cy + 2); c.lineTo(cx, cy - 2); c.closePath();
      c.fillStyle = "#ffffff"; c.fill(); c.stroke();
      // 右半分（ベタ塗り立体針）
      c.beginPath(); c.moveTo(cx, topY); c.lineTo(cx + hw, cy + 2); c.lineTo(cx, cy - 2); c.closePath();
      c.fillStyle = col; c.fill(); c.stroke();
      c.font = "bold 9.5px sans-serif"; c.textAlign = "center"; c.fillStyle = col;
      c.fillText("N", cx, y + 9.5);
      drawBottomCaption(c, "方位(N)", cx, y + h - 2, col);
    },
    "センターラインCL": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2;
      // 一点鎖線センターライン＋建築製図の「℄（CとLの重ね文字）」モノグラム
      c.save(); c.setLineDash([7, 2.5, 1.8, 2.5]); c.lineWidth = Math.max(1.1, sw * 0.65);
      c.beginPath();
      c.moveTo(cx, y + 3); c.lineTo(cx, y + bh - 2);
      c.moveTo(x + 6, cy + 7); c.lineTo(x + w - 6, cy + 7);
      c.stroke(); c.restore();
      // CとLの重ね記号（白背景円抜きで視認性確保）
      c.beginPath(); c.arc(cx, cy - 3, 10, 0, Math.PI * 2); c.fillStyle = "#ffffff"; c.fill();
      c.font = "bold 14px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = col;
      c.fillText("C", cx - 2, cy - 4);
      c.fillText("L", cx + 3, cy - 0.5);
      drawBottomCaption(c, "中心線(CL)", cx, y + h - 2, col);
    },
    "トランシット三脚": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, headY = y + 16, bot = y + bh - 2;
      // 測量機本体（U字架台＋望遠鏡筒）＋三脚プレート＋開脚3本脚
      c.strokeRect(cx - 5, headY - 10, 10, 9);
      c.fillRect(cx - 9, headY - 8, 18, 4); // 望遠鏡バレル
      c.strokeRect(cx - 7, headY - 1, 14, 3); // 三脚台座
      c.beginPath();
      c.moveTo(cx - 4, headY + 2); c.lineTo(x + 11, bot);
      c.moveTo(cx, headY + 2); c.lineTo(cx, bot);
      c.moveTo(cx + 4, headY + 2); c.lineTo(x + w - 11, bot);
      c.stroke();
      drawBottomCaption(c, "測量機三脚", cx, y + h - 2, col);
    },
    "スタッフ標尺": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, rw = 12, top = y + 4, rh = bh - 6;
      // アルミ箱尺（スタッフ）：縦長矩形枠＋交互のEパターン紅白目盛りブロック
      c.strokeRect(cx - rw / 2, top, rw, rh);
      const segs = 5, sh = rh / segs;
      for (let i = 0; i < segs; i++) {
        const sy = top + i * sh;
        if (i % 2 === 0) {
          c.fillStyle = col;
          c.fillRect(cx - rw / 2, sy, rw * 0.52, sh);
        } else {
          c.fillStyle = col;
          c.fillRect(cx, sy, rw * 0.5, sh * 0.35);
          c.fillRect(cx, sy + sh * 0.65, rw * 0.5, sh * 0.35);
        }
        c.beginPath(); c.moveTo(cx - rw / 2, sy); c.lineTo(cx + rw / 2, sy); c.stroke();
      }
      drawBottomCaption(c, "スタッフ尺", cx, y + h - 2, col);
    },
    "電動インパクト": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2;
      // 充電式インパクトドライバ側面：モーターヘッド＋先端アンビル＆ビット＋グリップ＋下部バッテリーパック
      c.strokeRect(cx - 10, y + 6, 17, 10); // ヘッド胴体
      // 先端チャック＆ビット（右向き）
      c.strokeRect(cx + 7, y + 8.5, 4, 5);
      c.beginPath(); c.moveTo(cx + 11, y + 11); c.lineTo(cx + 18, y + 11); c.stroke();
      // 斜めグリップ＋トリガー＋下部18Vスライドバッテリー
      c.beginPath();
      c.moveTo(cx - 5, y + 16); c.lineTo(cx - 8, y + bh - 11);
      c.lineTo(cx - 1, y + bh - 11); c.lineTo(cx + 2, y + 16);
      c.stroke();
      c.fillRect(cx + 1.5, y + 17.5, 3, 4); // トリガー
      c.strokeRect(cx - 11, y + bh - 11, 15, 7.5); // バッテリー
      drawBottomCaption(c, "インパクト", cx, y + h - 2, col);
    },
    "ディスクグラインダー": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cy = y + bh * 0.50;
      // ディスクグラインダ上面：左側の細長モータ胴体＋補助サイドハンドル＋右側丸砥石ディスク＆半月安全カバー
      c.strokeRect(x + 6, cy - 4.5, w * 0.48, 9);
      // 上向き補助サイドグリップ
      c.strokeRect(x + 6 + w * 0.34, cy - 13, 4.5, 8.5);
      // 右側研削砥石ディスク＆防護カバー
      const dx = x + w - 15, dr = 10;
      c.beginPath(); c.arc(dx, cy, dr, 0, Math.PI * 2); c.stroke();
      drawDot(c, dx, cy, 2.2, col);
      c.save(); c.lineWidth = sw * 1.4;
      c.beginPath(); c.arc(dx, cy, dr + 2.5, Math.PI * 0.55, Math.PI * 1.45); c.stroke();
      c.restore();
      drawBottomCaption(c, "グラインダ", x + w / 2, y + h - 2, col);
    },
    "ハンマー玄能": (c, x, y, w, h, col, sw) => {
      const bh = h - 11, cx = x + w / 2, cy = y + bh / 2;
      // 両口玄能（ハンマー）：斜め配置の木柄＋直交する鋼製玄能ヘッド（くびれ付き）
      c.save();
      c.translate(cx, cy);
      c.rotate(-Math.PI / 4);
      // 木柄ハンドル（下へ伸びる）
      c.strokeRect(-2.4, -12, 4.8, 28);
      // 鋼製玄能ヘッド（左右にくびれのある本格形状）
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(-12, -11); c.lineTo(-5, -10); c.lineTo(5, -10); c.lineTo(12, -11);
      c.lineTo(12, -3); c.lineTo(5, -4); c.lineTo(-5, -4); c.lineTo(-12, -3);
      c.closePath();
      c.fill(); c.stroke();
      c.restore();
      drawBottomCaption(c, "玄能ハンマ", cx, y + h - 2, col);
    }
  };

  const CATEGORY_MAP = [
    ["stamp_arrow", ARROW_RENDERERS],
    ["stamp_line_part", LINE_PART_RENDERERS],
    ["stamp_sign_mark", SIGN_MARK_RENDERERS],
    ["stamp_temp_safety", TEMP_SAFETY_RENDERERS],
    ["stamp_arch_rc", ARCH_RC_RENDERERS],
    ["stamp_steel_weld", STEEL_WELD_RENDERERS],
    ["stamp_heavy_machine", HEAVY_MACHINE_RENDERERS],
    ["stamp_mep_elec", MEP_ELEC_RENDERERS],
    ["stamp_survey_tool", SURVEY_TOOL_RENDERERS]
  ];

  global.MamezuUniqueStampRenderer = {
    PHASE: "Phase4-Complete-All176Unique",
    draw(c, typeStr, rawName, x, y, w, h, col, sw) {
      const baseName = String(rawName || "").replace(/\s*\(\d+\)$/, "").trim();
      for (const [prefix, dict] of CATEGORY_MAP) {
        if (typeStr.startsWith(prefix) && dict[baseName]) {
          c.save();
          c.strokeStyle = col;
          c.fillStyle = col;
          c.lineWidth = sw;
          c.lineCap = "round";
          c.lineJoin = "round";
          c.setLineDash([]);
          dict[baseName](c, x, y, w, h, col, sw);
          c.restore();
          return true;
        }
      }
      return false;
    }
  };
})(typeof window !== "undefined" ? window : globalThis);
