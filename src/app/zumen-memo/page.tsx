"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import * as fabric from "fabric";
import type { PinStatus, ZumenPin, ZumenProjectState } from "@/types/zumenMemo";
import { buildCloudPath, buildZigzagPath } from "@/lib/zumenShapePaths";
import { readDxfFileText, importDxfToCanvas, exportCanvasToDxf } from "@/lib/zumenDxfEngine";
import { SmartStampModal } from "@/components/canvas/SmartStampModal";
import { StampModal } from "@/components/canvas/StampModal";
import { StickyNoteModal } from "@/components/canvas/StickyNoteModal";
import { TableEditorPanel } from "@/components/canvas/TableEditorPanel";
import { createSmartStampGroup, type SmartStampConfig } from "@/lib/cadSmartStampEngine";
import { createEmptyTable, renderTableToCanvas, type CadTableData } from "@/lib/cadTableEngine";

const STORAGE_KEY = "ky_zumen_memo_project_v1";
const MAMEZU_LATEST_KEY = "genba_shared_mamezu_latest_obj_v1";
const MAMEZU_BRIDGE_KEY = "genba_shared_mamezu_bridge_v1";
const DISCORD_CH_KEY = "ky_zumen_discord_channels_v1";
interface DiscordChannel { id: string; name: string; webhookUrl: string; enabled: boolean; }
const CIRCLED_NUMS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩", "⑪", "⑫", "⑬", "⑭", "⑮", "⑯", "⑰", "⑱", "⑲", "⑳"];

const STATUS_META: Record<PinStatus, { label: string; bg: string; badge: string }> = {
  unprocessed: { label: "未対応", bg: "#ef4444", badge: "bg-rose-950 text-rose-300 border-rose-700" },
  in_progress: { label: "対応中", bg: "#f59e0b", badge: "bg-amber-950 text-amber-300 border-amber-700" },
  done: { label: "完了", bg: "#10b981", badge: "bg-emerald-950 text-emerald-300 border-emerald-700" },
};

type ToolMode = "select" | "pen" | "line" | "rect" | "circle" | "cloud" | "zigzag" | "text" | "pin";
type WorkspaceMode = "artboard" | "mamezu" | "ledger" | "fieldnote";
type LedgerTemplate = "3row" | "2x3" | "public";

