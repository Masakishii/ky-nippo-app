(function () {
  "use strict";

  let studioIframe = null;

  function ensureHiddenStudioFrame() {
    return new Promise((resolve, reject) => {
      if (studioIframe && studioIframe.contentWindow && studioIframe.contentWindow.__getStudioCatalogMeta) {
        resolve(studioIframe.contentWindow);
        return;
      }
      const ifr = document.createElement("iframe");
      ifr.style.cssText = "position:fixed;left:-9999px;top:0;width:1024px;height:700px;opacity:0;pointer-events:none;";
      ifr.src = "mamezu_studio.html?nocache=" + Date.now();
      ifr.onload = () => {
        setTimeout(() => {
          if (ifr.contentWindow && ifr.contentWindow.__getStudioCatalogMeta) {
            studioIframe = ifr;
            resolve(ifr.contentWindow);
          } else {
            reject(new Error("豆図スタジオProの描画エンジン初期化に失敗しました"));
          }
        }, 350);
      };
      ifr.onerror = () => reject(new Error("mamezu_studio.html の読み込みに失敗しました"));
      document.body.appendChild(ifr);
    });
  }

  function initStampExcelUi() {
    const headerInner = document.querySelector("header .max-w-6xl");
    if (!headerInner || document.getElementById("hiyariCheckBar")) return;

    const bar = document.createElement("div");
    bar.id = "hiyariCheckBar";
    bar.className =
      "no-print flex flex-wrap items-center justify-between gap-2 bg-emerald-950/90 border border-emerald-400/50 rounded-xl px-3 py-1.5 text-xs mt-1.5 shadow";
    bar.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="bg-emerald-400 text-slate-950 font-extrabold px-2 py-0.5 rounded text-[10px]">🔍 確認用ヒヤリハット</span>
        <span class="text-emerald-100 text-[11px]">シンプル版ベース ＋ 豆図スタンプ・略図プリセット一覧（画像＋項目名）Excel出力機能</span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" id="btnOpenStampExcelModal" class="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3.5 py-1 rounded-lg shadow cursor-pointer flex items-center gap-1.5">
          <span>📊</span><span>豆図スタンプ一覧を画面確認 ／ Excel出力</span>
        </button>
      </div>
    `;
    headerInner.appendChild(bar);

    const modal = document.createElement("div");
    modal.id = "stampExcelModal";
    modal.className =
      "no-print hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4";
    modal.innerHTML = `
      <div class="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 text-xs">
        <div class="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div>
            <div class="font-extrabold text-sm">📊 豆図スタンプ・略図プリセット一覧（画像付きExcel出力）</div>
            <div class="text-[11px] text-slate-400 mt-0.5">簡易スタンプ20種・豆図Proスタンプ・工種別略図160種を画像＋項目名つきで一覧確認＆Excel（.xlsx）保存できます</div>
          </div>
          <button type="button" id="btnCloseStampExcelModal" class="text-slate-300 hover:text-white text-2xl leading-none cursor-pointer">&times;</button>
        </div>

        <div class="p-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div class="flex flex-wrap items-center gap-3">
            <label class="flex items-center gap-1.5 font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" id="chkIncludeVariants" class="w-4 h-4 accent-emerald-600">
              <span>Proスタンプの番号違いバリエーション（計916種）もすべて含める</span>
            </label>
            <span class="text-[11px] text-slate-500">※OFF時は重複なしのユニーク基本図形（20種＋176種＋略図160種＝計356種）を出力</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="btnPreviewStampTable" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer">
              👁️ 画面に一覧プレビュー表示
            </button>
            <button type="button" id="btnDownloadStampExcel" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold shadow cursor-pointer flex items-center gap-1.5">
              <span>📥</span><span>画像付きExcel（.xlsx）をダウンロード</span>
            </button>
          </div>
        </div>

        <div id="stampExportProgressBox" class="hidden px-4 py-2.5 bg-emerald-50 border-b border-emerald-200">
          <div class="flex items-center justify-between text-xs font-bold text-emerald-900 mb-1">
            <span id="stampExportProgressText">スタンプ画像を描画しています...</span>
            <span id="stampExportProgressPct">0%</span>
          </div>
          <div class="w-full h-2 bg-emerald-200 rounded-full overflow-hidden">
            <div id="stampExportProgressBar" class="h-full bg-emerald-600 transition-all duration-150" style="width:0%"></div>
          </div>
        </div>

        <div id="stampPreviewContainer" class="flex-1 overflow-y-auto p-4 bg-slate-100">
          <div class="text-center py-12 text-slate-500">
            上の <strong>「📥 画像付きExcel（.xlsx）をダウンロード」</strong> を押すと、すぐにExcelファイルが作成されます。<br>
            ブラウザ上で画像と名前を見比べたい場合は <strong>「👁️ 画面に一覧プレビュー表示」</strong> を押してください。
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("btnOpenStampExcelModal").addEventListener("click", () => {
      modal.classList.remove("hidden");
    });
    document.getElementById("btnCloseStampExcelModal").addEventListener("click", () => {
      modal.classList.add("hidden");
    });

    document.getElementById("btnPreviewStampTable").addEventListener("click", () => runCollectAndAction("preview"));
    document.getElementById("btnDownloadStampExcel").addEventListener("click", () => runCollectAndAction("excel"));
  }

  function setProgress(visible, text, pct) {
    const box = document.getElementById("stampExportProgressBox");
    if (!box) return;
    if (!visible) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    document.getElementById("stampExportProgressText").textContent = text;
    document.getElementById("stampExportProgressPct").textContent = `${Math.round(pct)}%`;
    document.getElementById("stampExportProgressBar").style.width = `${Math.min(100, Math.max(0, pct))}%`;
  }

  async function collectAllRenderedStamps(includeVariants) {
    setProgress(true, "描画エンジンを準備しています...", 2);
    const mini20 = typeof window.__exportMini20Stamps === "function" ? window.__exportMini20Stamps() : [];
    const studioWin = await ensureHiddenStudioFrame();
    const meta = studioWin.__getStudioCatalogMeta(includeVariants);

    const total = mini20.length + meta.stamps.length + meta.presets.length;
    let done = mini20.length;

    const proStamps = [];
    for (let i = 0; i < meta.stamps.length; i++) {
      const item = meta.stamps[i];
      const pngDataUrl = studioWin.__renderStudioStampPng(item);
      proStamps.push({
        id: item.id,
        category: item.category,
        name: item.name,
        desc: `標準サイズ ${item.w}×${item.h}`,
        pngDataUrl,
      });
      done++;
      if (i % 25 === 0) {
        setProgress(true, `Proスタンプ画像を描画中... (${i + 1} / ${meta.stamps.length})`, (done / total) * 90);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    const presets160 = [];
    for (let i = 0; i < meta.presets.length; i++) {
      const p = meta.presets[i];
      const pngDataUrl = studioWin.__renderStudioPresetPng(p.id);
      presets160.push({
        id: p.id,
        category: p.category,
        name: p.name,
        desc: p.desc || "",
        pngDataUrl,
      });
      done++;
      if (i % 15 === 0) {
        setProgress(true, `工種別略図プリセットを描画中... (${i + 1} / ${meta.presets.length})`, (done / total) * 92);
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    return { mini20, proStamps, presets160 };
  }

  function renderHtmlPreview(data) {
    const container = document.getElementById("stampPreviewContainer");
    const sections = [
      { title: `1. 簡易豆図スタンプ（${data.mini20.length}種）`, items: data.mini20 },
      { title: `2. 豆図スタジオ Pro スタンプ（${data.proStamps.length}種）`, items: data.proStamps },
      { title: `3. 工種別 厳選略図プリセット（${data.presets160.length}種）`, items: data.presets160 },
    ];

    container.innerHTML = sections
      .map(
        (sec) => `
        <div class="mb-6 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div class="bg-slate-800 text-white font-extrabold px-4 py-2.5 text-xs">${sec.title}</div>
          <table class="w-full border-collapse text-xs">
            <thead>
              <tr class="bg-slate-100 border-b border-slate-200 text-slate-700">
                <th class="py-2 px-3 text-left w-14">No.</th>
                <th class="py-2 px-3 text-left w-44">分類</th>
                <th class="py-2 px-3 text-center w-36">画像</th>
                <th class="py-2 px-3 text-left">項目名（スタンプ名）</th>
                <th class="py-2 px-3 text-left w-36">ID / キー</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200">
              ${sec.items
                .map(
                  (it, idx) => `
                <tr class="hover:bg-slate-50">
                  <td class="py-2 px-3 font-mono text-slate-500">${idx + 1}</td>
                  <td class="py-2 px-3 font-bold text-slate-700">${it.category}</td>
                  <td class="py-1.5 px-3 text-center">
                    <img src="${it.pngDataUrl}" alt="${it.name}" class="h-16 w-auto mx-auto border border-slate-200 rounded bg-white p-0.5" />
                  </td>
                  <td class="py-2 px-3">
                    <div class="font-extrabold text-slate-900">${it.name}</div>
                    ${it.desc ? `<div class="text-[11px] text-slate-500 mt-0.5">${it.desc}</div>` : ""}
                  </td>
                  <td class="py-2 px-3 font-mono text-[11px] text-slate-500">${it.id}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`
      )
      .join("");
  }

  async function buildAndDownloadExcel(data) {
    if (typeof window.ExcelJS === "undefined") {
      alert("ExcelJSライブラリの読み込みに失敗しました。インターネット接続を確認してください。");
      return;
    }
    setProgress(true, "Excelブック（画像埋め込み .xlsx）を生成しています...", 95);
    await new Promise((r) => setTimeout(r, 20));

    const wb = new window.ExcelJS.Workbook();
    wb.creator = "確認用ヒヤリハット スタンプ一覧出力ツール";
    wb.created = new Date();

    function addCatalogSheet(sheetName, items, isWidePreset) {
      const ws = wb.addWorksheet(sheetName, {
        views: [{ state: "frozen", ySplit: 1 }],
      });

      ws.columns = [
        { header: "No.", key: "no", width: 7 },
        { header: "分類・カテゴリ", key: "category", width: 26 },
        { header: "スタンプ画像", key: "image", width: isWidePreset ? 28 : 21 },
        { header: "項目名（スタンプ名）", key: "name", width: 38 },
        { header: "ID / キー", key: "id", width: 20 },
        { header: "仕様・補足", key: "desc", width: 34 },
        { header: "確認・修正メモ", key: "memo", width: 28 },
      ];

      const headerRow = ws.getRow(1);
      headerRow.height = 26;
      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
        cell.alignment = { vertical: "middle", horizontal: "center" };
        cell.border = {
          top: { style: "thin", color: { argb: "FF334155" } },
          left: { style: "thin", color: { argb: "FF334155" } },
          bottom: { style: "medium", color: { argb: "FF0F172A" } },
          right: { style: "thin", color: { argb: "FF334155" } },
        };
      });

      const rowHeightPt = isWidePreset ? 92 : 72;
      const imgW = isWidePreset ? 176 : 116;
      const imgH = isWidePreset ? 104 : 84;

      items.forEach((item, idx) => {
        const rowNumber = idx + 2;
        const row = ws.addRow({
          no: idx + 1,
          category: item.category,
          image: "",
          name: item.name,
          id: item.id,
          desc: item.desc || "",
          memo: "",
        });
        row.height = rowHeightPt;

        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          cell.alignment = {
            vertical: "middle",
            horizontal: colNumber === 1 ? "center" : "left",
            wrapText: true,
          };
          cell.font = {
            size: 10,
            bold: colNumber === 4,
            color: { argb: colNumber === 5 ? "FF475569" : "FF0F172A" },
          };
          cell.border = {
            top: { style: "thin", color: { argb: "FFCBD5E1" } },
            left: { style: "thin", color: { argb: "FFCBD5E1" } },
            bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
            right: { style: "thin", color: { argb: "FFCBD5E1" } },
          };
        });

        const pureBase64 = String(item.pngDataUrl || "").replace(/^data:image\/\w+;base64,/, "");
        if (pureBase64) {
          const imgId = wb.addImage({ base64: pureBase64, extension: "png" });
          ws.addImage(imgId, {
            tl: { col: 2.08, row: rowNumber - 1 + 0.07 },
            ext: { width: imgW, height: imgH },
            editAs: "oneCell",
          });
        }
      });

      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(2, items.length + 1), column: 7 },
      };
    }

    addCatalogSheet("1_簡易スタンプ20種", data.mini20, false);
    addCatalogSheet("2_Proスタンプ一覧", data.proStamps, false);
    addCatalogSheet("3_略図プリセット160種", data.presets160, true);

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `豆図スタンプ_画像項目一覧_${dateStr}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  async function runCollectAndAction(mode) {
    const btnPrev = document.getElementById("btnPreviewStampTable");
    const btnDl = document.getElementById("btnDownloadStampExcel");
    const includeVariants = Boolean(document.getElementById("chkIncludeVariants")?.checked);
    btnPrev.disabled = true;
    btnDl.disabled = true;
    try {
      const data = await collectAllRenderedStamps(includeVariants);
      if (mode === "preview") {
        renderHtmlPreview(data);
      } else {
        await buildAndDownloadExcel(data);
      }
      setProgress(true, "✅ 完了しました！", 100);
      setTimeout(() => setProgress(false, "", 0), 1800);
    } catch (err) {
      console.error(err);
      alert(err?.message || "スタンプ一覧の生成中にエラーが発生しました");
      setProgress(false, "", 0);
    } finally {
      btnPrev.disabled = false;
      btnDl.disabled = false;
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initStampExcelUi);
  } else {
    initStampExcelUi();
  }
})();
