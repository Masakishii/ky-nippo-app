export type StickyShape = 'classic' | 'pinned' | 'speech' | 'index_tab' | 'cloud' | 'circle';
export type DateMode = 'none' | 'date_only' | 'deadline';
export type MascotId = 'black_cat' | 'tabby_cat' | 'white_cat' | 'calico_cat' | 'scale_kun' | 'mystery_shadow';

export interface StickyCategory {
  id: string;
  name: string;
  color: string;
}

export interface ProjectCodeItem {
  id: string;
  code: string; // 工番（例: 26-014）
  name: string; // 工事名（例: ○○新築工事）
}

export interface SecretTodoItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TextStyleConfig {
  color: string;
  fontSize: 'sm' | 'base' | 'lg' | 'xl';
  bold: boolean;
  underline: boolean;
  strike: boolean;
  highlight: boolean;
}

export interface StickyNoteItem {
  id: string;
  shape: StickyShape;
  colorId: string;
  customBg?: string;
  title: string;
  content: string;
  textStyle: TextStyleConfig;
  dateMode: DateMode;
  dateValue?: string;
  deadlineTime?: string;
  categoryId?: string;
  projectCode?: string;         // 個別付箋の工番タグ
  mascotId: MascotId;
  aiTipCache?: string;          // Gemini AIが生成したツッコミ・提案
  secretComment: string;        // 裏メモ（複数行対応）
  secretTodos: SecretTodoItem[]; // 裏メモ内チェックリスト
  x: number;
  y: number;
  rotate: number;
  updatedAt: string;
}

export interface StickyBoardPayload {
  boardId: string;
  boardName: string;
  projects: ProjectCodeItem[];
  categories: StickyCategory[];
  notes: StickyNoteItem[];
  updatedAt: string;
}

export interface StickySyncConfig {
  activeProjectCode: string; // 現在選択中の工番（'ALL' または工番文字列）
  boardName: string;
  projects: ProjectCodeItem[];
  discordWebhookUrl: string;
  serverApiUrl: string;
  geminiApiKey: string;
  includeMascotInSns: boolean;
  includeSecretInSns: boolean;
  useAiSummaryInSns: boolean;
}