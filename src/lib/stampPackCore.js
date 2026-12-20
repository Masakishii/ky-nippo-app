const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFileSync } = require("child_process");

const ROOT_DIR = process.cwd();
const PACKS_ROOT = path.join(ROOT_DIR, "stamp-packs");
const BASE_ENGINE_PATH = path.join(PACKS_ROOT, "_base", "v3_base_engine.js");
const INBOX_DIR = path.join(PACKS_ROOT, "inbox");
const INSTALLED_DIR = path.join(PACKS_ROOT, "installed");
const PUBLIC_ENGINE_PATH = path.join(ROOT_DIR, "public", "genba-suite", "mamezu_stamps_v3_2130.js");
const DYNAMIC_BUNDLE_CACHE = path.join(PACKS_ROOT, "_base", "compiled_packs_addon.js");

function ensureDirs() {
  [PACKS_ROOT, path.dirname(BASE_ENGINE_PATH), INBOX_DIR, INSTALLED_DIR].forEach((d) =>
    fs.mkdirSync(d, { recursive: true })
  );
  if (!fs.existsSync(BASE_ENGINE_PATH) && fs.existsSync(PUBLIC_ENGINE_PATH)) {
    fs.copyFileSync(PUBLIC_ENGINE_PATH, BASE_ENGINE_PATH);
  }
}

// 属性抽出ヘルパー
function parseAttrs(attrStr) {
  const attrs = {};
  if (!attrStr) return attrs;
  const re = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m;
  while ((m = re.exec(attrStr)) !== null) {
    attrs[m[1]] = m[2] !== undefined ? m[2] : m[3];
  }
  return attrs;
}

function num(v, def = 0) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : def;
}

function parsePoints(ptsStr) {
  if (!ptsStr) return [];
  const nums = String(ptsStr)
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  return nums.map((v) => Math.round(v * 100) / 100);
}

