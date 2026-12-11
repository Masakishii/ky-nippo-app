import { AnalysisResult } from './gemini';

interface DiscordSendParams {
  content?: string;
  base64Images?: string[];
  csvData?: string | null;
  customWebhookUrl?: string;
}

function base64ToUint8Array(base64Data: string): Uint8Array {
  const binaryStr = atob(base64Data);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

export async function sendToDiscord({
  content,
  base64Images = [],
  csvData,
  customWebhookUrl,
}: DiscordSendParams) {
  const webhookUrl = (customWebhookUrl || process.env.DISCORD_WEBHOOK_URL || '').trim();
  if (!webhookUrl) return {};

  try {
    const formData = new FormData();
    const validImages = base64Images.filter((img) => img && img.startsWith('data:'));

    const timeStr = new Date().toLocaleTimeString('ja-JP', {
      timeZone: 'Asia/Tokyo',
      hour: '2-digit',
      minute: '2-digit',
    });

    let icon = '📝';
    if (validImages.length > 0 && csvData) icon = '📷📊';
    else if (validImages.length > 0) icon = '📷';
    else if (csvData) icon = '📊';

    let title = '';
    if (content && content.trim()) {
      const firstLine = content.trim().split('\n')[0].replace(/[#*`]/g, '').trim();
      title = firstLine.length > 30 ? `${firstLine.slice(0, 30)}...` : firstLine;
    } else {
      if (validImages.length > 0) title = `写真・画像メモ (${validImages.length}枚)`;
      else if (csvData) title = '表・データメモ';
      else title = '新規メモ';
    }

    const header = `${icon} **【${title}】** \`(${timeStr})\``;
    const bodyText = content ? `${header}\n${content}` : header;
    formData.append('content', bodyText);

    let fileIndex = 0;
    for (let i = 0; i < validImages.length; i++) {
      const img = validImages[i];
      const match = img.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
      const mimeType = match ? match[1] : 'image/jpeg';
      const ext = mimeType.includes('png') ? 'png' : 'jpg';
      const base64Data = match ? match[2] : img;
      const bytes = base64ToUint8Array(base64Data);
      formData.append(
        `files[${fileIndex}]`,
        new Blob([bytes.buffer as ArrayBuffer], { type: mimeType }),
        `memo-image-${i + 1}.${ext}`
      );
      fileIndex++;
    }

    if (csvData) {
      const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
      formData.append(
        `files[${fileIndex}]`,
        new Blob([bom.buffer as ArrayBuffer, csvData], { type: 'text/csv;charset=utf-8' }),
        'table-data.csv'
      );
    }

    const res = await fetch(`${webhookUrl}?wait=true`, { method: 'POST', body: formData });
    if (!res.ok) throw new Error(`Discord API error: ${res.statusText}`);
    const result = await res.json();

    return {
      messageId: result.id,
      attachmentUrl: result.attachments?.[0]?.url || null,
    };
  } catch (error) {
    console.error('Discord 送信失敗:', error);
    return {};
  }
}

async function addTodoistTasks(
  todos: string[],
  customTodoistToken?: string,
  isUrgent?: boolean
) {
  const token = (customTodoistToken || process.env.TODOIST_API_TOKEN || '').trim();
  if (!token) return false;

  let successCount = 0;
  for (const task of todos) {
    try {
      const bodyPayload: Record<string, unknown> = { content: task };
      if (isUrgent) {
        bodyPayload.priority = 4;
      }

      const res = await fetch('https://api.todoist.com/api/v1/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      if (res.ok) successCount++;
    } catch (err) {
      console.error('Todoist 通信例外エラー:', err);
    }
  }

  return successCount > 0;
}

export async function sendAiAnalysisToDiscord(
  analysis: AnalysisResult,
  options?: { customWebhookUrl?: string; customTodoistToken?: string }
) {
  const webhookUrl = (options?.customWebhookUrl || process.env.DISCORD_WEBHOOK_URL || '').trim();
  const fields: { name: string; value: string; inline?: boolean }[] = [
    { name: '🏷️ 分類', value: analysis.category || '未分類', inline: true },
  ];

  if (analysis.tags && analysis.tags.length > 0) {
    fields.push({
      name: '🔖 関連タグ',
      value: analysis.tags.map((t) => `\`#${t}\``).join(' '),
      inline: true,
    });
  }

  if (analysis.purpose) {
    fields.push({ name: '🎯 メモの趣旨', value: analysis.purpose, inline: false });
  }

  if (analysis.mode === 'location' && analysis.location) {
    const loc = analysis.location;
    const query = encodeURIComponent(loc.map_query || `${loc.address} ${loc.place_name}`.trim());
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    fields.push({
      name: '🅿️ 駐車・アクセス情報',
      value: [
        `**場所**: ${loc.place_name || '不明'}`,
        loc.address ? `**住所**: ${loc.address}` : '',
        loc.max_fee ? `**料金**: ${loc.max_fee}` : '',
        loc.entry_time ? `**記録時刻**: ${loc.entry_time}` : '',
        `[📍 Googleマップでナビ開始](${mapUrl})`,
      ]
        .filter(Boolean)
        .join('\n'),
      inline: false,
    });
  }

  if (analysis.mode === 'safety' && analysis.safety) {
    const sf = analysis.safety;
    if (sf.hazards?.length > 0) {
      fields.push({
        name: '⚠️ 想定される危険ポイント（KY）',
        value: sf.hazards.map((h, i) => `${i + 1}. ${h}`).join('\n'),
        inline: false,
      });
    }
    if (sf.countermeasures?.length > 0) {
      fields.push({
        name: '🛡️ 安全対策',
        value: sf.countermeasures.map((c) => `・${c}`).join('\n'),
        inline: false,
      });
    }
    if (sf.ppe?.length > 0) {
      fields.push({
        name: '🦺 必要保護具',
        value: sf.ppe.join(' / '),
        inline: false,
      });
    }
  }

  if (analysis.mode === 'order' && analysis.order) {
    const od = analysis.order;
    if (od.items?.length > 0) {
      fields.push({
        name: '📦 資材・発注リスト',
        value: od.items
          .map((item) => `・**${item.name}** ${item.spec ? `(${item.spec})` : ''} × **${item.qty}**`)
          .join('\n'),
        inline: false,
      });
    }
    if (od.order_message) {
      fields.push({
        name: '✉️ コピペ用・発注メッセージ',
        value: `\`\`\`\n${od.order_message.slice(0, 900)}\n\`\`\``,
        inline: false,
      });
    }
  }

  if (analysis.mode === 'report' && analysis.report) {
    const rp = analysis.report;
    const reportText = [
      `【本日の作業内容】\n${rp.work_done}`,
      rp.progress ? `\n【進捗・特記事項】\n${rp.progress}` : '',
      rp.next_plan ? `\n【次回・明日の予定】\n${rp.next_plan}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    fields.push({
      name: '📋 提出用・日報ドラフト（コピペ可）',
      value: `\`\`\`\n${reportText.slice(0, 950)}\n\`\`\``,
      inline: false,
    });
  }

  if (analysis.mode === 'incident' && analysis.incident) {
    const inc = analysis.incident;
    fields.push({
      name: `🚨 緊急度: ${inc.urgency || '緊急'}`,
      value: `**状況・影響**: ${inc.cause_and_impact}`,
      inline: false,
    });
    if (inc.escalation_message) {
      fields.push({
        name: '📢 監督・関係部署への連絡文案',
        value: `\`\`\`\n${inc.escalation_message.slice(0, 900)}\n\`\`\``,
        inline: false,
      });
    }
  }

  if (analysis.mode === 'expense' && analysis.expense) {
    const ex = analysis.expense;
    fields.push({
      name: '💰 経費・仕分け情報',
      value: [
        `**支払先**: ${ex.store}`,
        `**金額**: ¥${Number(ex.amount || 0).toLocaleString()}（内税 ¥${Number(ex.tax || 0).toLocaleString()} / ${ex.tax_rate || '10%'}）`,
        `**勘定科目**: \`${ex.account_title || '消耗品費'}\``,
        `**インボイス**: ${ex.invoice_number || '記載なし'}`,
      ].join('\n'),
      inline: false,
    });
  }

  if (analysis.mode === 'construction' && analysis.construction) {
    if (analysis.construction.equipment?.length > 0) {
      fields.push({ name: '🔧 機材', value: analysis.construction.equipment.join(', '), inline: true });
    }
    if (analysis.construction.safety_check) {
      fields.push({ name: '⚠️ 安全確認', value: analysis.construction.safety_check, inline: true });
    }
  }

  if (analysis.schedule && analysis.schedule.start && analysis.schedule.end) {
    const calUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
      analysis.schedule.title
    )}&dates=${analysis.schedule.start}/${analysis.schedule.end}`;
    fields.push({
      name: '📅 予定抽出',
      value: `**${analysis.schedule.title}**\n[👉 カレンダーに登録](${calUrl})`,
      inline: false,
    });
  }

  const isUrgent = analysis.mode === 'incident';
  if (analysis.todos && analysis.todos.length > 0) {
    const isTodoistAdded = await addTodoistTasks(
      analysis.todos,
      options?.customTodoistToken,
      isUrgent
    );
    fields.push({
      name: `📋 ToDo / 確認事項 ${
        isTodoistAdded ? (isUrgent ? '🚨 Todoist最優先(P1)登録済' : '✅ Todoist自動登録済') : '⚠️ Todoist未登録'
      }`,
      value: analysis.todos.map((t) => `・[ ] ${t}`).join('\n'),
      inline: false,
    });
  }

  if (!webhookUrl) return;

  if (analysis.summary) {
    fields.push({
      name: '📝 要約 / 文字起こし',
      value: analysis.summary.length > 400 ? `${analysis.summary.slice(0, 400)}...` : analysis.summary,
      inline: false,
    });
  }

  const modeLabels: Record<string, string> = {
    location: '🅿️ 駐車・アクセス記録',
    safety: '🦺 KY・安全チェック',
    order: '📦 資材・発注リスト',
    report: '📋 報告書・日報',
    incident: '🚨 緊急トラブル連絡',
    expense: '💰 経費・領収書仕分け',
    construction: '🏗️ 現場作業メモ',
    schedule: '📅 スケジュール',
    general: '📝 一般メモ',
  };

  const colorMap: Record<string, number> = {
    incident: 0xdc2626,
    safety: 0xeab308,
    location: 0x0ea5e9,
    order: 0x8b5cf6,
    report: 0x14b8a6,
    expense: 0xf59e0b,
    construction: 0xf97316,
    schedule: 0x3b82f6,
    general: 0x10b981,
  };

  const searchTags = `#LogMemo #${analysis.mode} #${(analysis.category || '未分類').replace(/[\s#]+/g, '_')} ${(
    analysis.tags || []
  )
    .map((t) => `#${t.replace(/[\s#]+/g, '_')}`)
    .join(' ')}`.trim();

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: `🔍 **検索用タグ**: ${searchTags}`,
        embeds: [
          {
            title: `🤖 ${modeLabels[analysis.mode] || 'AI 解析結果'} [${analysis.mode.toUpperCase()}]`,
            color: colorMap[analysis.mode] || 0x10b981,
            fields,
            footer: analysis.usedModel
              ? {
                  text: `Model: ${analysis.usedModel} (${((analysis.durationMs || 0) / 1000).toFixed(2)}s)`,
                }
              : undefined,
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch (error) {
    console.error('Discord AI Embed 送信失敗:', error);
  }
}