(function() {
  "use strict";
  
const MINI_20_SPECS = [
  ["stairs", "01. 🪜 階段・段差"],
  ["scaffold", "02. 🏗️ 枠組足場"],
  ["handrail", "03. 🚧 手すり・親綱"],
  ["opening", "04. 🕳️ 床開口部（×印）"],
  ["worker", "05. 🚶 作業員（直立）"],
  ["worker_fall", "06. 🤸 よろけ・転倒作業員"],
  ["carry_pipe", "07. 🪵 長尺物・足場板運搬"],
  ["ladder", "08. 🪜 脚立・はしご"],
  ["crane", "09. 🏗️ クレーン・吊り荷"],
  ["excavator", "10. 🚜 重機・バックホウ"],
  ["forklift", "11. 🚜 フォークリフト"],
  ["truck", "12. 🚚 トラック・工事車両"],
  ["barricade", "13. 🚧 単管バリケード"],
  ["cone", "14. 🔺 カラーコーン"],
  ["reel", "15. 🔌 電工ドラム・コード"],
  ["falling_obj", "16. ⬇️ 落下物・飛来物"],
  ["slip", "17. 💧 水たまり・スリップ面"],
  ["spark", "18. 🔥 溶接火花・火気"],
  ["electric", "19. ⚡ 感電注意・分電盤"],
  ["hazard", "20. 💥 ヒヤリ・接触ポイント"]
];

const PRO_176_SPECS = [
  { cat: "stickman", label: "01. 作業員・棒人間ポーズ", prefix: "🚶", names: [
    "直立姿勢","しゃがみ点検","足元指差し","駆け足","片手挙手","誘導旗振り",
    "誘導灯照射","図面確認","測量レベル","標尺保持","介錯ロープ","無線通話",
    "脚立作業","安全フック1","安全フック2","安全フック3","よろけヒヤリ","スリップ転倒",
    "転倒","高所転落","長尺単独運搬","開口転落","開口つまずき","段差躓き",
    "2人共同運搬","資材抱え","台車押し1","台車押し2","台車押し3","一輪車運搬",
    "座っている","測っている様子","丸のこ使用","引っ張っている","切断中","紐を縛っている"
  ]},
  { cat: "arrow", label: "02. 矢印・動線記号", prefix: "➡️", names: [
    "標準直進矢印","太線強調矢印","白抜き三角","ステルス矢印","片羽根矢印",
    "二重進行矢印","両向き離隔矢印","寸法止線両矢印","建築斜線両矢印","始点黒丸矢印",
    "始点白丸矢印","始点四角矢印","破線予定動線","一点鎖線移動","波線振動矢印",
    "ジグザグ衝撃","上向き揚重矢印","下向き落下矢印","右斜め上矢印","右斜め下矢印",
    "右カーブ旋回","左カーブ旋回","円弧回転矢印","往復反復矢印","Uターン折返し"
  ]},
  { cat: "line_part", label: "03. 区画・配管・ライン部材", prefix: "🚧", names: [
    "仮囲いパネル","単管バリケード","コーンバー連結","親綱ライフライン","安全ネット帯",
    "立入禁止テープ","給水管ライン","排水管ライン","ガス管ライン","電気配線ライン",
    "隅肉溶接ビード","地盤GLライン","破断省略ライン","通り芯センター","敷地境界線"
  ]},
  { cat: "sign_mark", label: "04. 安全標識・注意マーク", prefix: "🛑", names: [
    "立入禁止標識","火気厳禁標識","感電注意標識","墜落注意標識","頭上注意標識",
    "足元注意標識","開口部注意","重機接触注意","クレーン下禁止","ヘルメット着用",
    "安全帯使用","保護メガネ着用","消火器標識","AED設置標識","救急箱標識"
  ]},
  { cat: "temp_safety", label: "05. 仮設足場・安全設備", prefix: "🏗️", names: [
    "枠組足場スパン","ローリングタワー","単管パイプ","直交クランプ","ジャッキベース",
    "壁つなぎ金具","落下物防護棚","敷鉄板養生","プラシキ養生","仮設分電盤",
    "電工ドラム","回転灯保安灯","工事黒板","朝礼指揮台","カラーコーン"
  ]},
  { cat: "arch_rc", label: "06. 建築・RC躯体・配筋", prefix: "🧱", names: [
    "RC柱断面","RC梁T型断面","独立フーチング","布基礎断面","べた基礎耐圧盤",
    "既製杭断面","スラブ配筋","鉄筋D16断面","鉄筋重ね継手","ガス圧接継手",
    "馬スペーサー","L型擁壁断面","CBブロック壁","屋上パラペット","片開きドア軌跡"
  ]},
  { cat: "steel_weld", label: "07. 鉄骨・溶接・金物", prefix: "🔩", names: [
    "H形鋼断面","C形チャンネル","L形アングル","角形鋼管コラム","丸鋼管パイプ",
    "高力ボルト接合","アンカーボルト","頭付きスタッド","デッキプレート","貫通スリーブ丸",
    "角スリーブ開口","ガセットプレート","ターンバックル","ベースプレート","溶接記号隅肉"
  ]},
  { cat: "heavy_machine", label: "08. 重機・クレーン・工事車両", prefix: "🚜", names: [
    "クローラクレーン","ラフタークレーン","タワークレーン","クレーンフック","玉掛け2本吊り",
    "チェーンブロック","バックホウ","ブルドーザー","ホイールローダー","フォークリフト",
    "高所作業車","シザースリフト","ダンプトラック","ユニック車","生コンミキサー車"
  ]},
  { cat: "mep_elec", label: "09. 給排水・空調・電気設備", prefix: "🚰", names: [
    "給水管VP","排水管VU","配管エルボ","配管チーズ分岐","仕切弁バルブ",
    "逆止弁チャッキ","圧力計ゲージ","受水槽タンク","マンホール桝","U字側溝断面",
    "角ダクト断面","防火ダンパー","空調室外機","スプリンクラー","コンセント2口"
  ]},
  { cat: "survey_tool", label: "10. 測量記号・電動工具", prefix: "📏", names: [
    "仮ベンチマークKBM","レベル基準高GL","水勾配三角記号","方位記号N","センターラインCL",
    "トランシット三脚","スタッフ標尺","電動インパクト","ディスクグラインダー","ハンマー玄能"
  ]}
];

const MAMEZU_STAMP_CATEGORIES = [
  { id: "all", label: "すべて (196種)" },
  { id: "mini20", label: "00. 簡易・安全スタンプ (20)" },
  ...PRO_176_SPECS.map((s) => ({ id: s.cat, label: s.label + " (" + s.names.length + ")" }))
];

const MAMEZU_STAMP_CATALOG = [];
MINI_20_SPECS.forEach(([id, label]) => {
  MAMEZU_STAMP_CATALOG.push({
    id: "mini_" + id,
    cat: "mini20",
    name: label,
    rawName: id,
    w: 84,
    h: 84
  });
});
PRO_176_SPECS.forEach((sp) => {
  sp.names.forEach((nm, idx) => {
    const num = String(idx + 1).padStart(3, "0");
    const isWide = sp.cat === "arrow" || sp.cat === "line_part";
    MAMEZU_STAMP_CATALOG.push({
      id: sp.cat + "_" + num,
      cat: sp.cat,
      name: sp.prefix + " " + num + ". " + nm,
      rawName: nm,
      w: isWide ? 116 : 80,
      h: isWide ? 54 : 80
    });
  });
});

function drawStampHead(c, type, x, y, ang, size, col) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.strokeStyle = col;
  c.fillStyle = col;
  c.lineWidth = Math.max(1.5, size * 0.2);
  if (type === "open") {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-size, -size * 0.55); c.lineTo(-size, size * 0.55); c.closePath();
    c.fillStyle = "#ffffff"; c.fill(); c.stroke();
  } else if (type === "stealth") {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-size * 1.15, -size * 0.55); c.lineTo(-size * 0.75, 0); c.lineTo(-size * 1.15, size * 0.55); c.closePath(); c.fill();
  } else if (type === "harpoon") {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-size * 1.1, -size * 0.6); c.lineTo(-size * 0.85, 0); c.closePath(); c.fill();
  } else {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(-size, -size * 0.52); c.lineTo(-size, size * 0.52); c.closePath(); c.fill();
  }
  c.restore();
}