// SVG文字列 → 軽量ベクター描画オペレーション配列へコンパイル
function compileSvgToSpec(svgRaw, options = {}) {
  let svg = String(svgRaw || "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<(defs|style|title|desc|metadata)\b[^>]*>[\s\S]*?<\/\1>/gi, "");

  if (options.stripText) {
    svg = svg.replace(/<text\b[^>]*>[\s\S]*?<\/text>/gi, "");
  } else {
    // 説明キャプション属性が付いたtextのみ自動除去
    svg = svg.replace(/<text\b[^>]*(?:stamp-caption|data-caption)[^>]*>[\s\S]*?<\/text>/gi, "");
  }

  let vb = [0, 0, 100, 100];
  const svgTagMatch = svg.match(/<svg\b([^>]*)>/i);
  if (svgTagMatch) {
    const a = parseAttrs(svgTagMatch[1]);
    if (a.viewBox) {
      const parts = a.viewBox.trim().split(/[\s,]+/).map(Number);
      if (parts.length === 4 && parts.every(Number.isFinite)) vb = parts;
    } else if (a.width && a.height) {
      const w = parseFloat(a.width), h = parseFloat(a.height);
      if (w > 0 && h > 0) vb = [0, 0, w, h];
    }
  }

  const rootOps = [];
  const stack = [rootOps];

  const tokenRe = /<\/?([a-zA-Z0-9_:-]+)([^>]*?)(\/?)>/g;
  let tm;
  while ((tm = tokenRe.exec(svg)) !== null) {
    const full = tm[0];
    const isClose = full.startsWith("</");
    const tag = tm[1].toLowerCase();
    const attrStr = tm[2];
    const selfClose = tm[3] === "/" || full.endsWith("/>");

    if (tag === "svg") continue;

    if (isClose) {
      if (tag === "g" && stack.length > 1) stack.pop();
      continue;
    }

    const cur = stack[stack.length - 1];
    const a = parseAttrs(attrStr);

    if (tag === "g") {
      const children = [];
      cur.push(["g", a.transform || "", children, a.stroke || "", a.fill || "", a["stroke-width"] ? num(a["stroke-width"], 0) : 0]);
      if (!selfClose) stack.push(children);
      continue;
    }

    const stroke = a.stroke || "";
    const fill = a.fill || "";
    const sw = a["stroke-width"] !== undefined ? num(a["stroke-width"], 3.5) : 0;
    const dash = a["stroke-dasharray"] || "";

    if (tag === "line") {
      cur.push(["l", num(a.x1), num(a.y1), num(a.x2), num(a.y2), stroke || "#111111", sw || 3.5, dash]);
    } else if (tag === "rect") {
      cur.push(["r", num(a.x), num(a.y), num(a.width), num(a.height), num(a.rx || a.ry), fill, stroke, sw, dash]);
    } else if (tag === "circle") {
      cur.push(["c", num(a.cx), num(a.cy), num(a.r), fill, stroke, sw, dash]);
    } else if (tag === "ellipse") {
      cur.push(["e", num(a.cx), num(a.cy), num(a.rx), num(a.ry), fill, stroke, sw, dash]);
    } else if (tag === "polyline" || tag === "polygon") {
      const pts = parsePoints(a.points);
      if (pts.length >= 4) {
        cur.push(["p", pts, tag === "polygon" ? 1 : 0, fill, stroke, sw, dash]);
      }
    } else if (tag === "path" && a.d) {
      cur.push(["d", String(a.d).replace(/\s+/g, " ").trim(), fill, stroke, sw, dash]);
    } else if (tag === "text" && !options.stripText) {
      const afterIdx = tokenRe.lastIndex;
      const closeIdx = svg.indexOf("</text>", afterIdx);
      if (closeIdx !== -1) {
        const innerTxt = svg
          .slice(afterIdx, closeIdx)
          .replace(/<[^>]+>/g, "")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .trim();
        if (innerTxt) {
          cur.push([
            "t",
            num(a.x),
            num(a.y),
            innerTxt,
            num(a["font-size"], 14),
            fill || "#111111",
            a["text-anchor"] || "start",
            a["font-weight"] || "bold",
          ]);
        }
        tokenRe.lastIndex = closeIdx + 7;
      }
    }
  }

  const isWide = vb[2] / Math.max(1, vb[3]) >= 1.45;
  return {
    vb,
    w: isWide ? 84 : 56,
    h: isWide ? 32 : 56,
    ops: rootOps,
  };
}

// CSVパーサー（manifest.csv 対応）
function parseCsvRows(csvText) {
  const clean = String(csvText || "").replace(/^\uFEFF/, "");
  const lines = clean.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) return [];
  const splitLine = (line) => {
    const out = [];
    let cur = "", inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = !inQ;
      } else if (ch === "," && !inQ) {
        out.push(cur); cur = "";
      } else cur += ch;
    }
    out.push(cur);
    return out;
  };
  const headers = splitLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = splitLine(line);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = (cols[idx] || "").trim(); });
    return obj;
  });
}

function walkSvgFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walkSvgFiles(p, out);
    else if (ent.name.toLowerCase().endsWith(".svg")) out.push(p);
  }
  return out;
}

