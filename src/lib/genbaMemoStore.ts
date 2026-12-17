import type { GenbaMemoProject } from "@/types/genbaMemo";

const DB_NAME = "ky_genba_memo_v2_db";
const STORE_NAME = "projects";
const META_KEY = "ky_genba_memo_v2_pending_count";

function openMemoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "koubanNo" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectToIndexedDb(project: GenbaMemoProject): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const db = await openMemoDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({ ...project, updatedAt: new Date().toISOString() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn("IndexedDB save skipped:", err);
  }
}

export async function loadProjectFromIndexedDb(koubanNo: string): Promise<GenbaMemoProject | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = await openMemoDb();
    return await new Promise<GenbaMemoProject | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(koubanNo);
      req.onsuccess = () => resolve((req.result as GenbaMemoProject) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export function getPendingSyncCount(): number {
  if (typeof window === "undefined") return 0;
  return Number(localStorage.getItem(META_KEY) || "0");
}

export function setPendingSyncCount(count: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(META_KEY, String(Math.max(0, count)));
}

export function exportGmemJsonFile(project: GenbaMemoProject): void {
  const payload: GenbaMemoProject = {
    ...project,
    format: "genba-memo-interchange-v2",
    updatedAt: new Date().toISOString(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${project.koubanNo}_genba_memo.gmem.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function createDefaultGenbaProject(koubanNo = "K-2026-0418"): GenbaMemoProject {
  const sitePresets: Record<string, { siteName: string; drawingTitle: string }> = {
    "K-2026-0418": { siteName: "市川第一工場 電気設備改修", drawingTitle: "E-03_1F幹線ラック・分電盤配置図.pdf" },
    "K-2026-0422": { siteName: "船橋物流センター 受変電更新", drawingTitle: "E-01_キュービクル・高圧幹線系統図.pdf" },
    "K-2026-0430": { siteName: "幕張ビル 3F空調制御盤増設", drawingTitle: "E-07_3F動力制御盤・配管ルート図.pdf" },
  };
  const info = sitePresets[koubanNo] || { siteName: "新規現場 図面指示", drawingTitle: "E-01_施工基準図.pdf" };

  return {
    format: "genba-memo-interchange-v2",
    id: `proj_${koubanNo}`,
    koubanNo,
    siteName: info.siteName,
    drawingTitle: info.drawingTitle,
    drawingRevision: "Rev.3",
    stickies: [
      {
        id: "ST-01",
        x: 425,
        y: 120,
        color: "red",
        status: "未対応",
        title: "既存空調ダクト干渉注意",
        body: "X2-X3間の既存ダクト(FL+3200)フランジと新設ラックが干渉します。ラックレベルFL+2850へ変更指示。",
        assignee: "電気工事1班（佐藤）",
        category: "幹線・ラック工事",
        updatedAt: new Date().toLocaleString("ja-JP", { hour12: false }),
        synced: false,
        photoId: "PH-01",
        yachoRef: "野帳測点 No.12 (梁下FL+3420)",
      },
      {
        id: "ST-02",
        x: 185,
        y: 175,
        color: "yellow",
        status: "確認中",
        title: "動-1盤 一次側ケーブルサイズ確認",
        body: "CVT60sq×3Cの入線口位置を盤メーカー図面と照合。明日朝礼前に最終確認。",
        assignee: "高橋（現場代理人）",
        category: "盤据付・結線",
        updatedAt: new Date().toLocaleString("ja-JP", { hour12: false }),
        synced: true,
        photoId: "PH-02",
        yachoRef: "野帳測点 No.04 (盤基礎寸法)",
      },
      {
        id: "ST-03",
        x: 545,
        y: 255,
        color: "blue",
        status: "確認中",
        title: "制御盤B 前面保守スペース確保",
        body: "扉開放角度110度確保のため、手前配管ルートを壁側へ150mmオフセット施工。",
        assignee: "配管班（鈴木）",
        category: "配管・配線工事",
        updatedAt: new Date().toLocaleString("ja-JP", { hour12: false }),
        synced: true,
        photoId: null,
        yachoRef: "離隔実測 1,120mm",
      },
      {
        id: "ST-04",
        x: 280,
        y: 390,
        color: "green",
        status: "完了",
        title: "分電盤L-2 アンカー打設完了",
        body: "M10オールアンカー4本打設・トルク確認済み。写真台帳へ登録完了。",
        assignee: "電気工事2班（田中）",
        category: "盤据付・結線",
        updatedAt: new Date().toLocaleString("ja-JP", { hour12: false }),
        synced: true,
        photoId: "PH-03",
        yachoRef: "水平レベル ±0.5mm以内",
      },
    ],
    photos: [
      {
        id: "PH-01",
        x: 455,
        y: 148,
        title: "X2-X3間 天井ダクト干渉箇所現況",
        time: "20:12",
        category: "施工前・現況確認",
        note: "梁下からダクト底面まで220mm。ラック吊り下げ有効高さを実測記録。",
        synced: false,
        color: "#0284c7",
      },
      {
        id: "PH-02",
        x: 215,
        y: 145,
        title: "電気室 動-1盤 設置位置墨出し",
        time: "16:20",
        category: "墨出し・位置確認",
        note: "壁面離隔300mm確保。ベースチャンネル加工寸法確認済み。",
        synced: true,
        color: "#0f766e",
      },
      {
        id: "PH-03",
        x: 320,
        y: 365,
        title: "分電盤L-2 アンカー施工完了",
        time: "11:40",
        category: "施工完了",
        note: "電子小黒板付き撮影済み（工事写真台帳へ昇格可能）。",
        synced: true,
        color: "#15803d",
      },
    ],
    chats: [
      { id: "c1", sender: "佐藤（1班）", role: "現場スマホ", time: "20:14", text: "X2-X3のダクトフランジが図面より50mm低く出ています。付箋#1と現況写真を貼りました！" },
      { id: "c2", sender: "高橋（代理人）", role: "事務所PC", time: "20:16", text: "了解、PC詳細版で付箋と写真を確認しました。ラックFL+2850変更で進めてください。" },
      { id: "c3", sender: "鈴木（配管班）", role: "現場タブレット", time: "18:05", text: "制御盤B前の配管オフセット部材、明朝一番で搬入します。" },
    ],
    timeline: [
      { id: "t1", time: "20:15", actor: "Androidスマホ（現場）", summary: "付箋「#1 既存空調ダクト干渉注意」追加・写真1枚添付", accent: "amber" },
      { id: "t2", time: "16:40", actor: "Androidタブレット", summary: "動-1盤 離隔寸法(450mm)赤入れ記入", accent: "sky" },
      { id: "t3", time: "09:00", actor: "事務所PC（詳細版）", summary: "施工図 Rev.3 登録・工番ハブ同期", accent: "emerald" },
    ],
    strokes: [
      {
        color: "#ef4444",
        width: 3.5,
        points: [
          { x: 400, y: 120 }, { x: 435, y: 112 }, { x: 475, y: 118 },
          { x: 485, y: 138 }, { x: 465, y: 158 }, { x: 420, y: 158 },
          { x: 398, y: 140 }, { x: 400, y: 120 },
        ],
      },
    ],
    stamps: [],
    updatedAt: new Date().toISOString(),
  };
}
