// src/lib/cadStampRenderer.ts
import * as fabric from 'fabric';
import { StampItem } from './cadStampData';

/**
 * cadStampData.ts の StampItem を受け取り、Fabric.js オブジェクトとして美しく生成
 */
export function createStampObjectFromItem(
  item: StampItem,
  x: number = 250,
  y: number = 250,
  scaleDenominator: number = 100
): fabric.Object {
  const elements: fabric.Object[] = [];

  // ─────────────────────────────────────────────
  // 1. 日常メモ・ToDo：カラー付箋風スタンプ (sticky_note)
  // ─────────────────────────────────────────────
  if (item.type === 'sticky_note') {
    const isUrgent = ['今日やる', '至急', '燃えるゴミ'].some((k) => item.name.includes(k));
    const isDone = ['完了', '資源'].some((k) => item.name.includes(k));
    const isPlan = ['週末', '今週中', 'プラゴミ'].some((k) => item.name.includes(k));
    const isPost = ['郵便物', '書類', '連絡', '返信'].some((k) => item.name.includes(k));

    const bgColor = isUrgent ? '#fef2f2' : isDone ? '#f0fdf4' : isPlan ? '#eff6ff' : isPost ? '#fff7ed' : '#fefce8';
    const accentColor = isUrgent ? '#ef4444' : isDone ? '#22c55e' : isPlan ? '#3b82f6' : isPost ? '#f97316' : '#eab308';
    const textColor = isUrgent ? '#991b1b' : isDone ? '#166534' : isPlan ? '#1e40af' : isPost ? '#9a3412' : '#854d0e';

    const initialWidth = Math.max(140, item.name.length * 14 + 45);

    // 付箋ベース
    elements.push(
      new fabric.Rect({
        width: initialWidth,
        height: 44,
        rx: 6,
        ry: 6,
        fill: bgColor,
        stroke: accentColor,
        strokeWidth: 1.2,
        originX: 'center',
        originY: 'center',
        shadow: new fabric.Shadow({
          color: 'rgba(0, 0, 0, 0.18)',
          blur: 6,
          offsetX: 2,
          offsetY: 3,
        }),
      })
    );

    // 左端のアクセントカラー帯
    elements.push(
      new fabric.Rect({
        left: -initialWidth / 2 + 7,
        top: 0,
        width: 6,
        height: 38,
        rx: 2,
        ry: 2,
        fill: accentColor,
        originX: 'center',
        originY: 'center',
      })
    );

    // 付箋テキスト
    elements.push(
      new fabric.Text(item.name, {
        left: -initialWidth / 2 + 18,
        top: 0,
        fontSize: 12,
        fontWeight: 'bold',
        fontFamily: 'sans-serif',
        fill: textColor,
        originX: 'left',
        originY: 'center',
      })
    );

    const group = new fabric.Group(elements, {
      left: x,
      top: y,
      angle: isUrgent ? -2 : 1.5,
      originX: 'center',
      originY: 'center',
      selectable: true,
      subTargetCheck: false, // ★ 子要素の誤判定を防ぐ
    });
    (group as any).isCadStamp = true;
    (group as any).stampCategory = 'life_todo';
    (group as any).stampType = 'sticky_note';
    (group as any).stampText = item.name;
    (group as any).isEditableStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 2. 暮らし・DIY・買い物・健康・アイデア：手帳スタンプ風バッジ
  // ─────────────────────────────────────────────
  if (['diy_stamp', 'shop_stamp', 'event_stamp', 'health_stamp', 'idea_stamp'].includes(item.type)) {
    let themeBg = '#3b82f6';
    let badgeBorder = '#60a5fa';

    if (item.type === 'shop_stamp') {
      themeBg = '#059669';
      badgeBorder = '#34d399';
    } else if (item.type === 'health_stamp') {
      themeBg = '#0891b2';
      badgeBorder = '#22d3ee';
    } else if (item.type === 'idea_stamp') {
      themeBg = '#d97706';
      badgeBorder = '#fbbf24';
    } else if (item.type === 'event_stamp') {
      themeBg = '#7c3aed';
      badgeBorder = '#a78bfa';
    } else if (item.type === 'diy_stamp') {
      themeBg = '#ea580c';
      badgeBorder = '#fb923c';
    }

    const boxWidth = Math.max(130, item.name.length * 13 + 46);
    elements.push(
      new fabric.Rect({
        width: boxWidth,
        height: 34,
        rx: 17,
        ry: 17,
        fill: '#18181b',
        stroke: badgeBorder,
        strokeWidth: 1.5,
        originX: 'center',
        originY: 'center',
        shadow: new fabric.Shadow({
          color: 'rgba(0, 0, 0, 0.25)',
          blur: 5,
          offsetX: 1,
          offsetY: 2,
        }),
      })
    );

    const circleLeft = -boxWidth / 2 + 17;
    elements.push(
      new fabric.Circle({
        left: circleLeft,
        top: 0,
        radius: 13,
        fill: themeBg,
        stroke: '#ffffff',
        strokeWidth: 1.2,
        originX: 'center',
        originY: 'center',
      })
    );
    elements.push(
      new fabric.Text(item.display, {
        left: circleLeft,
        top: 0,
        fontSize: 14,
        originX: 'center',
        originY: 'center',
      })
    );
    elements.push(
      new fabric.Text(item.name, {
        left: circleLeft + 20,
        top: 0,
        fontSize: 11,
        fontWeight: 'bold',
        fontFamily: 'sans-serif',
        fill: '#f4f4f5',
        originX: 'left',
        originY: 'center',
      })
    );

    const group = new fabric.Group(elements, {
      left: x,
      top: y,
      originX: 'center',
      originY: 'center',
      selectable: true,
      subTargetCheck: false,
    });
    (group as any).isCadStamp = true;
    (group as any).stampType = item.type;
    (group as any).stampText = item.name;
    (group as any).isEditableStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 3. 現場コミュニケーション・確認印
  // ─────────────────────────────────────────────
  if (item.category === 'communication' || item.type === 'comm_stamp') {
    const isRed = ['至急', 'NG', '要是正', '修正', '危険', '撮影'].some((w) => item.name.includes(w));
    const isGreen = ['OK', '合格', '完了', '承認', '済'].some((w) => item.name.includes(w));
    const mainColor = isRed ? '#dc2626' : isGreen ? '#16a34a' : '#2563eb';

    elements.push(
      new fabric.Circle({
        radius: 26,
        fill: 'rgba(255, 255, 255, 0.95)',
        stroke: mainColor,
        strokeWidth: 2.2,
        originX: 'center',
        originY: 'center',
      }),
      new fabric.Circle({
        radius: 22,
        fill: 'transparent',
        stroke: mainColor,
        strokeWidth: 1,
        originX: 'center',
        originY: 'center',
      }),
      new fabric.Text(item.display || item.name, {
        fontSize: (item.display || item.name).length > 3 ? 10 : 13,
        fontWeight: 'bold',
        fontFamily: 'serif',
        fill: mainColor,
        originX: 'center',
        originY: 'center',
      })
    );

    const group = new fabric.Group(elements, {
      left: x,
      top: y,
      angle: -7,
      originX: 'center',
      originY: 'center',
      selectable: true,
      subTargetCheck: false,
    });
    (group as any).isCadStamp = true;
    (group as any).stampType = 'comm_stamp';
    (group as any).stampText = item.display || item.name;
    (group as any).isEditableStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 4. 重機・建機（単体 ＆ 作業半径付き）
  // ─────────────────────────────────────────────
  if (item.category === 'machinery' || item.category === 'machinery_radius' || item.type.startsWith('machinery_')) {
    const hasWorkingRadius =
      item.category === 'machinery_radius' ||
      item.type.includes('_radius') ||
      item.name.includes('半径') ||
      item.name.includes('旋回');

    if (item.name.includes('クレーン') || item.name.includes('ラフター') || item.type.includes('crane')) {
      if (hasWorkingRadius) {
        const radiusMeters = item.name.includes('70t') ? 30 : item.name.includes('50t') ? 24 : item.name.includes('25t') ? 18 : 12;
        const radiusPx = (radiusMeters * 1000 / scaleDenominator) * 3.78;
        elements.push(
          new fabric.Circle({
            radius: Math.max(50, radiusPx),
            stroke: '#f59e0b',
            strokeWidth: 1.5,
            strokeDashArray: [6, 4],
            fill: 'rgba(245, 158, 11, 0.08)',
            originX: 'center',
            originY: 'center',
          }),
          new fabric.Rect({
            width: 65,
            height: 65,
            fill: 'transparent',
            stroke: '#eab308',
            strokeWidth: 1.5,
            strokeDashArray: [3, 3],
            originX: 'center',
            originY: 'center',
          })
        );
      }
      elements.push(
        new fabric.Rect({ width: 30, height: 75, rx: 4, ry: 4, fill: '#eab308', stroke: '#854d0e', strokeWidth: 2, originX: 'center', originY: 'center' }),
        new fabric.Rect({ left: -4, top: -10, width: 20, height: 32, fill: '#0284c7', stroke: '#0369a1', strokeWidth: 1.5, originX: 'center', originY: 'center' }),
        new fabric.Line([0, 0, 0, -60], { stroke: '#1e293b', strokeWidth: 5, strokeLineCap: 'round' })
      );
    } else if (item.name.includes('バックホウ') || item.name.includes('ショベル') || item.type.includes('backhoe')) {
      if (hasWorkingRadius) {
        elements.push(
          new fabric.Circle({
            radius: 65,
            stroke: '#38bdf8',
            strokeWidth: 1.2,
            strokeDashArray: [4, 4],
            fill: 'rgba(56, 189, 248, 0.08)',
            originX: 'center',
            originY: 'center',
          })
        );
      }
      elements.push(
        new fabric.Rect({ left: -16, top: 0, width: 8, height: 45, rx: 2, ry: 2, fill: '#1e293b', stroke: '#0f172a', strokeWidth: 1, originX: 'center', originY: 'center' }),
        new fabric.Rect({ left: 16, top: 0, width: 8, height: 45, rx: 2, ry: 2, fill: '#1e293b', stroke: '#0f172a', strokeWidth: 1, originX: 'center', originY: 'center' }),
        new fabric.Rect({ width: 26, height: 34, rx: 4, ry: 4, fill: '#0284c7', stroke: '#0369a1', strokeWidth: 1.5, originX: 'center', originY: 'center' }),
        new fabric.Line([0, 0, 0, -42], { stroke: '#0f172a', strokeWidth: 4, strokeLineCap: 'round' })
      );
    } else {
      elements.push(
        new fabric.Rect({ width: 34, height: 55, rx: 2, ry: 2, fill: '#2563eb', stroke: '#1e40af', strokeWidth: 2, originX: 'center', originY: 'center' }),
        new fabric.Rect({ top: -38, width: 34, height: 22, rx: 3, ry: 3, fill: '#f8fafc', stroke: '#64748b', strokeWidth: 1.5, originX: 'center', originY: 'center' })
      );
    }

    elements.push(
      new fabric.Text(item.name, {
        top: 48,
        fontSize: 10,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: '#ffffff',
        backgroundColor: 'rgba(0,0,0,0.85)',
        padding: 2,
        originX: 'center',
        originY: 'top',
      })
    );

    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 5. 保安要員ピクト
  // ─────────────────────────────────────────────
  if (item.category === 'person' || item.type === 'person_graphic') {
    elements.push(
      new fabric.Circle({ radius: 10, fill: '#eab308', stroke: '#a16207', strokeWidth: 1.5, originX: 'center', originY: 'center', top: -14 }),
      new fabric.Rect({ width: 24, height: 20, rx: 3, ry: 3, fill: '#84cc16', stroke: '#4d7c0f', strokeWidth: 1.5, originX: 'center', originY: 'center', top: 5 }),
      new fabric.Line([12, 12, 22, -8], { stroke: '#ef4444', strokeWidth: 3.5, strokeLineCap: 'round' }),
      new fabric.Text(item.name, {
        top: 22,
        fontSize: 9,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: '#facc15',
        backgroundColor: 'rgba(0,0,0,0.85)',
        padding: 2,
        originX: 'center',
        originY: 'top',
      })
    );
    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 6. 工事設備・配管シンボル
  // ─────────────────────────────────────────────
  if (item.category === 'facility' || item.type === 'facility') {
    if (item.name.includes('コンセント') || item.name.includes('電源') || item.name.includes('分電盤')) {
      elements.push(
        new fabric.Rect({ width: 32, height: 32, fill: '#1e293b', stroke: '#f59e0b', strokeWidth: 2, rx: 4, ry: 4, originX: 'center', originY: 'center' }),
        new fabric.Text('⚡', { fontSize: 16, originX: 'center', originY: 'center' })
      );
    } else if (item.name.includes('管') || item.name.includes('弁') || item.name.includes('桝') || item.name.includes('ポンプ') || item.name.includes('水')) {
      elements.push(
        new fabric.Circle({ radius: 16, fill: '#0369a1', stroke: '#38bdf8', strokeWidth: 2, originX: 'center', originY: 'center' }),
        new fabric.Text('🚰', { fontSize: 16, originX: 'center', originY: 'center' })
      );
    } else if (item.name.includes('照明') || item.name.includes('投光器') || item.name.includes('LED')) {
      elements.push(
        new fabric.Circle({ radius: 16, fill: '#854d0e', stroke: '#facc15', strokeWidth: 2, originX: 'center', originY: 'center' }),
        new fabric.Text('💡', { fontSize: 16, originX: 'center', originY: 'center' })
      );
    } else {
      elements.push(
        new fabric.Rect({ width: 36, height: 26, fill: '#1e293b', stroke: '#3b82f6', strokeWidth: 2, rx: 3, ry: 3, originX: 'center', originY: 'center' }),
        new fabric.Text('📦', { fontSize: 14, originX: 'center', originY: 'center' })
      );
    }

    elements.push(
      new fabric.Text(item.name, {
        top: 22,
        fontSize: 9,
        fontFamily: 'sans-serif',
        fontWeight: 'bold',
        fill: '#93c5fd',
        backgroundColor: 'rgba(0,0,0,0.85)',
        padding: 1,
        originX: 'center',
        originY: 'top',
      })
    );

    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 7. 番号・丸型インデックスバッジ
  // ─────────────────────────────────────────────
  if (item.category === 'numbers' || item.type === 'badge') {
    const isRed = ['NG', '是正要', '保留', '手直し', '重要', '秘', '至急'].some((w) => item.name.includes(w));
    const isGreen = ['OK', '施工済', '承認', '済', '完了'].some((w) => item.name.includes(w));
    const badgeColor = isRed ? '#ef4444' : isGreen ? '#22c55e' : '#38bdf8';

    elements.push(
      new fabric.Circle({
        radius: 18,
        fill: '#0f172a',
        stroke: badgeColor,
        strokeWidth: 2.2,
        originX: 'center',
        originY: 'center',
      }),
      new fabric.Text(item.display, {
        fontSize: item.display.length > 2 ? 10 : 13,
        fontWeight: 'bold',
        fontFamily: 'sans-serif',
        fill: badgeColor,
        originX: 'center',
        originY: 'center',
      })
    );

    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    (group as any).stampType = 'badge';
    (group as any).stampText = item.display;
    (group as any).isEditableStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 8. 保安用品イラスト
  // ─────────────────────────────────────────────
  if (item.category === 'safety' && item.type === 'illustration') {
    if (item.name.includes('バリケード')) {
      elements.push(
        new fabric.Polyline([{ x: -35, y: 15 }, { x: -35, y: -15 }, { x: -42, y: 15 }], { stroke: '#3b82f6', strokeWidth: 2.5, fill: 'transparent' }),
        new fabric.Polyline([{ x: 35, y: 15 }, { x: 35, y: -15 }, { x: 42, y: 15 }], { stroke: '#3b82f6', strokeWidth: 2.5, fill: 'transparent' }),
        new fabric.Rect({ width: 80, height: 16, fill: '#facc15', stroke: '#18181b', strokeWidth: 1.5, originX: 'center', originY: 'center' })
      );
      for (let i = -30; i <= 30; i += 18) {
        elements.push(new fabric.Line([i - 4, -8, i + 4, 8], { stroke: '#18181b', strokeWidth: 6 }));
      }
      elements.push(
        new fabric.Text(item.name.includes('安全第一') ? '安全第一' : '立入禁止', {
          top: 15, fontSize: 8, fontFamily: 'sans-serif', fontWeight: 'bold', fill: '#fde047', backgroundColor: 'rgba(0,0,0,0.85)', padding: 1, originX: 'center', originY: 'top',
        })
      );
    } else {
      const coneColor = item.name.includes('黄黒') ? '#facc15' : '#ef4444';
      elements.push(
        new fabric.Rect({ width: 28, height: 28, rx: 2, ry: 2, fill: '#18181b', stroke: coneColor, strokeWidth: 1.5, originX: 'center', originY: 'center' }),
        new fabric.Circle({ radius: 10, fill: coneColor, stroke: '#18181b', strokeWidth: 1, originX: 'center', originY: 'center' }),
        new fabric.Circle({ radius: 5.5, fill: '#ffffff', originX: 'center', originY: 'center' })
      );
    }
    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 9. 安全看板・現場標語
  // ─────────────────────────────────────────────
  if (item.category === 'signs' || item.type === 'safety') {
    const isDan = item.name.includes('禁止') || item.name.includes('注意') || item.name.includes('危険');
    const borderColor = isDan ? '#ef4444' : '#16a34a';

    elements.push(
      new fabric.Rect({ width: 100, height: 36, rx: 3, ry: 3, fill: '#ffffff', stroke: borderColor, strokeWidth: 2.5, originX: 'center', originY: 'center' }),
      new fabric.Rect({ width: 94, height: 30, rx: 2, ry: 2, fill: 'transparent', stroke: borderColor, strokeWidth: 1, originX: 'center', originY: 'center' }),
      new fabric.Text(item.name, { fontSize: 11, fontWeight: 'bold', fontFamily: 'sans-serif', fill: isDan ? '#b91c1c' : '#15803d', originX: 'center', originY: 'center' })
    );

    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    (group as any).stampType = 'safety_sign';
    (group as any).stampText = item.name;
    (group as any).isEditableStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 10. 通り芯
  // ─────────────────────────────────────────────
  if (item.type === 'cad_axis') {
    elements.push(
      new fabric.Circle({ radius: 14, fill: '#ffffff', stroke: '#dc2626', strokeWidth: 1.5, originX: 'center', originY: 'center' }),
      new fabric.Text(item.display, { fontSize: 11, fontWeight: 'bold', fontFamily: 'sans-serif', fill: '#dc2626', originX: 'center', originY: 'center' })
    );
    const group = new fabric.Group(elements, { left: x, top: y, originX: 'center', originY: 'center', selectable: true, subTargetCheck: false });
    (group as any).isCadStamp = true;
    group.setCoords();
    return group;
  }

  // ─────────────────────────────────────────────
  // 11. 一般絵文字・家具・生活・ピクト
  // ─────────────────────────────────────────────
  const textObj = new fabric.Text(item.display || item.name, {
    left: x,
    top: y,
    fontSize: item.type === 'emoji' ? 36 : 18,
    originX: 'center',
    originY: 'center',
    selectable: true,
    evented: true,
  });
  (textObj as any).isCadStamp = true;
  textObj.setCoords();
  return textObj;
}

/**
 * ★ 付箋やスタンプのテキストを更新し、背景枠を自動で伸縮フィットさせる関数
 */
export function updateStampText(group: fabric.Object, newText: string): boolean {
  if (!group || !newText.trim()) return false;

  let obj: any = group;
  if (obj.group) obj = obj.group;

  if (obj.type === 'text' || obj.type === 'i-text') {
    (obj as fabric.Text).set({ text: newText });
    obj.setCoords();
    return true;
  }

  if (obj.type === 'group') {
    const grp = obj as fabric.Group;
    const objects = grp.getObjects();
    (grp as any).stampText = newText;

    // テキストオブジェクトを探す
    const textObj = objects.find((o) => o.type === 'text' || o.type === 'i-text') as fabric.Text;
    // 背景の矩形を探す（一番幅が広い Rect）
    const rects = objects.filter((o) => o.type === 'rect') as fabric.Rect[];
    const bgRect = rects.length > 0 ? rects.reduce((prev, curr) => ((curr.width || 0) > (prev.width || 0) ? curr : prev)) : null;

    if (textObj) {
      textObj.set({ text: newText });

      if (bgRect) {
        // 文字の長さから新しい幅を計算
        const approxCharWidth = (textObj.fontSize || 12) * 1.1;
        const textWidth = Math.max(60, newText.length * approxCharWidth);
        const newWidth = Math.max(140, textWidth + 50);

        bgRect.set({ width: newWidth });

        // 付箋のカラー帯（2番目の矩形があれば左端に寄せる）
        const barRect = rects.find((r) => r !== bgRect);
        if (barRect) {
          barRect.set({ left: -newWidth / 2 + 7 });
        }

        // テキストの位置を調整
        textObj.set({ left: -newWidth / 2 + 20 });
      }

      grp.setCoords();
      return true;
    }
  }

  return false;
}