// 展開済みフォルダ（manifest + svg/ または svgのみ）を標準JSONパックオブジェクトに変換
function convertFolderToPack(folderPath, packIdHint, packNameHint) {
  const packId = String(packIdHint || path.basename(folderPath))
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .replace(/^_+|_+$/g, "") || `pack_${Date.now()}`;

  let manifestItems = null;
  const files = fs.readdirSync(folderPath);
  const jsonManifest = files.find((f) => /^manifest.*\.json$/i.test(f) || f === "pack.json");
  const csvManifest = files.find((f) => /^manifest.*\.csv$/i.test(f));

  if (jsonManifest) {
    const raw = JSON.parse(fs.readFileSync(path.join(folderPath, jsonManifest), "utf8"));
    if (Array.isArray(raw)) manifestItems = raw;
    else if (Array.isArray(raw.items)) {
      // すでに標準パックJSON形式の場合
      if (raw.items[0] && (raw.items[0].svg || raw.items[0].ops)) {
        return normalizePackObject(raw, packId);
      }
      manifestItems = raw.items;
    }
  } else if (csvManifest) {
    manifestItems = parseCsvRows(fs.readFileSync(path.join(folderPath, csvManifest), "utf8"));
  }

  const catMap = new Map();
  const items = [];

  if (manifestItems && manifestItems.length > 0) {
    for (const row of manifestItems) {
      const relSvg = row.svg_file || row.svgPath || `svg/${row.id}.svg`;
      let svgPath = path.join(folderPath, relSvg);
      if (!fs.existsSync(svgPath)) {
        const allSvgs = walkSvgFiles(folderPath);
        svgPath = allSvgs.find((p) => path.basename(p, ".svg") === row.id) || "";
      }
      if (!svgPath || !fs.existsSync(svgPath)) continue;

      const catId = String(row.category_code || row.cat || "EXT").trim();
      const catName = String(row.category_name || row.catName || `追加分類 ${catId}`).trim();
      if (!catMap.has(catId)) catMap.set(catId, { id: catId, name: catName, icon: row.icon || "✨" });

      items.push({
        id: String(row.id).trim(),
        cat: catId,
        catName,
        name: String(row.display_name_unique || row.display_name || row.name || row.id).trim(),
        keywords: Array.isArray(row.keywords_list) ? row.keywords_list.join(";") : String(row.keywords || ""),
        svg: fs.readFileSync(svgPath, "utf8"),
      });
    }
  } else {
    // マニフェスト無しでSVGファイル群だけ入っている場合もフォルダ名から自動分類
    const allSvgs = walkSvgFiles(folderPath);
    allSvgs.forEach((svgPath, idx) => {
      const rel = path.relative(folderPath, svgPath);
      const parts = rel.split(path.sep);
      const folderCat = parts.length > 1 ? parts[parts.length - 2] : packId;
      const catId = folderCat.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 16) || "CUSTOM";
      const baseName = path.basename(svgPath, ".svg");
      if (!catMap.has(catId)) catMap.set(catId, { id: catId, name: folderCat, icon: "✨" });
      items.push({
        id: `${catId}_${baseName}_${idx + 1}`.replace(/[^a-zA-Z0-9_-]/g, "_"),
        cat: catId,
        catName: folderCat,
        name: baseName,
        keywords: `${folderCat};${baseName}`,
        svg: fs.readFileSync(svgPath, "utf8"),
      });
    });
  }

  return normalizePackObject(
    {
      packId,
      packName: packNameHint || packId,
      enabled: true,
      createdAt: new Date().toISOString(),
      categories: Array.from(catMap.values()),
      items,
    },
    packId
  );
}

// 任意のJSON入力（配列のみ・オブジェクト形式どちらも可）を正規化＆コンパイル
function normalizePackObject(raw, fallbackId = "custom_pack") {
  const isArr = Array.isArray(raw);
  const packId = String((!isArr && raw.packId) || fallbackId)
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 60) || `pack_${Date.now()}`;
  const packName = String((!isArr && raw.packName) || packId);
  const enabled = !isArr && typeof raw.enabled === "boolean" ? raw.enabled : true;
  const stripText = Boolean(!isArr && raw.stripText);
  const srcItems = isArr ? raw : Array.isArray(raw.items) ? raw.items : [];

  const catMap = new Map();
  if (!isArr && Array.isArray(raw.categories)) {
    raw.categories.forEach((c) => {
      if (c && c.id) catMap.set(String(c.id), { id: String(c.id), name: String(c.name || c.id), icon: String(c.icon || "✨") });
    });
  }

  const compiledItems = [];
  srcItems.forEach((it, idx) => {
    if (!it) return;
    const id = String(it.id || `${packId}_${String(idx + 1).padStart(3, "0")}`).replace(/^stamp_/, "").trim();
    const cat = String(it.cat || it.category_code || "CUSTOM").trim();
    const catName = String(it.catName || it.category_name || catMap.get(cat)?.name || `追加スタンプ (${cat})`).trim();
    const icon = String(it.icon || catMap.get(cat)?.icon || "✨");
    if (!catMap.has(cat)) catMap.set(cat, { id: cat, name: catName, icon });

    const rawName = String(it.rawName || it.display_name_unique || it.display_name || it.name || id)
      .replace(/^\S+\s+\d+\.\s*/, "")
      .trim();

    let spec = null;
    if (Array.isArray(it.ops)) {
      spec = { vb: it.vb || [0, 0, 100, 100], w: it.w || 56, h: it.h || 56, ops: it.ops };
    } else if (it.svg) {
      spec = compileSvgToSpec(it.svg, { stripText: Boolean(stripText || it.stripText) });
    }
    if (!spec) return;

    compiledItems.push({
      id,
      cat,
      catName,
      rawName,
      name: `${icon} ${String(idx + 1).padStart(3, "0")}. ${rawName}`,
      keywords: String(it.keywords || `${rawName};${catName}`),
      w: Number(it.w || spec.w || 56),
      h: Number(it.h || spec.h || 56),
      vb: spec.vb,
      ops: spec.ops,
      svg: it.svg || undefined,
    });
  });

  return {
    packId,
    packName,
    enabled,
    stripText,
    updatedAt: new Date().toISOString(),
    categories: Array.from(catMap.values()),
    items: compiledItems,
  };
}

