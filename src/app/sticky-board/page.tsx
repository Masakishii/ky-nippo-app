'use client';

import React, { useState, useEffect, useRef } from 'react';
import type {
  DateMode,
  MascotId,
  ProjectCodeItem,
  SecretTodoItem,
  StickyBoardPayload,
  StickyCategory,
  StickyNoteItem,
  StickyShape,
  StickySyncConfig,
  TextStyleConfig,
} from '@/types/stickyNote';

const COLOR_THEMES = [
  { id: 'lemon',    label: 'レモン黄',   bg: '#fef08a', border: '#eab308', defaultText: '#422006' },
  { id: 'sakura',   label: 'サクラ桃',   bg: '#fbcfe8', border: '#ec4899', defaultText: '#500724' },
  { id: 'sky',      label: 'スカイ水色', bg: '#bae6fd', border: '#0284c7', defaultText: '#082f49' },
  { id: 'mint',     label: 'ミント緑',   bg: '#bbf7d0', border: '#16a34a', defaultText: '#052e16' },
  { id: 'lavender', label: 'ラベンダー', bg: '#e9d5ff', border: '#9333ea', defaultText: '#3b0764' },
  { id: 'sunset',   label: 'サンセット', bg: '#fed7aa', border: '#ea580c', defaultText: '#431407' },
  { id: 'kraft',    label: 'クラフト紙', bg: '#e7d5b8', border: '#92400e', defaultText: '#291506' },
  { id: 'dark',     label: 'ダーク黒板', bg: '#1e293b', border: '#38bdf8', defaultText: '#f8fafc' },
];

const TEXT_COLORS = [
  { label: '濃茶/黒', value: '#1e293b' },
  { label: '白',      value: '#ffffff' },
  { label: '赤',      value: '#dc2626' },
  { label: '青',      value: '#1d4ed8' },
  { label: '深緑',    value: '#15803d' },
  { label: '橙',      value: '#c2410c' },
];

const SHAPE_OPTIONS: Array<{ id: StickyShape; icon: string; label: string }> = [
  { id: 'classic',   icon: '📝', label: 'めくれ付箋' },
  { id: 'pinned',    icon: '📌', label: '画鋲カード' },
  { id: 'speech',    icon: '💬', label: '吹き出し' },
  { id: 'index_tab', icon: '🏷️', label: '見出し帯' },
  { id: 'cloud',     icon: '☁️', label: 'もこもこ雲' },
  { id: 'circle',    icon: '⭕', label: '丸ステッカー' },
];

const MASCOT_LIST: Array<{
  id: MascotId;
  icon: string;
  name: string;
  role: string;
  getTip: (note: StickyNoteItem) => string;
}> = [
  {
    id: 'black_cat',
    icon: '🐈‍⬛',
    name: 'ヘルメット黒猫',
    role: '現場監督見習い',
    getTip: (n) => {
      if (n.aiTipCache) return n.aiTipCache;
      const txt = `${n.title} ${n.content}`;
      if (/風|雨|台風|天候/.test(txt)) return '強風・雨の日はシート養生の結束チェックだにゃ！';
      if (/開口|手すり|高所|足場/.test(txt)) return '開口部と手すりの高さ、指差し確認ヨシかにゃ？';
      if (n.dateMode === 'deadline') return '締切セット完了！段取りよく片付けるにゃ！';
      return '安全第一！気になる点は裏メモに隠しておけるにゃ。';
    },
  },
  {
    id: 'tabby_cat',
    icon: '🐈',
    name: 'トラ猫',
    role: 'ベテラン職長',
    getTip: (n) => {
      if (n.aiTipCache) return n.aiTipCache;
      const txt = `${n.title} ${n.content}`;
      if (/搬入|資材|トラック|荷/.test(txt)) return '搬入経路と荷降ろしスペースは空けてあるか？';
      if (/急ぎ|至急|朝礼/.test(txt)) return '段取り八分！朝イチで声掛けしとこうぜ！';
      return 'よしよし、現場の知恵は全部ここに貼っとけ！';
    },
  },
  {
    id: 'white_cat',
    icon: '🤍',
    name: '白猫',
    role: 'きっちり記録係',
    getTip: (n) => {
      if (n.aiTipCache) return n.aiTipCache;
      if (n.dateMode === 'deadline' && n.dateValue) return `期限は ${n.dateValue} ${n.deadlineTime || ''} だにゃ。忘れず記録！`;
      if (n.dateMode === 'date_only' && n.dateValue) return `${n.dateValue} の記録としてしっかり残したにゃ。`;
      return '日付や期限が必要になったら上のボタンでいつでも付けられるにゃ。';
    },
  },
  {
    id: 'calico_cat',
    icon: '🐾',
    name: '三毛猫',
    role: 'ひらめき広報',
    getTip: (n) => {
      if (n.aiTipCache) return n.aiTipCache;
      if (n.secretComment || n.secretTodos.length > 0) return 'ヒミツの追伸が入ってるにゃ！タップで開けるよ〜';
      return 'いいアイデアだにゃ！右上の送信ボタンでSNSにも飛ばせるよ！';
    },
  },
  {
    id: 'scale_kun',
    icon: '📐',
    name: '三角スケール',
    role: '寸法・図面チェック',
    getTip: (n) => {
      if (n.aiTipCache) return n.aiTipCache;
      const txt = `${n.title} ${n.content}`;
      if (/\d+/.test(txt)) return 'おっ、数値が入ってるね！図面メモや豆図の寸法と照合しよう！';
      return '1/50？1/100？図面や豆図と並べるとさらに分かりやすいよ！';
    },
  },
  {
    id: 'mystery_shadow',
    icon: '👤',
    name: '謎の影',
    role: 'ヒソヒソ係',
    getTip: (n) => {
      if (n.aiTipCache) return n.aiTipCache;
      return n.secretComment ? `…コソッ「${n.secretComment}」` : '…ここだけの裏メモや内緒ToDoは、ボクをタップして書けるよ…';
    },
  },
];

const DEFAULT_TEXT_STYLE: TextStyleConfig = {
  color: '#1e293b',
  fontSize: 'sm',
  bold: true,
  underline: false,
  strike: false,
  highlight: false,
};

const DEFAULT_PROJECTS: ProjectCodeItem[] = [
  { id: 'prj_1', code: '26-001', name: '本社・共通ボード' },
  { id: 'prj_2', code: '26-014', name: '○○新築工事' },
];

const STORAGE_BOARD_KEY = 'workspace_studio_sticky_board_v3';
const STORAGE_CFG_KEY = 'workspace_studio_sticky_cfg_v3';

const sanitizeStickyNotes = (rawNotes: any[]): any[] => {
  if (!Array.isArray(rawNotes)) return [];
  return rawNotes.map((n, idx) => ({
    ...n,
    id: n?.id || `stk_safe_${Date.now()}_${idx}`,
    shape: n?.shape || 'pinned',
    colorId: n?.colorId || 'lemon',
    title: typeof n?.title === 'string' ? n.title : '無題メモ',
    content: typeof n?.content === 'string' ? n.content : (typeof n?.body === 'string' ? n.body : ''),
    textStyle: {
      color: n?.textStyle?.color || '#422006',
      fontSize: n?.textStyle?.fontSize || 'sm',
      bold: n?.textStyle?.bold ?? true,
      underline: n?.textStyle?.underline ?? false,
      strike: n?.textStyle?.strike ?? false,
      highlight: n?.textStyle?.highlight ?? false,
    },
    dateMode: n?.dateMode || 'none',
    dateValue: n?.dateValue || '',
    mascotId: n?.mascotId || 'black_cat',
    secretComment: typeof n?.secretComment === 'string' ? n.secretComment : (typeof n?.secretMemo === 'string' ? n.secretMemo : ''),
    secretTodos: Array.isArray(n?.secretTodos) ? n.secretTodos : [],
    x: typeof n?.x === 'number' ? n.x : 40 + (idx % 3) * 280,
    y: typeof n?.y === 'number' ? n.y : 40 + Math.floor(idx / 3) * 220,
    rotate: typeof n?.rotate === 'number' ? n.rotate : 0,
    updatedAt: n?.updatedAt || '',
    version: typeof n?.version === 'number' ? n.version : 1,
  }));
};

