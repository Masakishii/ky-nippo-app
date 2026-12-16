// src/lib/cadStickyNote.ts
import * as fabric from 'fabric';

// 10種類の形状バリエーション
export type StickyShapeType =
  | 'arch'        // 1. 弓型（アーチ）
  | 'rect'        // 2. 標準長方形
  | 'rounded'     // 3. 角丸ノート
  | 'arrow'       // 4. 右矢印タグ
  | 'bubble'      // 5. 吹き出しメモ
  | 'circle'      // 6. 円・楕円バッジ
  | 'ribbon'      // 7. リボン（両端V字カット）
  | 'hexagon'     // 8. 六角形
  | 'dogear'      // 9. ドッグイヤー（角折れ紙）
  | 'wave';       // 10. 波型・ちぎり紙

export type StickyShape = 'slim' | 'multiline' | 'wide' | 'card';

export type StickyColorFamily =
  | 'yellow'
  | 'pink'
  | 'green'
  | 'blue'
  | 'purple'
  | 'orange'
  | 'craft'
  | 'dark'
  | 'white';

export interface StickyPreset {
  id: string;
  name: string;
  category: 'arch' | 'pastel' | 'shapes' | 'template' | 'stationery' | 'lifestyle' | 'idea' | 'index';
  shape: StickyShape;
  shapeType: StickyShapeType;
  bg: string;
  border: string;
  textColor: string;
  colorFamily: StickyColorFamily;
  accentBar?: string;
  hasTape?: boolean;
  hasPin?: boolean;
  pattern?: 'grid' | 'ruled' | 'dots';
  badgeIcon?: string;
}

// 基礎カラー10系統
const BASE_COLORS: Array<{
  family: StickyColorFamily;
  name: string;
  bg: string;
  border: string;
  text: string;
  accent: string;
}> = [
  { family: 'yellow', name: 'レモン黄', bg: '#fef9c3', border: '#facc15', text: '#713f12', accent: '#eab308' },
  { family: 'pink', name: 'サクラ桃', bg: '#ffe4e6', border: '#fb7185', text: '#881337', accent: '#f43f5e' },
  { family: 'green', name: 'ミント緑', bg: '#dcfce7', border: '#4ade80', text: '#14532d', accent: '#22c55e' },
  { family: 'blue', name: 'スカイ青', bg: '#e0f2fe', border: '#38bdf8', text: '#0c4a6e', accent: '#0284c7' },
  { family: 'purple', name: 'ラベンダー紫', bg: '#f3e8ff', border: '#c084fc', text: '#581c87', accent: '#a855f7' },
  { family: 'orange', name: 'アプリコット橙', bg: '#ffedd5', border: '#fb923c', text: '#7c2d12', accent: '#f97316' },
  { family: 'craft', name: 'クラフト生成', bg: '#f5ebe0', border: '#cb997e', text: '#3a2e2b', accent: '#b7b7a4' },
  { family: 'dark', name: '黒板ダーク', bg: '#18181b', border: '#52525b', text: '#f4f4f5', accent: '#71717a' },
  { family: 'white', name: 'ピュアホワイト', bg: '#ffffff', border: '#cbd5e1', text: '#1e293b', accent: '#64748b' },
];

