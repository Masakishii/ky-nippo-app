"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type {
  ActiveStageTool,
  DeviceViewMode,
  GenbaLayerVisibility,
  GenbaMemoProject,
  GenbaPhotoPin,
  GenbaStickyNote,
  StickyColor,
  StickyStatus,
} from "@/types/genbaMemo";
import {
  createDefaultGenbaProject,
  exportGmemJsonFile,
  getPendingSyncCount,
  loadProjectFromIndexedDb,
  saveProjectToIndexedDb,
  setPendingSyncCount,
} from "@/lib/genbaMemoStore";
import { BlueprintStage } from "@/components/genba-memo/BlueprintStage";
import MamezuCanvas from "@/components/mamezu/MamezuCanvas";

const STICKY_BADGE: Record<StickyColor, string> = {
  yellow: "bg-amber-500 text-slate-950",
  red: "bg-rose-700 text-white",
  blue: "bg-sky-700 text-white",
  green: "bg-emerald-700 text-white",
};

export default function NewGenbaMemoPage() {
  const [koubanNo, setKoubanNo] = useState("K-2026-0418");
  const [project, setProject] = useState<GenbaMemoProject>(() => createDefaultGenbaProject("K-2026-0418"));
  const [viewMode, setViewMode] = useState<DeviceViewMode>("auto");
  const [effectiveLayout, setEffectiveLayout] = useState<"mobile" | "tablet" | "pc">("pc");

  const [isOffline, setIsOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [activeTool, setActiveTool] = useState<ActiveStageTool>("sticky");
  const [penColor, setPenColor] = useState("#ef4444");
  const [zoom, setZoom] = useState(0.95);
  const [selectedStickyId, setSelectedStickyId] = useState<string | null>("ST-01");
  const [tabletTab, setTabletTab] = useState<"stickies" | "photos" | "chat">("stickies");
  const [mobileSheetMode, setMobileSheetMode] = useState<"closed" | "sticky" | "chat">("closed");

  const [layers, setLayers] = useState<GenbaLayerVisibility>({
    base: true,
    ink: true,
    stickies: true,
    photos: true,
    stamps: true,
  });

  // 付箋追加モーダル
  const [isAddStickyOpen, setIsAddStickyOpen] = useState(false);
  const [pendingCoords, setPendingCoords] = useState({ x: 340, y: 220 });
  const [newColor, setNewColor] = useState<StickyColor>("yellow");
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newAssignee, setNewAssignee] = useState("電気工事1班（佐藤）");
  const [newCategory, setNewCategory] = useState("幹線・ラック工事");

  // 豆図プロ統合モーダル
  const [isMamezuModalOpen, setIsMamezuModalOpen] = useState(false);
  const [mamezuTitle, setMamezuTitle] = useState("ラック支持・離隔詳細図");

  // チャット入力
  const [chatText, setChatText] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  // 画面幅と viewMode から実効レイアウトを決定
  useEffect(() => {
    const computeLayout = () => {
      if (viewMode !== "auto") {
        setEffectiveLayout(viewMode);
        if (viewMode === "mobile") setZoom((z) => (z > 0.7 ? 0.56 : z));
        return;
      }
      const w = window.innerWidth;
      if (w < 768) {
        setEffectiveLayout("mobile");
        setZoom((z) => (z > 0.7 ? 0.56 : z));
      } else if (w < 1200) {
        setEffectiveLayout("tablet");
      } else {
        setEffectiveLayout("pc");
      }
    };
    computeLayout();
    window.addEventListener("resize", computeLayout);
    return () => window.removeEventListener("resize", computeLayout);
  }, [viewMode]);

  // 初期ロード（IndexedDB -> サーバーAPIフォールバック）
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setPendingCount(getPendingSyncCount());
      const local = await loadProjectFromIndexedDb(koubanNo);
      if (!cancelled && local) {
        setProject(local);
        setSelectedStickyId(local.stickies[0]?.id || null);
        return;
      }
      try {
        const res = await fetch(`/api/zumen-memo?koubanNo=${encodeURIComponent(koubanNo)}`);
        if (!cancelled && res.ok) {
          const data = await res.json();
          if (data?.project?.format === "genba-memo-interchange-v2") {
            setProject(data.project);
            setSelectedStickyId(data.project.stickies?.[0]?.id || null);
            await saveProjectToIndexedDb(data.project);
            return;
          }
        }
      } catch {}
      if (!cancelled) {
        const def = createDefaultGenbaProject(koubanNo);
        setProject(def);
        setSelectedStickyId(def.stickies[0]?.id || null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [koubanNo]);

  // プロジェクト更新＋ローカル永続化＋同期処理
  const commitProjectUpdate = async (updater: (prev: GenbaMemoProject) => GenbaMemoProject, silent = false) => {
    setProject((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      saveProjectToIndexedDb(next);
      if (isOffline) {
        const nextPending = getPendingSyncCount() + 1;
        setPendingSyncCount(nextPending);
        setPendingCount(nextPending);
      } else {
        fetch("/api/zumen-memo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ koubanNo: next.koubanNo, project: next }),
        }).catch(() => {
          const nextPending = getPendingSyncCount() + 1;
          setPendingSyncCount(nextPending);
          setPendingCount(nextPending);
        });
      }
      return next;
    });
    if (!silent) {
      showToast(isOffline ? "💾 端末内IndexedDBへオフライン保存しました" : "☁️ VPSデータベースへ保存・同期しました");
    }
  };

  // オフライン / オンライン切替＆一括同期
  const handleToggleOffline = async () => {
    if (!isOffline) {
      setIsOffline(true);
      showToast("📡 電波圏外モード：入力はすべて端末内(IndexedDB)へ保護されます");
      return;
    }
    setIsOffline(false);
    const flushed = pendingCount;
    const syncedProj: GenbaMemoProject = {
      ...project,
      stickies: project.stickies.map((s) => ({ ...s, synced: true })),
      photos: project.photos.map((p) => ({ ...p, synced: true })),
      updatedAt: new Date().toISOString(),
    };
    setProject(syncedProj);
    await saveProjectToIndexedDb(syncedProj);
    setPendingSyncCount(0);
    setPendingCount(0);
    try {
      await fetch("/api/zumen-memo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ koubanNo: syncedProj.koubanNo, project: syncedProj }),
      });
    } catch {}
    showToast(`✅ 電波復帰！未送信データ ${flushed}件 をVPSへ同期完了しました`);
  };

  // 付箋追加確定
  const handleConfirmAddSticky = () => {
    const newId = `ST-${String(project.stickies.length + 1).padStart(2, "0")}`;
    const nowTime = new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
    const title = newTitle.trim() || "現場確認・施工位置指示";
    const body = newBody.trim() || "現況に合わせて取り付け位置・離隔を調整願います。";

    const created: GenbaStickyNote = {
      id: newId,
      x: pendingCoords.x,
      y: pendingCoords.y,
      color: newColor,
      status: "未対応",
      title,
      body,
      assignee: newAssignee.trim() || "電気工事1班",
      category: newCategory,
      updatedAt: new Date().toLocaleString("ja-JP", { hour12: false }),
      synced: !isOffline,
      photoId: null,
      yachoRef: "現場新規登録",
    };

    commitProjectUpdate((prev) => ({
      ...prev,
      stickies: [...prev.stickies, created],
      timeline: [
        {
          id: `tl_${Date.now()}`,
          time: nowTime,
          actor: effectiveLayout === "mobile" ? "Androidスマホ（現場）" : effectiveLayout === "tablet" ? "Androidタブレット" : "事務所PC",
          summary: `付箋「${newId} ${title}」を追加`,
          accent: "amber",
        },
        ...prev.timeline,
      ],
    }));

    setSelectedStickyId(newId);
    setIsAddStickyOpen(false);
    setNewTitle("");
    setNewBody("");
  };

  // ステータス切替
  const handleCycleStatus = (id: string) => {
    const order: StickyStatus[] = ["未対応", "確認中", "完了"];
    commitProjectUpdate((prev) => ({
      ...prev,
      stickies: prev.stickies.map((s) => {
        if (s.id !== id) return s;
        const nextStatus = order[(order.indexOf(s.status) + 1) % order.length];
        return {
          ...s,
          status: nextStatus,
          color: nextStatus === "完了" ? "green" : s.color,
          synced: !isOffline,
        };
      }),
    }));
  };

  // 付箋フィールド更新
  const handleUpdateStickyField = (id: string, field: keyof GenbaStickyNote, value: string) => {
    commitProjectUpdate(
      (prev) => ({
        ...prev,
        stickies: prev.stickies.map((s) => (s.id === id ? { ...s, [field]: value, synced: !isOffline } : s)),
      }),
      true
    );
  };

  // 現場写真ピン追加（実ファイル選択 or クイック追加）
  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const newId = `PH-${String(project.photos.length + 1).padStart(2, "0")}`;
      const nowTime = new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
      const newPin: GenbaPhotoPin = {
        id: newId,
        x: 240 + ((project.photos.length * 48) % 300),
        y: 200 + ((project.photos.length * 36) % 180),
        title: file.name.replace(/\.[^.]+$/, ""),
        time: nowTime,
        category: "施工状況・現況記録",
        note: `工番 ${project.koubanNo} 紐付け保存`,
        imageDataUrl: dataUrl,
        synced: !isOffline,
        color: "#0284c7",
      };
      commitProjectUpdate((prev) => ({
        ...prev,
        photos: [...prev.photos, newPin],
        timeline: [
          {
            id: `tl_${Date.now()}`,
            time: nowTime,
            actor: "現場カメラ連携",
            summary: `現場写真「${newPin.title}」(${newId}) を図面ピンへ登録`,
            accent: "sky",
          },
          ...prev.timeline,
        ],
      }));
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // 基準図面（画像 / PDF）読み込み
  const handleBgFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.type === "application/pdf") {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const buf = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: buf }).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2.0 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
          const pngUrl = canvas.toDataURL("image/png");
          commitProjectUpdate((prev) => ({
            ...prev,
            drawingTitle: file.name,
            backgroundDataUrl: pngUrl,
          }));
          showToast(`📄 PDF図面「${file.name}」を背景基準図面にセットしました`);
        }
      } else {
        const reader = new FileReader();
        reader.onload = () => {
          commitProjectUpdate((prev) => ({
            ...prev,
            drawingTitle: file.name,
            backgroundDataUrl: String(reader.result || ""),
          }));
          showToast(`🗺️ 図面画像「${file.name}」を背景基準図面にセットしました`);
        };
        reader.readAsDataURL(file);
      }
    } catch {
      showToast("図面ファイルの読み込みに失敗しました");
    }
    e.target.value = "";
  };

  // 豆図プロ（MamezuCanvas）からのスタンプ挿入
  const handleInsertMamezuStamp = (payload: { title: string; pngDataUrl: string; jsonData: string }) => {
    const nowTime = new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
    const stampTitle = mamezuTitle.trim() || payload.title || "豆図詳細";
    commitProjectUpdate((prev) => ({
      ...prev,
      stamps: [
        ...prev.stamps,
        {
          id: `MZ-${Date.now()}`,
          x: 340 + ((prev.stamps.length * 30) % 160),
          y: 210 + ((prev.stamps.length * 30) % 120),
          width: 220,
          title: stampTitle,
          pngDataUrl: payload.pngDataUrl,
          jsonData: payload.jsonData,
        },
      ],
      timeline: [
        {
          id: `tl_${Date.now()}`,
          time: nowTime,
          actor: "豆図プロ統合エンジン",
          summary: `詳細略図「${stampTitle}」を図面へ配置`,
          accent: "emerald",
        },
        ...prev.timeline,
      ],
    }));
    setIsMamezuModalOpen(false);
    showToast(`📐 豆図スタンプ「${stampTitle}」を図面へ配置しました`);
  };

  // .gmem.json インポート
  const handleImportGmemJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (parsed?.koubanNo && Array.isArray(parsed?.stickies)) {
          setKoubanNo(parsed.koubanNo);
          setProject(parsed);
          saveProjectToIndexedDb(parsed);
          setSelectedStickyId(parsed.stickies[0]?.id || null);
          showToast(`📥 互換ファイル「${file.name}」を復元しました`);
        } else {
          showToast("有効な .gmem.json 形式ではありません");
        }
      } catch {
        showToast("JSONファイルの解析に失敗しました");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // チャット送信
  const handleSendChat = () => {
    const txt = chatText.trim();
    if (!txt) return;
    const nowTime = new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" });
    const sender =
      effectiveLayout === "mobile"
        ? "自分（Androidスマホ）"
        : effectiveLayout === "tablet"
          ? "自分（Androidタブレット）"
          : "管理者（事務所PC）";
    commitProjectUpdate(
      (prev) => ({
        ...prev,
        chats: [
          ...prev.chats,
          {
            id: `chat_${Date.now()}`,
            sender,
            role: isOffline ? "オフライン待機" : "即時同期",
            time: nowTime,
            text: txt,
          },
        ],
      }),
      true
    );
    setChatText("");
    showToast("💬 現場チャットへ投稿しました");
  };

  const selectedSticky = project.stickies.find((s) => s.id === selectedStickyId) || project.stickies[0] || null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* グローバル上部ヘッダー（工番切替・デバイスモード・PWA同期状態） */}
      <header className="bg-slate-950 border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 z-40">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300"
          >
            ← KY日報へ
          </Link>
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 flex items-center justify-center font-black text-white shadow">
            図
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-extrabold tracking-tight text-white">画面メモ Ver.2（図面・現場指示統合）</h1>
              <span className="hidden lg:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                豆図プロ統合 / 双方向互換
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block">
              PostgreSQL + IndexedDB オフライン同期 / 工事写真台帳・デジタル野帳連携
            </p>
          </div>
        </div>

        {/* デバイス表示切替スイッチャー */}
        <div className="flex items-center bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs font-bold">
          {(
            [
              { id: "auto", label: "自動適応" },
              { id: "mobile", label: "📱 スマホ" },
              { id: "tablet", label: "📟 タブレット" },
              { id: "pc", label: "🖥️ PC詳細" },
            ] as { id: DeviceViewMode; label: string }[]
          ).map((m) => (
            <button
              key={m.id}
              onClick={() => setViewMode(m.id)}
              className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                viewMode === m.id ? "bg-sky-600 text-white shadow" : "text-slate-400 hover:text-white"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* PWA オフライン / オンライン同期切替 */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleToggleOffline}
            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 cursor-pointer transition ${
              isOffline
                ? "bg-amber-500/20 border-amber-500/50 text-amber-300 hover:bg-amber-500/30"
                : "bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/30"
            }`}
          >
            <span>{isOffline ? "📡" : "✅"}</span>
            <span>{isOffline ? `オフライン保存中（未送信: ${pendingCount}件）` : "同期済み（VPS最新）"}</span>
          </button>
        </div>
      </header>

      {/* サブツールバー（工番選択・図面読込・作図ツール・豆図プロ起動・JSON/PDF出力） */}
      <div className="bg-slate-900 border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs z-30">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={koubanNo}
            onChange={(e) => setKoubanNo(e.target.value)}
            className="bg-slate-950 text-white font-bold px-2.5 py-1.5 rounded-lg border border-slate-700 focus:border-sky-500"
          >
            <option value="K-2026-0418">K-2026-0418 / 市川第一工場 電気設備改修</option>
            <option value="K-2026-0422">K-2026-0422 / 船橋物流センター 受変電更新</option>
            <option value="K-2026-0430">K-2026-0430 / 幕張ビル 3F空調制御盤増設</option>
          </select>

          <button
            onClick={() => bgFileInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            🗺️ 図面読込(PDF/画像)
          </button>
          <input ref={bgFileInputRef} type="file" accept="image/*,application/pdf" onChange={handleBgFileChange} className="hidden" />
        </div>

        {/* 作図・付箋・豆図プロツールバー */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          <button
            onClick={() => setActiveTool("sticky")}
            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
              activeTool === "sticky" ? "bg-sky-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            📌 付箋配置
          </button>
          <button
            onClick={() => {
              setActiveTool("pen");
              setPenColor("#ef4444");
            }}
            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
              activeTool === "pen" && penColor === "#ef4444" ? "bg-rose-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            ✏️ 赤ペン
          </button>
          <button
            onClick={() => {
              setActiveTool("pen");
              setPenColor("#2563eb");
            }}
            className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
              activeTool === "pen" && penColor === "#2563eb" ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"
            }`}
          >
            📏 青ペン(寸法)
          </button>
          <button
            onClick={() => {
              if (!project.strokes.length) return;
              commitProjectUpdate((prev) => ({ ...prev, strokes: prev.strokes.slice(0, -1) }), true);
              showToast("直前の手書きストロークを1手戻しました");
            }}
            className="px-2 py-1 rounded-lg text-slate-400 hover:text-white font-bold cursor-pointer"
          >
            ↩ 戻す
          </button>
          <button
            onClick={() => setIsMamezuModalOpen(true)}
            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold cursor-pointer shadow"
          >
            📐 豆図プロ作図・挿入
          </button>
          <button
            onClick={() => photoInputRef.current?.click()}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            📷 写真ピン
          </button>
          <input ref={photoInputRef} type="file" accept="image/*" capture="environment" onChange={handlePhotoFileChange} className="hidden" />
        </div>

        {/* ズーム & 双方向互換出力 */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-bold cursor-pointer"
            title="図面を縮小"
          >
            －
          </button>
          <button
            onClick={() => setZoom(1)}
            className="font-mono w-13 py-1 rounded hover:bg-slate-800 text-center text-sky-300 font-bold cursor-pointer"
            title="クリックで100%に戻す"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-bold cursor-pointer"
            title="図面を拡大"
          >
            ＋
          </button>

          <button
            onClick={() => jsonInputRef.current?.click()}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold cursor-pointer"
          >
            📥 .gmem.json読込
          </button>
          <input ref={jsonInputRef} type="file" accept=".json" onChange={handleImportGmemJson} className="hidden" />

          <button
            onClick={() => {
              exportGmemJsonFile(project);
              showToast(`📤 ${project.koubanNo}_genba_memo.gmem.json を出力しました`);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
          >
            📤 .gmem.json出力
          </button>
        </div>
      </div>

      {/* メインワークスペース（PC 3ペイン / タブレット 2ペイン / スマホ 1ペイン＋ボトムシート） */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* 左サイドバー（PC詳細モード時のみ表示：レイヤー管理＆タイムライン） */}
        {effectiveLayout === "pc" && (
          <aside className="w-64 bg-slate-950 border-r border-slate-800 p-3.5 flex flex-col justify-between overflow-y-auto shrink-0">
            <div className="space-y-5">
              <div>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-between">
                  <span>図面レイヤー管理</span>
                  <span className="text-sky-400">5 Layers</span>
                </h2>
                <div className="space-y-1.5 text-xs">
                  {(
                    [
                      { key: "base", label: "🏗️ 建築・電気基準図面", tag: "BASE" },
                      { key: "ink", label: "✏️ 手書き指示・寸法線", tag: "INK" },
                      { key: "stamps", label: "📐 豆図プロ詳細スタンプ", tag: String(project.stamps.length) },
                      { key: "stickies", label: "📌 カラー付箋メモ", tag: String(project.stickies.length) },
                      { key: "photos", label: "📷 現場写真ピン", tag: String(project.photos.length) },
                    ] as { key: keyof GenbaLayerVisibility; label: string; tag: string }[]
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer hover:border-slate-700"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-200">
                        <input
                          type="checkbox"
                          checked={layers[item.key]}
                          onChange={(e) => setLayers((prev) => ({ ...prev, [item.key]: e.target.checked }))}
                          className="rounded text-sky-500"
                        />
                        {item.label}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">{item.tag}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">更新・同期履歴タイムライン</h2>
                <div className="space-y-2.5 border-l-2 border-slate-800 ml-2 pl-3 text-[11px]">
                  {project.timeline.slice(0, 6).map((tl) => (
                    <div key={tl.id} className="relative">
                      <span
                        className={`w-2 h-2 rounded-full absolute -left-[17px] top-1 ${
                          tl.accent === "amber" ? "bg-amber-400" : tl.accent === "sky" ? "bg-sky-400" : "bg-emerald-400"
                        }`}
                      />
                      <p className="font-bold text-slate-200">
                        {tl.time} {tl.actor}
                      </p>
                      <p className="text-slate-400">{tl.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-[11px] space-y-1">
              <div className="font-bold text-slate-200 flex items-center justify-between">
                <span>PostgreSQL 統合スキーマ</span>
                <span className="text-emerald-400">● Ver.2</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                現場スマホの簡易入力と事務所PCの詳細作図・豆図プロが双方向無損失で同期されます。
              </p>
            </div>
          </aside>
        )}

        {/* 中央図面キャンバスステージ */}
        <div
          className={`flex-1 min-w-0 flex flex-col relative ${
            effectiveLayout === "mobile" ? "max-w-[430px] mx-auto border-x border-slate-800" : ""
          }`}
        >
          <BlueprintStage
            koubanNo={project.koubanNo}
            drawingTitle={project.drawingTitle}
            backgroundDataUrl={project.backgroundDataUrl}
            zoom={zoom}
            activeTool={activeTool}
            penColor={penColor}
            layers={layers}
            stickies={project.stickies}
            photos={project.photos}
            strokes={project.strokes}
            stamps={project.stamps}
            selectedStickyId={selectedStickyId}
            onSelectSticky={(id) => {
              setSelectedStickyId(id);
              if (effectiveLayout === "mobile") setMobileSheetMode("sticky");
            }}
            onMoveSticky={(id, x, y) => {
              setProject((prev) => ({
                ...prev,
                stickies: prev.stickies.map((s) => (s.id === id ? { ...s, x, y } : s)),
              }));
            }}
            onRequestAddSticky={(x, y) => {
              setPendingCoords({ x, y });
              setIsAddStickyOpen(true);
            }}
            onAddStroke={(stroke) => {
              commitProjectUpdate((prev) => ({ ...prev, strokes: [...prev.strokes, stroke] }), true);
            }}
            onMoveStamp={(id, x, y) => {
              setProject((prev) => ({
                ...prev,
                stamps: prev.stamps.map((st) => (st.id === id ? { ...st, x, y } : st)),
              }));
            }}
            onResizeStamp={(id, width) => {
              commitProjectUpdate(
                (prev) => ({
                  ...prev,
                  stamps: prev.stamps.map((st) => (st.id === id ? { ...st, width } : st)),
                }),
                true
              );
            }}
            onDeleteStamp={(id) => {
              commitProjectUpdate((prev) => ({
                ...prev,
                stamps: prev.stamps.filter((st) => st.id !== id),
              }));
            }}
            onZoomChange={(nextZoom) => setZoom(nextZoom)}
            onSelectPhoto={(ph) => {
              showToast(`📷 ${ph.title}（${ph.category}）：${ph.note}`);
              if (effectiveLayout === "tablet") setTabletTab("photos");
            }}
          />

          {/* スマホモード用ボトムシート（付箋詳細 / 現場チャット） */}
          {effectiveLayout === "mobile" && mobileSheetMode !== "closed" && (
            <div className="bg-slate-900 border-t-2 border-sky-500 p-3.5 max-h-[52%] overflow-y-auto z-30">
              {mobileSheetMode === "sticky" && selectedSticky && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black ${STICKY_BADGE[selectedSticky.color]}`}>
                      {selectedSticky.id} / {selectedSticky.status}
                    </span>
                    <button
                      onClick={() => setMobileSheetMode("closed")}
                      className="px-2 py-1 rounded bg-slate-800 text-xs font-bold text-slate-300"
                    >
                      閉じる
                    </button>
                  </div>
                  <div className="text-sm font-extrabold text-white">{selectedSticky.title}</div>
                  <p className="text-xs text-slate-300 bg-slate-950 p-2.5 rounded-xl">{selectedSticky.body}</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleCycleStatus(selectedSticky.id)}
                      className="flex-1 py-2 rounded-xl bg-sky-600 text-white text-xs font-extrabold"
                    >
                      🔄 ステータス切替（現在: {selectedSticky.status}）
                    </button>
                    <button
                      onClick={() => setMobileSheetMode("chat")}
                      className="px-3 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-200"
                    >
                      💬 チャット
                    </button>
                  </div>
                </div>
              )}

              {mobileSheetMode === "chat" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-white">💬 現場チャット連携（{project.koubanNo}）</span>
                    <button
                      onClick={() => setMobileSheetMode("closed")}
                      className="px-2 py-1 rounded bg-slate-800 text-xs font-bold text-slate-300"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {project.chats.map((c) => (
                      <div key={c.id} className="bg-slate-950 p-2 rounded-lg text-xs">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span className="text-sky-400 font-bold">{c.sender}</span>
                          <span>{c.time}</span>
                        </div>
                        <p className="text-slate-200 mt-0.5">{c.text}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="指示・完了報告を入力..."
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                    />
                    <button onClick={handleSendChat} className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold">
                      送信
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* スマホモード用 親指操作ボトムバー */}
          {effectiveLayout === "mobile" && (
            <nav className="bg-slate-900 border-t border-slate-800 p-1.5 grid grid-cols-5 gap-1 text-[10px] font-bold">
              <button
                onClick={() => setActiveTool("sticky")}
                className={`py-1.5 rounded-xl flex flex-col items-center ${activeTool === "sticky" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}
              >
                <span className="text-sm">📌</span>付箋追加
              </button>
              <button
                onClick={() => setActiveTool("pen")}
                className={`py-1.5 rounded-xl flex flex-col items-center ${activeTool === "pen" ? "bg-rose-600 text-white" : "bg-slate-800 text-slate-300"}`}
              >
                <span className="text-sm">✏️</span>赤ペン
              </button>
              <button
                onClick={() => photoInputRef.current?.click()}
                className="py-1.5 rounded-xl bg-slate-800 text-slate-300 flex flex-col items-center"
              >
                <span className="text-sm">📷</span>簡易写真
              </button>
              <button
                onClick={() => setMobileSheetMode((m) => (m === "chat" ? "closed" : "chat"))}
                className="py-1.5 rounded-xl bg-slate-800 text-slate-300 flex flex-col items-center"
              >
                <span className="text-sm">💬</span>チャット
              </button>
              <button
                onClick={() => commitProjectUpdate((p) => p)}
                className="py-1.5 rounded-xl bg-emerald-600 text-white flex flex-col items-center"
              >
                <span className="text-sm">💾</span>保存同期
              </button>
            </nav>
          )}
        </div>

        {/* 右サイドバー（タブレット 2ペイン / PC 3ペイン詳細インスペクター） */}
        {effectiveLayout !== "mobile" && (
          <aside className="w-80 xl:w-96 bg-slate-950 border-l border-slate-800 flex flex-col overflow-hidden shrink-0">
            {effectiveLayout === "tablet" && (
              <div className="grid grid-cols-3 border-b border-slate-800 p-1 gap-1 bg-slate-900">
                <button
                  onClick={() => setTabletTab("stickies")}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tabletTab === "stickies" ? "bg-sky-600 text-white" : "text-slate-400"
                  }`}
                >
                  📌 付箋 ({project.stickies.length})
                </button>
                <button
                  onClick={() => setTabletTab("photos")}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tabletTab === "photos" ? "bg-sky-600 text-white" : "text-slate-400"
                  }`}
                >
                  📷 写真 ({project.photos.length})
                </button>
                <button
                  onClick={() => setTabletTab("chat")}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    tabletTab === "chat" ? "bg-sky-600 text-white" : "text-slate-400"
                  }`}
                >
                  💬 チャット
                </button>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {/* 選択中付箋の詳細プロパティ編集（PCモードまたはタブレット付箋タブ） */}
              {(effectiveLayout === "pc" || tabletTab === "stickies") && selectedSticky && (
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400">選択中の指示オブジェクト</span>
                      <h3 className="text-sm font-extrabold text-white flex items-center gap-2 mt-0.5">
                        <span className={`px-2 py-0.5 rounded text-xs ${STICKY_BADGE[selectedSticky.color]}`}>
                          {selectedSticky.id}
                        </span>
                        <span>詳細プロパティ編集</span>
                      </h3>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      X:{selectedSticky.x} Y:{selectedSticky.y}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">指示件名</label>
                    <input
                      value={selectedSticky.title}
                      onChange={(e) => handleUpdateStickyField(selectedSticky.id, "title", e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-bold"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">対応ステータス</label>
                      <select
                        value={selectedSticky.status}
                        onChange={(e) => handleUpdateStickyField(selectedSticky.id, "status", e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-bold"
                      >
                        <option value="未対応">🔴 未対応</option>
                        <option value="確認中">🟡 確認中</option>
                        <option value="完了">🟢 完了</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">工種分類（台帳共通）</label>
                      <input
                        value={selectedSticky.category}
                        onChange={(e) => handleUpdateStickyField(selectedSticky.id, "category", e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-400 mb-1">詳細指示内容（現場メモ同期）</label>
                    <textarea
                      rows={3}
                      value={selectedSticky.body}
                      onChange={(e) => handleUpdateStickyField(selectedSticky.id, "body", e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-200 leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">担当班・責任者</label>
                      <input
                        value={selectedSticky.assignee}
                        onChange={(e) => handleUpdateStickyField(selectedSticky.id, "assignee", e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">関連野帳・実測値</label>
                      <input
                        value={selectedSticky.yachoRef}
                        onChange={(e) => handleUpdateStickyField(selectedSticky.id, "yachoRef", e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sky-300 font-semibold"
                      />
                    </div>
                  </div>

                  {/* 他システム詳細版への昇格ボタン */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[11px] font-extrabold text-indigo-300">他システム詳細版へのデータ昇格・連携</div>
                    <Link
                      href="/genba-suite/photo_ledger.html"
                      className="w-full py-2 px-3 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-200 text-xs font-bold flex items-center justify-between"
                    >
                      <span>📷 工事写真台帳（黒板付）を開く</span>
                      <span>→</span>
                    </Link>
                    <Link
                      href="/genba-suite/fieldnote.html"
                      className="w-full py-2 px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center justify-between"
                    >
                      <span>📐 デジタル野帳（測点・寸法）を開く</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>
              )}

              {/* タブレット写真タブ */}
              {effectiveLayout === "tablet" && tabletTab === "photos" && (
                <div className="space-y-2.5">
                  {project.photos.map((ph) => (
                    <div key={ph.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                      {ph.imageDataUrl && <img src={ph.imageDataUrl} alt={ph.title} className="w-full h-32 object-cover rounded-lg" />}
                      <div className="text-xs font-extrabold text-white">{ph.title}</div>
                      <div className="text-[10px] text-sky-300">{ph.category} / {ph.time}</div>
                      <p className="text-[11px] text-slate-300">{ph.note}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* 現場チャットスレッド（PCモードまたはタブレットチャットタブ） */}
              {(effectiveLayout === "pc" || tabletTab === "chat") && (
                <div className="border-t border-slate-800 pt-3 flex flex-col gap-2">
                  <div className="text-[11px] font-extrabold text-slate-300">💬 現場チャット連携スレッド</div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {project.chats.map((c) => (
                      <div key={c.id} className="bg-slate-900 p-2 rounded-lg text-[11px] border border-slate-800">
                        <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                          <span className="font-bold text-sky-400">{c.sender}</span>
                          <span>{c.time}</span>
                        </div>
                        <p className="text-slate-200">{c.text}</p>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
                      placeholder="現場端末へ指示コメント送信..."
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      onClick={handleSendChat}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                    >
                      送信
                    </button>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* 新規カラー付箋追加モーダル */}
      {isAddStickyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-extrabold text-white">📌 新規付箋・現場指示を追加</h3>
              <button onClick={() => setIsAddStickyOpen(false)} className="text-slate-400 hover:text-white font-bold px-2">
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1.5">付箋カラー（重要度・種別）</label>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: "yellow", label: "黄：確認", cls: "bg-amber-300 text-slate-950" },
                      { id: "red", label: "赤：至急", cls: "bg-rose-500 text-white" },
                      { id: "blue", label: "青：寸法", cls: "bg-sky-400 text-slate-950" },
                      { id: "green", label: "緑：完了", cls: "bg-emerald-400 text-slate-950" },
                    ] as { id: StickyColor; label: string; cls: string }[]
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNewColor(c.id)}
                      className={`py-2 rounded-xl font-extrabold cursor-pointer ${c.cls} ${
                        newColor === c.id ? "ring-2 ring-white scale-105" : "opacity-75"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">指示タイトル</label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="例：天井ダクト干渉のためラック高さ変更"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">詳細メモ・作業指示</label>
                <textarea
                  rows={3}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="例：FL+2950からFL+2750へ下げて吊りボルト手配願います。"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">担当班・業者</label>
                  <input
                    value={newAssignee}
                    onChange={(e) => setNewAssignee(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-300 mb-1">工種（台帳互換）</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white"
                  >
                    <option value="幹線・ラック工事">幹線・ラック工事</option>
                    <option value="盤据付・結線">盤据付・結線</option>
                    <option value="配管・配線工事">配管・配線工事</option>
                    <option value="検査・試験">検査・試験</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setIsAddStickyOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                キャンセル
              </button>
              <button
                onClick={handleConfirmAddSticky}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold cursor-pointer"
              >
                📌 図面に貼り付け（保存）
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 豆図プロ（ネイティブ描画エンジン）統合フルスクリーンモーダル */}
      {isMamezuModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 flex flex-col">
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-extrabold text-amber-300">📐 豆図プロ詳細作図（描いた図をそのまま図面スタンプへ挿入）</span>
              <input
                value={mamezuTitle}
                onChange={(e) => setMamezuTitle(e.target.value)}
                placeholder="略図タイトルを入力"
                className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white w-56"
              />
            </div>
            <button
              onClick={() => setIsMamezuModalOpen(false)}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              ✕ 閉じる
            </button>
          </div>
          <div className="flex-1 min-h-0 flex flex-col">
            <MamezuCanvas onSendToZumen={handleInsertMamezuStamp} />
          </div>
        </div>
      )}

      {/* トースト通知 */}
      {toast && (
        <div className="fixed bottom-16 right-4 z-50 bg-slate-900 border-l-4 border-sky-500 text-sky-100 px-4 py-2.5 rounded-xl shadow-2xl text-xs font-bold max-w-sm">
          {toast}
        </div>
      )}
    </div>
  );
}
