export type AnalysisMode =
  | 'location'
  | 'safety'
  | 'order'
  | 'report'
  | 'incident'
  | 'expense'
  | 'construction'
  | 'schedule'
  | 'general';

export interface AnalysisResult {
  mode: AnalysisMode;
  category: string;
  tags: string[];
  purpose: string;
  summary: string;
  todos: string[];
  schedule?: {
    title: string;
    start: string;
    end: string;
  } | null;
  expense?: {
    store: string;
    amount: number;
    tax: number;
    tax_rate?: string;
    account_title?: string;
    invoice_number?: string;
  } | null;
  location?: {
    place_name: string;
    address: string;
    max_fee: string;
    entry_time: string;
    map_query: string;
  } | null;
  safety?: {
    hazards: string[];
    countermeasures: string[];
    ppe: string[];
  } | null;
  order?: {
    items: { name: string; spec: string; qty: string }[];
    order_message: string;
  } | null;
  report?: {
    work_done: string;
    progress: string;
    next_plan: string;
  } | null;
  incident?: {
    urgency: string;
    cause_and_impact: string;
    escalation_message: string;
  } | null;
  construction?: {
    equipment: string[];
    safety_check: string;
  } | null;
  errorDetail?: string;
  usedModel?: string;
  durationMs?: number;
}