// ─────────────────────────────────────────────
// ★ 10種類の形状パスを動的生成
// ─────────────────────────────────────────────
export function createShapeObject(
  shapeType: StickyShapeType,
  width: number,
  height: number,
  preset: { bg: string; border: string }
): fabric.Object {
  const commonOptions = {
    fill: preset.bg,
    stroke: preset.border,
    strokeWidth: 1.5,
    originX: 'center' as const,
    originY: 'center' as const,
    shadow: new fabric.Shadow({
      color: 'rgba(0,0,0,0.18)',
      blur: 6,
      offsetX: 2,
      offsetY: 3,
    }),
  };

  const hw = width / 2;
  const hh = height / 2;

  switch (shapeType) {
    // 1. 弓型（アーチ）
    case 'arch': {
      const curve = 18;
      const pathStr = `M ${-hw} ${-hh + curve} Q 0 ${-hh - curve} ${hw} ${-hh + curve} L ${hw} ${hh} Q 0 ${hh - curve * 1.5} ${-hw} ${hh} Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 2. 矢印タグ
    case 'arrow': {
      const head = 26;
      const pathStr = `M ${-hw} ${-hh} L ${hw - head} ${-hh} L ${hw} 0 L ${hw - head} ${hh} L ${-hw} ${hh} Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 3. 吹き出しメモ
    case 'bubble': {
      const tailH = 14;
      const pathStr = `M ${-hw + 8} ${-hh} L ${hw - 8} ${-hh} Q ${hw} ${-hh} ${hw} ${-hh + 8} L ${hw} ${hh - tailH - 8} Q ${hw} ${hh - tailH} ${hw - 8} ${hh - tailH} L ${-hw + 35} ${hh - tailH} L ${-hw + 20} ${hh} L ${-hw + 25} ${hh - tailH} L ${-hw + 8} ${hh - tailH} Q ${-hw} ${hh - tailH} ${-hw} ${hh - tailH - 8} L ${-hw} ${-hh + 8} Q ${-hw} ${-hh} ${-hw + 8} ${-hh} Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 4. 円・楕円バッジ
    case 'circle': {
      return new fabric.Ellipse({ rx: hw, ry: hh, ...commonOptions });
    }
    // 5. リボン
    case 'ribbon': {
      const notch = 18;
      const pathStr = `M ${-hw} ${-hh} L ${hw} ${-hh} L ${hw - notch} 0 L ${hw} ${hh} L ${-hw} ${hh} L ${-hw + notch} 0 Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 6. 六角形
    case 'hexagon': {
      const cut = 22;
      const pathStr = `M ${-hw + cut} ${-hh} L ${hw - cut} ${-hh} L ${hw} 0 L ${hw - cut} ${hh} L ${-hw + cut} ${hh} L ${-hw} 0 Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 7. ドッグイヤー（角折れ紙）
    case 'dogear': {
      const fold = 24;
      const pathStr = `M ${-hw} ${-hh} L ${hw - fold} ${-hh} L ${hw} ${-hh + fold} L ${hw} ${hh} L ${-hw} ${hh} Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 8. 波型・ちぎり紙
    case 'wave': {
      const pathStr = `M ${-hw} ${-hh} L ${hw} ${-hh} L ${hw} ${hh - 6} Q ${hw - 20} ${hh + 6} ${hw - 40} ${hh - 6} Q ${hw - 60} ${hh + 6} ${hw - 80} ${hh - 6} Q ${hw - 100} ${hh + 6} ${hw - 120} ${hh - 6} Q ${hw - 140} ${hh + 6} ${hw - 160} ${hh - 6} L ${-hw} ${hh - 6} Z`;
      return new fabric.Path(pathStr, commonOptions);
    }
    // 9. 角丸ノート
    case 'rounded': {
      return new fabric.Rect({ width, height, rx: 12, ry: 12, ...commonOptions });
    }
    // 10. 標準長方形
    case 'rect':
    default: {
      return new fabric.Rect({ width, height, rx: 4, ry: 4, ...commonOptions });
    }
  }
}

// ─────────────────────────────────────────────
// ★ 型定義された元データ
// ─────────────────────────────────────────────
interface TemplateDef {
  name: string;
  bg: string;
  border: string;
  text: string;
  fam: StickyColorFamily;
  pat: 'grid' | 'ruled' | 'dots';
  shp: StickyShapeType;
}

const TEMPLATE_DEFS: TemplateDef[] = [
  { name: '5mm方眼 (ホワイト)', bg: '#ffffff', border: '#cbd5e1', text: '#1e293b', fam: 'white', pat: 'grid', shp: 'rect' },
  { name: '5mm方眼 (生成り)', bg: '#fefce8', border: '#fef08a', text: '#713f12', fam: 'yellow', pat: 'grid', shp: 'rect' },
  { name: '5mm方眼 (クラフト)', bg: '#ede0d4', border: '#b08968', text: '#3e2723', fam: 'craft', pat: 'grid', shp: 'rect' },
  { name: '5mm方眼 (ブループリント)', bg: '#0f172a', border: '#38bdf8', text: '#e0f2fe', fam: 'dark', pat: 'grid', shp: 'rect' },
  { name: 'ドット方眼 (ピュア白)', bg: '#ffffff', border: '#e2e8f0', text: '#1e293b', fam: 'white', pat: 'dots', shp: 'rounded' },
  { name: 'ドット方眼 (ペールブルー)', bg: '#f0f9ff', border: '#bae6fd', text: '#0369a1', fam: 'blue', pat: 'dots', shp: 'rounded' },
  { name: 'ドット方眼 (ペールピンク)', bg: '#fff1f2', border: '#fecdd3', text: '#9f1239', fam: 'pink', pat: 'dots', shp: 'rounded' },
  { name: '横罫線便箋 (ホワイト)', bg: '#ffffff', border: '#cbd5e1', text: '#334155', fam: 'white', pat: 'ruled', shp: 'rect' },
  { name: '横罫線便箋 (イエロー)', bg: '#fef9c3', border: '#fef08a', text: '#854d0e', fam: 'yellow', pat: 'ruled', shp: 'rect' },
  { name: '横罫線便箋 (クラフト)', bg: '#f5ebe0', border: '#cb997e', text: '#43281c', fam: 'craft', pat: 'ruled', shp: 'dogear' },
  { name: 'ToDoチェック枠 (白)', bg: '#ffffff', border: '#60a5fa', text: '#1e293b', fam: 'white', pat: 'ruled', shp: 'rounded' },
  { name: 'ToDoチェック枠 (黄)', bg: '#fefce8', border: '#facc15', text: '#713f12', fam: 'yellow', pat: 'ruled', shp: 'rounded' },
  { name: 'ToDoチェック枠 (緑)', bg: '#f0fdf4', border: '#4ade80', text: '#14532d', fam: 'green', pat: 'ruled', shp: 'rounded' },
  { name: '2分割比較メモ (白)', bg: '#ffffff', border: '#94a3b8', text: '#0f172a', fam: 'white', pat: 'grid', shp: 'rect' },
  { name: '3ステップ進行表 (青)', bg: '#f8fafc', border: '#3b82f6', text: '#1e293b', fam: 'blue', pat: 'ruled', shp: 'rect' },
  { name: '週間スケジュール枠', bg: '#ffffff', border: '#f59e0b', text: '#78350f', fam: 'yellow', pat: 'grid', shp: 'rect' },
  { name: 'コーネル式ノート風', bg: '#ffffff', border: '#64748b', text: '#0f172a', fam: 'white', pat: 'grid', shp: 'rect' },
  { name: '原稿用紙風マス目', bg: '#fffbeb', border: '#d97706', text: '#78350f', fam: 'yellow', pat: 'grid', shp: 'rect' },
];

interface StationeryDef {
  name: string;
  bg: string;
  border: string;
  text: string;
  fam: StickyColorFamily;
  shp: StickyShapeType;
  tape?: boolean;
  pin?: boolean;
}

const STATIONERY_DEFS: StationeryDef[] = [
  { name: '和紙 (桜色さくら)', bg: '#fff1f2', border: '#fda4af', text: '#9f1239', fam: 'pink', shp: 'wave' },
  { name: '和紙 (若草わかくさ)', bg: '#f0fdf4', border: '#86efac', text: '#166534', fam: 'green', shp: 'wave' },
  { name: '和紙 (浅葱あさぎ)', bg: '#f0fdfa', border: '#5eead4', text: '#115e59', fam: 'blue', shp: 'wave' },
  { name: '和紙 (藤色ふじ)', bg: '#faf5ff', border: '#d8b4fe', text: '#6b21a8', fam: 'purple', shp: 'wave' },
  { name: '和紙 (山吹やまぶき)', bg: '#fffbeb', border: '#fcd34d', text: '#92400e', fam: 'yellow', shp: 'wave' },
  { name: '画鋲ピン留め (赤ピン)', bg: '#fef9c3', border: '#fde047', text: '#854d0e', fam: 'yellow', shp: 'rect', pin: true },
  { name: '画鋲ピン留め (青ピン)', bg: '#e0f2fe', border: '#7dd3fc', text: '#0369a1', fam: 'blue', shp: 'rect', pin: true },
  { name: '画鋲ピン留め (木目コルク)', bg: '#e6ccb2', border: '#9c6644', text: '#3a2e2b', fam: 'craft', shp: 'rect', pin: true },
  { name: 'ダンボール紙風', bg: '#ddb892', border: '#7f5539', text: '#3e2723', fam: 'craft', shp: 'dogear' },
  { name: 'ヴィンテージ羊皮紙', bg: '#f4ece2', border: '#c4a482', text: '#43281c', fam: 'craft', shp: 'wave' },
  { name: 'マスキング赤ストライプ', bg: '#ffffff', border: '#f87171', text: '#18181b', fam: 'pink', shp: 'rect', tape: true },
  { name: 'マスキング青ドット', bg: '#ffffff', border: '#60a5fa', text: '#18181b', fam: 'blue', shp: 'rect', tape: true },
  { name: 'マスキング黄チェック', bg: '#ffffff', border: '#facc15', text: '#18181b', fam: 'yellow', shp: 'rect', tape: true },
  { name: '黒板チョーク板 (緑)', bg: '#064e3b', border: '#10b981', text: '#f0fdf4', fam: 'dark', shp: 'rounded' },
  { name: '黒板チョーク板 (黒)', bg: '#18181b', border: '#52525b', text: '#f4f4f5', fam: 'dark', shp: 'rounded' },
  { name: 'トレーシングペーパー風', bg: '#f8fafc', border: '#94a3b8', text: '#334155', fam: 'white', shp: 'rect' },
  { name: 'クラフト封筒風', bg: '#e2cfbe', border: '#a38167', text: '#3e2723', fam: 'craft', shp: 'rect' },
  { name: 'インデックス角丸タブ', bg: '#ffffff', border: '#f43f5e', text: '#881337', fam: 'pink', shp: 'rounded' },
];

interface LifestyleDef {
  name: string;
  icon: string;
  bg: string;
  border: string;
  text: string;
  fam: StickyColorFamily;
  shp: StickyShapeType;
}

const LIFESTYLE_DEFS: LifestyleDef[] = [
  { name: 'スーパー買い物リスト', icon: '🥬', bg: '#f0fdf4', border: '#22c55e', text: '#14532d', fam: 'green', shp: 'rounded' },
  { name: 'ドラッグストア調達', icon: '💊', bg: '#fef2f2', border: '#ef4444', text: '#991b1b', fam: 'pink', shp: 'rounded' },
  { name: 'ホームセンターDIY', icon: '🔨', bg: '#ffedd5', border: '#f97316', text: '#7c2d12', fam: 'orange', shp: 'rounded' },
  { name: 'ネット通販ポチり控え', icon: '📦', bg: '#eff6ff', border: '#3b82f6', text: '#1e40af', fam: 'blue', shp: 'rounded' },
  { name: '本日最優先ToDo', icon: '⭐', bg: '#fef9c3', border: '#eab308', text: '#854d0e', fam: 'yellow', shp: 'arch' },
  { name: '今週の掃除・整理', icon: '🧹', bg: '#ecfeff', border: '#06b6d4', text: '#155e75', fam: 'blue', shp: 'rounded' },
  { name: 'ゴミ出し・回収日', icon: '🗑️', bg: '#fef2f2', border: '#f87171', text: '#991b1b', fam: 'pink', shp: 'arrow' },
  { name: '郵便物・銀行振込', icon: '📮', bg: '#fff7ed', border: '#ea580c', text: '#9a3412', fam: 'orange', shp: 'rounded' },
  { name: '通院・クリニック予約', icon: '🏥', bg: '#f0fdf4', border: '#10b981', text: '#064e3b', fam: 'green', shp: 'rounded' },
  { name: '服薬・サプリメント', icon: '💊', bg: '#fdf4ff', border: '#d946ef', text: '#701a75', fam: 'purple', shp: 'rounded' },
  { name: '水分補給トラッカー', icon: '💧', bg: '#f0f9ff', border: '#0284c7', text: '#075985', fam: 'blue', shp: 'circle' },
  { name: '読書ノート・名言', icon: '📚', bg: '#faf5ff', border: '#8b5cf6', text: '#4c1d95', fam: 'purple', shp: 'dogear' },
  { name: '映画・動画レビュー', icon: '🎬', bg: '#1c1917', border: '#f59e0b', text: '#f5f5f4', fam: 'dark', shp: 'rounded' },
  { name: 'レシピ・夕飯献立', icon: '🍳', bg: '#fffbeb', border: '#f59e0b', text: '#78350f', fam: 'yellow', shp: 'arch' },
  { name: '家計・使ったお金', icon: '👛', bg: '#f0fdf4', border: '#16a34a', text: '#14532d', fam: 'green', shp: 'rounded' },
  { name: 'アイデアひらめき', icon: '💡', bg: '#fef08a', border: '#eab308', text: '#713f12', fam: 'yellow', shp: 'bubble' },
  { name: '超重要・要確認！', icon: '⚠️', bg: '#fecdd3', border: '#e11d48', text: '#881337', fam: 'pink', shp: 'hexagon' },
  { name: '目標ゴール達成！', icon: '🎯', bg: '#fed7aa', border: '#ea580c', text: '#7c2d12', fam: 'orange', shp: 'ribbon' },
];

// ─────────────────────────────────────────────
// ★ 全216種類のプリセット生成
// ─────────────────────────────────────────────
export const STICKY_PRESETS: StickyPreset[] = [
  // ── 1. 弓型（アーチ）シリーズ（24種） ──
  ...BASE_COLORS.flatMap((c, idx): StickyPreset[] => [
    {
      id: `arch_m_${idx}`,
      name: `🏹 ${c.name} (弓型アーチ)`,
      category: 'arch',
      shape: 'multiline',
      shapeType: 'arch',
      bg: c.bg,
      border: c.border,
      textColor: c.text,
      colorFamily: c.family,
    },
    {
      id: `arch_s_${idx}`,
      name: `🏹 ${c.name} (弓型スリム)`,
      category: 'arch',
      shape: 'slim',
      shapeType: 'arch',
      bg: c.bg,
      border: c.border,
      textColor: c.text,
      colorFamily: c.family,
      accentBar: c.accent,
    },
    ...(idx < 6
      ? ([
          {
            id: `arch_w_${idx}`,
            name: `🏹 ${c.name} (弓型ワイド)`,
            category: 'arch',
            shape: 'wide',
            shapeType: 'arch',
            bg: c.bg,
            border: c.border,
            textColor: c.text,
            colorFamily: c.family,
          },
        ] as StickyPreset[])
      : []),
  ]),

  // ── 2. 特殊10形状デザインコレクション（48種） ──
  ...BASE_COLORS.flatMap((c, idx): StickyPreset[] => [
    { id: `shp_arr_${idx}`, name: `🏷️ ${c.name} (矢印タグ)`, category: 'shapes', shape: 'slim', shapeType: 'arrow', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
    { id: `shp_bub_${idx}`, name: `💬 ${c.name} (吹き出し)`, category: 'shapes', shape: 'multiline', shapeType: 'bubble', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
    { id: `shp_cir_${idx}`, name: `🔘 ${c.name} (円バッジ)`, category: 'shapes', shape: 'multiline', shapeType: 'circle', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
    { id: `shp_rib_${idx}`, name: `🎗️ ${c.name} (リボンタグ)`, category: 'shapes', shape: 'slim', shapeType: 'ribbon', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
    { id: `shp_hex_${idx}`, name: `⬡ ${c.name} (六角形)`, category: 'shapes', shape: 'multiline', shapeType: 'hexagon', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
    ...(idx < 3
      ? ([
          { id: `shp_dog_${idx}`, name: `📄 ${c.name} (角折れ紙)`, category: 'shapes', shape: 'multiline', shapeType: 'dogear', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
        ] as StickyPreset[])
      : []),
  ]),

  // ── 3. 王道パステル＆ネオン（36種） ──
  ...BASE_COLORS.flatMap((c, idx): StickyPreset[] => [
    { id: `pas_rec_${idx}`, name: `📝 ${c.name} (角丸ノート)`, category: 'pastel', shape: 'multiline', shapeType: 'rounded', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
    { id: `pas_slm_${idx}`, name: `🏷️ ${c.name} (スリム帯)`, category: 'pastel', shape: 'slim', shapeType: 'rounded', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family, accentBar: c.accent },
    { id: `pas_tap_${idx}`, name: `📎 ${c.name} (マステ貼付)`, category: 'pastel', shape: 'multiline', shapeType: 'rect', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family, hasTape: true },
    { id: `pas_wid_${idx}`, name: `📋 ${c.name} (ワイドメモ)`, category: 'pastel', shape: 'wide', shapeType: 'rect', bg: c.bg, border: c.border, textColor: c.text, colorFamily: c.family },
  ]),

  // ── 4. 方眼・ドット・罫線・テンプレート（36種） ──
  ...TEMPLATE_DEFS.flatMap((t, i): StickyPreset[] => [
    {
      id: `tmpl_m_${i}`,
      name: `📐 ${t.name}`,
      category: 'template',
      shape: 'multiline',
      shapeType: t.shp,
      bg: t.bg,
      border: t.border,
      textColor: t.text,
      colorFamily: t.fam,
      pattern: t.pat,
      hasTape: true,
    },
    {
      id: `tmpl_w_${i}`,
      name: `📐 ${t.name} (ワイド)`,
      category: 'template',
      shape: 'wide',
      shapeType: t.shp,
      bg: t.bg,
      border: t.border,
      textColor: t.text,
      colorFamily: t.fam,
      pattern: t.pat,
    },
  ]),

  // ── 5. リアル文具・質感・和紙・マステ留め（36種） ──
  ...STATIONERY_DEFS.flatMap((s, i): StickyPreset[] => [
    {
      id: `stn_m_${i}`,
      name: `🪵 ${s.name}`,
      category: 'stationery',
      shape: 'multiline',
      shapeType: s.shp,
      bg: s.bg,
      border: s.border,
      textColor: s.text,
      colorFamily: s.fam,
      hasTape: s.tape,
      hasPin: s.pin,
    },
    {
      id: `stn_s_${i}`,
      name: `🪵 ${s.name} (ラベル)`,
      category: 'stationery',
      shape: 'slim',
      shapeType: s.shp,
      bg: s.bg,
      border: s.border,
      textColor: s.text,
      colorFamily: s.fam,
      accentBar: s.border,
    },
  ]),

  // ── 6. 日常・家事・ライフログ・趣味（36種） ──
  ...LIFESTYLE_DEFS.flatMap((l, i): StickyPreset[] => [
    {
      id: `life_m_${i}`,
      name: `${l.icon} ${l.name}`,
      category: 'lifestyle',
      shape: 'multiline',
      shapeType: l.shp,
      bg: l.bg,
      border: l.border,
      textColor: l.text,
      colorFamily: l.fam,
      badgeIcon: l.icon,
    },
    {
      id: `life_s_${i}`,
      name: `${l.icon} ${l.name} (帯)`,
      category: 'lifestyle',
      shape: 'slim',
      shapeType: l.shp === 'arch' ? 'arch' : 'rounded',
      bg: l.bg,
      border: l.border,
      textColor: l.text,
      colorFamily: l.fam,
      accentBar: l.border,
      badgeIcon: l.icon,
    },
  ]),
];

// ─────────────────────────────────────────────
// ★ オブジェクト生成関数
// ─────────────────────────────────────────────
export interface CreateStickyOptions {
  presetId?: string;
  initialText?: string;
  shapeType?: StickyShapeType;
  x?: number;
  y?: number;
  withDateTime?: boolean;
  withCheckbox?: boolean;
}

export function createStickyNoteObject(options: CreateStickyOptions = {}): fabric.Object {
  const {
    presetId = STICKY_PRESETS[0].id,
    initialText,
    shapeType: customShapeType,
    x = 300,
    y = 300,
    withDateTime = false,
    withCheckbox = false,
  } = options;

  const preset = STICKY_PRESETS.find((p) => p.id === presetId) || STICKY_PRESETS[0];
  const activeShapeType = customShapeType || preset.shapeType || 'rect';
  const isSlim = preset.shape === 'slim';
  const isWide = preset.shape === 'wide';

  let text = initialText || (isSlim ? preset.name : `${preset.name}\n・項目1\n・項目2`);
  if (withDateTime) {
    const now = new Date();
    const dt = `[${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}]`;
    text = `${dt}\n` + text;
  }
  if (withCheckbox) {
    text = text.split('\n').map((l) => (l.startsWith('□ ') ? l : `□ ${l}`)).join('\n');
  }

  const width = isSlim ? 210 : isWide ? 280 : 210;
  const height = isSlim ? 48 : isWide ? 150 : 180;

  const elements: fabric.Object[] = [];

  // 1. 形状台紙
  const bgShape = createShapeObject(activeShapeType, width, height, {
    bg: preset.bg,
    border: preset.border,
  });
  elements.push(bgShape);

  // 2. マステ / 画鋲ピン
  if (preset.hasTape && activeShapeType === 'rect') {
    elements.push(
      new fabric.Rect({
        top: -height / 2,
        width: 65,
        height: 14,
        fill: 'rgba(255, 255, 255, 0.65)',
        stroke: 'rgba(0, 0, 0, 0.1)',
        strokeWidth: 1,
        originX: 'center',
        originY: 'center',
      })
    );
  } else if (preset.hasPin) {
    elements.push(
      new fabric.Circle({
        top: -height / 2 + 7,
        radius: 6,
        fill: preset.border,
        stroke: '#ffffff',
        strokeWidth: 1.5,
        originX: 'center',
        originY: 'center',
      })
    );
  }

  // 3. テキストボックス
  const padTop = activeShapeType === 'arch' ? 24 : preset.hasTape || preset.hasPin ? 20 : 12;
  const padLeft = activeShapeType === 'arrow' ? 18 : 14;
  const textbox = new fabric.Textbox(text, {
    left: -width / 2 + padLeft,
    top: -height / 2 + padTop,
    width: width - padLeft * 2 - (activeShapeType === 'arrow' ? 18 : 0),
    fontSize: isSlim ? 13 : 12,
    lineHeight: 1.35,
    fontFamily: 'sans-serif',
    fill: preset.textColor,
    originX: 'left',
    originY: 'top',
    splitByGrapheme: true,
  });
  elements.push(textbox);

  const group = new fabric.Group(elements, {
    left: x,
    top: y,
    originX: 'center',
    originY: 'center',
    angle: isSlim ? -0.8 : 1.2,
    selectable: true,
    evented: true,
  });

  (group as any).isCadStickyNote = true;
  (group as any).stickyPresetId = preset.id;
  (group as any).stickyShape = preset.shape;
  (group as any).stickyShapeType = activeShapeType;

  group.setCoords();
  return group;
}