function drawMamezuStamp(c, typeStr, x, y, w, h, strokeCol, strokeW) {
  const cleanId = String(typeStr || "").replace(/^stamp_/, "");
  let item = MAMEZU_STAMP_CATALOG.find((s) => s.id === cleanId);
  if (!item) {
    // 簡易スタンプ名直接指定への互換
    item = MAMEZU_STAMP_CATALOG.find((s) => s.rawName === cleanId);
  }
  if (!item) return false;

  const baseCol = strokeCol || "#0f172a";
  const scaleRef = Math.min(w, h) / 68;
  const baseLw = Math.max(1.6, Math.min(4.5, (strokeW || 2.2) * 0.85 * Math.max(0.75, scaleRef)));
  const cx = x + w / 2, cy = y + h / 2;
  const px = (u) => x + w * u;
  const py = (v) => y + h * v;
  const ln = (u1, v1, u2, v2) => { c.beginPath(); c.moveTo(px(u1), py(v1)); c.lineTo(px(u2), py(v2)); c.stroke(); };
  const cir = (u, v, r, fill) => { c.beginPath(); c.arc(px(u), py(v), Math.min(w, h) * r, 0, Math.PI * 2); fill ? c.fill() : c.stroke(); };
  const ah = (tp, ux, vy, ang, sz, cl) => drawStampHead(c, tp, px(ux), py(vy), ang, sz * Math.max(0.8, scaleRef), cl || baseCol);

  c.save();
  c.setLineDash([]);
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = baseCol;
  c.fillStyle = baseCol;
  c.lineWidth = baseLw;

  const rn = item.rawName;
  const cat = item.cat;

  if (cat === "mini20") {
    if (rn === "stairs") {
      c.beginPath(); c.moveTo(px(0.15), py(0.85));
      c.lineTo(px(0.32), py(0.85)); c.lineTo(px(0.32), py(0.67));
      c.lineTo(px(0.50), py(0.67)); c.lineTo(px(0.50), py(0.49));
      c.lineTo(px(0.68), py(0.49)); c.lineTo(px(0.68), py(0.31));
      c.lineTo(px(0.86), py(0.31)); c.stroke();
      ln(0.20, 0.58, 0.72, 0.16); ah("filled", 0.75, 0.14, -0.68, 9, baseCol);
    } else if (rn === "scaffold") {
      c.strokeRect(px(0.16), py(0.16), w * 0.34, h * 0.70);
      c.strokeRect(px(0.50), py(0.16), w * 0.34, h * 0.70);
      c.lineWidth = baseLw * 0.7;
      ln(0.16, 0.16, 0.50, 0.86); ln(0.50, 0.16, 0.16, 0.86);
      ln(0.50, 0.16, 0.84, 0.86); ln(0.84, 0.16, 0.50, 0.86);
    } else if (rn === "handrail") {
      ln(0.14, 0.86, 0.86, 0.86);
      [0.20, 0.50, 0.80].forEach((u) => ln(u, 0.86, u, 0.28));
      c.lineWidth = baseLw * 1.25; ln(0.18, 0.30, 0.82, 0.30); ln(0.18, 0.56, 0.82, 0.56);
    } else if (rn === "opening") {
      c.fillStyle = "rgba(220,38,38,0.08)"; c.fillRect(px(0.18), py(0.20), w * 0.64, h * 0.60);
      c.strokeRect(px(0.18), py(0.20), w * 0.64, h * 0.60);
      ln(0.18, 0.20, 0.82, 0.80); ln(0.82, 0.20, 0.18, 0.80);
    } else if (rn === "worker") {
      cir(0.50, 0.22, 0.11, false);
      c.fillStyle = "#f59e0b"; c.beginPath(); c.arc(px(0.50), py(0.20), Math.min(w, h) * 0.12, Math.PI, 0); c.fill(); c.stroke();
      c.fillStyle = baseCol;
      ln(0.50, 0.33, 0.50, 0.64); ln(0.50, 0.41, 0.32, 0.56); ln(0.50, 0.41, 0.68, 0.56);
      ln(0.50, 0.64, 0.38, 0.90); ln(0.50, 0.64, 0.62, 0.90);
    } else if (rn === "worker_fall") {
      cir(0.36, 0.26, 0.11, false);
      ln(0.40, 0.36, 0.56, 0.64); ln(0.45, 0.45, 0.24, 0.36); ln(0.45, 0.45, 0.68, 0.32);
      ln(0.56, 0.64, 0.44, 0.88); ln(0.56, 0.64, 0.78, 0.76);
      ln(0.18, 0.18, 0.25, 0.24); ln(0.24, 0.12, 0.29, 0.20);
    } else if (rn === "carry_pipe") {
      cir(0.46, 0.22, 0.10, false);
      ln(0.46, 0.32, 0.46, 0.64); ln(0.46, 0.42, 0.34, 0.50); ln(0.46, 0.42, 0.62, 0.44);
      ln(0.46, 0.64, 0.34, 0.90); ln(0.46, 0.64, 0.58, 0.90);
      c.lineWidth = baseLw * 1.6; ln(0.14, 0.56, 0.86, 0.32);
    } else if (rn === "ladder") {
      ln(0.46, 0.14, 0.24, 0.88); ln(0.54, 0.14, 0.76, 0.88); ln(0.44, 0.14, 0.56, 0.14);
      [0.32, 0.50, 0.68].forEach((v) => ln(0.48 - v * 0.24, v, 0.50, v));
      ln(0.35, 0.56, 0.65, 0.56);
    } else if (rn === "crane") {
      c.strokeRect(px(0.12), py(0.72), w * 0.32, h * 0.16);
      ln(0.34, 0.72, 0.78, 0.16); ln(0.78, 0.16, 0.78, 0.50);
      c.strokeRect(px(0.68), py(0.52), w * 0.20, h * 0.18);
    } else if (rn === "excavator") {
      c.strokeRect(px(0.14), py(0.74), w * 0.42, h * 0.13);
      c.strokeRect(px(0.20), py(0.54), w * 0.28, h * 0.20);
      ln(0.48, 0.60, 0.68, 0.26); ln(0.68, 0.26, 0.84, 0.52);
      c.beginPath(); c.arc(px(0.82), py(0.58), Math.min(w, h) * 0.1, 0, Math.PI); c.stroke();
    } else if (rn === "forklift") {
      c.strokeRect(px(0.16), py(0.46), w * 0.38, h * 0.32);
      cir(0.24, 0.82, 0.08, false); cir(0.46, 0.82, 0.08, false);
      ln(0.60, 0.20, 0.60, 0.82); c.lineWidth = baseLw * 1.4; ln(0.60, 0.76, 0.86, 0.76);
    } else if (rn === "truck") {
      c.strokeRect(px(0.14), py(0.46), w * 0.46, h * 0.28);
      c.strokeRect(px(0.60), py(0.36), w * 0.24, h * 0.38);
      cir(0.28, 0.80, 0.09, false); cir(0.72, 0.80, 0.09, false);
    } else if (rn === "barricade") {
      ln(0.22, 0.30, 0.14, 0.86); ln(0.22, 0.30, 0.30, 0.86);
      ln(0.78, 0.30, 0.70, 0.86); ln(0.78, 0.30, 0.86, 0.86);
      c.strokeStyle = "#eab308"; c.lineWidth = baseLw * 1.5; ln(0.16, 0.42, 0.84, 0.42); ln(0.16, 0.60, 0.84, 0.60);
    } else if (rn === "cone") {
      c.fillStyle = "#ef4444";
      c.beginPath(); c.moveTo(px(0.50), py(0.16)); c.lineTo(px(0.72), py(0.82)); c.lineTo(px(0.28), py(0.82)); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ffffff"; c.fillRect(px(0.39), py(0.48), w * 0.22, h * 0.11);
      ln(0.20, 0.83, 0.80, 0.83);
    } else if (rn === "reel") {
      cir(0.44, 0.54, 0.28, false); cir(0.44, 0.54, 0.10, false);
      ln(0.34, 0.22, 0.54, 0.22); ln(0.30, 0.82, 0.58, 0.82); ln(0.62, 0.68, 0.88, 0.76);
    } else if (rn === "falling_obj") {
      c.strokeRect(px(0.36), py(0.16), w * 0.28, h * 0.24);
      ln(0.50, 0.46, 0.50, 0.82); ah("filled", 0.50, 0.88, Math.PI / 2, 9, baseCol);
      ln(0.30, 0.46, 0.30, 0.68); ln(0.70, 0.46, 0.70, 0.68);
    } else if (rn === "slip") {
      c.fillStyle = "rgba(14,165,233,0.18)";
      c.beginPath(); c.ellipse(cx, py(0.64), w * 0.34, h * 0.18, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(px(0.26), py(0.30)); c.quadraticCurveTo(px(0.52), py(0.62), px(0.78), py(0.26)); c.stroke();
    } else if (rn === "spark") {
      c.fillStyle = "#f97316";
      c.beginPath(); c.moveTo(cx, py(0.20)); c.quadraticCurveTo(px(0.74), py(0.54), cx, py(0.84)); c.quadraticCurveTo(px(0.26), py(0.54), cx, py(0.20)); c.fill(); c.stroke();
      ln(0.20, 0.26, 0.30, 0.34); ln(0.80, 0.26, 0.70, 0.34); ln(0.18, 0.62, 0.28, 0.62); ln(0.82, 0.62, 0.72, 0.62);
    } else if (rn === "electric") {
      c.strokeRect(px(0.22), py(0.16), w * 0.56, h * 0.68);
      c.fillStyle = "#eab308";
      c.beginPath(); c.moveTo(px(0.54), py(0.24)); c.lineTo(px(0.38), py(0.52)); c.lineTo(px(0.52), py(0.52)); c.lineTo(px(0.44), py(0.76)); c.lineTo(px(0.62), py(0.46)); c.lineTo(px(0.49), py(0.46)); c.closePath(); c.fill(); c.stroke();
    } else if (rn === "hazard") {
      c.fillStyle = "#fef08a"; c.strokeStyle = "#dc2626";
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const r = (i % 2 === 0 ? 0.42 : 0.20) * Math.min(w, h);
        const a = (i * Math.PI) / 8;
        const sx = cx + Math.cos(a) * r, sy = cy + Math.sin(a) * r;
        i === 0 ? c.moveTo(sx, sy) : c.lineTo(sx, sy);
      }
      c.closePath(); c.fill(); c.stroke();
    }
  } else if (cat === "stickman") {
    const hd = (u, v, r = 0.10) => cir(u, v, r, false);
    if (rn === "しゃがみ点検") {
      hd(0.44, 0.34); ln(0.44, 0.44, 0.36, 0.65); ln(0.36, 0.65, 0.55, 0.72); ln(0.55, 0.72, 0.50, 0.90);
      ln(0.36, 0.65, 0.30, 0.80); ln(0.30, 0.80, 0.38, 0.90); ln(0.42, 0.50, 0.64, 0.62); ln(0.68, 0.78, 0.88, 0.78);
    } else if (rn === "足元指差し") {
      hd(0.45, 0.20); ln(0.45, 0.30, 0.45, 0.62); ln(0.45, 0.40, 0.30, 0.55); ln(0.45, 0.40, 0.74, 0.68);
      ln(0.45, 0.62, 0.34, 0.90); ln(0.45, 0.62, 0.56, 0.90); cir(0.80, 0.78, 0.06, false);
    } else if (rn === "駆け足") {
      hd(0.56, 0.20); ln(0.54, 0.30, 0.44, 0.60); ln(0.50, 0.40, 0.72, 0.34); ln(0.50, 0.40, 0.28, 0.48);
      ln(0.44, 0.60, 0.68, 0.72); ln(0.68, 0.72, 0.62, 0.90); ln(0.44, 0.60, 0.24, 0.78);
    } else if (rn === "片手挙手") {
      hd(0.50, 0.22); ln(0.50, 0.32, 0.50, 0.64); ln(0.50, 0.40, 0.32, 0.56); ln(0.50, 0.40, 0.72, 0.14);
      ln(0.50, 0.64, 0.38, 0.90); ln(0.50, 0.64, 0.62, 0.90);
    } else if (rn === "誘導旗振り") {
      hd(0.50, 0.22); ln(0.50, 0.32, 0.50, 0.64); ln(0.50, 0.40, 0.24, 0.30); ln(0.50, 0.40, 0.76, 0.34);
      ln(0.50, 0.64, 0.38, 0.90); ln(0.50, 0.64, 0.62, 0.90);
      c.fillStyle = "#dc2626"; c.fillRect(px(0.12), py(0.16), w * 0.14, h * 0.14);
      c.strokeRect(px(0.74), py(0.20), w * 0.14, h * 0.14);
    } else if (rn === "誘導灯照射") {
      hd(0.46, 0.22); ln(0.46, 0.32, 0.46, 0.64); ln(0.46, 0.40, 0.30, 0.55); ln(0.46, 0.40, 0.68, 0.32);
      ln(0.46, 0.64, 0.36, 0.90); ln(0.46, 0.64, 0.58, 0.90);
      c.strokeStyle = "#dc2626"; c.lineWidth = baseLw * 1.6; ln(0.68, 0.32, 0.86, 0.14);
    } else if (rn === "図面確認") {
      hd(0.42, 0.20); ln(0.42, 0.30, 0.42, 0.64); ln(0.42, 0.42, 0.62, 0.46);
      ln(0.42, 0.64, 0.32, 0.90); ln(0.42, 0.64, 0.52, 0.90);
      c.strokeRect(px(0.58), py(0.32), w * 0.26, h * 0.24);
    } else if (rn === "測量レベル") {
      hd(0.32, 0.26); ln(0.32, 0.36, 0.30, 0.64); ln(0.31, 0.44, 0.54, 0.38);
      ln(0.30, 0.64, 0.20, 0.90); ln(0.30, 0.64, 0.40, 0.90);
      c.strokeRect(px(0.56), py(0.32), w * 0.18, h * 0.09);
      ln(0.65, 0.41, 0.54, 0.90); ln(0.65, 0.41, 0.78, 0.90);
    } else if (rn === "標尺保持") {
      hd(0.40, 0.22); ln(0.40, 0.32, 0.40, 0.64); ln(0.40, 0.42, 0.66, 0.42);
      ln(0.40, 0.64, 0.30, 0.90); ln(0.40, 0.64, 0.50, 0.90);
      c.strokeRect(px(0.66), py(0.12), w * 0.10, h * 0.78);
      ln(0.66, 0.32, 0.76, 0.32); ln(0.66, 0.52, 0.76, 0.52); ln(0.66, 0.72, 0.76, 0.72);
    } else if (rn === "介錯ロープ") {
      hd(0.34, 0.26); ln(0.34, 0.36, 0.34, 0.66); ln(0.34, 0.44, 0.54, 0.40);
      ln(0.34, 0.66, 0.24, 0.90); ln(0.34, 0.66, 0.44, 0.90);
      ln(0.54, 0.40, 0.80, 0.20); c.strokeRect(px(0.72), py(0.10), w * 0.18, h * 0.14);
    } else if (rn === "無線通話") {
      hd(0.50, 0.22); ln(0.50, 0.32, 0.50, 0.64); ln(0.50, 0.42, 0.66, 0.26); ln(0.50, 0.42, 0.34, 0.58);
      ln(0.50, 0.64, 0.38, 0.90); ln(0.50, 0.64, 0.62, 0.90);
      c.fillRect(px(0.63), py(0.18), w * 0.08, h * 0.12);
    } else if (rn === "脚立作業") {
      ln(0.64, 0.24, 0.46, 0.90); ln(0.68, 0.24, 0.86, 0.90); ln(0.54, 0.60, 0.78, 0.60);
      hd(0.46, 0.16, 0.08); ln(0.46, 0.24, 0.48, 0.48); ln(0.47, 0.32, 0.66, 0.26);
      ln(0.48, 0.48, 0.55, 0.60); ln(0.48, 0.48, 0.42, 0.66);
    } else if (rn === "安全フック1") {
      ln(0.14, 0.14, 0.86, 0.14); hd(0.48, 0.32); ln(0.48, 0.42, 0.48, 0.68);
      ln(0.48, 0.48, 0.68, 0.16); ln(0.48, 0.68, 0.36, 0.90); ln(0.48, 0.68, 0.60, 0.90);
      c.setLineDash([3, 2]); ln(0.48, 0.56, 0.70, 0.14); c.setLineDash([]);
    } else if (rn === "安全フック2") {
      ln(0.14, 0.50, 0.86, 0.50); hd(0.42, 0.22); ln(0.42, 0.32, 0.42, 0.64);
      ln(0.42, 0.42, 0.64, 0.48); ln(0.42, 0.64, 0.32, 0.90); ln(0.42, 0.64, 0.52, 0.90);
      c.setLineDash([3, 2]); ln(0.42, 0.54, 0.74, 0.50); c.setLineDash([]);
    } else if (rn === "安全フック3") {
      ln(0.12, 0.20, 0.88, 0.20); hd(0.50, 0.34); ln(0.50, 0.44, 0.50, 0.68);
      ln(0.50, 0.68, 0.38, 0.90); ln(0.50, 0.68, 0.62, 0.90);
      c.setLineDash([3, 2]); ln(0.50, 0.56, 0.26, 0.20); ln(0.50, 0.56, 0.74, 0.20); c.setLineDash([]);
    } else if (rn === "よろけヒヤリ") {
      hd(0.34, 0.24); ln(0.38, 0.34, 0.56, 0.64); ln(0.44, 0.44, 0.20, 0.34); ln(0.44, 0.44, 0.68, 0.30);
      ln(0.56, 0.64, 0.46, 0.90); ln(0.56, 0.64, 0.78, 0.74);
    } else if (rn === "スリップ転倒") {
      hd(0.26, 0.38); ln(0.34, 0.44, 0.60, 0.62); ln(0.44, 0.50, 0.32, 0.24);
      ln(0.60, 0.62, 0.84, 0.46); ln(0.60, 0.62, 0.82, 0.72); ln(0.20, 0.86, 0.86, 0.86);
    } else if (rn === "転倒") {
      hd(0.22, 0.74); ln(0.32, 0.76, 0.66, 0.78); ln(0.44, 0.76, 0.36, 0.60);
      ln(0.66, 0.78, 0.86, 0.68); ln(0.66, 0.78, 0.86, 0.86);
    } else if (rn === "高所転落") {
      ln(0.12, 0.34, 0.46, 0.34); ln(0.46, 0.34, 0.46, 0.90);
      hd(0.72, 0.74); ln(0.70, 0.64, 0.62, 0.36); ln(0.66, 0.54, 0.84, 0.60);
      ln(0.62, 0.36, 0.54, 0.20); ln(0.62, 0.36, 0.74, 0.20);
    } else if (rn === "長尺単独運搬") {
      hd(0.50, 0.22); ln(0.50, 0.32, 0.50, 0.64); ln(0.50, 0.42, 0.36, 0.36); ln(0.50, 0.42, 0.64, 0.36);
      ln(0.50, 0.64, 0.38, 0.90); ln(0.50, 0.64, 0.62, 0.90);
      c.lineWidth = baseLw * 1.5; ln(0.12, 0.34, 0.88, 0.34);
    } else if (rn === "開口転落") {
      ln(0.12, 0.70, 0.36, 0.70); ln(0.68, 0.70, 0.88, 0.70);
      hd(0.52, 0.34); ln(0.52, 0.44, 0.52, 0.74); ln(0.52, 0.52, 0.34, 0.40); ln(0.52, 0.52, 0.70, 0.40);
      ln(0.52, 0.74, 0.46, 0.92); ln(0.52, 0.74, 0.60, 0.92);
    } else if (rn === "開口つまずき") {
      ln(0.12, 0.82, 0.44, 0.82); ln(0.72, 0.82, 0.88, 0.82);
      hd(0.56, 0.26); ln(0.52, 0.36, 0.38, 0.62); ln(0.48, 0.44, 0.72, 0.46);
      ln(0.38, 0.62, 0.44, 0.82); ln(0.38, 0.62, 0.22, 0.80);
    } else if (rn === "段差躓き") {
      ln(0.12, 0.86, 0.52, 0.86); ln(0.52, 0.86, 0.52, 0.74); ln(0.52, 0.74, 0.88, 0.74);
      hd(0.62, 0.26); ln(0.56, 0.35, 0.40, 0.62); ln(0.50, 0.44, 0.74, 0.46);
      ln(0.40, 0.62, 0.50, 0.84); ln(0.40, 0.62, 0.24, 0.84);
    } else if (rn === "2人共同運搬") {
      hd(0.26, 0.26, 0.08); ln(0.26, 0.34, 0.26, 0.64); ln(0.26, 0.64, 0.18, 0.88); ln(0.26, 0.64, 0.34, 0.88);
      hd(0.74, 0.26, 0.08); ln(0.74, 0.34, 0.74, 0.64); ln(0.74, 0.64, 0.66, 0.88); ln(0.74, 0.64, 0.82, 0.88);
      c.lineWidth = baseLw * 1.5; ln(0.22, 0.48, 0.78, 0.48);
    } else if (rn === "資材抱え") {
      hd(0.40, 0.20); ln(0.40, 0.30, 0.40, 0.64); ln(0.40, 0.44, 0.58, 0.50);
      ln(0.40, 0.64, 0.30, 0.90); ln(0.40, 0.64, 0.50, 0.90);
      c.strokeRect(px(0.52), py(0.36), w * 0.26, h * 0.24);
    } else if (rn === "台車押し1") {
      hd(0.26, 0.22); ln(0.26, 0.32, 0.26, 0.64); ln(0.26, 0.42, 0.46, 0.46);
      ln(0.26, 0.64, 0.18, 0.88); ln(0.26, 0.64, 0.34, 0.88);
      ln(0.46, 0.42, 0.46, 0.76); ln(0.46, 0.76, 0.86, 0.76); cir(0.54, 0.84, 0.06, false); cir(0.78, 0.84, 0.06, false);
    } else if (rn === "台車押し2") {
      hd(0.24, 0.26); ln(0.24, 0.36, 0.20, 0.64); ln(0.23, 0.44, 0.44, 0.46);
      ln(0.20, 0.64, 0.12, 0.88); ln(0.20, 0.64, 0.32, 0.88);
      ln(0.44, 0.42, 0.44, 0.76); ln(0.44, 0.76, 0.88, 0.76);
      c.strokeRect(px(0.50), py(0.46), w * 0.32, h * 0.30); cir(0.54, 0.84, 0.06, false); cir(0.80, 0.84, 0.06, false);
    } else if (rn === "台車押し3") {
      hd(0.26, 0.24); ln(0.26, 0.34, 0.26, 0.64); ln(0.26, 0.44, 0.46, 0.56);
      ln(0.26, 0.64, 0.18, 0.88); ln(0.26, 0.64, 0.34, 0.88);
      ln(0.42, 0.76, 0.86, 0.76); ln(0.38, 0.66, 0.90, 0.66);
      cir(0.50, 0.84, 0.06, false); cir(0.78, 0.84, 0.06, false);
    } else if (rn === "一輪車運搬") {
      hd(0.26, 0.22); ln(0.26, 0.32, 0.26, 0.64); ln(0.26, 0.44, 0.46, 0.56);
      ln(0.26, 0.64, 0.18, 0.88); ln(0.26, 0.64, 0.34, 0.88);
      ln(0.44, 0.56, 0.76, 0.74); c.beginPath(); c.moveTo(px(0.52), py(0.56)); c.lineTo(px(0.84), py(0.56)); c.lineTo(px(0.74), py(0.74)); c.closePath(); c.stroke();
      cir(0.78, 0.82, 0.08, false);
    } else if (rn === "座っている") {
      c.strokeRect(px(0.26), py(0.64), w * 0.24, h * 0.24);
      hd(0.42, 0.26); ln(0.42, 0.36, 0.42, 0.64); ln(0.42, 0.46, 0.58, 0.56); ln(0.42, 0.64, 0.62, 0.64); ln(0.62, 0.64, 0.62, 0.88);
    } else if (rn === "測っている様子") {
      hd(0.34, 0.30); ln(0.34, 0.40, 0.30, 0.66); ln(0.33, 0.48, 0.52, 0.62);
      ln(0.30, 0.66, 0.22, 0.88); ln(0.30, 0.66, 0.40, 0.88);
      ln(0.52, 0.64, 0.88, 0.64); ln(0.88, 0.58, 0.88, 0.70);
    } else if (rn === "丸のこ使用") {
      hd(0.32, 0.24); ln(0.32, 0.34, 0.32, 0.64); ln(0.32, 0.44, 0.56, 0.54);
      ln(0.32, 0.64, 0.22, 0.88); ln(0.32, 0.64, 0.42, 0.88);
      ln(0.48, 0.64, 0.88, 0.64); cir(0.64, 0.58, 0.09, false);
    } else if (rn === "引っ張っている") {
      hd(0.30, 0.24); ln(0.32, 0.34, 0.44, 0.64); ln(0.38, 0.44, 0.62, 0.44);
      ln(0.44, 0.64, 0.26, 0.88); ln(0.44, 0.64, 0.58, 0.88); ln(0.62, 0.44, 0.90, 0.44);
    } else if (rn === "切断中") {
      hd(0.30, 0.24); ln(0.30, 0.34, 0.30, 0.64); ln(0.30, 0.44, 0.52, 0.46);
      ln(0.30, 0.64, 0.20, 0.88); ln(0.30, 0.64, 0.40, 0.88);
      c.strokeRect(px(0.52), py(0.40), w * 0.16, h * 0.12); ln(0.68, 0.46, 0.90, 0.46);
    } else if (rn === "紐を縛っている") {
      hd(0.38, 0.32); ln(0.36, 0.42, 0.32, 0.66); ln(0.36, 0.50, 0.58, 0.64);
      ln(0.32, 0.66, 0.22, 0.88); ln(0.32, 0.66, 0.44, 0.88);
      cir(0.66, 0.70, 0.08, false); ln(0.58, 0.76, 0.76, 0.64);
    } else {
      hd(0.50, 0.20); ln(0.50, 0.30, 0.50, 0.64); ln(0.50, 0.40, 0.32, 0.56); ln(0.50, 0.40, 0.68, 0.56);
      ln(0.50, 0.64, 0.38, 0.90); ln(0.50, 0.64, 0.62, 0.90);
    }
  } else if (cat === "arrow") {
    if (rn === "標準直進矢印") {
      ln(0.10, 0.50, 0.82, 0.50); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "太線強調矢印") {
      c.lineWidth = baseLw * 2.2; ln(0.10, 0.50, 0.76, 0.50); ah("filled", 0.92, 0.50, 0, 15);
    } else if (rn === "白抜き三角") {
      ln(0.10, 0.50, 0.78, 0.50); ah("open", 0.90, 0.50, 0, 12);
    } else if (rn === "ステルス矢印") {
      ln(0.10, 0.50, 0.80, 0.50); ah("stealth", 0.90, 0.50, 0, 12);
    } else if (rn === "片羽根矢印") {
      ln(0.10, 0.55, 0.86, 0.55); ah("harpoon", 0.90, 0.55, 0, 13);
    } else if (rn === "二重進行矢印") {
      ln(0.10, 0.50, 0.72, 0.50); ah("filled", 0.77, 0.50, 0, 10); ah("filled", 0.91, 0.50, 0, 10);
    } else if (rn === "両向き離隔矢印") {
      ln(0.18, 0.50, 0.82, 0.50); ah("filled", 0.10, 0.50, Math.PI, 10); ah("filled", 0.90, 0.50, 0, 10);
    } else if (rn === "寸法止線両矢印") {
      ln(0.12, 0.25, 0.12, 0.75); ln(0.88, 0.25, 0.88, 0.75); ln(0.18, 0.50, 0.82, 0.50);
      ah("filled", 0.12, 0.50, Math.PI, 9); ah("filled", 0.88, 0.50, 0, 9);
    } else if (rn === "建築斜線両矢印") {
      ln(0.08, 0.50, 0.92, 0.50); ln(0.18, 0.25, 0.18, 0.75); ln(0.82, 0.25, 0.82, 0.75);
      ln(0.12, 0.65, 0.24, 0.35); ln(0.76, 0.65, 0.88, 0.35);
    } else if (rn === "始点黒丸矢印") {
      cir(0.15, 0.50, 0.09, true); ln(0.15, 0.50, 0.82, 0.50); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "始点白丸矢印") {
      ln(0.22, 0.50, 0.82, 0.50); cir(0.15, 0.50, 0.09, false); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "始点四角矢印") {
      const s = Math.max(6, Math.min(w, h) * 0.16);
      c.fillRect(px(0.10), cy - s / 2, s, s); ln(0.15, 0.50, 0.82, 0.50); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "破線予定動線") {
      c.setLineDash([6, 4]); ln(0.10, 0.50, 0.80, 0.50); c.setLineDash([]); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "一点鎖線移動") {
      c.setLineDash([10, 3, 2, 3]); ln(0.10, 0.50, 0.80, 0.50); c.setLineDash([]); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "波線振動矢印") {
      c.beginPath(); c.moveTo(px(0.10), cy);
      for (let i = 0; i < 6; i++) c.quadraticCurveTo(px(0.16 + i * 0.11), cy + (i % 2 ? h * 0.18 : -h * 0.18), px(0.21 + i * 0.11), cy);
      c.stroke(); ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "ジグザグ衝撃") {
      c.beginPath(); c.moveTo(px(0.10), cy); c.lineTo(px(0.28), py(0.24)); c.lineTo(px(0.46), py(0.76)); c.lineTo(px(0.64), py(0.26)); c.lineTo(px(0.80), cy); c.stroke();
      ah("filled", 0.90, 0.50, 0, 11);
    } else if (rn === "上向き揚重矢印") {
      ln(0.50, 0.88, 0.50, 0.22); ah("filled", 0.50, 0.12, -Math.PI / 2, 11);
    } else if (rn === "下向き落下矢印") {
      ln(0.50, 0.12, 0.50, 0.78); ah("filled", 0.50, 0.88, Math.PI / 2, 11);
    } else if (rn === "右斜め上矢印") {
      ln(0.18, 0.84, 0.76, 0.24); ah("filled", 0.83, 0.17, -Math.PI / 4, 11);
    } else if (rn === "右斜め下矢印") {
      ln(0.18, 0.16, 0.76, 0.76); ah("filled", 0.83, 0.83, Math.PI / 4, 11);
    } else if (rn === "右カーブ旋回") {
      const r = Math.min(w, h) * 0.36;
      c.beginPath(); c.arc(cx, py(0.70), r, Math.PI, -0.15); c.stroke();
      drawStampHead(c, "filled", cx + r, py(0.70), Math.PI / 2.2, 10 * Math.max(0.8, scaleRef), baseCol);
    } else if (rn === "左カーブ旋回") {
      const r = Math.min(w, h) * 0.36;
      c.beginPath(); c.arc(cx, py(0.70), r, 0, Math.PI + 0.15, true); c.stroke();
      drawStampHead(c, "filled", cx - r, py(0.70), Math.PI / 1.8, 10 * Math.max(0.8, scaleRef), baseCol);
    } else if (rn === "円弧回転矢印") {
      const r = Math.min(w, h) * 0.34;
      c.beginPath(); c.arc(cx, cy, r, 0.4, Math.PI * 1.85); c.stroke();
      drawStampHead(c, "filled", cx + r * 0.95, cy - r * 0.2, Math.PI / 3, 10 * Math.max(0.8, scaleRef), baseCol);
    } else if (rn === "往復反復矢印") {
      ln(0.14, 0.35, 0.80, 0.35); ah("filled", 0.88, 0.35, 0, 9);
      ln(0.86, 0.67, 0.20, 0.67); ah("filled", 0.12, 0.67, Math.PI, 9);
    } else if (rn === "Uターン折返し") {
      ln(0.14, 0.30, 0.66, 0.30); c.beginPath(); c.arc(px(0.66), cy, h * 0.20, -Math.PI / 2, Math.PI / 2); c.stroke();
      ln(0.66, 0.70, 0.22, 0.70); ah("filled", 0.14, 0.70, Math.PI, 10);
    }
  } else if (cat === "line_part") {
    if (rn === "仮囲いパネル") {
      c.strokeRect(px(0.08), py(0.22), w * 0.84, h * 0.56);
      [0.29, 0.50, 0.71].forEach((u) => ln(u, 0.22, u, 0.78));
    } else if (rn === "単管バリケード") {
      ln(0.18, 0.26, 0.10, 0.86); ln(0.18, 0.26, 0.26, 0.86);
      ln(0.82, 0.26, 0.74, 0.86); ln(0.82, 0.26, 0.90, 0.86);
      c.strokeStyle = "#eab308"; c.lineWidth = baseLw * 1.4; ln(0.14, 0.42, 0.86, 0.42); ln(0.14, 0.60, 0.86, 0.60);
    } else if (rn === "コーンバー連結") {
      c.fillStyle = "#ef4444";
      [[0.18, 0.10, 0.26], [0.82, 0.74, 0.90]].forEach(([t, l, r]) => {
        c.beginPath(); c.moveTo(px(t), py(0.28)); c.lineTo(px(r), py(0.86)); c.lineTo(px(l), py(0.86)); c.closePath(); c.fill(); c.stroke();
      });
      c.strokeStyle = "#eab308"; c.lineWidth = baseLw * 1.6; ln(0.18, 0.36, 0.82, 0.36);
    } else if (rn === "親綱ライフライン") {
      ln(0.14, 0.22, 0.14, 0.86); ln(0.86, 0.22, 0.86, 0.86);
      c.beginPath(); c.moveTo(px(0.14), py(0.38)); c.quadraticCurveTo(cx, py(0.56), px(0.86), py(0.38)); c.stroke();
      cir(0.50, 0.58, 0.07, false);
    } else if (rn === "安全ネット帯") {
      c.strokeRect(px(0.08), py(0.26), w * 0.84, h * 0.48);
      c.lineWidth = baseLw * 0.6;
      for (let u = 0.14; u <= 0.80; u += 0.16) { ln(u, 0.26, u + 0.12, 0.74); ln(u + 0.12, 0.26, u, 0.74); }
    } else if (rn === "立入禁止テープ") {
      c.fillStyle = "#facc15"; c.fillRect(px(0.08), py(0.35), w * 0.84, h * 0.30);
      c.strokeRect(px(0.08), py(0.35), w * 0.84, h * 0.30);
      for (let u = 0.16; u <= 0.82; u += 0.16) ln(u, 0.65, u + 0.10, 0.35);
    } else if (rn === "給水管ライン" || rn === "排水管ライン" || rn === "ガス管ライン") {
      const sym = rn === "給水管ライン" ? "W" : rn === "排水管ライン" ? "D" : "G";
      if (rn === "排水管ライン") c.setLineDash([6, 3]);
      ln(0.06, 0.50, 0.38, 0.50); ln(0.62, 0.50, 0.94, 0.50); c.setLineDash([]);
      c.font = "bold " + Math.round(Math.min(w, h) * 0.34) + "px sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(sym, cx, cy);
    } else if (rn === "電気配線ライン") {
      ln(0.06, 0.50, 0.40, 0.50); ln(0.60, 0.50, 0.94, 0.50);
      c.beginPath(); c.moveTo(px(0.54), py(0.22)); c.lineTo(px(0.44), py(0.52)); c.lineTo(px(0.55), py(0.52)); c.lineTo(px(0.46), py(0.80)); c.stroke();
    } else if (rn === "隅肉溶接ビード") {
      ln(0.08, 0.66, 0.92, 0.66);
      [0.20, 0.45, 0.70].forEach((u) => {
        c.beginPath(); c.moveTo(px(u), py(0.66)); c.lineTo(px(u), py(0.34)); c.lineTo(px(u + 0.14), py(0.66)); c.closePath(); c.stroke();
      });
    } else if (rn === "地盤GLライン") {
      c.lineWidth = baseLw * 1.3; ln(0.06, 0.42, 0.94, 0.42); c.lineWidth = baseLw * 0.75;
      [0.18, 0.44, 0.70].forEach((u) => { ln(u, 0.42, u - 0.08, 0.70); ln(u + 0.08, 0.42, u, 0.70); });
    } else if (rn === "破断省略ライン") {
      c.beginPath(); c.moveTo(px(0.06), cy); c.lineTo(px(0.40), cy); c.lineTo(px(0.46), py(0.20)); c.lineTo(px(0.54), py(0.80)); c.lineTo(px(0.60), cy); c.lineTo(px(0.94), cy); c.stroke();
    } else if (rn === "通り芯センター") {
      c.setLineDash([8, 3, 2, 3]); ln(0.06, 0.50, 0.66, 0.50); c.setLineDash([]);
      cir(0.80, 0.50, 0.22, false);
      c.font = "bold " + Math.round(Math.min(w, h) * 0.22) + "px sans-serif";
      c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("X1", px(0.80), cy);
    } else if (rn === "敷地境界線") {
      c.setLineDash([8, 3, 2, 3, 2, 3]); ln(0.06, 0.50, 0.94, 0.50); c.setLineDash([]);
      const s = Math.max(8, Math.min(w, h) * 0.22);
      c.fillStyle = "#ffffff"; c.fillRect(cx - s / 2, cy - s / 2, s, s); c.strokeRect(cx - s / 2, cy - s / 2, s, s);
    }
  } else if (cat === "sign_mark") {
    const drawWarnTri = () => {
      c.fillStyle = "#fef08a"; c.strokeStyle = "#ca8a04"; c.lineWidth = baseLw * 1.1;
      c.beginPath(); c.moveTo(cx, py(0.10)); c.lineTo(px(0.88), py(0.86)); c.lineTo(px(0.12), py(0.86)); c.closePath(); c.fill(); c.stroke();
      c.strokeStyle = "#0f172a"; c.fillStyle = "#0f172a"; c.lineWidth = baseLw * 0.9;
    };
    const drawBanCircle = () => {
      c.fillStyle = "#fef2f2"; c.strokeStyle = "#dc2626"; c.lineWidth = baseLw * 1.2;
      cir(0.50, 0.50, 0.38, true); cir(0.50, 0.50, 0.38, false);
    };
    const drawBlueCircle = () => {
      c.fillStyle = "#eff6ff"; c.strokeStyle = "#2563eb"; c.lineWidth = baseLw * 1.15;
      cir(0.50, 0.50, 0.38, true); cir(0.50, 0.50, 0.38, false);
      c.strokeStyle = "#1d4ed8"; c.fillStyle = "#1d4ed8"; c.lineWidth = baseLw * 0.9;
    };
    if (rn === "立入禁止標識") {
      drawBanCircle(); c.strokeStyle = "#0f172a"; c.lineWidth = baseLw * 0.9;
      cir(0.50, 0.33, 0.07, false); ln(0.50, 0.40, 0.50, 0.62); ln(0.38, 0.48, 0.62, 0.48); ln(0.50, 0.62, 0.42, 0.76); ln(0.50, 0.62, 0.58, 0.76);
      c.strokeStyle = "#dc2626"; c.lineWidth = baseLw * 1.2; ln(0.26, 0.26, 0.74, 0.74);
    } else if (rn === "火気厳禁標識") {
      drawBanCircle(); c.fillStyle = "#f97316";
      c.beginPath(); c.moveTo(cx, py(0.26)); c.quadraticCurveTo(px(0.66), py(0.52), cx, py(0.74)); c.quadraticCurveTo(px(0.34), py(0.52), cx, py(0.26)); c.fill();
      c.strokeStyle = "#dc2626"; c.lineWidth = baseLw * 1.2; ln(0.26, 0.26, 0.74, 0.74);
    } else if (rn === "感電注意標識") {
      drawWarnTri(); c.beginPath(); c.moveTo(px(0.53), py(0.32)); c.lineTo(px(0.42), py(0.56)); c.lineTo(px(0.52), py(0.56)); c.lineTo(px(0.46), py(0.78)); c.stroke();
    } else if (rn === "墜落注意標識") {
      drawWarnTri(); ln(0.30, 0.58, 0.48, 0.58); cir(0.58, 0.46, 0.05, true); ln(0.56, 0.52, 0.64, 0.74);
    } else if (rn === "頭上注意標識") {
      drawWarnTri(); c.fillRect(cx - w * 0.07, py(0.34), w * 0.14, h * 0.11); ln(0.50, 0.48, 0.50, 0.76); ah("filled", 0.50, 0.78, Math.PI / 2, 7, "#0f172a");
    } else if (rn === "足元注意標識") {
      drawWarnTri(); ln(0.28, 0.76, 0.50, 0.76); ln(0.50, 0.76, 0.50, 0.64); ln(0.50, 0.64, 0.72, 0.64); ln(0.44, 0.42, 0.48, 0.72);
    } else if (rn === "開口部注意") {
      drawWarnTri(); ln(0.28, 0.74, 0.42, 0.74); ln(0.58, 0.74, 0.72, 0.74);
      c.strokeStyle = "#dc2626"; ln(0.50, 0.40, 0.50, 0.76); ah("filled", 0.50, 0.78, Math.PI / 2, 7, "#dc2626");
    } else if (rn === "重機接触注意") {
      drawWarnTri(); c.strokeRect(px(0.34), py(0.64), w * 0.24, h * 0.12); ln(0.56, 0.66, 0.68, 0.46);
    } else if (rn === "クレーン下禁止") {
      drawBanCircle(); c.strokeStyle = "#0f172a"; c.lineWidth = baseLw * 0.9;
      ln(0.50, 0.20, 0.50, 0.40); c.strokeRect(px(0.38), py(0.40), w * 0.24, h * 0.14); cir(0.50, 0.68, 0.06, true);
      c.strokeStyle = "#dc2626"; c.lineWidth = baseLw * 1.2; ln(0.26, 0.26, 0.74, 0.74);
    } else if (rn === "ヘルメット着用") {
      drawBlueCircle(); c.beginPath(); c.arc(cx, py(0.56), Math.min(w, h) * 0.22, Math.PI, 0); c.closePath(); c.stroke(); ln(0.24, 0.56, 0.76, 0.56);
    } else if (rn === "安全帯使用") {
      drawBlueCircle(); ln(0.38, 0.30, 0.62, 0.70); ln(0.62, 0.30, 0.38, 0.70); ln(0.36, 0.54, 0.64, 0.54);
    } else if (rn === "保護メガネ着用") {
      drawBlueCircle(); c.strokeRect(px(0.28), py(0.42), w * 0.18, h * 0.16); c.strokeRect(px(0.54), py(0.42), w * 0.18, h * 0.16); ln(0.46, 0.48, 0.54, 0.48);
    } else if (rn === "消火器標識") {
      c.fillStyle = "#fef2f2"; c.strokeStyle = "#dc2626"; c.fillRect(px(0.20), py(0.12), w * 0.60, h * 0.76); c.strokeRect(px(0.20), py(0.12), w * 0.60, h * 0.76);
      c.fillStyle = "#dc2626"; c.fillRect(px(0.40), py(0.34), w * 0.20, h * 0.44); ln(0.40, 0.28, 0.62, 0.24);
    } else if (rn === "AED設置標識") {
      c.fillStyle = "#ecfdf5"; c.strokeStyle = "#16a34a"; c.fillRect(px(0.16), py(0.14), w * 0.68, h * 0.72); c.strokeRect(px(0.16), py(0.14), w * 0.68, h * 0.72);
      c.fillStyle = "#16a34a"; c.font = "bold " + Math.round(Math.min(w, h) * 0.2) + "px sans-serif"; c.textAlign = "center"; c.fillText("AED", cx, py(0.44));
      c.fillStyle = "#dc2626"; cir(0.50, 0.66, 0.10, true);
    } else if (rn === "救急箱標識") {
      c.fillStyle = "#ffffff"; c.strokeStyle = "#16a34a"; c.fillRect(px(0.18), py(0.16), w * 0.64, h * 0.68); c.strokeRect(px(0.18), py(0.16), w * 0.64, h * 0.68);
      c.fillStyle = "#16a34a"; c.fillRect(cx - w * 0.06, py(0.28), w * 0.12, h * 0.44); c.fillRect(px(0.32), cy - h * 0.06, w * 0.36, h * 0.12);
    }
  } else if (cat === "temp_safety") {
    if (rn === "枠組足場スパン") {
      c.strokeRect(px(0.18), py(0.14), w * 0.64, h * 0.36); c.strokeRect(px(0.18), py(0.50), w * 0.64, h * 0.36);
      c.lineWidth = baseLw * 0.7; ln(0.18, 0.14, 0.82, 0.50); ln(0.82, 0.14, 0.18, 0.50); ln(0.18, 0.50, 0.82, 0.86); ln(0.82, 0.50, 0.18, 0.86);
    } else if (rn === "ローリングタワー") {
      c.strokeRect(px(0.26), py(0.20), w * 0.48, h * 0.56); ln(0.26, 0.48, 0.74, 0.48);
      ln(0.26, 0.20, 0.74, 0.48); cir(0.30, 0.84, 0.06, false); cir(0.70, 0.84, 0.06, false);
      ln(0.26, 0.68, 0.14, 0.84); ln(0.74, 0.68, 0.86, 0.84);
    } else if (rn === "単管パイプ") {
      ln(0.16, 0.66, 0.78, 0.22); ln(0.22, 0.76, 0.84, 0.32);
      cir(0.19, 0.71, 0.06, false); cir(0.81, 0.27, 0.06, false);
    } else if (rn === "直交クランプ") {
      cir(0.42, 0.46, 0.18, false); cir(0.58, 0.58, 0.18, false);
      c.fillRect(px(0.66), py(0.28), w * 0.12, h * 0.12);
    } else if (rn === "ジャッキベース") {
      c.lineWidth = baseLw * 1.4; ln(0.22, 0.84, 0.78, 0.84); c.lineWidth = baseLw;
      ln(0.50, 0.84, 0.50, 0.18); ln(0.30, 0.52, 0.70, 0.52);
      [0.30, 0.40, 0.64, 0.72].forEach((v) => ln(0.44, v, 0.56, v));
    } else if (rn === "壁つなぎ金具") {
      c.strokeRect(px(0.12), py(0.16), w * 0.14, h * 0.68);
      cir(0.32, 0.50, 0.07, false); ln(0.38, 0.50, 0.86, 0.50); ln(0.82, 0.24, 0.82, 0.76);
    } else if (rn === "落下物防護棚") {
      ln(0.26, 0.14, 0.26, 0.88); ln(0.26, 0.54, 0.84, 0.26); ln(0.26, 0.74, 0.66, 0.35);
    } else if (rn === "敷鉄板養生") {
      c.strokeRect(px(0.14), py(0.24), w * 0.72, h * 0.52);
      [[0.22, 0.34], [0.78, 0.34], [0.22, 0.66], [0.78, 0.66]].forEach(([u, v]) => cir(u, v, 0.03, true));
    } else if (rn === "プラシキ養生") {
      c.strokeRect(px(0.14), py(0.24), w * 0.72, h * 0.52);
      for (let u = 0.28; u <= 0.72; u += 0.14) ln(u, 0.32, u, 0.68);
    } else if (rn === "仮設分電盤") {
      ln(0.18, 0.22, 0.82, 0.22); c.strokeRect(px(0.24), py(0.22), w * 0.52, h * 0.54);
      ln(0.36, 0.76, 0.36, 0.88); ln(0.64, 0.76, 0.64, 0.88);
      ln(0.52, 0.32, 0.44, 0.50); ln(0.44, 0.50, 0.54, 0.50); ln(0.54, 0.50, 0.46, 0.66);
    } else if (rn === "電工ドラム") {
      cir(0.50, 0.52, 0.28, false);
      [[0.43, 0.45], [0.57, 0.45], [0.43, 0.59], [0.57, 0.59]].forEach(([u, v]) => cir(u, v, 0.03, true));
      ln(0.36, 0.20, 0.64, 0.20); ln(0.28, 0.82, 0.72, 0.82);
    } else if (rn === "回転灯保安灯") {
      c.fillStyle = "#ef4444"; c.beginPath(); c.arc(cx, py(0.66), Math.min(w, h) * 0.22, Math.PI, 0); c.closePath(); c.fill(); c.stroke();
      c.strokeRect(px(0.32), py(0.66), w * 0.36, h * 0.14);
      ln(0.50, 0.16, 0.50, 0.30); ln(0.22, 0.28, 0.32, 0.38); ln(0.78, 0.28, 0.68, 0.38);
    } else if (rn === "工事黒板") {
      c.fillStyle = "#065f46"; c.fillRect(px(0.16), py(0.22), w * 0.68, h * 0.56); c.strokeRect(px(0.16), py(0.22), w * 0.68, h * 0.56);
      c.strokeStyle = "#ffffff"; c.lineWidth = baseLw * 0.7; ln(0.22, 0.38, 0.78, 0.38); ln(0.22, 0.54, 0.78, 0.54); ln(0.40, 0.22, 0.40, 0.78);
    } else if (rn === "朝礼指揮台") {
      c.strokeRect(px(0.20), py(0.44), w * 0.44, h * 0.40); c.strokeRect(px(0.64), py(0.64), w * 0.20, h * 0.20);
      ln(0.20, 0.44, 0.20, 0.20); ln(0.64, 0.44, 0.64, 0.20); ln(0.20, 0.20, 0.64, 0.20);
    } else if (rn === "カラーコーン") {
      c.fillStyle = "#ef4444"; c.beginPath(); c.moveTo(cx, py(0.16)); c.lineTo(px(0.74), py(0.82)); c.lineTo(px(0.26), py(0.82)); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#ffffff"; c.fillRect(px(0.38), py(0.48), w * 0.24, h * 0.12); ln(0.18, 0.83, 0.82, 0.83);
    }
  } else if (cat === "arch_rc") {
    if (rn === "RC柱断面") {
      c.strokeRect(px(0.20), py(0.16), w * 0.60, h * 0.68); c.strokeRect(px(0.28), py(0.24), w * 0.44, h * 0.52);
      [[0.32,0.28],[0.68,0.28],[0.32,0.72],[0.68,0.72],[0.50,0.28],[0.50,0.72]].forEach(([u,v]) => cir(u, v, 0.035, true));
    } else if (rn === "RC梁T型断面") {
      c.beginPath(); c.moveTo(px(0.12), py(0.18)); c.lineTo(px(0.88), py(0.18)); c.lineTo(px(0.88), py(0.36)); c.lineTo(px(0.66), py(0.36)); c.lineTo(px(0.66), py(0.84)); c.lineTo(px(0.34), py(0.84)); c.lineTo(px(0.34), py(0.36)); c.lineTo(px(0.12), py(0.36)); c.closePath(); c.stroke();
      [[0.40,0.76],[0.60,0.76],[0.40,0.28],[0.60,0.28]].forEach(([u,v]) => cir(u, v, 0.035, true));
    } else if (rn === "独立フーチング") {
      c.beginPath(); c.moveTo(px(0.40), py(0.16)); c.lineTo(px(0.60), py(0.16)); c.lineTo(px(0.60), py(0.48)); c.lineTo(px(0.84), py(0.64)); c.lineTo(px(0.84), py(0.84)); c.lineTo(px(0.16), py(0.84)); c.lineTo(px(0.16), py(0.64)); c.lineTo(px(0.40), py(0.48)); c.closePath(); c.stroke();
    } else if (rn === "布基礎断面") {
      c.beginPath(); c.moveTo(px(0.42), py(0.16)); c.lineTo(px(0.58), py(0.16)); c.lineTo(px(0.58), py(0.64)); c.lineTo(px(0.84), py(0.64)); c.lineTo(px(0.84), py(0.84)); c.lineTo(px(0.16), py(0.84)); c.lineTo(px(0.16), py(0.64)); c.lineTo(px(0.42), py(0.64)); c.closePath(); c.stroke();
    } else if (rn === "べた基礎耐圧盤") {
      c.beginPath(); c.moveTo(px(0.14), py(0.22)); c.lineTo(px(0.28), py(0.22)); c.lineTo(px(0.28), py(0.56)); c.lineTo(px(0.38), py(0.64)); c.lineTo(px(0.86), py(0.64)); c.lineTo(px(0.86), py(0.84)); c.lineTo(px(0.14), py(0.84)); c.closePath(); c.stroke();
    } else if (rn === "既製杭断面") {
      cir(0.50, 0.50, 0.36, false); cir(0.50, 0.50, 0.20, false);
      for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; cir(0.50 + Math.cos(a) * 0.28 * (h / w), 0.50 + Math.sin(a) * 0.28, 0.03, true); }
    } else if (rn === "スラブ配筋") {
      [0.24, 0.42, 0.60, 0.78].forEach((u) => ln(u, 0.14, u, 0.86));
      [0.24, 0.42, 0.60, 0.78].forEach((v) => ln(0.14, v, 0.86, v));
    } else if (rn === "鉄筋D16断面") {
      cir(0.38, 0.50, 0.24, true);
      c.font = "bold " + Math.round(Math.min(w, h) * 0.2) + "px sans-serif"; c.fillText("D16", px(0.60), cy + 4);
    } else if (rn === "鉄筋重ね継手") {
      c.lineWidth = baseLw * 1.4; ln(0.12, 0.42, 0.68, 0.42); ln(0.32, 0.58, 0.88, 0.58);
      c.lineWidth = baseLw * 0.8; ln(0.40, 0.34, 0.40, 0.66); ln(0.60, 0.34, 0.60, 0.66);
    } else if (rn === "ガス圧接継手") {
      c.lineWidth = baseLw * 1.5; ln(0.12, 0.50, 0.88, 0.50); cir(0.50, 0.50, 0.14, true);
    } else if (rn === "馬スペーサー") {
      c.beginPath(); c.moveTo(px(0.12), py(0.76)); c.lineTo(px(0.24), py(0.76)); c.lineTo(px(0.34), py(0.32)); c.lineTo(px(0.66), py(0.32)); c.lineTo(px(0.76), py(0.76)); c.lineTo(px(0.88), py(0.76)); c.stroke();
    } else if (rn === "L型擁壁断面") {
      c.beginPath(); c.moveTo(px(0.24), py(0.14)); c.lineTo(px(0.38), py(0.14)); c.lineTo(px(0.42), py(0.70)); c.lineTo(px(0.84), py(0.70)); c.lineTo(px(0.84), py(0.86)); c.lineTo(px(0.18), py(0.86)); c.lineTo(px(0.18), py(0.70)); c.lineTo(px(0.24), py(0.70)); c.closePath(); c.stroke();
    } else if (rn === "CBブロック壁") {
      c.strokeRect(px(0.14), py(0.20), w * 0.72, h * 0.60); ln(0.14, 0.40, 0.86, 0.40); ln(0.14, 0.60, 0.86, 0.60);
      ln(0.50, 0.20, 0.50, 0.40); ln(0.32, 0.40, 0.32, 0.60); ln(0.68, 0.40, 0.68, 0.60); ln(0.50, 0.60, 0.50, 0.80);
    } else if (rn === "屋上パラペット") {
      c.beginPath(); c.moveTo(px(0.20), py(0.84)); c.lineTo(px(0.20), py(0.20)); c.lineTo(px(0.44), py(0.20)); c.lineTo(px(0.44), py(0.34)); c.lineTo(px(0.38), py(0.34)); c.lineTo(px(0.38), py(0.66)); c.lineTo(px(0.84), py(0.66)); c.lineTo(px(0.84), py(0.84)); c.closePath(); c.stroke();
    } else if (rn === "片開きドア軌跡") {
      c.lineWidth = baseLw * 1.3; ln(0.24, 0.82, 0.24, 0.20);
      c.lineWidth = baseLw * 0.75; c.beginPath(); c.arc(px(0.24), py(0.82), Math.min(w, h) * 0.62, -Math.PI / 2, 0); c.stroke();
    }
  } else if (cat === "steel_weld") {
    if (rn === "H形鋼断面") {
      c.lineWidth = baseLw * 1.5; ln(0.24, 0.18, 0.76, 0.18); ln(0.24, 0.82, 0.76, 0.82); ln(0.50, 0.18, 0.50, 0.82);
    } else if (rn === "C形チャンネル") {
      c.lineWidth = baseLw * 1.5; c.beginPath(); c.moveTo(px(0.72), py(0.18)); c.lineTo(px(0.28), py(0.18)); c.lineTo(px(0.28), py(0.82)); c.lineTo(px(0.72), py(0.82)); c.stroke();
    } else if (rn === "L形アングル") {
      c.lineWidth = baseLw * 1.5; c.beginPath(); c.moveTo(px(0.28), py(0.18)); c.lineTo(px(0.28), py(0.82)); c.lineTo(px(0.78), py(0.82)); c.stroke();
    } else if (rn === "角形鋼管コラム") {
      c.strokeRect(px(0.22), py(0.16), w * 0.56, h * 0.68); c.strokeRect(px(0.30), py(0.26), w * 0.40, h * 0.48);
    } else if (rn === "丸鋼管パイプ") {
      cir(0.50, 0.50, 0.36, false); cir(0.50, 0.50, 0.25, false);
    } else if (rn === "高力ボルト接合") {
      ln(0.16, 0.44, 0.84, 0.44); ln(0.16, 0.56, 0.84, 0.56);
      c.fillRect(px(0.42), py(0.22), w * 0.16, h * 0.18); ln(0.50, 0.22, 0.50, 0.82); c.strokeRect(px(0.42), py(0.60), w * 0.16, h * 0.14);
    } else if (rn === "アンカーボルト") {
      ln(0.38, 0.20, 0.62, 0.20); c.beginPath(); c.moveTo(px(0.50), py(0.14)); c.lineTo(px(0.50), py(0.68)); c.arc(px(0.60), py(0.68), w * 0.10, Math.PI, 0, true); c.stroke();
    } else if (rn === "頭付きスタッド") {
      ln(0.18, 0.82, 0.82, 0.82); c.lineWidth = baseLw * 1.4; ln(0.50, 0.82, 0.50, 0.28); c.fillRect(px(0.36), py(0.20), w * 0.28, h * 0.10);
    } else if (rn === "デッキプレート") {
      c.beginPath(); c.moveTo(px(0.10), py(0.68)); c.lineTo(px(0.24), py(0.68)); c.lineTo(px(0.32), py(0.34)); c.lineTo(px(0.48), py(0.34)); c.lineTo(px(0.56), py(0.68)); c.lineTo(px(0.70), py(0.68)); c.lineTo(px(0.78), py(0.34)); c.lineTo(px(0.90), py(0.34)); c.stroke();
    } else if (rn === "貫通スリーブ丸") {
      cir(0.50, 0.50, 0.32, false); c.lineWidth = baseLw * 0.6; ln(0.14, 0.50, 0.86, 0.50); ln(0.50, 0.14, 0.50, 0.86);
    } else if (rn === "角スリーブ開口") {
      c.strokeRect(px(0.20), py(0.22), w * 0.60, h * 0.56); c.lineWidth = baseLw * 0.6; ln(0.20, 0.22, 0.80, 0.78);
    } else if (rn === "ガセットプレート") {
      c.beginPath(); c.moveTo(px(0.20), py(0.16)); c.lineTo(px(0.52), py(0.16)); c.lineTo(px(0.82), py(0.56)); c.lineTo(px(0.82), py(0.84)); c.lineTo(px(0.20), py(0.84)); c.closePath(); c.stroke();
      [[0.56,0.54],[0.68,0.68],[0.54,0.70]].forEach(([u,v]) => cir(u, v, 0.03, true));
    } else if (rn === "ターンバックル") {
      ln(0.12, 0.50, 0.32, 0.50); c.strokeRect(px(0.32), py(0.38), w * 0.36, h * 0.24); ln(0.68, 0.50, 0.88, 0.50);
    } else if (rn === "ベースプレート") {
      c.strokeRect(px(0.20), py(0.16), w * 0.60, h * 0.68);
      [[0.30,0.26],[0.70,0.26],[0.30,0.74],[0.70,0.74]].forEach(([u,v]) => cir(u, v, 0.04, false));
      ln(0.40, 0.38, 0.60, 0.38); ln(0.40, 0.62, 0.60, 0.62); ln(0.50, 0.38, 0.50, 0.62);
    } else if (rn === "溶接記号隅肉") {
      ln(0.16, 0.78, 0.36, 0.50); ln(0.36, 0.50, 0.88, 0.50);
      ah("filled", 0.16, 0.78, 2.2, 8);
      c.beginPath(); c.moveTo(px(0.54), py(0.50)); c.lineTo(px(0.54), py(0.26)); c.lineTo(px(0.70), py(0.50)); c.closePath(); c.stroke();
    }
  } else if (cat === "heavy_machine") {
    if (rn === "クローラクレーン") {
      c.strokeRect(px(0.12), py(0.74), w * 0.36, h * 0.12); c.strokeRect(px(0.16), py(0.58), w * 0.24, h * 0.16);
      ln(0.36, 0.60, 0.82, 0.14); ln(0.82, 0.14, 0.82, 0.50); cir(0.82, 0.54, 0.04, false);
    } else if (rn === "ラフタークレーン") {
      c.strokeRect(px(0.14), py(0.56), w * 0.40, h * 0.18); cir(0.22, 0.80, 0.08, false); cir(0.46, 0.80, 0.08, false);
      ln(0.36, 0.56, 0.84, 0.18); ln(0.84, 0.18, 0.84, 0.48);
    } else if (rn === "タワークレーン") {
      ln(0.34, 0.14, 0.34, 0.86); ln(0.42, 0.14, 0.42, 0.86); ln(0.14, 0.26, 0.88, 0.26);
      ln(0.38, 0.14, 0.84, 0.26); ln(0.76, 0.26, 0.76, 0.58);
    } else if (rn === "クレーンフック") {
      ln(0.50, 0.12, 0.50, 0.30); c.strokeRect(px(0.38), py(0.30), w * 0.24, h * 0.22);
      c.beginPath(); c.moveTo(cx, py(0.52)); c.lineTo(cx, py(0.66)); c.arc(cx, py(0.72), Math.min(w, h) * 0.11, -Math.PI / 2, Math.PI * 0.85); c.stroke();
    } else if (rn === "玉掛け2本吊り") {
      cir(0.50, 0.20, 0.08, false); ln(0.50, 0.28, 0.22, 0.72); ln(0.50, 0.28, 0.78, 0.72);
      c.strokeRect(px(0.18), py(0.72), w * 0.64, h * 0.14);
    } else if (rn === "チェーンブロック") {
      cir(0.50, 0.36, 0.16, false); ln(0.50, 0.12, 0.50, 0.20);
      c.setLineDash([3, 2]); ln(0.42, 0.52, 0.42, 0.84); ln(0.58, 0.52, 0.58, 0.76); c.setLineDash([]);
    } else if (rn === "バックホウ") {
      c.strokeRect(px(0.12), py(0.74), w * 0.40, h * 0.12); c.strokeRect(px(0.18), py(0.54), w * 0.26, h * 0.20);
      ln(0.44, 0.58, 0.66, 0.24); ln(0.66, 0.24, 0.84, 0.54); c.beginPath(); c.arc(px(0.82), py(0.60), Math.min(w, h) * 0.09, 0, Math.PI); c.stroke();
    } else if (rn === "ブルドーザー") {
      c.strokeRect(px(0.16), py(0.70), w * 0.48, h * 0.14); c.strokeRect(px(0.24), py(0.46), w * 0.30, h * 0.24);
      c.lineWidth = baseLw * 1.4; ln(0.78, 0.44, 0.78, 0.84); c.lineWidth = baseLw; ln(0.64, 0.72, 0.78, 0.72);
    } else if (rn === "ホイールローダー") {
      c.strokeRect(px(0.16), py(0.46), w * 0.38, h * 0.26); cir(0.24, 0.80, 0.09, false); cir(0.48, 0.80, 0.09, false);
      ln(0.54, 0.54, 0.74, 0.66); c.beginPath(); c.moveTo(px(0.74), py(0.50)); c.lineTo(px(0.88), py(0.78)); c.lineTo(px(0.74), py(0.78)); c.closePath(); c.stroke();
    } else if (rn === "フォークリフト") {
      c.strokeRect(px(0.16), py(0.46), w * 0.36, h * 0.28); cir(0.24, 0.80, 0.08, false); cir(0.46, 0.80, 0.08, false);
      ln(0.60, 0.20, 0.60, 0.80); ln(0.60, 0.76, 0.86, 0.76);
    } else if (rn === "高所作業車") {
      c.strokeRect(px(0.12), py(0.62), w * 0.34, h * 0.16); cir(0.20, 0.82, 0.07, false); cir(0.38, 0.82, 0.07, false);
      ln(0.32, 0.62, 0.72, 0.28); c.strokeRect(px(0.72), py(0.18), w * 0.16, h * 0.20);
    } else if (rn === "シザースリフト") {
      c.strokeRect(px(0.20), py(0.18), w * 0.60, h * 0.14); c.strokeRect(px(0.20), py(0.74), w * 0.60, h * 0.10);
      ln(0.26, 0.32, 0.74, 0.74); ln(0.74, 0.32, 0.26, 0.74); cir(0.28, 0.88, 0.05, false); cir(0.72, 0.88, 0.05, false);
    } else if (rn === "ダンプトラック") {
      c.strokeRect(px(0.64), py(0.44), w * 0.22, h * 0.28);
      c.beginPath(); c.moveTo(px(0.14), py(0.30)); c.lineTo(px(0.58), py(0.50)); c.lineTo(px(0.54), py(0.68)); c.lineTo(px(0.14), py(0.52)); c.closePath(); c.stroke();
      cir(0.28, 0.80, 0.08, false); cir(0.74, 0.80, 0.08, false);
    } else if (rn === "ユニック車") {
      c.strokeRect(px(0.14), py(0.56), w * 0.44, h * 0.16); c.strokeRect(px(0.62), py(0.42), w * 0.22, h * 0.30);
      ln(0.58, 0.56, 0.32, 0.20); cir(0.26, 0.80, 0.08, false); cir(0.74, 0.80, 0.08, false);
    } else if (rn === "生コンミキサー車") {
      c.strokeRect(px(0.64), py(0.42), w * 0.22, h * 0.30);
      c.beginPath(); c.ellipse(px(0.38), py(0.50), w * 0.24, h * 0.18, -0.2, 0, Math.PI * 2); c.stroke();
      cir(0.26, 0.80, 0.08, false); cir(0.74, 0.80, 0.08, false);
    }
  } else if (cat === "mep_elec") {
    if (rn === "給水管VP") {
      ln(0.14, 0.38, 0.86, 0.38); ln(0.14, 0.62, 0.86, 0.62); ln(0.14, 0.30, 0.14, 0.70); ln(0.86, 0.30, 0.86, 0.70);
      c.font = "bold " + Math.round(Math.min(w, h) * 0.18) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("VP", cx, cy);
    } else if (rn === "排水管VU") {
      ln(0.14, 0.34, 0.86, 0.44); ln(0.14, 0.58, 0.86, 0.68);
      c.font = "bold " + Math.round(Math.min(w, h) * 0.18) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("VU", cx, cy);
    } else if (rn === "配管エルボ") {
      c.beginPath(); c.moveTo(px(0.22), py(0.84)); c.lineTo(px(0.22), py(0.44)); c.quadraticCurveTo(px(0.22), py(0.22), px(0.44), py(0.22)); c.lineTo(px(0.84), py(0.22)); c.stroke();
      c.beginPath(); c.moveTo(px(0.46), py(0.84)); c.lineTo(px(0.46), py(0.48)); c.lineTo(px(0.84), py(0.48)); c.stroke();
    } else if (rn === "配管チーズ分岐") {
      ln(0.12, 0.68, 0.88, 0.68); ln(0.12, 0.46, 0.38, 0.46); ln(0.62, 0.46, 0.88, 0.46);
      ln(0.38, 0.46, 0.38, 0.16); ln(0.62, 0.46, 0.62, 0.16);
    } else if (rn === "仕切弁バルブ") {
      c.beginPath(); c.moveTo(px(0.20), py(0.32)); c.lineTo(px(0.80), py(0.76)); c.lineTo(px(0.80), py(0.32)); c.lineTo(px(0.20), py(0.76)); c.closePath(); c.stroke();
      ln(0.50, 0.54, 0.50, 0.20); ln(0.34, 0.20, 0.66, 0.20);
    } else if (rn === "逆止弁チャッキ") {
      c.strokeRect(px(0.20), py(0.28), w * 0.60, h * 0.44); ln(0.20, 0.72, 0.80, 0.28);
      ah("filled", 0.78, 0.30, -0.6, 9);
    } else if (rn === "圧力計ゲージ") {
      cir(0.50, 0.44, 0.28, false); ln(0.50, 0.44, 0.64, 0.30); ln(0.50, 0.72, 0.50, 0.88);
    } else if (rn === "受水槽タンク") {
      c.strokeRect(px(0.18), py(0.22), w * 0.64, h * 0.60); ln(0.18, 0.46, 0.82, 0.46); ln(0.72, 0.16, 0.72, 0.82);
    } else if (rn === "マンホール桝") {
      cir(0.50, 0.50, 0.36, false); ln(0.16, 0.50, 0.84, 0.50); ln(0.50, 0.16, 0.50, 0.84);
    } else if (rn === "U字側溝断面") {
      c.beginPath(); c.moveTo(px(0.20), py(0.22)); c.lineTo(px(0.20), py(0.84)); c.lineTo(px(0.80), py(0.84)); c.lineTo(px(0.80), py(0.22));
      c.lineTo(px(0.66), py(0.22)); c.lineTo(px(0.66), py(0.68)); c.lineTo(px(0.34), py(0.68)); c.lineTo(px(0.34), py(0.22)); c.closePath(); c.stroke();
      c.setLineDash([4, 3]); ln(0.34, 0.24, 0.66, 0.24); c.setLineDash([]);
    } else if (rn === "角ダクト断面") {
      c.strokeRect(px(0.16), py(0.24), w * 0.68, h * 0.52); c.lineWidth = baseLw * 0.6;
      ln(0.16, 0.24, 0.84, 0.76); ln(0.84, 0.24, 0.16, 0.76);
    } else if (rn === "防火ダンパー") {
      c.strokeRect(px(0.18), py(0.24), w * 0.64, h * 0.52); ln(0.26, 0.68, 0.74, 0.32); cir(0.50, 0.50, 0.06, true);
    } else if (rn === "空調室外機") {
      c.strokeRect(px(0.14), py(0.22), w * 0.72, h * 0.58); cir(0.40, 0.51, 0.20, false); ln(0.66, 0.22, 0.66, 0.80);
    } else if (rn === "スプリンクラー") {
      ln(0.20, 0.18, 0.80, 0.18); ln(0.50, 0.18, 0.50, 0.48); ln(0.34, 0.48, 0.66, 0.48);
      c.setLineDash([3, 3]); ln(0.42, 0.56, 0.26, 0.84); ln(0.50, 0.56, 0.50, 0.86); ln(0.58, 0.56, 0.74, 0.84); c.setLineDash([]);
    } else if (rn === "コンセント2口") {
      ln(0.26, 0.16, 0.26, 0.84); c.beginPath(); c.arc(px(0.26), cy, Math.min(w, h) * 0.24, -Math.PI / 2, Math.PI / 2); c.stroke();
      ln(0.50, 0.40, 0.76, 0.40); ln(0.50, 0.60, 0.76, 0.60);
    }
  } else if (cat === "survey_tool") {
    if (rn === "仮ベンチマークKBM") {
      ln(0.14, 0.74, 0.86, 0.74);
      c.beginPath(); c.moveTo(cx, py(0.74)); c.lineTo(px(0.34), py(0.40)); c.lineTo(px(0.66), py(0.40)); c.closePath(); c.fill();
      c.font = "bold " + Math.round(Math.min(w, h) * 0.16) + "px sans-serif"; c.textAlign = "center"; c.fillText("KBM", cx, py(0.28));
    } else if (rn === "レベル基準高GL") {
      ln(0.12, 0.70, 0.88, 0.70);
      c.beginPath(); c.moveTo(px(0.36), py(0.70)); c.lineTo(px(0.24), py(0.42)); c.lineTo(px(0.48), py(0.42)); c.closePath(); c.stroke();
      c.font = "bold " + Math.round(Math.min(w, h) * 0.16) + "px sans-serif"; c.fillText("GL±0", px(0.52), py(0.60));
    } else if (rn === "水勾配三角記号") {
      c.beginPath(); c.moveTo(px(0.16), py(0.62)); c.lineTo(px(0.16), py(0.36)); c.lineTo(px(0.84), py(0.62)); c.closePath(); c.stroke();
    } else if (rn === "方位記号N") {
      c.font = "bold " + Math.round(Math.min(w, h) * 0.18) + "px sans-serif"; c.textAlign = "center"; c.fillText("N", cx, py(0.22));
      c.beginPath(); c.moveTo(cx, py(0.28)); c.lineTo(px(0.34), py(0.84)); c.lineTo(cx, py(0.70)); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(cx, py(0.28)); c.lineTo(px(0.66), py(0.84)); c.lineTo(cx, py(0.70)); c.closePath(); c.stroke();
    } else if (rn === "センターラインCL") {
      c.setLineDash([7, 3, 2, 3]); ln(0.50, 0.10, 0.50, 0.90); c.setLineDash([]);
      c.font = "bold " + Math.round(Math.min(w, h) * 0.28) + "px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("CL", cx, cy);
    } else if (rn === "トランシット三脚") {
      c.strokeRect(px(0.38), py(0.18), w * 0.24, h * 0.16);
      ln(0.50, 0.34, 0.24, 0.86); ln(0.50, 0.34, 0.50, 0.88); ln(0.50, 0.34, 0.76, 0.86);
    } else if (rn === "スタッフ標尺") {
      c.strokeRect(px(0.40), py(0.10), w * 0.20, h * 0.80);
      c.fillStyle = "#dc2626"; c.fillRect(px(0.40), py(0.10), w * 0.20, h * 0.20); c.fillRect(px(0.40), py(0.50), w * 0.20, h * 0.20);
    } else if (rn === "電動インパクト") {
      c.strokeRect(px(0.26), py(0.22), w * 0.38, h * 0.20); ln(0.64, 0.32, 0.82, 0.32);
      ln(0.42, 0.42, 0.38, 0.72); c.fillRect(px(0.30), py(0.72), w * 0.22, h * 0.14);
    } else if (rn === "ディスクグラインダー") {
      c.strokeRect(px(0.16), py(0.40), w * 0.44, h * 0.20); ln(0.48, 0.40, 0.48, 0.24);
      cir(0.74, 0.50, 0.20, false);
    } else if (rn === "ハンマー玄能") {
      c.lineWidth = baseLw * 1.4; ln(0.50, 0.34, 0.50, 0.86);
      c.fillRect(px(0.26), py(0.18), w * 0.48, h * 0.18);
    }
  }

  c.restore();
  return true;
}


  window.MamezuFullStampSystem = {
    CATEGORIES: MAMEZU_STAMP_CATEGORIES,
    CATALOG: MAMEZU_STAMP_CATALOG,
    draw: drawMamezuStamp,
    openModal: openStampPickerModal
  };

  let modalEl = null;
  function openStampPickerModal() {
    if (!modalEl) {
      modalEl = document.createElement("div");
      modalEl.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.68);display:flex;align-items:center;justify-content:center;padding:16px;";
      modalEl.innerHTML = `
        <div style="background:#0f172a;color:#f1f5f9;border:1px solid #334155;border-radius:16px;width:100%;max-width:1020px;max-height:88vh;display:flex;flex-direction:column;overflow:hidden;font-size:12px;box-shadow:0 24px 48px rgba(0,0,0,0.5);">
          <div style="padding:12px 16px;background:#020617;border-bottom:1px solid #1e293b;display:flex;align-items:center;justify-content:space-between;">
            <div>
              <div style="font-weight:800;font-size:14px;color:#34d399;">🏗️ 豆図スタジオ Pro 専用スタンプパレット（全196種）</div>
              <div style="font-size:11px;color:#94a3b8;margin-top:2px;">クリックするとキャンバス中央に配置されます（四隅ハンドルで拡大縮小・色変更対応）</div>
            </div>
            <button type="button" id="mzCloseStampModalBtn" style="width:32px;height:32px;border-radius:8px;background:#1e293b;color:#e2e8f0;border:none;font-size:18px;cursor:pointer;">&times;</button>
          </div>
          <div style="padding:10px 14px;background:#0f172a;border-bottom:1px solid #1e293b;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <select id="mzStampCatSel" style="background:#1e293b;color:#f1f5f9;border:1px solid #475569;border-radius:8px;padding:6px 10px;font-weight:700;"></select>
            <input id="mzStampSearchInp" type="text" placeholder="スタンプ名で検索（例：足場、クレーン、矢印、転倒）..." style="flex:1;min-width:200px;background:#020617;color:#f1f5f9;border:1px solid #334155;border-radius:8px;padding:6px 12px;outline:none;" />
            <span id="mzStampCountLbl" style="color:#94a3b8;font-weight:700;margin-left:auto;"></span>
          </div>
          <div id="mzStampGridBody" style="flex:1;overflow-y:auto;padding:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:10px;background:#020617;"></div>
        </div>
      `;
      document.body.appendChild(modalEl);

      const sel = modalEl.querySelector("#mzStampCatSel");
      sel.innerHTML = MAMEZU_STAMP_CATEGORIES.map(c => `<option value="${c.id}">${c.label}</option>`).join("");
      const inp = modalEl.querySelector("#mzStampSearchInp");
      modalEl.querySelector("#mzCloseStampModalBtn").onclick = () => { modalEl.style.display = "none"; };
      modalEl.onclick = (e) => { if (e.target === modalEl) modalEl.style.display = "none"; };

      const renderGrid = () => {
        const cat = sel.value;
        const q = (inp.value || "").trim().toLowerCase();
        const list = MAMEZU_STAMP_CATALOG.filter(s => (cat === "all" || s.cat === cat) && (!q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)));
        modalEl.querySelector("#mzStampCountLbl").textContent = "表示: " + list.length + " 件";
        const grid = modalEl.querySelector("#mzStampGridBody");
        grid.innerHTML = "";
        list.forEach(item => {
          const card = document.createElement("button");
          card.type = "button";
          card.style.cssText = "background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:8px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;color:#e2e8f0;text-align:center;";
          card.onmouseenter = () => { card.style.borderColor = "#10b981"; card.style.background = "#1e293b"; };
          card.onmouseleave = () => { card.style.borderColor = "#1e293b"; card.style.background = "#0f172a"; };
          const cv = document.createElement("canvas");
          cv.width = (item.cat === "arrow" || item.cat === "line_part") ? 120 : 88;
          cv.height = 66;
          cv.style.cssText = "height:54px;width:auto;background:#ffffff;border-radius:6px;border:1px solid #cbd5e1;";
          const c2 = cv.getContext("2d");
          c2.fillStyle = "#ffffff"; c2.fillRect(0, 0, cv.width, cv.height);
          drawMamezuStamp(c2, "stamp_" + item.id, 8, 6, cv.width - 16, cv.height - 12, "#0f172a", 2.1);
          const lbl = document.createElement("div");
          lbl.style.cssText = "font-size:11px;font-weight:700;line-height:1.25;";
          lbl.textContent = item.name;
          card.appendChild(cv);
          card.appendChild(lbl);
          card.onclick = () => {
            if (typeof window.__insertMamezuCadStamp === "function") {
              window.__insertMamezuCadStamp(item);
            }
            modalEl.style.display = "none";
          };
          grid.appendChild(card);
        });
      };
      sel.onchange = renderGrid;
      inp.oninput = renderGrid;
      renderGrid();
    }
    modalEl.style.display = "flex";
  }

  function mountCadStampButton() {
    if (document.getElementById("btnOpenCadStamp196")) return;
    const btn = document.createElement("button");
    btn.id = "btnOpenCadStamp196";
    btn.type = "button";
    btn.textContent = "🏗️ スタンプ(196種)";
    btn.title = "現場・安全・建築・重機・設備スタンプ（全196種）を配置";
    btn.onclick = openStampPickerModal;

    // 既存ツールバーのプリセット選択またはヘッダー付近を探して自然に配置（見つからない場合は右上フローティング配置）
    const anchor = document.getElementById("presetSelect") || document.querySelector("header button") || null;
    if (anchor && anchor.parentElement) {
      btn.style.cssText = "background:#059669;color:#ffffff;font-weight:800;font-size:12px;padding:5px 11px;border-radius:8px;border:1px solid #34d399;cursor:pointer;margin-left:6px;white-space:nowrap;";
      anchor.parentElement.insertBefore(btn, anchor.nextSibling);
    } else {
      btn.style.cssText = "position:fixed;top:10px;right:16px;z-index:9000;background:#059669;color:#ffffff;font-weight:800;font-size:12px;padding:6px 12px;border-radius:8px;border:1px solid #34d399;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,0.35);";
      document.body.appendChild(btn);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountCadStampButton);
  } else {
    mountCadStampButton();
  }
})();