export async function analyzeMemo(
  content: string,
  base64Images?: string | string[] | null,
  customApiKey?: string
): Promise<AnalysisResult | null> {
  const startTime = Date.now();
  const apiKey = (customApiKey || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  try {
    const todayJst = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
    const nowTimeJst = new Date().toLocaleTimeString('ja-JP', {
      timeZone: 'Asia/Tokyo',
      hour: '2-digit',
      minute: '2-digit',
    });

    const parts: Record<string, unknown>[] = [
      {
        text: `あなたは現場管理・業務管理のプロフェッショナルAIです。現在日時は ${todayJst} ${nowTimeJst} (JST) です。
入力されたメモ・複数写真・地図スクショ・レシート・CSVデータを統合して解析し、最も適切な mode を1つ選んで必ず指定のJSON形式のみで出力してください。

【モード判定基準】
- "location": 駐車場の看板写真・地図スクショ・現場住所・アクセス記録（「駐車場」「パーキング」「現場場所」等）
- "safety": 作業内容からのKY（危険予知）・安全対策・保護具チェック（「高所作業」「雨予報」「安全」「KY」等）
- "order": 資材・部品・消耗品の発注メモや手書きリスト（「発注」「注文」「〜本」「〜個」「アンカー」「コーキング」等）
- "report": 1日の作業報告・進捗まとめ・日報作成（「日報」「報告」「完了」「進捗」「明日の予定」等）
- "incident": トラブル・配管干渉・破損・クレーム・緊急連絡（「緊急」「トラブル」「干渉」「破損」「漏水」「協議必要」等）
- "expense": レシート・領収書・高速代・駐車場代などの経費精算
- "schedule": 打ち合わせ・検査・搬入などの日時予定
- "construction": 上記以外の一般的な現場作業・機材メモ
- "general": プライベートや一般的なメモ

【出力JSONスキーマ（該当しない詳細オブジェクトは null にすること）】
{
  "mode": "location | safety | order | report | incident | expense | schedule | construction | general",
  "category": "分類名",
  "tags": ["関連タグ1", "関連タグ2"],
  "purpose": "メモの趣旨（1行）",
  "summary": "要点の要約・画像の文字起こし",
  "todos": ["抽出したTodoタスク（緊急時は先頭に【緊急】を付与）"],
  "schedule": {
    "title": "予定タイトル",
    "start": "YYYYMMDDTHHMMSS",
    "end": "YYYYMMDDTHHMMSS"
  },
  "expense": {
    "store": "店名・施設名",
    "amount": 0,
    "tax": 0,
    "tax_rate": "10% | 8% | 混在 | 不明",
    "account_title": "勘定科目（消耗品費, 旅費交通費, 会議費, 通信費, 雑費 等）",
    "invoice_number": "Tから始まる登録番号（なければ '記載なし'）"
  },
  "location": {
    "place_name": "駐車場名・施設名",
    "address": "読み取れた住所・エリア",
    "max_fee": "最大料金・料金体系（例: 24時間最大800円）",
    "entry_time": "入庫・記録時刻（例: ${nowTimeJst}）",
    "map_query": "Googleマップ検索用の正確な住所または施設名"
  },
  "safety": {
    "hazards": ["想定される危険ポイント1", "危険ポイント2", "危険ポイント3"],
    "countermeasures": ["具体的な安全対策1", "対策2"],
    "ppe": ["必要な保護具（ヘルメット, フルハーネス等）"]
  },
  "order": {
    "items": [{"name": "品名", "spec": "規格・サイズ・色", "qty": "数量＋単位"}],
    "order_message": "そのまま業者へLINE/メールで送れる丁寧な発注依頼文面"
  },
  "report": {
    "work_done": "本日の実施作業内容",
    "progress": "進捗状況・完了率・特記事項",
    "next_plan": "次回・明日の作業予定"
  },
  "incident": {
    "urgency": "緊急（即時対応） | 高（本日中）",
    "cause_and_impact": "発生事象・原因・工程への影響範囲",
    "escalation_message": "監督・関係部署へそのまま送れる報告・協議依頼文面"
  },
  "construction": {
    "equipment": ["使用機材・資材"],
    "safety_check": "安全確認事項"
  }
}

【メモ内容】
${content || '（添付画像を参照）'}`,
      },
    ];

    const imgList = Array.isArray(base64Images)
      ? base64Images
      : base64Images
        ? [base64Images]
        : [];

    for (const img of imgList) {
      if (img && img.startsWith('data:')) {
        const match = img.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      }
    }

    const models = ['gemini-flash-latest', 'gemini-flash-lite-latest'];
    let res: Response | null = null;
    let succeededModel = '';
    let lastErrText = '';

    for (const model of models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: {
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (res.ok) {
          succeededModel = model;
          break;
        }
        lastErrText = `HTTP ${res.status} (${model}): ${(await res.text()).slice(0, 150)}`;

        if (res.status === 503 || res.status === 429) {
          await new Promise((r) => setTimeout(r, 800));
        } else {
          break;
        }
      }
      if (res && res.ok) break;
    }

    const durationMs = Date.now() - startTime;

    if (!res || !res.ok) {
      return {
        mode: 'general',
        category: 'エラー',
        tags: [],
        purpose: '',
        summary: '',
        todos: [],
        errorDetail: lastErrText || 'Gemini API 接続エラー',
        durationMs,
      };
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!rawText) {
      return {
        mode: 'general',
        category: 'エラー',
        tags: [],
        purpose: '',
        summary: '',
        todos: [],
        errorDetail: `空レスポンス: ${JSON.stringify(data).slice(0, 200)}`,
        usedModel: succeededModel,
        durationMs,
      };
    }

    const cleaned = rawText.replace(/```json\s*|\s*```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
      mode: parsed.mode || 'general',
      category: parsed.category || '未分類',
      tags: Array.isArray(parsed.tags) ? parsed.tags : [],
      purpose: parsed.purpose || '',
      summary: parsed.summary || '',
      todos: Array.isArray(parsed.todos) ? parsed.todos : [],
      schedule: parsed.schedule && parsed.schedule.title ? parsed.schedule : null,
      expense: parsed.expense && parsed.expense.store ? parsed.expense : null,
      location: parsed.location && (parsed.location.place_name || parsed.location.address) ? parsed.location : null,
      safety: parsed.safety && Array.isArray(parsed.safety.hazards) ? parsed.safety : null,
      order: parsed.order && Array.isArray(parsed.order.items) ? parsed.order : null,
      report: parsed.report && parsed.report.work_done ? parsed.report : null,
      incident: parsed.incident && parsed.incident.cause_and_impact ? parsed.incident : null,
      construction: parsed.construction || null,
      usedModel: succeededModel,
      durationMs,
    };
  } catch (err) {
    return {
      mode: 'general',
      category: 'エラー',
      tags: [],
      purpose: '',
      summary: '',
      todos: [],
      errorDetail: err instanceof Error ? err.message : String(err),
      durationMs: Date.now() - startTime,
    };
  }
}