// inbox/ に置かれた .zip / .json / .svg / サブフォルダを自動取り込み
function ingestInbox() {
  ensureDirs();
  const ingested = [];
  if (!fs.existsSync(INBOX_DIR)) return ingested;

  for (const ent of fs.readdirSync(INBOX_DIR, { withFileTypes: true })) {
    if (ent.name.startsWith(".")) continue;
    const fullPath = path.join(INBOX_DIR, ent.name);

    try {
      if (ent.isDirectory()) {
        const pack = convertFolderToPack(fullPath, ent.name, ent.name);
        savePackToInstalled(pack);
        fs.rmSync(fullPath, { recursive: true, force: true });
        ingested.push({ packId: pack.packId, count: pack.items.length });
      } else if (ent.name.toLowerCase().endsWith(".json")) {
        const raw = JSON.parse(fs.readFileSync(fullPath, "utf8"));
        const baseId = path.basename(ent.name, ".json");
        const pack = normalizePackObject(raw, baseId);
        savePackToInstalled(pack);
        fs.unlinkSync(fullPath);
        ingested.push({ packId: pack.packId, count: pack.items.length });
      } else if (ent.name.toLowerCase().endsWith(".zip")) {
        const baseId = path.basename(ent.name, ".zip");
        const tmpDir = path.join(PACKS_ROOT, `_tmp_${Date.now()}`);
        fs.mkdirSync(tmpDir, { recursive: true });
        execFileSync("python3", [
          "-c",
          "import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])",
          fullPath,
          tmpDir,
        ]);
        const pack = convertFolderToPack(tmpDir, baseId, baseId);
        savePackToInstalled(pack);
        fs.rmSync(tmpDir, { recursive: true, force: true });
        fs.unlinkSync(fullPath);
        ingested.push({ packId: pack.packId, count: pack.items.length });
      } else if (ent.name.toLowerCase().endsWith(".svg")) {
        const baseId = path.basename(ent.name, ".svg");
        const svg = fs.readFileSync(fullPath, "utf8");
        const existingPath = path.join(INSTALLED_DIR, "inbox_svgs.json");
        const prev = fs.existsSync(existingPath)
          ? JSON.parse(fs.readFileSync(existingPath, "utf8"))
          : { packId: "inbox_svgs", packName: "個別追加SVGスタンプ", enabled: true, categories: [{ id: "CUSTOM", name: "個別追加スタンプ", icon: "⭐" }], items: [] };
        prev.items = prev.items.filter((x) => x.id !== baseId);
        prev.items.push({ id: baseId, cat: "CUSTOM", catName: "個別追加スタンプ", name: baseId, svg });
        const pack = normalizePackObject(prev, "inbox_svgs");
        savePackToInstalled(pack);
        fs.unlinkSync(fullPath);
        ingested.push({ packId: pack.packId, count: 1 });
      }
    } catch (err) {
      console.error("Inbox ingest error:", ent.name, err);
    }
  }
  return ingested;
}

function savePackToInstalled(pack) {
  ensureDirs();
  const norm = normalizePackObject(pack, pack.packId);
  const outPath = path.join(INSTALLED_DIR, `${norm.packId}.json`);
  fs.writeFileSync(outPath, JSON.stringify(norm, null, 2), "utf8");
  return norm;
}

function loadInstalledPacks() {
  ensureDirs();
  const packs = [];
  for (const f of fs.readdirSync(INSTALLED_DIR).sort()) {
    if (!f.endsWith(".json")) continue;
    try {
      const p = JSON.parse(fs.readFileSync(path.join(INSTALLED_DIR, f), "utf8"));
      packs.push(p);
    } catch (e) {
      console.warn("Invalid pack json:", f, e);
    }
  }
  return packs;
}