function createInitialState(): ZumenProjectState {
  return {
    version: 1,
    koubanNo: "K-2026-001",
    projectName: "新規現場 図面メモ",
    activePageId: "page_1",
    pages: [
      {
        id: "page_1",
        name: "1F 平面図",
        scaleDenominator: 100,
        pins: [
          {
            id: "pin_1",
            num: "①",
            icon: "❌",
            status: "unprocessed",
            category: "安全",
            location: "EVホール開口部",
            comment: "開口養生・仮設手すりの設置確認",
            x: 32,
            y: 35,
            createdAt: new Date().toLocaleDateString("ja-JP"),
          },
        ],
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export default function ZumenMemoPage() {
  const [project, setProject] = useState<ZumenProjectState>(createInitialState);
  const [workspace, setWorkspace] = useState<WorkspaceMode>("artboard");
  const [tool, setTool] = useState<ToolMode>("select");
  const [strokeColor, setStrokeColor] = useState("#ef4444");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [shapePitch, setShapePitch] = useState(24);
  const [selectedPinId, setSelectedPinId] = useState<string | null>("pin_1");
  const [ledgerTpl, setLedgerTpl] = useState<LedgerTemplate>("3row");
  const [toast, setToast] = useState("");
  const [canvasInstance, setCanvasInstance] = useState<fabric.Canvas | null>(null);
  const [isStampModalOpen, setIsStampModalOpen] = useState(false);
  const [isSmartStampModalOpen, setIsSmartStampModalOpen] = useState(false);
  const [isStickyModalOpen, setIsStickyModalOpen] = useState(false);
  const [isTableModalOpen, setIsTableModalOpen] = useState(false);
  const [isDiscordModalOpen, setIsDiscordModalOpen] = useState(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState(false);
  const [isMobilePinSheetOpen, setIsMobilePinSheetOpen] = useState(false);
  const [hasCanvasSelection, setHasCanvasSelection] = useState(false);
  const clipboardObjRef = useRef<fabric.Object | null>(null);
  const [cloudProjects, setCloudProjects] = useState<{ id: string; koubanNo: string; projectName: string; updatedAt: string }[]>([]);
  const [registeredSites, setRegisteredSites] = useState<{ id: string; siteName: string; customerName?: string }[]>([]);
  const [savingCloud, setSavingCloud] = useState(false);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [discordChannels, setDiscordChannels] = useState<DiscordChannel[]>([]);
  const [newChName, setNewChName] = useState("");
  const [newChUrl, setNewChUrl] = useState("");
  const [sendingDiscord, setSendingDiscord] = useState(false);
  const [tableData, setTableData] = useState<CadTableData>(() => createEmptyTable(4, 3));

  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const fabricRef = useRef<fabric.Canvas | null>(null);
  const fieldnoteIframeRef = useRef<HTMLIFrameElement | null>(null);
  const underlayInputRef = useRef<HTMLInputElement | null>(null);
  const dxfInputRef = useRef<HTMLInputElement | null>(null);
  const pinPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DISCORD_CH_KEY);
      if (raw) setDiscordChannels(JSON.parse(raw));
    } catch {}
  }, []);
  const saveDiscordChannels = (next: DiscordChannel[]) => {
    setDiscordChannels(next);
    try { localStorage.setItem(DISCORD_CH_KEY, JSON.stringify(next)); } catch {}
  };
  const editingFieldnoteObjRef = useRef<fabric.Object | null>(null);

  const activePage = project.pages.find((p) => p.id === project.activePageId) || project.pages[0];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2800);
  }, []);

  useEffect(() => {
    if (loadedOnceRef.current) return;
    loadedOnceRef.current = true;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ZumenProjectState;
        if (parsed?.pages?.length) {
          setProject(parsed);
          setSelectedPinId(parsed.pages[0].pins[0]?.id || null);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!loadedOnceRef.current) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...project, updatedAt: new Date().toISOString() }));
    } catch {
      // ignore
    }
  }, [project]);

  useEffect(() => {
    if (!canvasElRef.current || fabricRef.current) return;
    const c = new fabric.Canvas(canvasElRef.current, {
      width: 900,
      height: 620,
      backgroundColor: "#ffffff",
      preserveObjectStacking: true,
    });
    c.selection = true;
    c.selectionColor = "rgba(56, 189, 248, 0.18)";
    c.selectionBorderColor = "#0284c7";
    c.selectionLineWidth = 1.5;
    (c as any).selectionDashArray = [5, 3];
    (c as any).selectionFullyContained = false;
    fabricRef.current = c;
    setCanvasInstance(c);
    const syncSelection = () => setHasCanvasSelection(c.getActiveObjects().length > 0);
    c.on("selection:created", syncSelection);
    c.on("selection:updated", syncSelection);
    c.on("selection:cleared", () => setHasCanvasSelection(false));
    c.on("mouse:dblclick", (opt: any) => {
      const target = opt?.target;
      if (target && (target as any).fieldnoteState) {
        editingFieldnoteObjRef.current = target;
        setWorkspace("fieldnote");
        setTimeout(() => {
          fieldnoteIframeRef.current?.contentWindow?.postMessage(
            { type: "FIELDNOTE_LOAD_DATA", state: (target as any).fieldnoteState },
            "*"
          );
        }, 250);
        showToast("📓 貼り付けた野帳を再編集モードで開きました");
      }
    });
    return () => {
      c.dispose();
      fabricRef.current = null;
      setCanvasInstance(null);
    };
  }, []);

  useEffect(() => {
    const c = fabricRef.current;
    if (!c) return;
    c.isDrawingMode = tool === "pen";
    if (tool === "pen") {
      const brush = new fabric.PencilBrush(c);
      brush.color = strokeColor;
      brush.width = strokeWidth;
      c.freeDrawingBrush = brush;
    }
    c.selection = tool === "select";
  }, [tool, strokeColor, strokeWidth]);

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.type !== "FIELDNOTE_INSERT_PNG" || !data.pngDataUrl) return;
      const c = fabricRef.current;
      if (!c) return;
      try {
        const img = await fabric.FabricImage.fromURL(data.pngDataUrl);
        const orig = editingFieldnoteObjRef.current;
        if (orig && c.contains(orig)) {
          img.set({
            left: orig.left ?? 60,
            top: orig.top ?? 60,
            scaleX: orig.scaleX ?? 0.5,
            scaleY: orig.scaleY ?? 0.5,
            angle: orig.angle ?? 0,
          });
          c.remove(orig);
          editingFieldnoteObjRef.current = null;
        } else {
          img.scaleToWidth(280);
          img.set({ left: 60, top: 60 });
        }
        (img as any).fieldnoteState = data.state;
        c.add(img);
        c.setActiveObject(img);
        c.requestRenderAll();
        setWorkspace("artboard");
        showToast("📓 野帳シートを図面キャンバスへ貼り付けました");
      } catch {
        showToast("野帳画像の貼り付けに失敗しました");
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [showToast]);

  const applyUnderlayDataUrl = async (dataUrl: string, label: string) => {
    const c = fabricRef.current;
    if (!c || !dataUrl) return;
    const img = await fabric.FabricImage.fromURL(dataUrl);
    const scale = Math.min((c.width || 900) / (img.width || 1), (c.height || 620) / (img.height || 1));
    img.set({
      scaleX: scale,
      scaleY: scale,
      left: ((c.width || 900) - (img.width || 0) * scale) / 2,
      top: ((c.height || 620) - (img.height || 0) * scale) / 2,
      selectable: false,
      evented: false,
    });
    c.backgroundImage = img;
    c.requestRenderAll();
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => (p.id === prev.activePageId ? { ...p, underlayDataUrl: dataUrl } : p)),
    }));
    showToast(label);
  };

  const handleUploadUnderlay = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !fabricRef.current) return;
    try {
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        showToast("PDFを読み込み中...");
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const buf = await file.arrayBuffer();
        const pdf = await pdfjs.getDocument({ data: buf }).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2.0 });
        const off = document.createElement("canvas");
        off.width = viewport.width;
        off.height = viewport.height;
        const ctx = off.getContext("2d");
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport, canvas: off } as any).promise;
          await applyUnderlayDataUrl(off.toDataURL("image/png"), `PDF下絵（1/${pdf.numPages}頁）を読み込みました`);
        }
      } else {
        const reader = new FileReader();
        reader.onload = async () => {
          await applyUnderlayDataUrl(String(reader.result || ""), "図面下絵を読み込みました");
        };
        reader.readAsDataURL(file);
      }
    } catch {
      showToast("ファイルの読み込みに失敗しました");
    }
    e.target.value = "";
  };

  const handleSendDiscord = async () => {
    const targets = discordChannels.filter((ch) => ch.enabled).map((ch) => ch.webhookUrl);
    if (targets.length === 0) {
      showToast("送信先チャンネルにチェックを入れてください");
      return;
    }
    if (!fabricRef.current) return;
    setSendingDiscord(true);
    try {
      const pngDataUrl = fabricRef.current.toDataURL({ format: "png", multiplier: 2 });
      const pinLines = activePage.pins
        .map((pin) => `・${pin.icon}${pin.num} [${STATUS_META[pin.status].label}] ${pin.location}: ${pin.comment}`)
        .join("\n");
      const content = `**【図面メモ共有】${project.projectName}（${activePage.name}）**\n工番: ${project.koubanNo}\n${pinLines || "（ピンなし）"}`;

      const res = await fetch("/api/zumen-memo/discord", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhooks: targets,
          content,
          pngDataUrl,
          fileName: `${project.koubanNo}_${activePage.name}.png`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        showToast(data.error || "Discord送信に失敗しました");
      } else {
        showToast(`📤 Discord（${data.sent}/${data.total}チャンネル）へ送信しました`);
        setIsDiscordModalOpen(false);
      }
    } catch {
      showToast("通信エラーが発生しました");
    } finally {
      setSendingDiscord(false);
    }
  };

  const addShape = (kind: "line" | "rect" | "circle" | "text") => {
    const c = fabricRef.current;
    if (!c) return;
    let obj: fabric.Object;
    if (kind === "line") {
      obj = new fabric.Line([120, 120, 320, 120], { stroke: strokeColor, strokeWidth });
    } else if (kind === "rect") {
      obj = new fabric.Rect({
        left: 160,
        top: 140,
        width: 150,
        height: 90,
        fill: "rgba(239,68,68,0.08)",
        stroke: strokeColor,
        strokeWidth,
      });
    } else if (kind === "circle") {
      obj = new fabric.Circle({
        left: 200,
        top: 160,
        radius: 45,
        fill: "rgba(239,68,68,0.08)",
        stroke: strokeColor,
        strokeWidth,
      });
    } else {
      obj = new fabric.IText("指示メモ", {
        left: 180,
        top: 180,
        fontSize: 20,
        fontWeight: "bold",
        fill: strokeColor,
        backgroundColor: "rgba(255,255,255,0.9)",
      });
    }
    c.add(obj);
    c.setActiveObject(obj);
    c.requestRenderAll();
    setTool("select");
  };

  const deletePin = useCallback((pinId: string) => {
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((pg) =>
        pg.id === prev.activePageId
          ? { ...pg, pins: pg.pins.filter((item) => item.id !== pinId) }
          : pg
      ),
    }));
    setSelectedPinId((prevId) => {
      if (prevId !== pinId) return prevId;
      const remaining = activePage.pins.filter((item) => item.id !== pinId);
      return remaining[0]?.id || null;
    });
    showToast("🗑️ 管理ピンを削除しました");
  }, [activePage.pins, showToast]);

  const deleteSelectedObject = () => {
    const c = fabricRef.current;
    if (!c) return;
    const active = c.getActiveObjects();
    if (!active.length) return;
    active.forEach((o) => c.remove(o));
    c.discardActiveObject();
    c.requestRenderAll();
    setHasCanvasSelection(false);
    showToast("🗑️ 選択オブジェクトを削除しました");
  };

  const duplicateSelectedObject = useCallback(async () => {
    const c = fabricRef.current;
    if (!c) return;
    const active = c.getActiveObject();
    if (!active) return;
    try {
      const cloned = await active.clone(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]);
      c.discardActiveObject();
      cloned.set({
        left: (cloned.left ?? 0) + 20,
        top: (cloned.top ?? 0) + 20,
        evented: true,
      });
      if (cloned.type === "activeselection" || (cloned as any).forEachObject) {
        (cloned as any).canvas = c;
        (cloned as any).forEachObject((obj: fabric.Object) => {
          c.add(obj);
        });
        cloned.setCoords();
      } else {
        c.add(cloned);
      }
      c.setActiveObject(cloned);
      c.requestRenderAll();
      setHasCanvasSelection(true);
      showToast("📋 オブジェクトを複製しました");
    } catch {
      showToast("複製に失敗しました");
    }
  }, [showToast]);

  const moveSelectedObject = useCallback((dx: number, dy: number) => {
    const c = fabricRef.current;
    if (!c) return;
    const active = c.getActiveObject();
    if (!active) return;
    active.set({
      left: (active.left ?? 0) + dx,
      top: (active.top ?? 0) + dy,
    });
    active.setCoords();
    c.requestRenderAll();
  }, []);

  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      if (workspace !== "artboard") return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;

      const c = fabricRef.current;
      if (!c) return;
      const active = c.getActiveObject();
      if (active && (active as any).isEditing) return;

      const isMod = e.ctrlKey || e.metaKey;
      const step = e.shiftKey ? 10 : 2;

      if (e.key === "Delete" || e.key === "Backspace") {
        if (active) {
          e.preventDefault();
          deleteSelectedObject();
        } else if (selectedPinId) {
          e.preventDefault();
          deletePin(selectedPinId);
        }
      } else if (isMod && e.key.toLowerCase() === "c") {
        if (active) {
          e.preventDefault();
          try {
            clipboardObjRef.current = await active.clone(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]);
            showToast("📋 コピーしました（Ctrl+V で貼り付け）");
          } catch {}
        }
      } else if (isMod && e.key.toLowerCase() === "v") {
        if (clipboardObjRef.current) {
          e.preventDefault();
          try {
            const pasted = await clipboardObjRef.current.clone(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]);
            c.discardActiveObject();
            pasted.set({ left: (pasted.left ?? 0) + 20, top: (pasted.top ?? 0) + 20, evented: true });
            clipboardObjRef.current = pasted;
            if (pasted.type === "activeselection" || (pasted as any).forEachObject) {
              (pasted as any).canvas = c;
              (pasted as any).forEachObject((obj: fabric.Object) => c.add(obj));
              pasted.setCoords();
            } else {
              c.add(pasted);
            }
            c.setActiveObject(pasted);
            c.requestRenderAll();
            setHasCanvasSelection(true);
            showToast("📌 貼り付けました");
          } catch {}
        }
      } else if (isMod && e.key.toLowerCase() === "d") {
        if (active) {
          e.preventDefault();
          duplicateSelectedObject();
        }
      } else if (active && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        if (e.key === "ArrowUp") moveSelectedObject(0, -step);
        if (e.key === "ArrowDown") moveSelectedObject(0, step);
        if (e.key === "ArrowLeft") moveSelectedObject(-step, 0);
        if (e.key === "ArrowRight") moveSelectedObject(step, 0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [workspace, duplicateSelectedObject, moveSelectedObject, showToast, selectedPinId, deletePin]);

  const handlePinLayerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (tool !== "pin") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    const nextIdx = activePage.pins.length;
    const newPin: ZumenPin = {
      id: `pin_${Date.now()}`,
      num: CIRCLED_NUMS[nextIdx] || `(${nextIdx + 1})`,
      icon: "📍",
      status: "unprocessed",
      category: "是正",
      location: `${activePage.name} 箇所${nextIdx + 1}`,
      comment: "新規指摘・指示事項",
      x,
      y,
      createdAt: new Date().toLocaleDateString("ja-JP"),
    };
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) => (p.id === prev.activePageId ? { ...p, pins: [...p.pins, newPin] } : p)),
    }));
    setSelectedPinId(newPin.id);
    setTool("select");
    if (typeof window !== "undefined" && window.innerWidth < 768) setIsMobilePinSheetOpen(true);
    showToast(`管理ピン ${newPin.num} を配置しました`);
  };

  const updatePin = (pinId: string, patch: Partial<ZumenPin>) => {
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((p) =>
        p.id === prev.activePageId
          ? { ...p, pins: p.pins.map((pin) => (pin.id === pinId ? { ...pin, ...patch } : pin)) }
          : p
      ),
    }));
  };

  const cyclePinStatus = (pin: ZumenPin) => {
    const seq: PinStatus[] = ["unprocessed", "in_progress", "done"];
    const next = seq[(seq.indexOf(pin.status) + 1) % seq.length];
    const icon = next === "done" ? "✅" : next === "in_progress" ? "🔨" : "❌";
    updatePin(pin.id, { status: next, icon });
  };

  const handleUploadPinPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedPinId) return;
    const reader = new FileReader();
    reader.onload = () => {
      updatePin(selectedPinId, { photoDataUrl: String(reader.result || "") });
      showToast("ピンに現場写真を紐付けました（工事写真台帳へ自動反映）");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };


  const importLatestMamezuToCanvas = async () => {
    const c = fabricRef.current;
    if (!c) return;
    try {
      let item: any = null;
      const latestRaw = localStorage.getItem(MAMEZU_LATEST_KEY);
      if (latestRaw) {
        item = JSON.parse(latestRaw);
      } else {
        const arrRaw = localStorage.getItem(MAMEZU_BRIDGE_KEY);
        if (arrRaw) {
          const parsed = JSON.parse(arrRaw);
          item = Array.isArray(parsed) ? parsed[0] : parsed;
        }
      }
      const dataUrl = item?.pngDataUrl || item?.dataUrl;
      if (!dataUrl) {
        showToast("豆図プロ側で「保存 / 共有」を実行してから押してください");
        return;
      }
      const img = await fabric.FabricImage.fromURL(dataUrl);
      img.scaleToWidth(320);
      img.set({ left: 80, top: 80 });
      (img as any).mamezuData = {
        id: item.id,
        title: item.title || "豆図スタジオ Pro",
        objects: item.objects || [],
        updatedAt: item.updatedAt || Date.now(),
      };
      c.add(img);
      c.setActiveObject(img);
      c.requestRenderAll();
      setWorkspace("artboard");
      showToast(`📐 豆図「${item.title || "豆図スタジオ Pro"}」を図面へ貼り付けました`);
    } catch {
      showToast("豆図データの読み込みに失敗しました");
    }
  };

  const sendPinsToFieldnote = () => {
    const win = fieldnoteIframeRef.current?.contentWindow;
    if (!win) {
      showToast("野帳モジュールを読み込み中です");
      return;
    }
    const pinsPayload = activePage.pins.map((p) => ({
      numLabel: p.num,
      typeLabel: p.category,
      statusLabel: STATUS_META[p.status].label,
      comment: `${p.location}: ${p.comment}`,
    }));
    win.postMessage({ type: "FIELDNOTE_IMPORT_PINS", pins: pinsPayload }, "*");
    if (fabricRef.current) {
      const dataUrl = fabricRef.current.toDataURL({ format: "png", multiplier: 1 });
      win.postMessage({ type: "FIELDNOTE_INSERT_IMAGE", src: dataUrl, title: `${project.projectName} (${activePage.name})` }, "*");
    }
    showToast("📓 管理ピン一覧と図面スナップショットを野帳へ転送しました");
  };


  const saveCurrentCanvasToPage = useCallback(() => {
    const c = fabricRef.current;
    if (!c) return;
    const json = JSON.stringify((c as any).toJSON(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]));
    setProject((prev) => ({
      ...prev,
      pages: prev.pages.map((pg) => (pg.id === prev.activePageId ? { ...pg, fabricJson: json } : pg)),
    }));
  }, []);

  const switchPage = async (nextPageId: string) => {
    if (nextPageId === project.activePageId) return;
    const c = fabricRef.current;
    const currentJson = c
      ? JSON.stringify((c as any).toJSON(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]))
      : undefined;

    const nextPages = project.pages.map((pg) =>
      pg.id === project.activePageId ? { ...pg, fabricJson: currentJson } : pg
    );
    const targetPage = nextPages.find((pg) => pg.id === nextPageId);
    setProject((prev) => ({ ...prev, pages: nextPages, activePageId: nextPageId }));
    setSelectedPinId(targetPage?.pins[0]?.id || null);

    if (c && targetPage) {
      c.clear();
      c.backgroundColor = "#ffffff";
      if (targetPage.fabricJson) {
        try {
          await c.loadFromJSON(JSON.parse(targetPage.fabricJson));
        } catch {
          // ignore
        }
      }
      c.requestRenderAll();
    }
  };

  const addNewPage = () => {
    const idx = project.pages.length + 1;
    const newId = `page_${Date.now()}`;
    const c = fabricRef.current;
    const currentJson = c
      ? JSON.stringify((c as any).toJSON(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]))
      : undefined;

    setProject((prev) => ({
      ...prev,
      activePageId: newId,
      pages: [
        ...prev.pages.map((pg) => (pg.id === prev.activePageId ? { ...pg, fabricJson: currentJson } : pg)),
        { id: newId, name: `図面 ${idx}`, scaleDenominator: 100, pins: [] },
      ],
    }));
    setSelectedPinId(null);
    if (c) {
      c.clear();
      c.backgroundColor = "#ffffff";
      c.requestRenderAll();
    }
    showToast(`新しいページ「図面 ${idx}」を追加しました`);
  };


  const handleImportDxf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !fabricRef.current) return;
    try {
      const text = await readDxfFileText(file);
      const count = importDxfToCanvas(fabricRef.current, text, "#1e293b");
      showToast(count > 0 ? `📐 DXFを読み込みました（${count}要素）` : "DXF内に描画可能な図形が見つかりませんでした");
    } catch {
      showToast("DXFファイルの読み込みに失敗しました");
    }
    e.target.value = "";
  };

  const handleExportDxf = () => {
    if (!fabricRef.current) return;
    const dxf = exportCanvasToDxf(fabricRef.current, activePage.pins);
    const blob = new Blob([dxf], { type: "application/dxf;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.koubanNo}_${activePage.name}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("📐 DXFファイルを書き出しました");
  };


  const fetchCloudList = async () => {
    setLoadingCloud(true);
    try {
      const [projRes, siteRes] = await Promise.all([
        fetch("/api/zumen-memo"),
        fetch("/api/sites"),
      ]);
      if (projRes.ok) {
        const d = await projRes.json();
        setCloudProjects(Array.isArray(d.projects) ? d.projects : []);
      }
      if (siteRes.ok) {
        const d = await siteRes.json();
        setRegisteredSites(Array.isArray(d.sites) ? d.sites : []);
      }
    } catch {
      showToast("クラウド一覧の取得に失敗しました");
    } finally {
      setLoadingCloud(false);
    }
  };

  const handleSaveToCloud = async () => {
    setSavingCloud(true);
    try {
      const c = fabricRef.current;
      const currentJson = c
        ? JSON.stringify((c as any).toJSON(["fieldnoteState", "mamezuData", "zumenShapeType", "isSmartStamp", "isCadTable", "isCadStamp", "isCadStickyNote"]))
        : undefined;

      const latestState: ZumenProjectState = {
        ...project,
        pages: project.pages.map((pg) =>
          pg.id === project.activePageId ? { ...pg, fabricJson: currentJson ?? pg.fabricJson } : pg
        ),
        updatedAt: new Date().toISOString(),
      };
      setProject(latestState);

      const res = await fetch("/api/zumen-memo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ project: latestState }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "クラウド保存に失敗しました（ログイン状態を確認してください）");
      } else {
        showToast(`☁️ DBへ保存しました（工番: ${latestState.koubanNo}）`);
      }
    } catch {
      showToast("通信エラーが発生しました");
    } finally {
      setSavingCloud(false);
    }
  };

  const handleLoadFromCloud = async (koubanNo: string) => {
    setLoadingCloud(true);
    try {
      const res = await fetch(`/api/zumen-memo?koubanNo=${encodeURIComponent(koubanNo)}`);
      const data = await res.json();
      if (!res.ok || !data?.project?.data) {
        showToast(data.error || "読み込みに失敗しました");
        return;
      }
      const loaded = data.project.data as ZumenProjectState;
      setProject(loaded);
      const targetPage = loaded.pages.find((pg) => pg.id === loaded.activePageId) || loaded.pages[0];
      setSelectedPinId(targetPage?.pins?.[0]?.id || null);

      const c = fabricRef.current;
      if (c && targetPage) {
        c.clear();
        c.backgroundColor = "#ffffff";
        if (targetPage.fabricJson) {
          try {
            await c.loadFromJSON(JSON.parse(targetPage.fabricJson));
          } catch {}
        }
        c.requestRenderAll();
      }
      setIsCloudModalOpen(false);
      showToast(`📂 DBから「${loaded.projectName}」を読み込みました`);
    } catch {
      showToast("読み込み中にエラーが発生しました");
    } finally {
      setLoadingCloud(false);
    }
  };

  const exportCanvasPng = () => {
    if (!fabricRef.current) return;
    const url = fabricRef.current.toDataURL({ format: "png", multiplier: 2 });
    const a = document.createElement("a");
    a.href = url;
    a.download = `${project.koubanNo}_${activePage.name}.png`;
    a.click();
    showToast("高解像度PNGを書き出しました");
  };

  const selectedPin = activePage.pins.find((p) => p.id === selectedPinId) || activePage.pins[0] || null;

  return (
    <div className="h-screen w-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden text-xs">
      <header className="min-h-11 bg-slate-900 border-b border-slate-800 px-2 md:px-3 py-1 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/" className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-bold text-slate-300">
            ← ハブ
          </Link>
          <span className="font-black text-sky-400 whitespace-nowrap">🗺️ 図面メモ・統合スタジオ</span>
          <input
            value={project.koubanNo}
            onChange={(e) => setProject((p) => ({ ...p, koubanNo: e.target.value }))}
            placeholder="工番"
            title="工番（DB保存キー）"
            className="hidden lg:block bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-amber-300 w-28"
          />
          <input
            value={project.projectName}
            onChange={(e) => setProject((p) => ({ ...p, projectName: e.target.value }))}
            className="hidden md:block bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs font-bold w-44"
          />
        </div>

        <div className="flex items-center bg-slate-950 p-0.5 rounded-lg border border-slate-700 font-bold">
          <button
            onClick={() => setWorkspace("artboard")}
            className={`px-3 py-1 rounded-md cursor-pointer ${workspace === "artboard" ? "bg-sky-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            🗺️ 図面メモ
          </button>
          <button
            onClick={() => setWorkspace("mamezu")}
            className={`px-3 py-1 rounded-md cursor-pointer ${workspace === "mamezu" ? "bg-amber-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            📐 豆図プロ
          </button>
          <button
            onClick={() => setWorkspace("fieldnote")}
            className={`px-3 py-1 rounded-md cursor-pointer ${workspace === "fieldnote" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            📓 測量野帳
          </button>
          <button
            onClick={() => setWorkspace("ledger")}
            className={`px-3 py-1 rounded-md cursor-pointer ${workspace === "ledger" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"}`}
          >
            📷 工事写真台帳
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={() => dxfInputRef.current?.click()} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold text-amber-300 cursor-pointer">
            📥 DXF読込
          </button>
          <button onClick={handleExportDxf} className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold text-emerald-300 cursor-pointer">
            📐 DXF保存
          </button>
          <input ref={dxfInputRef} type="file" accept=".dxf" onChange={handleImportDxf} className="hidden" />
          <button onClick={exportCanvasPng} className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 font-bold text-white cursor-pointer">
            🖼️ PNG保存
          </button>
          <button
            onClick={() => {
              setIsCloudModalOpen(true);
              fetchCloudList();
            }}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold text-sky-300 cursor-pointer"
          >
            📂 DB読込
          </button>
          <button
            onClick={handleSaveToCloud}
            disabled={savingCloud}
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 font-bold text-white disabled:opacity-50 cursor-pointer"
          >
            {savingCloud ? "保存中..." : "☁️ DB保存"}
          </button>
          <button onClick={() => setIsDiscordModalOpen(true)} className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 font-bold text-white cursor-pointer">
            📤 Discord送信
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        <div className={`flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden ${workspace === "artboard" ? "" : "hidden"}`}>
          <aside className="hidden md:flex w-14 bg-slate-900 border-r border-slate-800 py-2 flex-col items-center gap-1.5 shrink-0">
            <button onClick={() => setTool("select")} title="選択" className={`w-10 h-10 rounded-xl font-bold cursor-pointer ${tool === "select" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              ↖️
            </button>
            <button onClick={() => underlayInputRef.current?.click()} title="下絵画像読込" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer">
              🖼️
            </button>
            <button onClick={() => setTool("pen")} title="手描き" className={`w-10 h-10 rounded-xl cursor-pointer ${tool === "pen" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              ✏️
            </button>
            <button onClick={() => addShape("line")} title="直線追加" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer">
              📏
            </button>
            <button onClick={() => addShape("rect")} title="四角追加" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer">
              ⬜
            </button>
            <button onClick={() => addShape("circle")} title="円追加" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 cursor-pointer">
              ⭕
            </button>
            <button onClick={() => setTool("cloud")} title="雲マーク（ドラッグ描画）" className={`w-10 h-10 rounded-xl cursor-pointer ${tool === "cloud" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              ☁️
            </button>
            <button onClick={() => setTool("zigzag")} title="ギザギザ（ドラッグ描画）" className={`w-10 h-10 rounded-xl cursor-pointer ${tool === "zigzag" ? "bg-amber-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              💥
            </button>
            <button onClick={() => addShape("text")} title="テキスト追加" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 font-serif font-black text-base cursor-pointer">
              T
            </button>
            <button onClick={() => setTool("pin")} title="管理ピン配置" className={`w-10 h-10 rounded-xl cursor-pointer ${tool === "pin" ? "bg-rose-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              📍
            </button>
            <button onClick={() => setIsStampModalOpen(true)} title="絵スタンプ・マイスタンプ" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-amber-600/80 text-slate-200 cursor-pointer">
              ⭐
            </button>
            <button onClick={() => setIsSmartStampModalOpen(true)} title="日付・承認スタンプ" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-rose-600/80 text-slate-200 cursor-pointer">
              💮
            </button>
            <button onClick={() => setIsStickyModalOpen(true)} title="216種ふせんパレット" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-amber-500/80 text-slate-200 cursor-pointer">
              📝
            </button>
            <button onClick={() => setIsTableModalOpen(true)} title="CAD図面表エディタ" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-sky-600/80 text-slate-200 cursor-pointer">
              📊
            </button>
            <button onClick={deleteSelectedObject} title="選択削除" className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-rose-900 text-rose-400 cursor-pointer">
              🗑️
            </button>
            <div className="mt-auto flex flex-col items-center gap-1 pt-2 border-t border-slate-800">
              <input type="color" value={strokeColor} onChange={(e) => setStrokeColor(e.target.value)} className="w-7 h-7 bg-transparent cursor-pointer" title="線・文字色" />
              <input type="number" min={1} max={16} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value) || 3)} className="w-10 bg-slate-950 border border-slate-700 rounded text-center py-0.5" title="太さ" />
              <input type="number" min={10} max={50} value={shapePitch} onChange={(e) => setShapePitch(Number(e.target.value) || 24)} className="w-10 bg-slate-950 border border-slate-700 rounded text-center py-0.5 text-amber-300" title="雲・ギザギザ間隔(px)" />
            </div>
            <input ref={underlayInputRef} type="file" accept="image/*,.pdf" onChange={handleUploadUnderlay} className="hidden" />
          </aside>

          <main className="flex-1 min-w-0 bg-slate-800 flex flex-col overflow-hidden">
            <div className="bg-slate-900 border-b border-slate-800 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {project.pages.map((pg) => (
                <button
                  key={pg.id}
                  onClick={() => switchPage(pg.id)}
                  className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap cursor-pointer ${
                    pg.id === activePage.id
                      ? "bg-sky-600 text-white"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  📄 {pg.name} ({pg.pins.length})
                </button>
              ))}
              <button
                onClick={addNewPage}
                className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-emerald-700 text-emerald-300 hover:text-white font-bold whitespace-nowrap cursor-pointer"
              >
                ＋ ページ追加
              </button>
              <button
                onClick={saveCurrentCanvasToPage}
                className="ml-auto px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold whitespace-nowrap cursor-pointer"
              >
                💾 ページ保存
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative">
              {hasCanvasSelection && (
                <div className="fixed md:absolute top-14 md:top-3 left-1/2 -translate-x-1/2 z-30 bg-slate-900/95 border border-sky-500/70 rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-1.5 backdrop-blur">
                  <button
                    onClick={duplicateSelectedObject}
                    title="複製 (Ctrl+D)"
                    className="px-2.5 py-1 rounded-full bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
                  >
                    📋 複製
                  </button>
                  <div className="flex items-center gap-0.5 bg-slate-800 rounded-full px-1 py-0.5">
                    <button onClick={() => moveSelectedObject(-10, 0)} title="左へ移動" className="px-1.5 py-0.5 hover:bg-slate-700 rounded-full cursor-pointer">⬅️</button>
                    <button onClick={() => moveSelectedObject(0, -10)} title="上へ移動" className="px-1.5 py-0.5 hover:bg-slate-700 rounded-full cursor-pointer">⬆️</button>
                    <button onClick={() => moveSelectedObject(0, 10)} title="下へ移動" className="px-1.5 py-0.5 hover:bg-slate-700 rounded-full cursor-pointer">⬇️</button>
                    <button onClick={() => moveSelectedObject(10, 0)} title="右へ移動" className="px-1.5 py-0.5 hover:bg-slate-700 rounded-full cursor-pointer">➡️</button>
                  </div>
                  <button
                    onClick={deleteSelectedObject}
                    title="削除 (Delete)"
                    className="px-2.5 py-1 rounded-full bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  >
                    🗑️ 削除
                  </button>
                </div>
              )}
            <div className="relative shadow-2xl border-2 border-slate-600 bg-white" style={{ width: 900, height: 620 }}>
              <canvas ref={canvasElRef} />
              <div
                onClick={handlePinLayerClick}
                className={`absolute inset-0 ${tool === "pin" ? "cursor-crosshair pointer-events-auto" : "pointer-events-none"}`}
              >
                {activePage.pins.map((pin) => {
                  const st = STATUS_META[pin.status];
                  const isSel = pin.id === selectedPinId;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedPinId(pin.id);
                        if (typeof window !== "undefined" && window.innerWidth < 768) setIsMobilePinSheetOpen(true);
                      }}
                      style={{ left: `${pin.x}%`, top: `${pin.y}%`, backgroundColor: st.bg }}
                      className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full text-white font-black text-xs border-2 border-white shadow-lg cursor-pointer transition-transform ${isSel ? "ring-4 ring-sky-400/70 scale-110 z-20" : "z-10"}`}
                    >
                      {pin.icon}
                      {pin.num}
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          </main>

          <aside className="hidden md:flex w-80 bg-slate-900 border-l border-slate-800 flex-col shrink-0">
            <div className="p-2.5 border-b border-slate-800 flex items-center justify-between">
              <span className="font-bold text-slate-200">📍 管理ピン連動表 ({activePage.pins.length}件)</span>
              <button
                onClick={() => setTool("pin")}
                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
              >
                ＋ ピン配置
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-800">
              {activePage.pins.map((pin) => {
                const st = STATUS_META[pin.status];
                const isSel = pin.id === selectedPinId;
                return (
                  <div
                    key={pin.id}
                    onClick={() => setSelectedPinId(pin.id)}
                    className={`p-2.5 space-y-1.5 cursor-pointer ${isSel ? "bg-sky-950/60" : "hover:bg-slate-800/50"}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-black text-white">
                        {pin.icon} {pin.num}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            cyclePinStatus(pin);
                          }}
                          className={`px-2 py-0.5 rounded-full border text-[10px] font-bold cursor-pointer ${st.badge}`}
                        >
                          {st.label}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deletePin(pin.id);
                          }}
                          title="このピンを削除"
                          className="px-1.5 py-0.5 rounded bg-rose-950/80 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-800/80 text-[10px] font-bold cursor-pointer"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                    <input
                      value={pin.location}
                      onChange={(e) => updatePin(pin.id, { location: e.target.value })}
                      placeholder="箇所名"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-200 font-bold"
                    />
                    <textarea
                      rows={2}
                      value={pin.comment}
                      onChange={(e) => updatePin(pin.id, { comment: e.target.value })}
                      placeholder="指摘・指示内容"
                      className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-slate-300 resize-none"
                    />
                  </div>
                );
              })}
            </div>

            {selectedPin && (
              <div className="p-3 pb-16 border-t border-slate-800 bg-slate-950/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sky-300">ピン {selectedPin.num} 関連写真</span>
                  <button
                    onClick={() => pinPhotoInputRef.current?.click()}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-bold cursor-pointer"
                  >
                    📷 写真添付
                  </button>
                  <input ref={pinPhotoInputRef} type="file" accept="image/*" onChange={handleUploadPinPhoto} className="hidden" />
                </div>
                {selectedPin.photoDataUrl ? (
                  <img src={selectedPin.photoDataUrl} alt={selectedPin.location} className="w-full h-28 object-cover rounded-lg border border-slate-700" />
                ) : (
                  <div className="h-16 rounded-lg border border-dashed border-slate-700 flex items-center justify-center text-slate-500">
                    写真未添付（添付すると写真台帳へ自動反映）
                  </div>
                )}
                <button
                  onClick={() => {
                    setWorkspace("fieldnote");
                    setTimeout(sendPinsToFieldnote, 300);
                  }}
                  className="w-full py-2 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white font-bold cursor-pointer"
                >
                  📓 ピン一覧＆図面を測量野帳へ転送
                </button>
              </div>
            )}
          </aside>

          {/* スマホ専用：片手操作用・下部高速入力ツールバー */}
          <nav className="md:hidden shrink-0 bg-slate-900 border-t border-slate-800 px-1.5 py-1.5 flex items-center justify-between gap-1 overflow-x-auto z-30">
            <button
              onClick={() => setTool("select")}
              className={`flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg font-bold ${tool === "select" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}
            >
              <span className="text-sm leading-none">↖️</span>
              <span className="text-[9px] mt-0.5">選択</span>
            </button>
            <button
              onClick={() => setTool("pin")}
              className={`flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg font-bold ${tool === "pin" ? "bg-rose-600 text-white" : "bg-slate-800 text-rose-300"}`}
            >
              <span className="text-sm leading-none">📍</span>
              <span className="text-[9px] mt-0.5">ピン</span>
            </button>
            <button
              onClick={() => setTool("pen")}
              className={`flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg font-bold ${tool === "pen" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}
            >
              <span className="text-sm leading-none">✏️</span>
              <span className="text-[9px] mt-0.5">ペン</span>
            </button>
            <button
              onClick={() => setTool("cloud")}
              className={`flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg font-bold ${tool === "cloud" ? "bg-sky-600 text-white" : "bg-slate-800 text-slate-300"}`}
            >
              <span className="text-sm leading-none">☁️</span>
              <span className="text-[9px] mt-0.5">雲</span>
            </button>
            <button
              onClick={() => underlayInputRef.current?.click()}
              className="flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg bg-slate-800 text-slate-300 font-bold"
            >
              <span className="text-sm leading-none">🖼️</span>
              <span className="text-[9px] mt-0.5">下絵</span>
            </button>
            <button
              onClick={() => setIsMobilePinSheetOpen(true)}
              className="relative flex flex-col items-center justify-center min-w-[52px] py-1 rounded-lg bg-slate-800 text-amber-300 font-bold"
            >
              <span className="text-sm leading-none">📋</span>
              <span className="text-[9px] mt-0.5">ピン({activePage.pins.length})</span>
            </button>
            <button
              onClick={handleSaveToCloud}
              disabled={savingCloud}
              className="flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg bg-emerald-700 text-white font-bold disabled:opacity-50"
            >
              <span className="text-sm leading-none">☁️</span>
              <span className="text-[9px] mt-0.5">保存</span>
            </button>
            <button
              onClick={() => setIsDiscordModalOpen(true)}
              className="flex flex-col items-center justify-center min-w-[44px] py-1 rounded-lg bg-indigo-600 text-white font-bold"
            >
              <span className="text-sm leading-none">📤</span>
              <span className="text-[9px] mt-0.5">送信</span>
            </button>
          </nav>
        </div>


        <div className={`flex-1 min-h-0 flex flex-col ${workspace === "mamezu" ? "" : "hidden"}`}>
          <div className="bg-amber-950/80 border-b border-amber-800 px-3 py-1.5 flex items-center justify-between gap-2">
            <span className="font-bold text-amber-200">
              📐 豆図プロ連携中（作図・保存後に右のボタンで図面メモへ貼付できます）
            </span>
            <button
              onClick={importLatestMamezuToCanvas}
              className="px-3 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold cursor-pointer whitespace-nowrap"
            >
              📌 最新の豆図を図面メモへ貼付
            </button>
          </div>
          <iframe
            src="/genba-suite/mamezu_cad.html"
            className="flex-1 w-full border-0 bg-white"
            title="豆図プロ"
          />
        </div>

        <div className={`flex-1 min-h-0 flex flex-col ${workspace === "fieldnote" ? "" : "hidden"}`}>
          <div className="bg-emerald-950/80 border-b border-emerald-800 px-3 py-1.5 flex items-center justify-between">
            <span className="font-bold text-emerald-200">
              📓 測量野帳モジュール連携中（野帳側の「図面へ貼付」で図面メモへPNG返却）
            </span>
            <button onClick={sendPinsToFieldnote} className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer">
              📍 図面の最新ピンを野帳へ再転送
            </button>
          </div>
          <iframe
            ref={fieldnoteIframeRef}
            src="/genba-suite/fieldnote.html?embed=1"
            className="flex-1 w-full border-0 bg-white"
            title="測量野帳モジュール"
          />
        </div>

        <div className={`flex-1 min-h-0 flex flex-col bg-slate-800 ${workspace === "ledger" ? "" : "hidden"}`}>
          <div className="bg-slate-900 border-b border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold">
              <span className="text-slate-400">A4縦テンプレート:</span>
              {(
                [
                  ["3row", "写真3段＋横コメント"],
                  ["2x3", "2列×3段（6枚）"],
                  ["public", "公共工事（着工前/施工中/完了）"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setLedgerTpl(id)}
                  className={`px-2.5 py-1 rounded-lg cursor-pointer ${ledgerTpl === id ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-300"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/genba-suite/photo_ledger.html"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-bold"
              >
                📷 詳細版写真台帳を開く
              </a>
              <button onClick={() => window.print()} className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer">
                🖨️ A4印刷 / PDF
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-6 flex justify-center">
            <div className="w-[680px] min-h-[960px] bg-white text-slate-900 shadow-2xl p-6 space-y-4 h-fit">
              <div className="border-b-2 border-slate-900 pb-2 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-black">工事写真台帳（図面ピン自動連動）</h2>
                  <p className="text-xs text-slate-600">
                    工番：{project.koubanNo} ／ 工事名：{project.projectName}（{activePage.name}）
                  </p>
                </div>
                <span className="text-[11px] font-mono text-slate-500">{new Date().toLocaleDateString("ja-JP")}</span>
              </div>

              <div className={ledgerTpl === "2x3" ? "grid grid-cols-2 gap-3" : "space-y-3"}>
                {activePage.pins.map((pin, idx) => (
                  <div key={pin.id} className={`border border-slate-400 ${ledgerTpl === "2x3" ? "p-2 space-y-1.5" : "grid grid-cols-12"}`}>
                    <div className={ledgerTpl === "2x3" ? "" : "col-span-7 p-2 border-r border-slate-400"}>
                      {pin.photoDataUrl ? (
                        <img src={pin.photoDataUrl} alt={pin.location} className="w-full aspect-video object-cover rounded" />
                      ) : (
                        <div className="w-full aspect-video bg-slate-800 text-white rounded flex flex-col items-center justify-center">
                          <span className="text-2xl">📷</span>
                          <span className="text-[11px] font-bold mt-1">写真-{String(idx + 1).padStart(3, "0")}（ピン {pin.num}）</span>
                        </div>
                      )}
                    </div>
                    <div className={ledgerTpl === "2x3" ? "text-[11px]" : "col-span-5 p-3 text-xs flex flex-col justify-between bg-slate-50"}>
                      <div className="space-y-1">
                        <div className="font-extrabold border-b border-slate-300 pb-1">
                          {pin.num} {pin.location}（{STATUS_META[pin.status].label}）
                        </div>
                        <p className="text-slate-700 leading-relaxed">{pin.comment}</p>
                      </div>
                      <div className="text-[10px] text-slate-500 pt-1">
                        撮影日：{pin.createdAt} ／ 分類：{pin.category}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>


      {/* スタンプ・ふせん・表エディタ モーダル群 */}
      <StampModal
        isOpen={isStampModalOpen}
        onClose={() => setIsStampModalOpen(false)}
        canvas={canvasInstance}
      />

      <SmartStampModal
        isOpen={isSmartStampModalOpen}
        onClose={() => setIsSmartStampModalOpen(false)}
        onApplyStamp={(config: SmartStampConfig) => {
          const c = fabricRef.current;
          if (!c) return;
          const group = createSmartStampGroup(config, (c.width || 900) / 2, (c.height || 620) / 2);
          c.add(group);
          c.setActiveObject(group);
          c.requestRenderAll();
          showToast("💮 日付・承認スタンプを配置しました");
        }}
      />

      <StickyNoteModal
        isOpen={isStickyModalOpen}
        onClose={() => setIsStickyModalOpen(false)}
        canvas={canvasInstance}
      />

      <TableEditorPanel
        isOpen={isTableModalOpen}
        onClose={() => setIsTableModalOpen(false)}
        tableData={tableData}
        onUpdateTableData={setTableData}
        onInsertToCanvas={(data: CadTableData) => {
          const c = fabricRef.current;
          if (!c) return;
          renderTableToCanvas(c, data);
          setIsTableModalOpen(false);
          showToast("📊 図面表をキャンバスへ配置しました");
        }}
        canvas={canvasInstance}
        scaleDenominator={activePage.scaleDenominator}
      />


      {isDiscordModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="bg-indigo-700 px-4 py-3 flex items-center justify-between font-bold text-white">
              <span>📤 Discord 複数チャンネル一括送信</span>
              <button onClick={() => setIsDiscordModalOpen(false)} className="cursor-pointer">✕</button>
            </div>
            <div className="p-4 space-y-3">
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {discordChannels.length === 0 && (
                  <p className="text-slate-400 text-center py-3">下のフォームからWebhookを登録してください</p>
                )}
                {discordChannels.map((ch) => (
                  <div key={ch.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800">
                    <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={ch.enabled}
                        onChange={(e) =>
                          saveDiscordChannels(
                            discordChannels.map((c) => (c.id === ch.id ? { ...c, enabled: e.target.checked } : c))
                          )
                        }
                        className="accent-indigo-500"
                      />
                      <span className="font-bold truncate">{ch.name}</span>
                    </label>
                    <button
                      onClick={() => saveDiscordChannels(discordChannels.filter((c) => c.id !== ch.id))}
                      className="text-rose-400 hover:text-rose-300 px-1 cursor-pointer"
                    >
                      削除
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <input
                  value={newChName}
                  onChange={(e) => setNewChName(e.target.value)}
                  placeholder="チャンネル名（例: 個人メモ / 現場共有）"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
                <div className="flex gap-1.5">
                  <input
                    type="password"
                    value={newChUrl}
                    onChange={(e) => setNewChUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                  />
                  <button
                    onClick={() => {
                      if (!newChName.trim() || !newChUrl.trim()) return;
                      saveDiscordChannels([
                        ...discordChannels,
                        { id: `ch_${Date.now()}`, name: newChName.trim(), webhookUrl: newChUrl.trim(), enabled: true },
                      ]);
                      setNewChName("");
                      setNewChUrl("");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 font-bold text-white cursor-pointer"
                  >
                    ＋追加
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button onClick={() => setIsDiscordModalOpen(false)} className="px-3 py-1.5 rounded-lg bg-slate-800 font-bold cursor-pointer">
                  閉じる
                </button>
                <button
                  onClick={handleSendDiscord}
                  disabled={sendingDiscord}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold disabled:opacity-50 cursor-pointer"
                >
                  {sendingDiscord ? "送信中..." : "図面PNG＋ピン一覧を一括送信"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {isCloudModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="bg-sky-700 px-4 py-3 flex items-center justify-between font-bold text-white">
              <span>☁️ クラウドDB読込 ＆ 登録現場の連携</span>
              <button onClick={() => setIsCloudModalOpen(false)} className="cursor-pointer">✕</button>
            </div>
            <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
              <div>
                <div className="font-bold text-sky-300 mb-1.5">保存済みの図面メモ（PostgreSQL）</div>
                {loadingCloud ? (
                  <p className="text-slate-400 py-2">読み込み中...</p>
                ) : cloudProjects.length === 0 ? (
                  <p className="text-slate-500 py-2">まだDB保存された図面メモがありません。「☁️ DB保存」で保存できます。</p>
                ) : (
                  <div className="space-y-1.5">
                    {cloudProjects.map((cp) => (
                      <button
                        key={cp.id}
                        onClick={() => handleLoadFromCloud(cp.koubanNo)}
                        className="w-full text-left p-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div>
                          <div className="font-bold text-white">{cp.projectName}</div>
                          <div className="text-[11px] text-amber-300 font-mono">工番: {cp.koubanNo}</div>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {new Date(cp.updatedAt).toLocaleString("ja-JP")}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {registeredSites.length > 0 && (
                <div className="pt-3 border-t border-slate-800">
                  <div className="font-bold text-emerald-300 mb-1.5">登録済みの現場から工番・現場名をセット</div>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {registeredSites.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => {
                          setProject((prev) => ({
                            ...prev,
                            koubanNo: st.id.slice(0, 12),
                            projectName: st.siteName,
                          }));
                          setIsCloudModalOpen(false);
                          showToast(`現場「${st.siteName}」をセットしました（「☁️ DB保存」で保存できます）`);
                        }}
                        className="w-full text-left p-2 rounded-lg bg-slate-950 hover:bg-emerald-950/60 border border-slate-800 flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-bold text-slate-200">{st.siteName}</span>
                        <span className="text-[10px] text-slate-400">{st.customerName || ""}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}


      {/* スマホ専用：管理ピン編集ボトムシート */}
      {isMobilePinSheetOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/60 flex flex-col justify-end"
          onClick={() => setIsMobilePinSheetOpen(false)}
        >
          <div
            className="bg-slate-900 border-t border-slate-700 rounded-t-2xl max-h-[78vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pt-2 pb-1 flex justify-center">
              <div className="w-10 h-1 rounded-full bg-slate-600" />
            </div>
            <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between gap-2">
              <span className="font-bold text-slate-100">📍 管理ピン編集 ({activePage.pins.length}件)</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setIsMobilePinSheetOpen(false);
                    setTool("pin");
                    showToast("図面上をタップしてピンを配置してください");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold"
                >
                  ＋ ピン配置
                </button>
                <button
                  onClick={() => setIsMobilePinSheetOpen(false)}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* ピン切替チップ */}
            <div className="px-3 py-2 border-b border-slate-800 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {activePage.pins.map((pin) => {
                const isSel = pin.id === selectedPin?.id;
                return (
                  <button
                    key={pin.id}
                    onClick={() => setSelectedPinId(pin.id)}
                    className={`px-2.5 py-1 rounded-full font-bold whitespace-nowrap border ${
                      isSel
                        ? "bg-sky-600 border-sky-400 text-white"
                        : "bg-slate-800 border-slate-700 text-slate-300"
                    }`}
                  >
                    {pin.icon} {pin.num} {pin.location.slice(0, 8)}
                  </button>
                );
              })}
            </div>

            {/* 選択中ピンの高速編集フォーム */}
            <div className="p-4 overflow-y-auto space-y-3">
              {selectedPin ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-black text-sm text-white">
                      {selectedPin.icon} {selectedPin.num}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cyclePinStatus(selectedPin)}
                        className={`px-3 py-1 rounded-full border text-xs font-bold ${STATUS_META[selectedPin.status].badge}`}
                      >
                        状態: {STATUS_META[selectedPin.status].label}
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePin(selectedPin.id)}
                        className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-xs font-bold"
                      >
                        🗑️ 削除
                      </button>
                    </div>
                  </div>
                  <input
                    value={selectedPin.location}
                    onChange={(e) => updatePin(selectedPin.id, { location: e.target.value })}
                    placeholder="箇所名（例: 1F EVホール）"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-bold"
                  />
                  <textarea
                    rows={3}
                    value={selectedPin.comment}
                    onChange={(e) => updatePin(selectedPin.id, { comment: e.target.value })}
                    placeholder="指摘・指示内容を入力..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 resize-none"
                  />
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      onClick={() => pinPhotoInputRef.current?.click()}
                      className="flex-1 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-600 text-white font-bold text-sm"
                    >
                      📷 現場写真を撮影 / 添付
                    </button>
                    <button
                      onClick={() => {
                        setIsMobilePinSheetOpen(false);
                        setIsDiscordModalOpen(true);
                      }}
                      className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-sm"
                    >
                      📤 送信
                    </button>
                  </div>
                  {selectedPin.photoDataUrl && (
                    <img
                      src={selectedPin.photoDataUrl}
                      alt={selectedPin.location}
                      className="w-full h-36 object-cover rounded-xl border border-slate-700"
                    />
                  )}
                </>
              ) : (
                <p className="text-center text-slate-400 py-4">「＋ ピン配置」から図面上にピンを追加してください</p>
              )}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 bg-slate-900 border border-sky-500 text-white px-4 py-2 rounded-full shadow-2xl font-bold z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
