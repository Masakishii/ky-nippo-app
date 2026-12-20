const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const zipSrc = path.join(process.cwd(), "スタンプ2130点_投入用_v3.zip");
if (!fs.existsSync(zipSrc)) {
  console.error("❌ スタンプ2130点_投入用_v3.zip が見つかりません:", zipSrc);
  process.exit(1);
}

// Python標準モジュールで v3 ZIP から分類 01(140点) と G4(60点) のSVG・メタデータを直接抽出
const rawJson = execFileSync(
  "python3",
  [
    "-c",
    `import json, sys, zipfile
zpath = sys.argv[1]
out = []
with zipfile.ZipFile(zpath, "r") as z:
    manifest = json.loads(z.read("manifest_v3.json").decode("utf-8"))
    items = manifest if isinstance(manifest, list) else (manifest.get("items") or list(manifest.values()))
    for it in items:
        cc = it.get("category_code")
        if cc in ("01", "G4"):
            svg_path = it.get("svg_file")
            svg_txt = z.read(svg_path).decode("utf-8")
            out.append({
                "id": it.get("id"),
                "cat": cc,
                "name": it.get("display_name_unique") or it.get("display_name"),
                "keywords": it.get("keywords") or "",
                "svg": svg_txt,
            })
print(json.dumps(out, ensure_ascii=False))`,
    zipSrc,
  ],
  { maxBuffer: 30 * 1024 * 1024 }
).toString("utf8");

const srcItems = JSON.parse(rawJson);

// 足元の「地面を表す横断水平ライン」を安全に検出・削除
// ※開口部や段差の床エッジ、脚立や台車のフレームは残し、下端(y:80〜98)を左右に横断する地面単線のみ除去
function removeGroundLineFromSvg(svgText) {
  let removedCount = 0;
  const cleaned = svgText.replace(/<line\b([^>]*)\/?>/gi, (full, attrs) => {
    const getNum = (name) => {
      const m = attrs.match(new RegExp(`\\b${name}="([^"]+)"`, "i"));
      return m ? parseFloat(m[1]) : NaN;
    };
    const x1 = getNum("x1"), y1 = getNum("y1"), x2 = getNum("x2"), y2 = getNum("y2");
    if ([x1, y1, x2, y2].some(Number.isNaN)) return full;

    const minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    const width = maxX - minX;
    const isHorizontal = Math.abs(y1 - y2) <= 0.6;
    const isAtBottom = y1 >= 80 && y1 <= 98;
    const isFullGround = minX <= 22 && maxX >= 78 && width >= 56;

    if (isHorizontal && isAtBottom && isFullGround) {
      removedCount++;
      return "";
    }
    return full;
  });
  return { cleaned, removedCount };
}

const categories = [
  { id: "01B", name: "作業員ポーズ・動作（地面線なし）", icon: "🤸" },
  { id: "G4B", name: "人物・表情・日常動作（地面線なし）", icon: "🧍" },
];

const items = [];
let removedTotal = 0;

for (const src of srcItems) {
  const { cleaned, removedCount } = removeGroundLineFromSvg(src.svg);
  if (removedCount > 0) removedTotal++;

  const newCat = src.cat === "01" ? "01B" : "G4B";
  const catObj = categories.find((c) => c.id === newCat);
  const newId = `${src.id}_ng`;
  const cleanBaseName = String(src.name || src.id).replace(/（作業員ポーズ・作業動作）|（人物・表情・動作）/g, "");
  const displayName = `${cleanBaseName}［地面なし］`;

  items.push({
    id: newId,
    cat: newCat,
    catName: catObj.name,
    icon: catObj.icon,
    name: displayName,
    origSvg: src.svg,
    svg: cleaned,
    removedCount,
    keywords: `${displayName};${cleanBaseName};地面なし;横棒なし;${catObj.name};${src.keywords}`,
  });
}

// パックJSONを書き出し → inbox へ配置
const packObj = {
  packId: "v4_batch04_200",
  packName: "v4追加 第4弾（棒人間・人物「足元の地面横棒なし版」フルセット 200点）",
  enabled: true,
  categories,
  items: items.map(({ origSvg, removedCount, ...rest }) => rest),
};

const inboxDir = path.join(process.cwd(), "stamp-packs", "inbox");
fs.mkdirSync(inboxDir, { recursive: true });
fs.writeFileSync(
  path.join(inboxDir, "v4_batch04_200.json"),
  JSON.stringify(packObj, null, 2),
  "utf8"
);

// 「地面あり版」と「地面なし版」の両方を収録したダウンロード用ZIPも同時生成
const tmpExport = path.join(process.cwd(), "_tmp_batch04_zip");
fs.rmSync(tmpExport, { recursive: true, force: true });
const dirWith = path.join(tmpExport, "01_地面あり版_svg");
const dirWithout = path.join(tmpExport, "02_地面なし版_svg");
fs.mkdirSync(dirWith, { recursive: true });
fs.mkdirSync(dirWithout, { recursive: true });

const csvLines = ["\uFEFFid_without_ground,original_id,category_code,category_name,display_name,ground_line_removed,with_ground_svg,without_ground_svg"];
for (const it of items) {
  const origId = it.id.replace(/_ng$/, "");
  fs.writeFileSync(path.join(dirWith, `${origId}.svg`), it.origSvg, "utf8");
  fs.writeFileSync(path.join(dirWithout, `${it.id}.svg`), it.svg, "utf8");
  csvLines.push(
    `${it.id},${origId},${it.cat},"${it.catName}","${it.name}",${it.removedCount > 0 ? "yes" : "no_ground_originally"},01_地面あり版_svg/${origId}.svg,02_地面なし版_svg/${it.id}.svg`
  );
}
fs.writeFileSync(path.join(tmpExport, "manifest_batch04_200.csv"), csvLines.join("\n"), "utf8");
fs.writeFileSync(path.join(tmpExport, "pack.json"), JSON.stringify(packObj, null, 2), "utf8");

const zipOut = path.join(process.cwd(), "スタンプ追加_第4弾_棒人間地面あり_なし両方200点.zip");
execFileSync("python3", [
  "-c",
  `import os, sys, zipfile
src, dst = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as z:
    for r, _, files in os.walk(src):
        for f in sorted(files):
            fp = os.path.join(r, f)
            z.write(fp, os.path.relpath(fp, src))`,
  tmpExport,
  zipOut,
]);
fs.rmSync(tmpExport, { recursive: true, force: true });

console.log(`✅ 第4弾スタンプ生成完了: ちょうど ${items.length} 点（うち地面横棒を除去: ${removedTotal} 点）`);
console.log(`📦 両バージョン収録ZIP保存先: ${zipOut}`);