// ブラウザ側で window.MamezuStampsV3 に動的合流＆全アプリのUIプルダウンまで自動更新するランタイムコード生成
function buildClientAddonJs(packs) {
  const activePacks = packs.filter((p) => p && p.enabled !== false);
  const payload = activePacks.map((p) => ({
    packId: p.packId,
    packName: p.packName,
    categories: p.categories || [],
    items: (p.items || []).map((it) => ({
      id: it.id,
      cat: it.cat,
      catName: it.catName,
      rawName: it.rawName,
      name: it.name,
      kw: it.keywords || "",
      w: it.w || 56,
      h: it.h || 56,
      vb: it.vb || [0, 0, 100, 100],
      ops: it.ops || [],
    })),
  }));

  const jsonStr = JSON.stringify(payload);
  const hash = crypto.createHash("md5").update(jsonStr).digest("hex").slice(0, 12);

  return `
/* === Mamezu Stamp Pack Universal Sync Addon (hash: ${hash}) === */
;(function(){
  if (typeof window === "undefined") return;
  var PACKS = ${jsonStr};
  var HASH = "${hash}";

  function isBaseDark(col) {
    if (!col) return false;
    var c = String(col).trim().toLowerCase();
    return c === "#111111" || c === "#111" || c === "#000000" || c === "#000" ||
           c === "#0f172a" || c === "#1e293b" || c === "#222222" || c === "#222" ||
           c === "#333333" || c === "#333" || c === "black" || c === "currentcolor";
  }

  function mapColor(svgCol, userCol, fallback) {
    var c = svgCol || fallback || "none";
    if (!c || c === "none" || c === "transparent") return "none";
    var lc = String(c).trim().toLowerCase();
    if (lc === "#fff" || lc === "#ffffff" || lc === "white") return "#ffffff";
    if (isBaseDark(lc)) return userCol || "#111111";
    if (userCol && !isBaseDark(userCol)) return userCol;
    return c;
  }

  function applyTransform(ctx, tf) {
    if (!tf) return;
    var re = /(translate|rotate|scale|matrix)\\s*\\(([^)]+)\\)/g, m;
    while ((m = re.exec(tf)) !== null) {
      var fn = m[1], a = m[2].trim().split(/[\\s,]+/).map(Number);
      if (fn === "translate") ctx.translate(a[0] || 0, a[1] || 0);
      else if (fn === "scale") ctx.scale(a[0] || 1, a.length > 1 ? a[1] : a[0]);
      else if (fn === "rotate") {
        if (a.length >= 3) { ctx.translate(a[1], a[2]); ctx.rotate((a[0] * Math.PI) / 180); ctx.translate(-a[1], -a[2]); }
        else ctx.rotate(((a[0] || 0) * Math.PI) / 180);
      } else if (fn === "matrix" && a.length === 6) {
        ctx.transform(a[0], a[1], a[2], a[3], a[4], a[5]);
      }
    }
  }

  function renderOps(ctx, ops, userCol, swScale, inhStroke, inhFill, inhSw) {
    for (var i = 0; i < ops.length; i++) {
      var op = ops[i], t = op[0];
      if (t === "g") {
        ctx.save();
        applyTransform(ctx, op[1]);
        renderOps(ctx, op[2] || [], userCol, swScale, op[3] || inhStroke, op[4] || inhFill, op[5] || inhSw);
        ctx.restore();
        continue;
      }
      ctx.save();
      if (t === "l") {
        var sc = mapColor(op[5] || inhStroke, userCol, "#111111");
        if (sc !== "none") {
          ctx.strokeStyle = sc;
          ctx.lineWidth = Math.max(0.8, (op[6] || inhSw || 3.5) * swScale);
          if (op[7]) ctx.setLineDash(String(op[7]).split(/[\\s,]+/).map(Number));
          ctx.beginPath(); ctx.moveTo(op[1], op[2]); ctx.lineTo(op[3], op[4]); ctx.stroke();
        }
      } else if (t === "r") {
        var fc = mapColor(op[6] || inhFill, userCol, "none");
        var rc = mapColor(op[7] || inhStroke, userCol, "none");
        ctx.beginPath();
        if (op[5] > 0 && ctx.roundRect) ctx.roundRect(op[1], op[2], op[3], op[4], op[5]);
        else ctx.rect(op[1], op[2], op[3], op[4]);
        if (fc !== "none") { ctx.fillStyle = fc; ctx.fill(); }
        if (rc !== "none" && (op[8] || inhSw) > 0) {
          ctx.strokeStyle = rc;
          ctx.lineWidth = Math.max(0.8, (op[8] || inhSw || 3.5) * swScale);
          if (op[9]) ctx.setLineDash(String(op[9]).split(/[\\s,]+/).map(Number));
          ctx.stroke();
        }
      } else if (t === "c" || t === "e") {
        var isC = t === "c";
        var fc2 = mapColor((isC ? op[4] : op[5]) || inhFill, userCol, "none");
        var sc2 = mapColor((isC ? op[5] : op[6]) || inhStroke, userCol, "none");
        var sw2 = (isC ? op[6] : op[7]) || inhSw || 0;
        var dsh = isC ? op[7] : op[8];
        ctx.beginPath();
        if (isC) ctx.arc(op[1], op[2], Math.max(0.1, op[3]), 0, Math.PI * 2);
        else ctx.ellipse(op[1], op[2], Math.max(0.1, op[3]), Math.max(0.1, op[4]), 0, 0, Math.PI * 2);
        if (fc2 !== "none") { ctx.fillStyle = fc2; ctx.fill(); }
        if (sc2 !== "none" && sw2 > 0) {
          ctx.strokeStyle = sc2;
          ctx.lineWidth = Math.max(0.8, sw2 * swScale);
          if (dsh) ctx.setLineDash(String(dsh).split(/[\\s,]+/).map(Number));
          ctx.stroke();
        }
      } else if (t === "p") {
        var pts = op[1];
        var fc3 = mapColor(op[3] || inhFill, userCol, "none");
        var sc3 = mapColor(op[4] || inhStroke, userCol, "none");
        ctx.beginPath();
        ctx.moveTo(pts[0], pts[1]);
        for (var k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
        if (op[2]) ctx.closePath();
        if (fc3 !== "none") { ctx.fillStyle = fc3; ctx.fill(); }
        if (sc3 !== "none" && (op[5] || inhSw) > 0) {
          ctx.strokeStyle = sc3;
          ctx.lineWidth = Math.max(0.8, (op[5] || inhSw || 3.5) * swScale);
          if (op[6]) ctx.setLineDash(String(op[6]).split(/[\\s,]+/).map(Number));
          ctx.stroke();
        }
      } else if (t === "d" && typeof Path2D !== "undefined") {
        var p2d = op._p2d || (op._p2d = new Path2D(op[1]));
        var fc4 = mapColor(op[2] || inhFill, userCol, "none");
        var sc4 = mapColor(op[3] || inhStroke, userCol, "none");
        if (fc4 !== "none") { ctx.fillStyle = fc4; ctx.fill(p2d); }
        if (sc4 !== "none" && (op[4] || inhSw) > 0) {
          ctx.strokeStyle = sc4;
          ctx.lineWidth = Math.max(0.8, (op[4] || inhSw || 3.5) * swScale);
          if (op[5]) ctx.setLineDash(String(op[5]).split(/[\\s,]+/).map(Number));
          ctx.stroke(p2d);
        }
      } else if (t === "t") {
        var tc = mapColor(op[5] || inhFill, userCol, "#111111");
        if (tc !== "none") {
          ctx.fillStyle = tc;
          ctx.font = (op[7] || "bold") + " " + (op[4] || 14) + "px sans-serif";
          ctx.textAlign = op[6] === "middle" ? "center" : op[6] === "end" ? "right" : "left";
          ctx.textBaseline = "alphabetic";
          ctx.fillText(op[3], op[1], op[2]);
        }
      }
      ctx.restore();
    }
  }

  function applyPacksToEngine() {
    var V = window.MamezuStampsV3;
    if (!V || V.__PACK_HASH === HASH) return;

    // 初回ベース状態の控えを保存（ホットリロード時にもクリーン再構築可能）
    if (!V.__BASE_SNAPSHOT) {
      V.__BASE_SNAPSHOT = {
        categories: V.CATEGORIES.map(function(c){ return Object.assign({}, c); }),
        catalog: V.CATALOG.slice(),
        origDraw: V.draw.bind(V)
      };
    }

    var cats = V.__BASE_SNAPSHOT.categories.map(function(c){ return Object.assign({}, c); });
    var catalog = V.__BASE_SNAPSHOT.catalog.slice();
    var byId = {};
    catalog.forEach(function(it){ byId[it.id] = it; });

    var customItems = {};

    PACKS.forEach(function(pack) {
      (pack.categories || []).forEach(function(pc) {
        var ex = cats.find(function(c){ return String(c.id) === String(pc.id); });
        if (!ex) {
          cats.push({ id: String(pc.id), name: pc.name || pc.id, icon: pc.icon || "✨", count: 0 });
        }
      });

      (pack.items || []).forEach(function(it) {
        customItems[it.id] = it;
        var catObj = cats.find(function(c){ return String(c.id) === String(it.cat); });
        if (!catObj) {
          catObj = { id: String(it.cat), name: it.catName || it.cat, icon: "✨", count: 0 };
          cats.push(catObj);
        }
        var meta = {
          id: it.id,
          cat: String(it.cat),
          catName: catObj.name,
          name: it.name,
          rawName: it.rawName || it.name,
          kw: it.kw || "",
          w: it.w || 56,
          h: it.h || 56,
          packId: pack.packId
        };
        if (byId[it.id]) {
          var idx = catalog.findIndex(function(x){ return x.id === it.id; });
          if (idx >= 0) catalog[idx] = meta;
        } else {
          catalog.push(meta);
        }
        byId[it.id] = meta;
      });
    });

    // カテゴリ件数を再集計
    var counts = {};
    catalog.forEach(function(it){ counts[it.cat] = (counts[it.cat] || 0) + 1; });
    cats.forEach(function(c){ c.count = counts[c.id] || 0; });

    V.CATEGORIES = cats;
    V.CATALOG = catalog;
    V.BY_ID = byId;
    V.INSTALLED_PACKS = PACKS.map(function(p){ return { packId: p.packId, packName: p.packName, count: (p.items || []).length }; });
    V.__PACK_HASH = HASH;

    var baseDraw = V.__BASE_SNAPSHOT.origDraw;
    V.draw = function(ctx, idOrType, x, y, w, h, strokeCol, strokeW) {
      var cleanId = String(idOrType || "").replace(/^stamp_/, "");
      var custom = customItems[cleanId];
      if (custom && custom.ops) {
        var vb = custom.vb || [0, 0, 100, 100];
        var sx = w / (vb[2] || 100);
        var sy = h / (vb[3] || 100);
        var swScale = (Number(strokeW) || 3.5) / 3.5;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(sx, sy);
        if (vb[0] || vb[1]) ctx.translate(-vb[0], -vb[1]);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        renderOps(ctx, custom.ops, strokeCol || "#111111", swScale, "", "", 0);
        ctx.restore();
        return true;
      }
      return baseDraw(ctx, idOrType, x, y, w, h, strokeCol, strokeW);
    };

    // スタジオ画面（ヒヤリハット4系統・単体版CAD）のUIプルダウン＆件数を自動同期
    function syncStudioDom() {
      if (typeof window !== "undefined" && typeof window.__syncMamezuStudioStamps === "function") {
        window.__syncMamezuStudioStamps();
      }
      if (typeof STUDIO_STAMP_CATALOG !== "undefined" && Array.isArray(STUDIO_STAMP_CATALOG)) {
        STUDIO_STAMP_CATALOG.length = 0;
        V.CATALOG.forEach(function(it){ STUDIO_STAMP_CATALOG.push(it); });
      }
      var selCat = document.getElementById("selStampCategory");
      if (selCat) {
        var curVal = selCat.value || "all";
        var html = '<option value="all">🏗️ スタンプ全種 (' + V.CATALOG.length.toLocaleString() + '点・' + V.CATEGORIES.length + '分類)</option>';
        V.CATEGORIES.forEach(function(c) {
          html += '<option value="' + c.id + '">' + (c.icon || "📌") + " " + c.id + ". " + c.name + " (" + c.count + ')</option>';
        });
        html += '<option value="custom">⭐ マイスタンプ</option>';
        selCat.innerHTML = html;
        selCat.value = curVal;
        if (typeof window.rebuildStampDropdown === "function") window.rebuildStampDropdown();
        else selCat.dispatchEvent(new Event("change"));
      }
      // ボタンラベルの点数表記も自動更新
      document.querySelectorAll("button").forEach(function(btn) {
        if (btn.textContent && /スタンプ\s*[（(][\d,]+点[)）]/.test(btn.textContent)) {
          btn.textContent = btn.textContent.replace(/スタンプ\s*[（(][\d,]+点[)）]/, "スタンプ(" + V.CATALOG.length.toLocaleString() + "点)");
        }
      });
    }

    if (typeof document !== "undefined" && document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", syncStudioDom);
    } else if (typeof document !== "undefined") {
      setTimeout(syncStudioDom, 0);
    }
    window.dispatchEvent(new CustomEvent("mamezu-stamps-updated", { detail: { total: V.CATALOG.length, categories: V.CATEGORIES.length } }));
  }

  applyPacksToEngine();
})();
`;
}

