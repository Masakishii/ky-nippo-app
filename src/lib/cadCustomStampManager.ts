// src/lib/cadCustomStampManager.ts
import * as fabric from 'fabric';

export interface MyStampItem {
  id: string;
  name: string;
  thumbnail?: string;     // プレビュー画像（DataURL）
  fabricJson: any;        // Fabric.js オブジェクト完全定義
  stampText?: string;
  fill?: string;
  stroke?: string;
  scaleX?: number;
  scaleY?: number;
  createdAt: number;
}

export type CustomStampItem = MyStampItem;

const STORAGE_KEY = 'wolf_memo_my_stamps';

/**
 * マイスタンプ一覧を取得
 */
export function getMyStamps(): MyStampItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load my stamps:', err);
    return [];
  }
}

export const getCustomStamps = getMyStamps;

/**
 * マイスタンプを新規保存
 */
export function saveMyStamp(item: Omit<MyStampItem, 'id' | 'createdAt'>): MyStampItem {
  const list = getMyStamps();
  const newItem: MyStampItem = {
    ...item,
    id: `mystamp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };

  const updated = [newItem, ...list];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to save my stamp:', err);
  }
  return newItem;
}

export const saveCustomStamp = saveMyStamp;

/**
 * マイスタンプを削除
 */
export function deleteMyStamp(id: string): void {
  const list = getMyStamps();
  const updated = list.filter((s) => s.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.error('Failed to delete my stamp:', err);
  }
}

export const deleteCustomStamp = deleteMyStamp;

/**
 * キャンバス上の選択オブジェクトから見た目を丸ごと保存
 */
export function registerFromCanvasObject(
  activeObject: fabric.Object,
  customName?: string
): MyStampItem | null {
  if (!activeObject) return null;

  try {
    const target = (activeObject as any).group || activeObject;

    // 1. サムネイル画像の生成
    let thumbnail = '';
    try {
      thumbnail = target.toDataURL({
        format: 'png',
        multiplier: 1,
        enableRetinaScaling: false,
      });
    } catch (e) {
      console.warn('Failed to generate stamp thumbnail:', e);
    }

    // 2. 完全な Fabric JSON のシリアライズ
    const customProps = [
      'isCadStamp',
      'stampId',
      'stampType',
      'stampText',
      'stampColor',
      'isEditableStamp',
      'selectable',
      'hasControls',
    ];
    const fabricJson = target.toObject(customProps);

    // テキスト抽出
    let extractedText = (target as any).stampText || '';
    if (!extractedText && target.getObjects) {
      const textObj = target.getObjects().find(
        (o: any) => o.type === 'text' || o.type === 'i-text' || o.type === 'textbox'
      );
      if (textObj) extractedText = textObj.text || '';
    } else if (!extractedText && (target as any).text) {
      extractedText = (target as any).text;
    }

    // 色抽出
    let fill = '#38bdf8';
    let stroke = '#0284c7';
    if (target.fill && typeof target.fill === 'string') fill = target.fill;
    if (target.stroke && typeof target.stroke === 'string') stroke = target.stroke;

    const now = new Date();
    const dateStr = `${now.getMonth() + 1}/${now.getDate()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const name =
      customName?.trim() ||
      (extractedText ? `スタンプ (${extractedText})` : `マイスタンプ [${dateStr}]`);

    return saveMyStamp({
      name,
      thumbnail,
      fabricJson,
      stampText: extractedText || undefined,
      fill,
      stroke,
      scaleX: target.scaleX || 1,
      scaleY: target.scaleY || 1,
    });
  } catch (err) {
    console.error('registerFromCanvasObject error:', err);
    return null;
  }
}