export default function StickyBoardPage() {
  const [notes, setNotes] = useState<StickyNoteItem[]>([
    {
      id: 'st_1',
      shape: 'pinned',
      colorId: 'lemon',
      title: '朝礼・安全段取り',
      content: '・1F EV開口部の仮設手すり確認\n・10:30 資材搬入トラック到着',
      textStyle: { ...DEFAULT_TEXT_STYLE, color: '#422006' },
      dateMode: 'deadline',
      dateValue: new Date().toISOString().slice(0, 10),
      deadlineTime: '10:30',
      categoryId: undefined,
      projectCode: '26-014',
      mascotId: 'black_cat',
      secretComment: '誘導員は佐藤さんにお願い済み。裏門から入れる段取り。',
      secretTodos: [
        { id: 'td_1', text: '警備員へ搬入時間連絡', done: true },
        { id: 'td_2', text: '1F養生マット敷設確認', done: false },
      ],
      x: 32,
      y: 32,
      rotate: -1,
      updatedAt: '08:00',
    },
    {
      id: 'st_2',
      shape: 'speech',
      colorId: 'sky',
      title: '寸法・豆図メモ',
      content: '手すり天端 H=1,100 で図面メモへ反映！',
      textStyle: { ...DEFAULT_TEXT_STYLE, color: '#082f49' },
      dateMode: 'date_only',
      dateValue: new Date().toISOString().slice(0, 10),
      categoryId: undefined,
      projectCode: '26-014',
      mascotId: 'scale_kun',
      secretComment: '',
      secretTodos: [],
      x: 352,
      y: 48,
      rotate: 1,
      updatedAt: '08:15',
    },
    {
      id: 'st_3',
      shape: 'cloud',
      colorId: 'sakura',
      title: '強風注意メモ',
      content: '午後は風が強まる予報。シート養生の結束を再点検すること。',
      textStyle: { ...DEFAULT_TEXT_STYLE, color: '#500724', underline: true },
      dateMode: 'none',
      categoryId: undefined,
      projectCode: '26-001',
      mascotId: 'mystery_shadow',
      secretComment: '予備の番線とクランプは倉庫2番棚にあり',
      secretTodos: [],
      x: 192,
      y: 320,
      rotate: 0,
      updatedAt: '08:20',
    },
  ]);

  const [categories, setCategories] = useState<StickyCategory[]>([]);
  const [filterCategoryId, setFilterCategoryId] = useState<string>('ALL');
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#38bdf8');
  const [showCatModal, setShowCatModal] = useState(false);

  // 工番マスタ管理モーダル用
  const [showProjectModal, setShowProjectModal] = useState(false);
  const [newProjCode, setNewProjCode] = useState('');
  const [newProjName, setNewProjName] = useState('');

  const [selectedId, setSelectedId] = useState<string>('st_1');
  const [activeShape, setActiveShape] = useState<StickyShape>('classic');
  const [activeColorId, setActiveColorId] = useState<string>('lemon');
  const [activeMascotId, setActiveMascotId] = useState<MascotId>('black_cat');
  const [openSecretIds, setOpenSecretIds] = useState<Record<string, boolean>>({});
  const [newTodoTextMap, setNewTodoTextMap] = useState<Record<string, string>>({});

  // 移動操作関連
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [showSettings, setShowSettings] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSync, setPendingSync] = useState(false);
  const [isSendingSns, setIsSendingSns] = useState(false);
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null);

  const [cfg, setCfg] = useState<StickySyncConfig>({
    activeProjectCode: 'ALL',
    boardName: '📌 現場・業務付箋ボード',
    projects: DEFAULT_PROJECTS,
    discordWebhookUrl: '',
    serverApiUrl: '/api/genba-sync',
    geminiApiKey: '',
    includeMascotInSns: true,
    includeSecretInSns: false,
    useAiSummaryInSns: false,
  });

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  // 現在の同期キー（工番別 or 全体）
  const getCurrentBoardId = (targetCfg: StickySyncConfig = cfg) => {
    return targetCfg.activeProjectCode === 'ALL'
      ? 'workspace_sticky_all'
      : `workspace_sticky_${targetCfg.activeProjectCode}`;
  };

  useEffect(() => {
    let loadedCfg = cfg;
    try {
      const savedCfg = localStorage.getItem(STORAGE_CFG_KEY);
      if (savedCfg) {
        loadedCfg = { ...cfg, ...JSON.parse(savedCfg) };
        /*__FORCE_LOCAL_SYNC__*/ loadedCfg.serverApiUrl = "/api/genba-sync";
        setCfg(loadedCfg);
      }
      const savedBoard = localStorage.getItem(STORAGE_BOARD_KEY);
      if (savedBoard) {
        const parsed: StickyBoardPayload = JSON.parse(savedBoard);
        if (parsed.notes) {
          const cleanNotes = sanitizeStickyNotes(parsed.notes);
          setNotes(cleanNotes);
          localStorage.setItem(STORAGE_BOARD_KEY, JSON.stringify({ ...parsed, notes: cleanNotes }));
        }
        if (parsed.categories) setCategories(parsed.categories);
        if (parsed.projects?.length) setCfg((prev) => ({ ...prev, projects: parsed.projects }));
      }
    } catch {}

    // PWA Service Worker 登録（圏外起動用）
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      Promise.resolve().catch(() => {});
    }

    // 電波状態監視 ＆ 復帰時の自動クラウド同期
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const hasPending = localStorage.getItem('sticky_pending_sync') === '1';
    setPendingSync(hasPending);

    const handleOnline = () => {
      setIsOnline(true);
      if (localStorage.getItem('sticky_pending_sync') === '1') {
        showToast('📶 電波が復帰しました！未送信の付箋を自動同期します...');
        pushToCloud(false);
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      showToast('📵 電波が切れました（編集は端末に自動保存されます）');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    try {
      const sp = new URLSearchParams(window.location.search);
      const roomParam = (sp.get('room') || sp.get('kouban') || '').trim();
      if (roomParam) {
        loadedCfg = { ...loadedCfg, activeProjectCode: roomParam };
        setCfg(loadedCfg);
      }
    } catch {}
    fetchFromCloud(loadedCfg, true);
    syncProjectsFromMaster(loadedCfg, true);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    try {
      const payload: StickyBoardPayload = {
        boardId: getCurrentBoardId(cfg),
        boardName: cfg.boardName,
        projects: cfg.projects,
        categories,
        notes,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(STORAGE_BOARD_KEY, JSON.stringify(payload));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes, categories, cfg]);

  const getApiEndpoint = (targetCfg: StickySyncConfig) => {
    if (targetCfg.serverApiUrl.trim()) {
      return `${targetCfg.serverApiUrl.replace(/\/+$/, '')}/api/sticky`;
    }
    return '/api/sticky';
  };

  const pushToCloud = async (silent = false) => {
    setIsSyncing(true);
    try {
      const boardId = getCurrentBoardId(cfg);
      const payload: StickyBoardPayload = {
        boardId,
        boardName: cfg.boardName,
        projects: cfg.projects,
        categories,
        notes,
        updatedAt: new Date().toISOString(),
      };
      const res = await fetch(getApiEndpoint(cfg), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const resJson = await res.json().catch(() => ({}));
        localStorage.removeItem('sticky_pending_sync');
        setPendingSync(false);
        if (resJson?.data?.notes && Array.isArray(resJson.data.notes)) {
          setNotes(sanitizeStickyNotes(resJson.data.notes));
          
        }
        if (resJson?.conflictCount > 0) {
          showToast(`⚠️ 他端末の更新と競合したため【競合コピー】を ${resJson.conflictCount} 件作成しました`);
        } else if (!silent) {
          showToast(`☁️ クラウド共有保存完了（工番: ${cfg.activeProjectCode}）`);
        }
      } else {
        localStorage.setItem('sticky_pending_sync', '1');
        setPendingSync(true);
        if (!silent) showToast('⏳ サーバー応答待機中（端末に保存済・復帰時に自動同期）');
      }
    } catch {
      localStorage.setItem('sticky_pending_sync', '1');
      setPendingSync(true);
      if (!silent) showToast('📵 オフライン保存完了（電波復帰時に自動でクラウド同期します）');
    } finally {
      setIsSyncing(false);
    }
  };

  // 工番システム（genba-sync-api の /api/sites）から工番マスタを自動取得・統合
  const syncProjectsFromMaster = async (targetCfg: StickySyncConfig = cfg, silent = false) => {
    const baseUrl = (targetCfg.serverApiUrl || '/api/genba-sync').replace(/\/+$/, '');
    try {
      const res = await fetch(`${baseUrl}/api/sites`);
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok && Array.isArray(json.sites)) {
        const masterProjects: ProjectCodeItem[] = json.sites
          .filter((s: { kouban_no?: string; site_key?: string }) => (s.kouban_no || s.site_key || '').trim())
          .map((s: { site_key?: string; kouban_no?: string; site_name?: string }) => ({
            id: `site_${s.site_key || s.kouban_no}`,
            code: (s.kouban_no || s.site_key || '').trim(),
            name: (s.site_name || '名称未設定').trim(),
          }));

        if (masterProjects.length > 0) {
          setCfg((prev) => {
            const existingMap = new Map<string, ProjectCodeItem>();
            // 工番システム側の最新リストを優先登録
            masterProjects.forEach((mp) => existingMap.set(mp.code, mp));
            // 手動追加したローカル工番も重複しなければ維持
            prev.projects.forEach((lp) => {
              if (!existingMap.has(lp.code)) existingMap.set(lp.code, lp);
            });
            const merged = Array.from(existingMap.values());
            const nextCfg = { ...prev, projects: merged };
            try {
              localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(nextCfg));
            } catch {}
            return nextCfg;
          });
          if (!silent) showToast(`🏗️ 工番システムから ${masterProjects.length} 件の工番を同期しました！`);
        }
      }
    } catch {
      if (!silent) showToast('⚠️ 工番マスタの取得に失敗しました');
    }
  };

  const fetchFromCloud = async (targetCfg: StickySyncConfig = cfg, silent = false) => {
    setIsSyncing(true);
    try {
      const boardId = getCurrentBoardId(targetCfg);
      const url = `${getApiEndpoint(targetCfg)}?boardId=${encodeURIComponent(boardId)}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) {
          const remote: StickyBoardPayload = json.data;
          if (Array.isArray(remote.notes)) setNotes(sanitizeStickyNotes(remote.notes));
          if (Array.isArray(remote.categories)) setCategories(remote.categories);
          if (Array.isArray(remote.projects) && remote.projects.length > 0) {
            setCfg((prev) => ({ ...prev, projects: remote.projects }));
          }
          if (!silent) showToast(`🔄 最新データを受信しました（${remote.notes?.length || 0}枚）`);
        } else if (!silent) {
          showToast('📭 クラウド上にデータがありません（共有保存で作成されます）');
        }
      }
    } catch {
      if (!silent) showToast('⚠️ 受信エラー（通信状態を確認してください）');
    } finally {
      setIsSyncing(false);
    }
  };

  const saveConfig = (next: StickySyncConfig) => {
    setCfg(next);
    try {
      localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(next));
    } catch {}
    setShowSettings(false);
    showToast('⚙️ 設定を保存しました');
  };

  const selectedNote = notes.find((n) => n.id === selectedId);

  const addNewNote = () => {
    const theme = COLOR_THEMES.find((c) => c.id === activeColorId) || COLOR_THEMES[0];
    const offset = (notes.length % 6) * 32;
    const newNote: StickyNoteItem = {
      id: `st_${Date.now()}`,
      shape: activeShape,
      colorId: activeColorId,
      title: '',
      content: '',
      textStyle: { ...DEFAULT_TEXT_STYLE, color: theme.defaultText },
      dateMode: 'none',
      categoryId: filterCategoryId !== 'ALL' && filterCategoryId !== 'NONE' ? filterCategoryId : undefined,
      projectCode: cfg.activeProjectCode !== 'ALL' ? cfg.activeProjectCode : cfg.projects[0]?.code,
      mascotId: activeMascotId,
      secretComment: '',
      secretTodos: [],
      x: 48 + offset,
      y: 48 + offset,
      rotate: activeShape === 'pinned' ? (notes.length % 2 === 0 ? -1.2 : 1.2) : 0,
      updatedAt: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }),
    };
    setNotes(sanitizeStickyNotes([...notes, newNote]));
    setSelectedId(newNote.id);
  };

  const updateNote = (id: string, patch: Partial<StickyNoteItem>) => {
    setNotes((prev) => sanitizeStickyNotes(
      prev.map((n) =>
        n.id === id
          ? { ...n, ...patch, updatedAt: new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }) }
          : n
      ))
    );
  };

  const updateTextStyle = (id: string, stylePatch: Partial<TextStyleConfig>) => {
    setNotes((prev) => sanitizeStickyNotes(
      prev.map((n) => (n.id === id ? { ...n, textStyle: { ...n.textStyle, ...stylePatch } } : n)))
    );
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => sanitizeStickyNotes(prev.filter((n) => n.id !== id)));
    if (selectedId === id) setSelectedId('');
    showToast('🗑️ 付箋を削除しました');
  };

  // ワンクリック自動整列（散らかった付箋を綺麗にタイル配置）
  const autoArrangeNotes = () => {
    const colCount = 3;
    const colWidth = 310;
    const rowHeight = 290;
    const arranged = notes.map((n, idx) => {
      const col = idx % colCount;
      const row = Math.floor(idx / colCount);
      return {
        ...n,
        x: 24 + col * colWidth,
        y: 24 + row * rowHeight,
        rotate: 0,
      };
    });
    setNotes(sanitizeStickyNotes(arranged));
    showToast('✨ 付箋を綺麗に自動整列しました');
  };

  // 専用ハンドル＆カード外枠からの快適ドラッグ移動（入力欄干渉なし・16pxグリッドスナップ対応）
  const startDrag = (e: React.PointerEvent, note: StickyNoteItem) => {
    e.stopPropagation();
    setSelectedId(note.id);
    setDraggingId(note.id);
    setNotes((prev) => sanitizeStickyNotes([...prev.filter((n) => n.id !== note.id), note]));
    dragRef.current = {
      id: note.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: note.x,
      origY: note.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleDragMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const { id, startX, startY, origX, origY } = dragRef.current;
    let nx = Math.max(8, origX + (e.clientX - startX));
    let ny = Math.max(8, origY + (e.clientY - startY));
    if (snapToGrid) {
      nx = Math.round(nx / 16) * 16;
      ny = Math.round(ny / 16) * 16;
    }
    setNotes((prev) => sanitizeStickyNotes(prev.map((n) => (n.id === id ? { ...n, x: nx, y: ny } : n))));
  };

  const endDrag = () => {
    if (dragRef.current) {
      dragRef.current = null;
      setDraggingId(null);
    }
  };

  // 相棒キャラの AI 本気ツッコミ生成
  const handleAskMascotAi = async (note: StickyNoteItem) => {
    setAiLoadingId(note.id);
    try {
      const res = await fetch('/api/sticky/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: cfg.geminiApiKey,
          mode: 'mascot',
          mascotId: note.mascotId,
          note,
        }),
      });
      const json = await res.json();
      if (json.ok && json.text) {
        updateNote(note.id, { aiTipCache: json.text });
        showToast('✨ 相棒キャラがAIアドバイスを閃きました！');
      } else {
        showToast(json.error || '⚠️ AI応答の取得に失敗しました');
        if (!cfg.geminiApiKey) setShowSettings(true);
      }
    } catch {
      showToast('⚠️ 通信エラーでAIに接続できませんでした');
    } finally {
      setAiLoadingId(null);
    }
  };

  // 裏メモ内ToDo追加・切替
  const addSecretTodo = (note: StickyNoteItem) => {
    const txt = (newTodoTextMap[note.id] || '').trim();
    if (!txt) return;
    const nextTodos: SecretTodoItem[] = [...(note.secretTodos || []), { id: `td_${Date.now()}`, text: txt, done: false }];
    updateNote(note.id, { secretTodos: nextTodos });
    setNewTodoTextMap((prev) => ({ ...prev, [note.id]: '' }));
  };

  const toggleSecretTodo = (note: StickyNoteItem, todoId: string) => {
    const nextTodos = (note.secretTodos || []).map((t) => (t.id === todoId ? { ...t, done: !t.done } : t));
    updateNote(note.id, { secretTodos: nextTodos });
  };

  const addCategory = () => {
    const name = newCatName.trim();
    if (!name) return;
    setCategories([...categories, { id: `cat_${Date.now()}`, name, color: newCatColor }]);
    setNewCatName('');
    showToast(`🏷️ カテゴリー「${name}」を追加しました`);
  };

  const addProjectCode = () => {
    const code = newProjCode.trim();
    const name = newProjName.trim() || code;
    if (!code) return;
    const nextProjects = [...cfg.projects, { id: `prj_${Date.now()}`, code, name }];
    const nextCfg = { ...cfg, projects: nextProjects, activeProjectCode: code };
    saveConfig(nextCfg);
    setNewProjCode('');
    setNewProjName('');
    showToast(`🏗️ 工番「${code} ${name}」を追加しました`);
  };

  const getDeadlineBadge = (note: StickyNoteItem) => {
    if (note.dateMode === 'none' || !note.dateValue) return null;
    if (note.dateMode === 'date_only') {
      return { label: `📅 ${note.dateValue}`, cls: 'bg-black/15 text-current' };
    }
    const targetStr = `${note.dateValue}T${note.deadlineTime || '23:59'}:00`;
    const diffMs = new Date(targetStr).getTime() - Date.now();
    if (diffMs < 0) {
      return { label: `🚨 期限超過 (${note.dateValue} ${note.deadlineTime || ''})`, cls: 'bg-rose-600 text-white animate-pulse' };
    }
    if (diffMs < 1000 * 60 * 60 * 24) {
      return { label: `⏰ 本日期限 (${note.deadlineTime || '終日'})`, cls: 'bg-amber-500 text-slate-950 font-black' };
    }
    return { label: `⏰ 期限: ${note.dateValue} ${note.deadlineTime || ''}`, cls: 'bg-sky-700 text-white' };
  };

  // フィルタ適用後の表示付箋（工番 ＋ カテゴリー）
  const visibleNotes = notes.filter((n) => {
    const matchProj = cfg.activeProjectCode === 'ALL' || n.projectCode === cfg.activeProjectCode;
    const matchCat =
      filterCategoryId === 'ALL'
        ? true
        : filterCategoryId === 'NONE'
        ? !n.categoryId
        : n.categoryId === filterCategoryId;
    return matchProj && matchCat;
  });

  // SNS（Discord）へ送信（AI要約オプション・裏メモ含有オプション対応）
  const handleSendToSns = async () => {
    if (!cfg.discordWebhookUrl.trim()) {
      setShowSettings(true);
      showToast('先に「⚙️」から Discord Webhook URL を入力してください');
      return;
    }
    setIsSendingSns(true);
    try {
      let aiSummaryBlock = '';
      if (cfg.useAiSummaryInSns && cfg.geminiApiKey) {
        const aiRes = await fetch('/api/sticky/ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            apiKey: cfg.geminiApiKey,
            mode: 'summary',
            notes: visibleNotes,
            boardName: cfg.boardName,
          }),
        });
        const aiJson = await aiRes.json();
        if (aiJson.ok && aiJson.text) {
          aiSummaryBlock = `✨ **【AIボード要約】**\n${aiJson.text}\n\n---\n`;
        }
      }

      const lines = visibleNotes.map((n, i) => {
        const cat = categories.find((c) => c.id === n.categoryId);
        const mascot = MASCOT_LIST.find((m) => m.id === n.mascotId) || MASCOT_LIST[0];
        const projStr = n.projectCode ? `【工番:${n.projectCode}】` : '';
        const dateStr =
          n.dateMode === 'deadline' && n.dateValue
            ? `【⏰期限:${n.dateValue} ${n.deadlineTime || ''}】`
            : n.dateMode === 'date_only' && n.dateValue
            ? `【📅${n.dateValue}】`
            : '';
        const catStr = cat ? `[${cat.name}] ` : '';
        const mascotLine = cfg.includeMascotInSns ? `\n> ${mascot.icon} *${mascot.name}: 「${mascot.getTip(n)}」*` : '';
        const secretLine =
          cfg.includeSecretInSns && (n.secretComment || n.secretTodos?.length)
            ? `\n> 🤫 *裏メモ: ${n.secretComment || ''} ${
                n.secretTodos?.map((t) => `${t.done ? '☑' : '☐'}${t.text}`).join(' / ') || ''
              }*`
            : '';
        return `${i + 1}. ${projStr}${catStr}${dateStr}**${n.title || '無題メモ'}**\n${n.content || '（本文なし）'}${mascotLine}${secretLine}`;
      });

      const projTitle =
        cfg.activeProjectCode === 'ALL'
          ? '全工番まとめ'
          : `工番: ${cfg.activeProjectCode} (${cfg.projects.find((p) => p.code === cfg.activeProjectCode)?.name || ''})`;
      const content = `📌 **${cfg.boardName}**［${projTitle}］（${visibleNotes.length}枚）\n\n${aiSummaryBlock}${lines.join('\n\n')}`;

      const fd = new FormData();
      fd.append('payload_json', JSON.stringify({ content: content.slice(0, 1950) }));
      const backupBlob = new Blob([JSON.stringify({ project: cfg.activeProjectCode, notes: visibleNotes, categories }, null, 2)], {
        type: 'application/json',
      });
      fd.append('files[0]', backupBlob, `sticky_${cfg.activeProjectCode}_${Date.now()}.json`);

      const res = await fetch(cfg.discordWebhookUrl, { method: 'POST', body: fd });
      if (res.ok) {
        showToast('🚀 いつものSNS（Discord）へ送信完了しました！');
      } else {
        showToast('⚠️ SNS送信に失敗しました（Webhook URLを確認してください）');
      }
    } catch {
      showToast('⚠️ 通信エラーでSNS送信できませんでした');
    } finally {
      setIsSendingSns(false);
    }
  };

  const fontSizeClassMap: Record<TextStyleConfig['fontSize'], string> = {
    sm: 'text-xs',
    base: 'text-sm',
    lg: 'text-base',
    xl: 'text-lg',
  };

  // 付箋の最大座標に合わせて作業キャンバスを自動拡張
  const canvasWidth = Math.max(1100, ...visibleNotes.map((n) => n.x + 360));
  const canvasHeight = Math.max(820, ...visibleNotes.map((n) => n.y + 360));

  return (
    <div className="h-dvh w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden select-none">
      {/* 1段目：トップヘッダー（工番切替・他端末同期・SNS送信） */}
      <header className="h-12 bg-slate-900 border-b border-slate-800 px-3 flex items-center justify-between gap-2 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0">
          <input
            value={cfg.boardName}
            onChange={(e) => {
              const next = { ...cfg, boardName: e.target.value };
              setCfg(next);
              try { localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(next)); } catch {}
            }}
            className="px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs w-28 sm:w-40 outline-none focus:ring-2 focus:ring-white shrink-0"
            title="クリックしてボードタイトルを変更"
          />
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
              !isOnline
                ? 'bg-rose-900/90 text-rose-200 border border-rose-500'
                : pendingSync
                ? 'bg-amber-900/90 text-amber-200 border border-amber-500 animate-pulse'
                : 'bg-emerald-950 text-emerald-300 border border-emerald-700/60'
            }`}
            title={!isOnline ? 'オフライン（端末保存中）' : pendingSync ? '未送信あり（自動同期待機中）' : 'オンライン同期OK'}
          >
            {!isOnline ? '📵圏外' : pendingSync ? '⏳同期待ち' : '📶OK'}
          </span>

          {/* 工番セレクター */}
          <div className="flex items-center gap-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1">
            <span className="text-[10px] font-bold text-amber-300 shrink-0">🏗️工番:</span>
            <select
              value={cfg.activeProjectCode}
              onChange={(e) => {
                const next = { ...cfg, activeProjectCode: e.target.value };
                setCfg(next);
                fetchFromCloud(next, true);
              }}
              className="bg-transparent text-xs font-extrabold text-white outline-none cursor-pointer max-w-[140px] sm:max-w-[210px]"
            >
              <option value="ALL" className="bg-slate-900">全工番を表示 ({notes.length})</option>
              {cfg.projects.map((p) => (
                <option key={p.id} value={p.code} className="bg-slate-900">
                  {p.code} : {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => setShowProjectModal(true)}
              className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer"
              title="工番を追加・管理"
            >
              ＋
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold">
          <button
            onClick={() => { fetchFromCloud(cfg, false); syncProjectsFromMaster(cfg, true); }}
            disabled={isSyncing}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 cursor-pointer"
            title="他端末の最新データを受信"
          >
            🔄 <span className="hidden sm:inline">受信</span>
          </button>
          <button
            onClick={() => pushToCloud(false)}
            disabled={isSyncing}
            className="px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
            title="クラウドへ共有保存"
          >
            ☁️ {isSyncing ? '同期中' : '共有保存'}
          </button>
          <button
            onClick={handleSendToSns}
            disabled={isSendingSns}
            className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            🚀 {isSendingSns ? '送信中' : 'SNS送信'}
          </button>
          <button
            onClick={() => setShowSettings(true)}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            title="AIキー・Discord・同期設定"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* 2段目：形・背景色・相棒キャラ・整列＆グリッド吸着・カテゴリーバー */}
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0 z-20 text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {/* 形 */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {SHAPE_OPTIONS.map((sh) => {
              const isCur = selectedNote ? selectedNote.shape === sh.id : activeShape === sh.id;
              return (
                <button
                  key={sh.id}
                  onClick={() => {
                    setActiveShape(sh.id);
                    if (selectedId) updateNote(selectedId, { shape: sh.id });
                  }}
                  className={`px-2 py-1 rounded-lg font-bold whitespace-nowrap cursor-pointer ${
                    isCur ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                  title={sh.label}
                >
                  {sh.icon} <span className="hidden xl:inline">{sh.label}</span>
                </button>
              );
            })}
          </div>

          {/* 背景色 */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            {COLOR_THEMES.map((c) => {
              const isCur = selectedNote ? selectedNote.colorId === c.id && !selectedNote.customBg : activeColorId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setActiveColorId(c.id);
                    if (selectedId) {
                      updateNote(selectedId, { colorId: c.id, customBg: undefined });
                      updateTextStyle(selectedId, { color: c.defaultText });
                    }
                  }}
                  style={{ backgroundColor: c.bg, borderColor: c.border }}
                  className={`w-5 h-5 rounded-full border-2 cursor-pointer ${isCur ? 'scale-125 ring-2 ring-white' : ''}`}
                  title={c.label}
                />
              );
            })}
            <label
              className="w-5 h-5 rounded-full border border-slate-500 cursor-pointer overflow-hidden"
              style={{ background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}
              title="自由な背景色"
            >
              <input
                type="color"
                onChange={(e) => selectedId && updateNote(selectedId, { customBg: e.target.value })}
                className="opacity-0 w-full h-full cursor-pointer"
              />
            </label>
          </div>

          {/* 謎の相棒キャラクター6種 */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <span className="text-[10px] font-bold text-amber-300 px-1">相棒:</span>
            {MASCOT_LIST.map((m) => {
              const isCur = selectedNote ? selectedNote.mascotId === m.id : activeMascotId === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setActiveMascotId(m.id);
                    if (selectedId) updateNote(selectedId, { mascotId: m.id, aiTipCache: undefined });
                  }}
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm cursor-pointer ${
                    isCur ? 'bg-amber-500 text-slate-950 scale-110 font-black' : 'hover:bg-slate-800'
                  }`}
                  title={`${m.name}（${m.role}）`}
                >
                  {m.icon}
                </button>
              );
            })}
          </div>
        </div>

        {/* 右側：グリッド吸着・自動整列・カテゴリー・付箋追加 */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setSnapToGrid(!snapToGrid)}
            className={`px-2 py-1.5 rounded-lg border font-bold cursor-pointer ${
              snapToGrid ? 'bg-sky-950 border-sky-500 text-sky-300' : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
            title="移動時の16pxグリッド吸着ON/OFF"
          >
            🧲 吸着:{snapToGrid ? 'ON' : 'OFF'}
          </button>

          <button
            onClick={autoArrangeNotes}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold cursor-pointer"
            title="付箋を綺麗に並べる"
          >
            ⊞ 整列
          </button>

          <select
            value={filterCategoryId}
            onChange={(e) => setFilterCategoryId(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-bold text-slate-200 outline-none cursor-pointer"
          >
            <option value="ALL">📂 全分類 ({visibleNotes.length})</option>
            <option value="NONE">📄 分類なし</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                🏷️ {cat.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowCatModal(true)}
            className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold cursor-pointer"
          >
            ＋分類
          </button>

          <button
            onClick={addNewNote}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black shadow cursor-pointer"
          >
            ＋ 付箋追加
          </button>
        </div>
      </div>

      {/* 3段目：選択中付箋の編集リボン（文字装飾・日付/期限・個別工番・カテゴリー） */}
      {selectedNote && (
        <div className="bg-slate-950 border-b border-slate-800 px-3 py-1.5 flex flex-wrap items-center gap-2 text-[11px] shrink-0 z-20">
          <span className="font-black text-sky-400">選択中:</span>

          {/* 個別工番割当 */}
          <select
            value={selectedNote.projectCode || ''}
            onChange={(e) => updateNote(selectedNote.id, { projectCode: e.target.value || undefined })}
            className="bg-slate-900 border border-amber-500/40 rounded-lg px-2 py-1 font-bold text-amber-300 outline-none cursor-pointer"
          >
            <option value="">🏗️ 工番なし</option>
            {cfg.projects.map((p) => (
              <option key={p.id} value={p.code}>
                🏗️ {p.code} ({p.name})
              </option>
            ))}
          </select>

          {/* 文字色 */}
          <div className="flex items-center gap-1 bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
            {TEXT_COLORS.map((tc) => (
              <button
                key={tc.value}
                onClick={() => updateTextStyle(selectedNote.id, { color: tc.value })}
                style={{ backgroundColor: tc.value }}
                className={`w-4 h-4 rounded-full border border-slate-500 cursor-pointer ${
                  selectedNote.textStyle.color === tc.value ? 'ring-2 ring-sky-400 scale-110' : ''
                }`}
                title={`文字色: ${tc.label}`}
              />
            ))}
          </div>

          {/* フォントサイズ */}
          <div className="flex items-center gap-0.5 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
            {(
              [
                { id: 'sm', label: '小' },
                { id: 'base', label: '中' },
                { id: 'lg', label: '大' },
                { id: 'xl', label: '特大' },
              ] as const
            ).map((sz) => (
              <button
                key={sz.id}
                onClick={() => updateTextStyle(selectedNote.id, { fontSize: sz.id })}
                className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                  selectedNote.textStyle.fontSize === sz.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>

          {/* 文字装飾 */}
          <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800 font-bold">
            <button
              onClick={() => updateTextStyle(selectedNote.id, { bold: !selectedNote.textStyle.bold })}
              className={`px-2 py-0.5 rounded cursor-pointer ${selectedNote.textStyle.bold ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
            >
              B
            </button>
            <button
              onClick={() => updateTextStyle(selectedNote.id, { underline: !selectedNote.textStyle.underline })}
              className={`px-2 py-0.5 rounded underline cursor-pointer ${selectedNote.textStyle.underline ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
            >
              U
            </button>
            <button
              onClick={() => updateTextStyle(selectedNote.id, { strike: !selectedNote.textStyle.strike })}
              className={`px-2 py-0.5 rounded line-through cursor-pointer ${selectedNote.textStyle.strike ? 'bg-amber-500 text-slate-950' : 'text-slate-300'}`}
            >
              S
            </button>
            <button
              onClick={() => updateTextStyle(selectedNote.id, { highlight: !selectedNote.textStyle.highlight })}
              className={`px-2 py-0.5 rounded cursor-pointer ${selectedNote.textStyle.highlight ? 'bg-yellow-300 text-slate-950' : 'text-slate-300'}`}
            >
              🖍️蛍光
            </button>
          </div>

          {/* 日付・期限3モード */}
          <div className="flex items-center gap-1 bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
            <select
              value={selectedNote.dateMode}
              onChange={(e) => {
                const mode = e.target.value as DateMode;
                updateNote(selectedNote.id, {
                  dateMode: mode,
                  dateValue: mode === 'none' ? undefined : selectedNote.dateValue || new Date().toISOString().slice(0, 10),
                });
              }}
              className="bg-transparent font-bold text-emerald-300 outline-none cursor-pointer"
            >
              <option value="none" className="bg-slate-900">日付なし</option>
              <option value="date_only" className="bg-slate-900">📅 日付入り</option>
              <option value="deadline" className="bg-slate-900">⏰ 期限付き</option>
            </select>

            {selectedNote.dateMode !== 'none' && (
              <input
                type="date"
                value={selectedNote.dateValue || ''}
                onChange={(e) => updateNote(selectedNote.id, { dateValue: e.target.value })}
                className="bg-slate-800 text-white rounded px-1.5 py-0.5 outline-none"
              />
            )}
            {selectedNote.dateMode === 'deadline' && (
              <input
                type="time"
                value={selectedNote.deadlineTime || ''}
                onChange={(e) => updateNote(selectedNote.id, { deadlineTime: e.target.value })}
                className="bg-slate-800 text-white rounded px-1.5 py-0.5 outline-none"
              />
            )}
          </div>

          {/* カテゴリー割当 */}
          <select
            value={selectedNote.categoryId || ''}
            onChange={(e) => updateNote(selectedNote.id, { categoryId: e.target.value || undefined })}
            className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 font-bold text-slate-200 outline-none cursor-pointer"
          >
            <option value="">カテゴリーなし</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                🏷️ {cat.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* メイン作業ボード（自動拡張キャンバス） */}
      <main
        onClick={() => setSelectedId('')}
        className="flex-1 relative overflow-auto bg-[#1b2230]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(148, 163, 184, 0.16) 1.5px, transparent 1.5px), radial-gradient(rgba(148, 163, 184, 0.08) 1.5px, #1b2230 1.5px)',
          backgroundSize: '32px 32px',
          backgroundPosition: '0 0, 16px 16px',
        }}
      >
        <div style={{ width: canvasWidth, height: canvasHeight }} className="relative">
          {visibleNotes.map((note) => {
            const theme = COLOR_THEMES.find((c) => c.id === note.colorId) || COLOR_THEMES[0];
            const bg = note.customBg || theme.bg;
            const borderCol = theme.border;
            const isSelected = selectedId === note.id;
            const isDragging = draggingId === note.id;
            const mascot = MASCOT_LIST.find((m) => m.id === note.mascotId) || MASCOT_LIST[0];
            const deadlineBadge = getDeadlineBadge(note);
            const assignedCat = categories.find((c) => c.id === note.categoryId);
            const isSecretOpen = Boolean(openSecretIds[note.id]);
            const hasSecretData = Boolean(note.secretComment?.trim() || note.secretTodos?.length);

            let shapeClass = 'rounded-sm shadow-xl';
            if (note.shape === 'classic') shapeClass = 'rounded-tl-sm rounded-tr-sm rounded-bl-sm rounded-br-3xl shadow-xl';
            if (note.shape === 'pinned') shapeClass = 'rounded-md shadow-2xl';
            if (note.shape === 'speech') shapeClass = 'rounded-2xl shadow-xl';
            if (note.shape === 'index_tab') shapeClass = 'rounded-r-xl border-l-[12px] shadow-xl';
            if (note.shape === 'cloud') shapeClass = 'border-transparent bg-transparent! shadow-none p-5';
            if (note.shape === 'circle') shapeClass = 'rounded-full aspect-square flex flex-col justify-center p-6 shadow-2xl';

            const textDecorClasses = [
              fontSizeClassMap[note.textStyle.fontSize],
              note.textStyle.bold ? 'font-extrabold' : 'font-medium',
              note.textStyle.underline ? 'underline decoration-2' : '',
              note.textStyle.strike ? 'line-through opacity-75' : '',
              note.textStyle.highlight ? 'bg-yellow-300/75 px-1 rounded' : '',
            ].join(' ');

            return (
              <div
                key={note.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedId(note.id);
                }}
                style={{
                  left: note.x,
                  top: note.y,
                  backgroundColor: bg,
                  color: note.textStyle.color,
                  borderColor: borderCol,
                  transform: `rotate(${isDragging ? 0 : note.rotate || 0}deg) scale(${isDragging ? 1.03 : 1})`,
                }}
                className={`absolute ${note.shape === 'circle' ? 'w-72 h-72' : 'w-76 min-h-[225px]'} p-3.5 border-2 transition-shadow flex flex-col justify-between ${shapeClass} ${
                  isDragging
                    ? 'ring-4 ring-amber-400 shadow-2xl z-40 opacity-95'
                    : isSelected
                    ? 'ring-4 ring-sky-400 z-30'
                    : 'z-10'
                }`}
              >
                {note.shape === 'pinned' && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-rose-600 border-2 border-white shadow-md pointer-events-none" />
                )}
                {note.shape === 'classic' && (
                  <div
                    style={{ borderTopColor: borderCol }}
                    className="absolute bottom-0 right-0 w-0 h-0 border-t-[18px] border-r-[18px] border-r-transparent opacity-45 pointer-events-none"
                  />
                )}
                {note.shape === 'speech' && (
                  <div
                    style={{ borderTopColor: bg }}
                    className="absolute -bottom-3.5 left-8 w-0 h-0 border-t-[14px] border-x-[10px] border-x-transparent pointer-events-none"
                  />
                )}

                {note.shape === 'cloud' && (
                  <svg
                    viewBox="0 0 320 260"
                    preserveAspectRatio="none"
                    className="absolute -inset-x-3 -top-6 -bottom-2 w-[calc(100%+24px)] h-[calc(100%+32px)] pointer-events-none -z-10 drop-shadow-xl"
                  >
                    <path
                      d="M 24 22
                         Q 44 4, 64 22 Q 84 4, 104 22 Q 124 4, 144 22 Q 164 4, 184 22 Q 204 4, 224 22 Q 244 4, 264 22 Q 284 4, 298 22
                         Q 318 40, 298 58 Q 318 76, 298 94 Q 318 112, 298 130 Q 318 148, 298 166 Q 318 184, 298 202 Q 318 220, 298 238
                         Q 284 256, 264 238 Q 244 256, 224 238 Q 204 256, 184 238 Q 164 256, 144 238 Q 124 256, 104 238 Q 84 256, 64 238 Q 44 256, 24 238
                         Q 4 220, 24 202 Q 4 184, 24 166 Q 4 148, 24 130 Q 4 112, 24 94 Q 4 76, 24 58 Q 4 40, 24 22
                         Z"
                      fill={bg}
                      stroke={borderCol}
                      strokeWidth="4"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}

                

                <div>
                  {/* 専用ドラッグハンドル帯（スマホ・PC両対応・誤入力防止） */}
                  <div
                    onPointerDown={(e) => startDrag(e, note)}
                    onPointerMove={handleDragMove}
                    onPointerUp={endDrag}
                    className="flex items-center justify-between gap-1 mb-1.5 pb-1 border-b border-current/15 cursor-grab active:cursor-grabbing touch-none"
                    title="ここをドラッグして付箋を移動"
                  >
                    <div className="flex items-center gap-1 flex-wrap">
                      <span className="text-xs opacity-60 font-black">⠿</span>
                      {note.projectCode && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[9px] font-mono font-bold">
                          #{note.projectCode}
                        </span>
                      )}
                      {assignedCat && (
                        <span
                          style={{ backgroundColor: assignedCat.color }}
                          className="px-1.5 py-0.5 rounded-full text-[9px] font-black text-slate-950"
                        >
                          {assignedCat.name}
                        </span>
                      )}
                      {deadlineBadge && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${deadlineBadge.cls}`}>
                          {deadlineBadge.label}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => updateNote(note.id, { rotate: note.rotate === 0 ? -2 : note.rotate < 0 ? 2 : 0 })}
                        className="px-1.5 py-0.5 rounded bg-black/10 hover:bg-black/20 text-[10px] font-bold cursor-pointer"
                        title="傾き切替"
                      >
                        ↻
                      </button>
                      <button
                        onClick={() => deleteNote(note.id)}
                        className="px-1.5 py-0.5 rounded bg-rose-600/85 hover:bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                        title="削除"
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {/* 見出し入力 */}
                  <input
                    value={note.title}
                    onChange={(e) => updateNote(note.id, { title: e.target.value })}
                    placeholder="見出しを入力..."
                    className={`w-full bg-transparent font-black text-sm border-b border-current/25 pb-1 mb-1.5 outline-none select-text ${
                      note.shape === 'circle' ? 'text-center' : ''
                    }`}
                  />

                  {/* 本文入力 */}
                  <textarea
                    rows={note.shape === 'circle' ? 3 : 4}
                    value={note.content}
                    onChange={(e) => updateNote(note.id, { content: e.target.value })}
                    placeholder="メモを入力..."
                    className={`w-full bg-transparent leading-relaxed outline-none resize-none select-text ${textDecorClasses} ${
                      note.shape === 'circle' ? 'text-center' : ''
                    }`}
                  />
                </div>

                {/* 相棒キャラクター ＆ AIツッコミ ＆ 強化版「裏メモ・秘密ToDo」 */}
                <div className="mt-2 pt-1.5 border-t border-current/15">
                  <div className="flex items-start gap-1.5 bg-black/10 rounded-xl p-1.5">
                    <button
                      onClick={() => setOpenSecretIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }))}
                      className="text-lg leading-none shrink-0 cursor-pointer hover:scale-110 transition-transform"
                      title="タップで裏メモ・秘密ToDoを開閉"
                    >
                      {mascot.icon}
                    </button>

                    <div
                      onClick={() => setOpenSecretIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }))}
                      className="flex-1 min-w-0 text-[10px] leading-snug cursor-pointer"
                    >
                      <div className="font-black opacity-85 flex items-center justify-between gap-1">
                        <span>{mascot.name}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-black/15">
                          {hasSecretData ? `🤫 裏メモ(${(note.secretTodos?.length || 0) + (note.secretComment ? 1 : 0)})` : '＋裏メモ'}
                        </span>
                      </div>
                      <p className="opacity-90 mt-0.5 break-words">{mascot.getTip(note)}</p>
                    </div>

                    {/* AI本気アドバイスボタン */}
                    <button
                      onClick={() => handleAskMascotAi(note)}
                      disabled={aiLoadingId === note.id}
                      className="px-1.5 py-1 rounded-lg bg-slate-900/85 hover:bg-slate-900 text-amber-300 text-[9px] font-black shrink-0 cursor-pointer"
                      title="Gemini AIで相棒に本気チェックしてもらう"
                    >
                      {aiLoadingId === note.id ? '⏳' : '✨AI'}
                    </button>
                  </div>

                  {/* 展開式：裏メモ（複数行 ＋ 秘密のチェックリスト） */}
                  {isSecretOpen && (
                    <div className="mt-1.5 bg-slate-900/95 text-amber-100 rounded-xl p-2.5 text-[11px] border border-amber-400/50 space-y-2 shadow-inner">
                      <div className="flex items-center justify-between text-[9px] font-bold text-amber-400">
                        <span>🤫 {mascot.name}が預かる裏メモ・秘密ToDo</span>
                        <button
                          onClick={() => setOpenSecretIds((prev) => ({ ...prev, [note.id]: false }))}
                          className="text-slate-400 hover:text-white cursor-pointer"
                        >
                          閉じる
                        </button>
                      </div>

                      {/* 複数行裏メモ */}
                      <textarea
                        rows={2}
                        value={note.secretComment}
                        onChange={(e) => updateNote(note.id, { secretComment: e.target.value })}
                        placeholder="表に書きたくない補足・連絡先・内緒の段取り..."
                        className="w-full bg-slate-950 text-white rounded-lg px-2 py-1 text-[11px] outline-none border border-slate-700 resize-none select-text"
                      />

                      {/* 裏メモ内チェックリスト */}
                      <div className="space-y-1">
                        {(note.secretTodos || []).map((td) => (
                          <label key={td.id} className="flex items-center gap-1.5 text-[10px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={td.done}
                              onChange={() => toggleSecretTodo(note, td.id)}
                              className="accent-amber-400"
                            />
                            <span className={td.done ? 'line-through text-slate-400' : 'text-amber-100'}>{td.text}</span>
                          </label>
                        ))}

                        <div className="flex items-center gap-1 pt-1">
                          <input
                            value={newTodoTextMap[note.id] || ''}
                            onChange={(e) => setNewTodoTextMap((prev) => ({ ...prev, [note.id]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && addSecretTodo(note)}
                            placeholder="秘密のToDoを追加..."
                            className="flex-1 bg-slate-950 text-white rounded px-2 py-1 text-[10px] outline-none border border-slate-700 select-text"
                          />
                          <button
                            onClick={() => addSecretTodo(note)}
                            className="px-2 py-1 bg-amber-500 text-slate-950 font-black rounded text-[10px] cursor-pointer"
                          >
                            追加
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* 工番マスタ追加・管理モーダル */}
      {showProjectModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl text-xs">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between font-extrabold text-sm">
              <span>🏗️ 工番（現場コード）の追加・管理</span>
              <button onClick={() => setShowProjectModal(false)} className="text-slate-400 hover:text-white text-lg cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3">
              <button
                onClick={() => syncProjectsFromMaster(cfg, false)}
                className="w-full py-2 bg-cyan-700 hover:bg-cyan-600 text-white font-extrabold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow"
              >
                🔄 工番システム（genba-sync）から最新工番を取得
              </button>
              <div className="space-y-2">
                <input
                  value={newProjCode}
                  onChange={(e) => setNewProjCode(e.target.value)}
                  placeholder="工番（例: 26-025）"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-amber-300 font-mono font-bold outline-none select-text"
                />
                <div className="flex gap-2">
                  <input
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    placeholder="工事名（例: ○○改修工事）"
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none select-text"
                  />
                  <button
                    onClick={addProjectCode}
                    className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl cursor-pointer"
                  >
                    追加
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-2 border-t border-slate-800">
                {cfg.projects.map((p) => (
                  <div key={p.id} className="flex items-center justify-between bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
                    <span className="font-bold">
                      <span className="text-amber-300 font-mono mr-2">{p.code}</span>
                      {p.name}
                    </span>
                    <button
                      onClick={() =>
                        saveConfig({
                          ...cfg,
                          projects: cfg.projects.filter((item) => item.id !== p.id),
                          activeProjectCode: cfg.activeProjectCode === p.code ? 'ALL' : cfg.activeProjectCode,
                        })
                      }
                      className="text-rose-400 hover:text-rose-300 font-bold cursor-pointer"
                    >
                      削除
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* カテゴリー追加・管理モーダル */}
      {showCatModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl text-xs">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between font-extrabold text-sm">
              <span>🏷️ カテゴリーの追加・管理</span>
              <button onClick={() => setShowCatModal(false)} className="text-slate-400 hover:text-white text-lg cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="w-9 h-9 rounded cursor-pointer bg-transparent"
                />
                <input
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="例: 段取り / 資材 / 検査 / ネタ"
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none select-text"
                />
                <button
                  onClick={addCategory}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl cursor-pointer"
                >
                  追加
                </button>
              </div>

              <div className="space-y-1.5 max-h-48 overflow-y-auto pt-2 border-t border-slate-800">
                {categories.length === 0 ? (
                  <div className="text-center text-slate-500 py-3">まだカテゴリーはありません</div>
                ) : (
                  categories.map((cat) => (
                    <div key={cat.id} className="flex items-center justify-between bg-slate-950 px-3 py-2 rounded-xl border border-slate-800">
                      <span className="flex items-center gap-2 font-bold">
                        <span style={{ backgroundColor: cat.color }} className="w-3 h-3 rounded-full inline-block" />
                        {cat.name}
                      </span>
                      <button
                        onClick={() => setCategories(categories.filter((c) => c.id !== cat.id))}
                        className="text-rose-400 hover:text-rose-300 font-bold cursor-pointer"
                      >
                        削除
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* AI・SNS・他端末共有設定モーダル */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl text-xs">
            <div className="px-4 py-3 bg-slate-950 border-b border-slate-800 flex items-center justify-between font-extrabold text-sm">
              <span>⚙️ AI・SNS（Discord）・同期設定</span>
              <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-white text-lg cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 space-y-3 max-h-[80vh] overflow-y-auto">
              <div>
                <label className="block font-bold text-amber-300 mb-1">✨ Gemini APIキー（相棒AIツッコミ＆自動要約用）</label>
                <input
                  type="password"
                  value={cfg.geminiApiKey}
                  onChange={(e) => setCfg({ ...cfg, geminiApiKey: e.target.value })}
                  placeholder="AIzaSy..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono outline-none select-text"
                />
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-2">
                <label className="block font-bold text-indigo-300">🚀 いつものSNS（Discord Webhook URL）</label>
                <input
                  type="url"
                  value={cfg.discordWebhookUrl}
                  onChange={(e) => setCfg({ ...cfg, discordWebhookUrl: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono outline-none select-text"
                />
                <label className="flex items-center gap-2 font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.useAiSummaryInSns}
                    onChange={(e) => setCfg({ ...cfg, useAiSummaryInSns: e.target.checked })}
                  />
                  <span>SNS送信時に先頭に「✨ AIボード要約」を自動追加する</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.includeMascotInSns}
                    onChange={(e) => setCfg({ ...cfg, includeMascotInSns: e.target.checked })}
                  />
                  <span>相棒キャラのツッコミも一緒に送る</span>
                </label>
                <label className="flex items-center gap-2 font-bold text-amber-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.includeSecretInSns}
                    onChange={(e) => setCfg({ ...cfg, includeSecretInSns: e.target.checked })}
                  />
                  <span>🤫 裏メモ・秘密ToDoも一緒に送る（通常はOFF推奨）</span>
                </label>
              </div>

              <div className="pt-2 border-t border-slate-800">
                <label className="block font-bold text-cyan-300 mb-1">☁️ 外部同期サーバーURL（任意・空欄なら同アプリAPIを使用）</label>
                <input
                  type="url"
                  value={cfg.serverApiUrl}
                  onChange={(e) => setCfg({ ...cfg, serverApiUrl: e.target.value })}
                  placeholder="空欄のままでOK"
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-slate-300 font-mono outline-none select-text"
                />
              </div>

              <button
                onClick={() => saveConfig(cfg)}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-extrabold shadow cursor-pointer"
              >
                💾 設定を保存する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* トースト通知 */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 bg-slate-900 border border-emerald-500 text-white text-xs font-extrabold px-4 py-2 rounded-full shadow-2xl z-50">
          {toastMsg}
        </div>
      )}
    </div>
  );
}