;(function(){
  if (typeof window !== "undefined" && window.MamezuStampsV3 && window.MamezuStampBundle) {
    const v3 = window.MamezuStampsV3;
    const origDraw = window.MamezuStampBundle.drawMamezuStamp;
    window.MamezuStampBundle.CATEGORIES = [
      ...v3.CATEGORIES.map(c => ({ id: c.id, label: c.icon + " " + c.id + ". " + c.name + " (" + c.count + ")" })),
      { id: "mini20", label: "🛡️ 簡易安全スタンプ (20)" }
    ];
    const miniOnly = (window.MamezuStampBundle.CATALOG || []).filter(x => x.catId === "mini20");
    window.MamezuStampBundle.CATALOG = [
      ...v3.CATALOG.map(it => ({
        id: it.id,
        type: "stamp_" + it.id,
        catId: it.cat,
        category: it.catName,
        name: it.name,
        rawName: it.rawName,
        w: it.w,
        h: it.h,
        kw: it.kw
      })),
      ...miniOnly
    ];
    window.MamezuStampBundle.drawMamezuStamp = function(c, typeStr, x, y, w, h, col, sw) {
      if (v3.draw(c, typeStr, x, y, w, h, col, sw)) return true;
      return origDraw ? origDraw(c, typeStr, x, y, w, h, col, sw) : false;
    };
  }
})();