// 全ファイル再コンパイル＆全6アプリへの一括同期メイン処理
function syncAllStampPacks() {
  ensureDirs();
  const ingested = ingestInbox();
  const packs = loadInstalledPacks();
  const addonJs = buildClientAddonJs(packs);

  fs.writeFileSync(DYNAMIC_BUNDLE_CACHE, addonJs, "utf8");

  if (fs.existsSync(BASE_ENGINE_PATH)) {
    const baseCode = fs.readFileSync(BASE_ENGINE_PATH, "utf8");
    fs.writeFileSync(PUBLIC_ENGINE_PATH, baseCode + "\n" + addonJs, "utf8");
  }

  // 全HTMLアプリのキャッシュバスター更新 & 動的ホットバンドルタグの確実な装着
  const ts = Date.now();
  const htmlTargets = [
    "public/hiyari-app/mamezu_studio.html",
    "public/hiyari-lite/mamezu_studio.html",
    "public/hiyari-ai/mamezu_studio.html",
    "public/hiyari-check/mamezu_studio.html",
    "public/genba-suite/mamezu_cad.html",
  ];

  const updatedApps = [];
  for (const rel of htmlTargets) {
    const p = path.join(/*turbopackIgnore: true*/ ROOT_DIR, rel);
    if (!fs.existsSync(p)) continue;
    let html = fs.readFileSync(p, "utf8");
    html = html.replace(/mamezu_stamps_v3_2130\.js(?:\?v=[^"']*)?/g, `mamezu_stamps_v3_2130.js?v=${ts}`);
    if (!html.includes("/api/stamp-packs/bundle")) {
      html = html.replace(
        /(<script\s+src="[^"]*mamezu_stamps_v3_2130\.js[^"]*"><\/script>)/,
        `$1\n  <script src="/api/stamp-packs/bundle?v=${ts}" onerror="void 0"></script>`
      );
    } else {
      html = html.replace(/\/api\/stamp-packs\/bundle(?:\?v=[^"']*)?/g, `/api/stamp-packs/bundle?v=${ts}`);
    }
    fs.writeFileSync(p, html, "utf8");
    updatedApps.push(rel);
  }

  const activeItems = packs
    .filter((p) => p.enabled !== false)
    .reduce((sum, p) => sum + (p.items?.length || 0), 0);

  return {
    ok: true,
    ingested,
    baseCount: 2130,
    addedActiveCount: activeItems,
    totalCount: 2130 + activeItems,
    packs: packs.map((p) => ({
      packId: p.packId,
      packName: p.packName,
      enabled: p.enabled !== false,
      updatedAt: p.updatedAt,
      categoryCount: (p.categories || []).length,
      itemCount: (p.items || []).length,
    })),
    updatedApps: [...updatedApps, "src/components/mamezu/MamezuCanvas.tsx (図面メモ内・豆図プロ)"],
  };
}

module.exports = {
  PACKS_ROOT,
  INBOX_DIR,
  INSTALLED_DIR,
  DYNAMIC_BUNDLE_CACHE,
  compileSvgToSpec,
  normalizePackObject,
  savePackToInstalled,
  loadInstalledPacks,
  syncAllStampPacks,
};
