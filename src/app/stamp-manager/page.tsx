// @ts-nocheck
"use client";

import React, { useEffect, useState } from "react";

export default function StampManagerPage() {
  const [status, setStatus] = useState<any>(null);
  const [tab, setTab] = useState<"packs" | "json" | "files" | "preview">("packs");
  const [packId, setPackId] = useState("");
  const [packName, setPackName] = useState("");
  const [stripText, setStripText] = useState(false);
  const [jsonInput, setJsonInput] = useState("");
  const [catCode, setCatCode] = useState("CUSTOM");
  const [catLabel, setCatLabel] = useState("追加カスタムスタンプ");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [previewCat, setPreviewCat] = useState("all");
  const [previewKw, setPreviewKw] = useState("");
  const [previewColor, setPreviewColor] = useState("#111111");
  const [engineSnap, setEngineSnap] = useState<any>(null);

  async function refreshStatus() {
    const res = await fetch("/api/stamp-packs", { cache: "no-store" });
    const data = await res.json();
    setStatus(data);
    await reloadPreviewEngine();
  }

  async function reloadPreviewEngine() {
    if (typeof window === "undefined") return;
    const loadScript = (src: string) =>
      new Promise<void>((resolve) => {
        const s = document.createElement("script");
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => resolve();
        document.head.appendChild(s);
      });
    if (!(window as any).MamezuStampsV3) {
      await loadScript("/genba-suite/mamezu_stamps_v3_2130.js?t=" + Date.now());
    }
    await loadScript("/api/stamp-packs/bundle?t=" + Date.now());
    const v3 = (window as any).MamezuStampsV3;
    if (v3) {
      setEngineSnap({
        categories: [...v3.CATEGORIES],
        catalog: [...v3.CATALOG],
        draw: v3.draw.bind(v3),
      });
    }
  }

  useEffect(() => {
    refreshStatus();
  }, []);

  // チャンク分割アップロード（Nginxの1MB制限があっても数千点を確実に一括登録）
  async function uploadItemsInChunks(targetId: string, targetName: string, categories: any[], items: any[], strip: boolean) {
    const CHUNK = 80;
    const totalChunks = Math.max(1, Math.ceil(items.length / CHUNK));
    for (let i = 0; i < totalChunks; i++) {
      const slice = items.slice(i * CHUNK, (i + 1) * CHUNK);
      const isFirst = i === 0;
      const isLast = i === totalChunks - 1;
      setMsg(`⏳ スタンプをコンパイル・転送中... (${Math.min(items.length, (i + 1) * CHUNK)} / ${items.length} 点)`);
      const res = await fetch("/api/stamp-packs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "upsert_pack_chunk",
          packId: targetId,
          packName: targetName,
          categories: isFirst ? categories : [],
          items: slice,
          stripText: strip,
          reset: isFirst,
          finalize: isLast,
        }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "アップロードエラー");
      if (isLast) setStatus(out);
    }
    await reloadPreviewEngine();
  }

  async function handleJsonImport() {
    if (!jsonInput.trim()) {
      alert("スタンプのJSONデータを貼り付けてください");
      return;
    }
    setBusy(true);
    try {
      const parsed = JSON.parse(jsonInput);
      const isArr = Array.isArray(parsed);
      const pid = (packId.trim() || (!isArr && parsed.packId) || `pack_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_");
      const pname = packName.trim() || (!isArr && parsed.packName) || pid;
      const cats = !isArr && Array.isArray(parsed.categories) ? parsed.categories : [];
      const items = isArr ? parsed : parsed.items || [];
      if (!items.length) throw new Error("items が空です");

      await uploadItemsInChunks(pid, pname, cats, items, stripText);
      setMsg(`✅ 「${pname}」（${items.length}点）を追加し、全6アプリへ同時適用しました！`);
      setJsonInput("");
      setTab("packs");
    } catch (e: any) {
      alert("JSON解析または投入エラー: " + e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSvgFilesUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const items: any[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (f.name.toLowerCase().endsWith(".json")) {
          const txt = await f.text();
          const parsed = JSON.parse(txt);
          const pid = packId.trim() || parsed.packId || f.name.replace(/\.json$/i, "");
          const pname = packName.trim() || parsed.packName || pid;
          const arr = Array.isArray(parsed) ? parsed : parsed.items || [];
          await uploadItemsInChunks(pid, pname, parsed.categories || [], arr, stripText);
          setMsg(`✅ JSONパック「${pname}」（${arr.length}点）を全6アプリへ同時適用しました！`);
          setTab("packs");
          setBusy(false);
          return;
        }
        if (f.name.toLowerCase().endsWith(".svg")) {
          const svg = await f.text();
          const base = f.name.replace(/\.svg$/i, "");
          items.push({
            id: `${catCode}_${base}`.replace(/[^a-zA-Z0-9_-]/g, "_"),
            cat: catCode.trim() || "CUSTOM",
            catName: catLabel.trim() || "追加スタンプ",
            name: base,
            svg,
          });
        }
      }
      if (!items.length) {
        alert(".svg または .json ファイルを選択してください（大容量 .zip は VS Code で stamp-packs/inbox/ に置いて「フォルダ再スキャン」を押してください）");
        return;
      }
      const pid = (packId.trim() || `svg_pack_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, "_");
      const pname = packName.trim() || `${catLabel} (${items.length}点)`;
      await uploadItemsInChunks(pid, pname, [{ id: catCode, name: catLabel, icon: "✨" }], items, stripText);
      setMsg(`✅ SVG ${items.length}点をパック「${pname}」として全6アプリへ同時適用しました！`);
      setTab("packs");
    } catch (e: any) {
      alert("ファイル投入エラー: " + e.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(pid: string, enabled: boolean) {
    setBusy(true);
    const res = await fetch("/api/stamp-packs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_pack", packId: pid, enabled }),
    });
    setStatus(await res.json());
    await reloadPreviewEngine();
    setBusy(false);
  }

  async function handleDelete(pid: string) {
    if (!confirm(`パック「${pid}」を削除して全アプリから外しますか？（ベース2,130点は消えません）`)) return;
    setBusy(true);
    const res = await fetch("/api/stamp-packs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete_pack", packId: pid }),
    });
    setStatus(await res.json());
    await reloadPreviewEngine();
    setBusy(false);
  }

  const filteredPreview = (engineSnap?.catalog || [])
    .filter((it: any) => {
      if (previewCat !== "all" && String(it.cat) !== previewCat) return false;
      if (previewKw.trim()) {
        const q = previewKw.trim().toLowerCase();
        if (!`${it.name} ${it.id} ${it.catName} ${it.kw || ""}`.toLowerCase().includes(q)) return false;
      }
      return true;
    })
    .slice(0, 160);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* ヘッダー */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
          <div>
            <span className="bg-emerald-400 text-slate-950 font-black px-2.5 py-0.5 rounded text-xs">STAMP PACK SYNC</span>
            <h1 className="text-lg sm:text-xl font-extrabold mt-1">
              🏗️ 全6アプリ同時適用 スタンプパック追加・管理コンソール
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              ここに追加したスタンプデータは、ヒヤリハット全4系統・単体版豆図Pro・図面メモ内「豆図プロ」すべてに即座に同時適用されます
            </p>
          </div>
          <div className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs">
            <div>
              <div className="text-slate-400">現在有効な総スタンプ数</div>
              <div className="text-xl font-black text-emerald-400">
                {status ? status.totalCount?.toLocaleString() : "---"} <span className="text-xs font-bold text-slate-300">点</span>
              </div>
            </div>
            <button
              onClick={async () => {
                setBusy(true);
                await refreshStatus();
                setMsg("✅ stamp-packs/inbox を再スキャンし全6アプリを最新同期しました");
                setBusy(false);
              }}
              disabled={busy}
              className="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-extrabold px-3.5 py-2 rounded-xl cursor-pointer"
            >
              🔄 フォルダ再スキャン＆同時適用
            </button>
          </div>
        </div>

        {msg && (
          <div className="bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 px-4 py-2.5 rounded-xl text-xs font-bold">
            {msg}
          </div>
        )}

        {/* タブ */}
        <div className="flex flex-wrap gap-2 text-xs font-extrabold">
          {[
            ["packs", `📦 導入済みパック管理 (${status?.packs?.length || 0})`],
            ["json", "📋 スタンプデータ(JSON)貼り付け追加"],
            ["files", "📁 SVG / JSONファイルドロップ追加"],
            ["preview", "👁️ 全スタンプ描画テスト＆確認"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k as any)}
              className={`px-4 py-2.5 rounded-xl cursor-pointer transition ${
                tab === k ? "bg-emerald-500 text-slate-950 shadow" : "bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* タブ1: パック一覧 */}
        {tab === "packs" && (
          <div className="space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-bold mr-2">基本ベース（保護済）</span>
                  <strong className="text-sm">スタンプ v3 基本パッケージ（25分類・2,130点）</strong>
                </div>
                <span className="text-emerald-400 font-extrabold">常時有効 ✅</span>
              </div>

              {(!status?.packs || status.packs.length === 0) ? (
                <div className="py-10 text-center text-slate-400 space-y-2">
                  <div className="text-sm font-bold text-slate-300">まだ追加スタンプパックは登録されていません</div>
                  <div>上の「📋 スタンプデータ(JSON)貼り付け追加」「📁 ファイルドロップ追加」または VPS の <code className="bg-slate-950 px-1.5 py-0.5 rounded text-amber-300">~/ky-nippo-app/stamp-packs/inbox/</code> にZIP/JSONを置いて追加できます。</div>
                </div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {status.packs.map((p: any) => (
                    <div key={p.packId} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${p.enabled ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-400"}`}>
                            {p.enabled ? "有効・全アプリ反映中" : "一時OFF"}
                          </span>
                          <strong className="text-sm text-white">{p.packName}</strong>
                          <span className="font-mono text-slate-500">({p.packId})</span>
                        </div>
                        <div className="text-slate-400 mt-1">
                          収録: <strong className="text-amber-300">+{p.itemCount} 点</strong>（{p.categoryCount} 分類） ／ 更新: {String(p.updatedAt || "").slice(0, 19).replace("T", " ")}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggle(p.packId, !p.enabled)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-bold cursor-pointer"
                        >
                          {p.enabled ? "⏸️ 一時OFFにする" : "▶️ 有効にする"}
                        </button>
                        <a
                          href={`/api/stamp-packs?download=${encodeURIComponent(p.packId)}`}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold"
                        >
                          💾 JSON保存
                        </a>
                        <button
                          onClick={() => handleDelete(p.packId)}
                          className="px-3 py-1.5 rounded-lg bg-rose-950 hover:bg-rose-700 text-rose-200 font-bold cursor-pointer"
                        >
                          🗑️ 削除
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 同時適用先リンク集 */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 text-xs">
              <div className="font-extrabold text-slate-300 mb-2.5">🔗 同時適用されている全6アプリの動作確認リンク</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {[
                  ["/zumen-memo", "📐 図面メモ ＆ ネイティブ豆図プロ"],
                  ["/genba-suite/mamezu_cad.html", "🛠️ 単体版 豆図スタジオ Pro"],
                  ["/hiyari-app/index.html", "🏢 ヒヤリハット（メイン社内DB版）"],
                  ["/hiyari-lite/index.html", "📄 ヒヤリハット（シンプル版）"],
                  ["/hiyari-ai/index.html", "✨ ヒヤリハット（Gemini AI搭載版）"],
                  ["/hiyari-check/index.html", "📊 ヒヤリハット（一覧確認・Excel出力版）"],
                ].map(([href, title]) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="bg-slate-950 hover:bg-slate-800 border border-slate-800 rounded-xl px-3 py-2.5 font-bold text-sky-300 flex items-center justify-between"
                  >
                    <span>{title}</span>
                    <span>↗</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* タブ2: JSONデータ貼り付け投入 */}
        {tab === "json" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">パックID（半角英数・空欄なら自動採番／同じIDなら上書き更新）</label>
                <input
                  value={packId}
                  onChange={(e) => setPackId(e.target.value)}
                  placeholder="例: v4_part2_jis_map"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">パック表示名</label>
                <input
                  value={packName}
                  onChange={(e) => setPackName(e.target.value)}
                  placeholder="例: v4第2部 JIS・矢印・地図・建物管理・私生活"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
              <input type="checkbox" checked={stripText} onChange={(e) => setStripText(e.target.checked)} className="accent-emerald-500" />
              <span>SVG内の &lt;text&gt; 文字タグもすべて除去して純粋線画のみにする</span>
            </label>
            <div>
              <label className="block font-bold text-slate-300 mb-1">スタンプデータ JSON（パック形式または配列形式）</label>
              <textarea
                rows={11}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                placeholder={`[\n  {\n    "id": "jis_exit_001",\n    "cat": "19",\n    "catName": "JIS規格・図記号",\n    "icon": "📐",\n    "name": "非常口ピクト",\n    "svg": "<svg viewBox='0 0 100 100'><rect x='12' y='14' width='76' height='72' rx='4' fill='none' stroke='#111111' stroke-width='4'/></svg>"\n  }\n]`}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 font-mono text-[11px] text-emerald-300"
              />
            </div>
            <button
              onClick={handleJsonImport}
              disabled={busy}
              className="bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-black px-5 py-2.5 rounded-xl shadow cursor-pointer"
            >
              🚀 このスタンプデータを追加して全6アプリへ同時適用する
            </button>
          </div>
        )}

        {/* タブ3: ファイルドロップ投入 */}
        {tab === "files" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-300 mb-1">追加先カテゴリコード（SVG単体投入時）</label>
                <input value={catCode} onChange={(e) => setCatCode(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white" />
              </div>
              <div>
                <label className="block font-bold text-slate-300 mb-1">カテゴリ表示名（既存の01〜15や新分類19等も指定可）</label>
                <input value={catLabel} onChange={(e) => setCatLabel(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white" />
              </div>
            </div>

            <label className="block border-2 border-dashed border-emerald-500/50 hover:border-emerald-400 bg-slate-950/60 rounded-2xl p-10 text-center cursor-pointer">
              <div className="text-base font-extrabold text-emerald-300 mb-1">📂 クリックまたはドラッグ＆ドロップで .svg（複数可） / .json パックを選択</div>
              <div className="text-slate-400">選んだ瞬間にベクター変換され、全6アプリへ同時適用されます</div>
              <input
                type="file"
                multiple
                accept=".svg,.json"
                onChange={(e) => handleSvgFilesUpload(e.target.files)}
                className="hidden"
              />
            </label>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-slate-300 space-y-1">
              <div className="font-extrabold text-amber-300">💡 数十MBの大容量 .zip パッケージを丸ごと追加する場合：</div>
              <div>1. VS Code左側のエクスプローラーで <code className="text-emerald-300">stamp-packs/inbox/</code> フォルダへ <code className="text-emerald-300">〇〇.zip</code> をドラッグ＆ドロップ</div>
              <div>2. この画面右上の <strong>「🔄 フォルダ再スキャン＆同時適用」</strong> ボタンを押す（またはターミナルで <code className="text-emerald-300">npm run stamps:sync</code>）だけで完了！</div>
            </div>
          </div>
        )}

        {/* タブ4: 全スタンプ描画プレビュー */}
        {tab === "preview" && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={previewCat}
                onChange={(e) => setPreviewCat(e.target.value)}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 font-bold text-white"
              >
                <option value="all">すべての分類 ({engineSnap?.catalog?.length || 0}点)</option>
                {(engineSnap?.categories || []).map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.id}. {c.name} ({c.count})
                  </option>
                ))}
              </select>
              <input
                value={previewKw}
                onChange={(e) => setPreviewKw(e.target.value)}
                placeholder="スタンプ名・IDで検索..."
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white w-56"
              />
              <div className="flex items-center gap-1.5 ml-auto">
                <span className="text-slate-400">描画色テスト:</span>
                {["#111111", "#dc2626", "#2563eb", "#059669"].map((col) => (
                  <button
                    key={col}
                    onClick={() => setPreviewColor(col)}
                    className={`w-5 h-5 rounded-full border-2 cursor-pointer ${previewColor === col ? "border-white scale-110" : "border-slate-700"}`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-8 gap-2 max-h-[62vh] overflow-y-auto p-1">
              {filteredPreview.map((it: any) => (
                <CanvasStampThumb key={it.id} item={it} color={previewColor} draw={engineSnap?.draw} />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CanvasStampThumb({ item, color, draw }: { item: any; color: string; draw: any }) {
  const ref = React.useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !draw) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, cv.width, cv.height);
    draw(ctx, item.id, 6, 6, cv.width - 12, cv.height - 12, color, 2.6);
  }, [item, color, draw]);

  return (
    <div className="bg-slate-950 border border-slate-800 rounded-xl p-1.5 flex flex-col items-center text-center gap-1">
      <canvas ref={ref} width={item.w > item.h ? 112 : 76} height={76} className="rounded bg-white max-w-full h-14 object-contain" />
      <div className="text-[10px] font-bold text-slate-200 line-clamp-2 leading-tight">{item.rawName || item.name}</div>
      <div className="text-[9px] font-mono text-slate-500 truncate w-full">{item.id}</div>
    </div>
  );
}
