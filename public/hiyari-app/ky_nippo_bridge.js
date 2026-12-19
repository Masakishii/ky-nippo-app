(function () {
  "use strict";

  const STORAGE_KEY_CURRENT = "hiyari_hatto_current_v4";
  const STORAGE_KEY_CLOUD_ID = "hiyari_hatto_cloud_id_v1";
  const STORAGE_KEY_CLOUD_STATUS = "hiyari_hatto_cloud_status_v1";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function initKyNippoBridge() {
    const headerInner = document.querySelector("header .max-w-6xl");
    if (!headerInner || document.getElementById("kyNippoCloudBar")) return;

    const currentScope = localStorage.getItem("ky_hiyari_scope") || "org";
    window.__hiyariScope = currentScope;

    const bar = document.createElement("div");
    bar.id = "kyNippoCloudBar";
    bar.className =
      "flex flex-wrap items-center justify-between gap-2 bg-indigo-950/90 border border-indigo-500/40 rounded-xl px-3 py-1.5 text-xs mt-1.5";
    bar.innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="bg-amber-400 text-slate-950 font-extrabold px-2 py-0.5 rounded text-[10px]">自社システム連動</span>
        <select id="kyHiyariScopeSelect" class="bg-slate-900 text-amber-200 border border-amber-400/70 rounded px-2 py-1 text-[11px] font-extrabold">
          <option value="org">🏢 組織共有DB</option>
          <option value="personal">👤 個人用DB</option>
        </select>
        <select id="kyBridgeSiteSelect" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-[11px] max-w-[190px]">
          <option value="">🏗️ 登録現場からセット...</option>
        </select>
        <select id="kyBridgeMemberSelect" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-[11px] max-w-[170px]">
          <option value="">👤 社員名簿からセット...</option>
        </select>
        <span id="kyEditingBadge" class="hidden px-2 py-0.5 rounded-full text-[10px] font-extrabold border"></span>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" id="btnKySaveDraft" class="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold px-2.5 py-1 rounded-lg shadow cursor-pointer" title="作成途中の下書きとしてDBに保存します（他端末からも続きを編集可能）">
          📝 下書き保存
        </button>
        <button type="button" id="btnKySaveComplete" class="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3 py-1 rounded-lg shadow cursor-pointer" title="完成した報告書として社内DBへ提出・保存します">
          ✅ 完成・社内提出
        </button>
        <button type="button" id="btnKyResetCloudId" class="hidden bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 font-bold px-2 py-1 rounded-lg text-[11px] cursor-pointer" title="現在の編集リンクを解除し、別件の新規報告書として保存できるようにします">
          ＋新規扱い
        </button>
        <button type="button" id="btnKyOpenCloudList" class="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-2.5 py-1 rounded-lg cursor-pointer">
          🗂️ DB保存一覧 (<span id="kyCloudCount">0</span>)
        </button>
      </div>
    `;
    headerInner.appendChild(bar);

    const scopeSelect = document.getElementById("kyHiyariScopeSelect");
    scopeSelect.value = currentScope;
    scopeSelect.addEventListener("change", () => {
      window.__hiyariScope = scopeSelect.value;
      localStorage.setItem("ky_hiyari_scope", scopeSelect.value);
      loadCloudData();
    });

    // クラウド一覧モーダル
    const modal = document.createElement("div");
    modal.id = "kyCloudModal";
    modal.className =
      "no-print hidden fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4";
    modal.innerHTML = `
      <div class="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden border border-slate-200 text-xs">
        <div class="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div>
            <div class="font-extrabold text-sm">☁️ 社内DB ヒヤリ・ハット報告書一覧（全端末同期）</div>
            <div class="text-[11px] text-slate-400 mt-0.5">誰が・どの現場で・どんな内容か／一時保存（下書き）と完成（提出済）を判別できます</div>
          </div>
          <button type="button" id="btnCloseKyCloudModal" class="text-slate-300 hover:text-white text-2xl leading-none cursor-pointer">&times;</button>
        </div>
        <div class="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1" id="kyStatusFilterTabs">
            <button type="button" data-filter="all" class="ky-filter-tab bg-slate-900 text-white font-extrabold px-3 py-1.5 rounded-lg cursor-pointer">すべて</button>
            <button type="button" data-filter="completed" class="ky-filter-tab bg-white text-emerald-800 border border-slate-300 font-bold px-3 py-1.5 rounded-lg cursor-pointer">✅ 完成・提出済</button>
            <button type="button" data-filter="draft" class="ky-filter-tab bg-white text-amber-800 border border-slate-300 font-bold px-3 py-1.5 rounded-lg cursor-pointer">📝 一時保存（下書き）</button>
          </div>
          <div class="flex items-center gap-1.5 flex-1 min-w-[220px]">
            <input type="text" id="kyCloudSearch" placeholder="現場名・報告者・場所・作業内容で検索..." class="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 bg-white">
            <button type="button" id="btnReloadKyCloud" class="bg-slate-800 hover:bg-slate-700 text-white font-bold px-3 py-1.5 rounded-lg cursor-pointer">更新</button>
          </div>
        </div>
        <div id="kyCloudListBody" class="flex-1 overflow-y-auto divide-y divide-slate-200 p-3 space-y-2 bg-slate-100/70"></div>
      </div>
    `;
    document.body.appendChild(modal);

    let cachedReports = [];
    let cachedMasters = { orgName: "", members: [], sites: [] };
    let statusFilter = "all";

    function updateEditingBadge() {
      const id = localStorage.getItem(STORAGE_KEY_CLOUD_ID) || "";
      const st = localStorage.getItem(STORAGE_KEY_CLOUD_STATUS) || "";
      const badge = document.getElementById("kyEditingBadge");
      const resetBtn = document.getElementById("btnKyResetCloudId");
      if (!badge || !resetBtn) return;
      if (!id) {
        badge.classList.add("hidden");
        resetBtn.classList.add("hidden");
        return;
      }
      badge.classList.remove("hidden");
      resetBtn.classList.remove("hidden");
      if (st === "draft") {
        badge.className = "px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-amber-500/20 text-amber-200 border-amber-400/50";
        badge.textContent = "📝 下書き編集中（上書き保存可）";
      } else {
        badge.className = "px-2 py-0.5 rounded-full text-[10px] font-extrabold border bg-emerald-500/20 text-emerald-200 border-emerald-400/50";
        badge.textContent = "✅ 提出済データ編集中";
      }
    }

    document.getElementById("btnKyResetCloudId").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY_CLOUD_ID);
      localStorage.removeItem(STORAGE_KEY_CLOUD_STATUS);
      updateEditingBadge();
      alert("編集リンクを解除しました。次回保存時は「新規報告書」として追加保存されます。");
    });

    function setFieldValue(fieldKey, val) {
      if (!val) return;
      const richEl = document.querySelector(`[data-field="${fieldKey}"]`);
      if (richEl) {
        richEl.textContent = val;
        richEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
      const syncEl = document.querySelector(`[data-sync="${fieldKey}"]`);
      if (syncEl) {
        syncEl.value = val;
        syncEl.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }

    function collectLatestFormData() {
      const anyEl = document.querySelector('[data-field="siteName"]');
      if (anyEl) anyEl.dispatchEvent(new Event("input", { bubbles: true }));
      let parsed = {};
      try {
        parsed = JSON.parse(localStorage.getItem(STORAGE_KEY_CURRENT) || "{}") || {};
      } catch {
        parsed = {};
      }
      if (!parsed.fields || typeof parsed.fields !== "object") parsed.fields = {};
      document.querySelectorAll("[data-field]").forEach((el) => {
        const key = el.getAttribute("data-field");
        if (!key || key.includes("${")) return;
        const txt = (el.innerText || el.textContent || "").trim();
        if (txt && !parsed.fields[key]) {
          parsed.fields[key] = txt;
        }
      });
      return parsed;
    }

    async function loadCloudData() {
      try {
        const scope = window.__hiyariScope || "org";
        const res = await fetch(`/api/hiyari-reports?scope=${encodeURIComponent(scope)}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        cachedReports = Array.isArray(json.reports) ? json.reports : [];
        cachedMasters = json.masters || cachedMasters;

        const cntEl = document.getElementById("kyCloudCount");
        if (cntEl) cntEl.textContent = String(cachedReports.length);

        const siteSel = document.getElementById("kyBridgeSiteSelect");
        if (siteSel && Array.isArray(cachedMasters.sites)) {
          siteSel.innerHTML =
            `<option value="">🏗️ 登録現場からセット (${cachedMasters.sites.length})...</option>` +
            cachedMasters.sites
              .map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`)
              .join("");
        }

        const memSel = document.getElementById("kyBridgeMemberSelect");
        if (memSel && Array.isArray(cachedMasters.members)) {
          memSel.innerHTML =
            `<option value="">👤 社員名簿からセット (${cachedMasters.members.length})...</option>` +
            cachedMasters.members
              .map(
                (m) =>
                  `<option value="${escapeHtml(m.name)}" data-job="${escapeHtml(m.jobType || "")}">${escapeHtml(m.name)}</option>`
              )
              .join("");
        }

        const compEl = document.querySelector('[data-field="company"]');
        if (compEl && !compEl.innerText.trim() && cachedMasters.orgName) {
          setFieldValue("company", cachedMasters.orgName);
        }
        updateEditingBadge();
      } catch (e) {
        console.warn("ky_nippo_bridge load error:", e);
      }
    }

    document.getElementById("kyBridgeSiteSelect").addEventListener("change", (e) => {
      const val = e.target.value;
      if (val) {
        setFieldValue("siteName", val);
        e.target.value = "";
      }
    });

    document.getElementById("kyBridgeMemberSelect").addEventListener("change", (e) => {
      const sel = e.target;
      const opt = sel.options[sel.selectedIndex];
      const name = sel.value;
      if (name) {
        setFieldValue("workerName", name);
        const job = opt ? opt.getAttribute("data-job") : "";
        if (job) setFieldValue("jobType", job);
        if (cachedMasters.orgName) {
          const compEl = document.querySelector('[data-field="company"]');
          if (compEl && !compEl.innerText.trim()) setFieldValue("company", cachedMasters.orgName);
        }
        sel.value = "";
      }
    });

    async function saveToCloud(status) {
      const btnDraft = document.getElementById("btnKySaveDraft");
      const btnComp = document.getElementById("btnKySaveComplete");
      btnDraft.disabled = true;
      btnComp.disabled = true;
      try {
        const parsed = collectLatestFormData();
        const f = parsed.fields || {};
        if (status === "completed") {
          const missing = [];
          if (!String(f.siteName || "").trim()) missing.push("現場名");
          if (!String(f.workerName || "").trim()) missing.push("報告者氏名");
          if (!String(f.situation || f.doingWhat || "").trim()) missing.push("ヒヤリハットの状況・内容");
          if (missing.length > 0) {
            const ok = confirm(
              `⚠️ 以下の項目が未入力です：\n・${missing.join("\n・")}\n\nこのまま「完成・提出済」として保存しますか？\n（作成途中の場合はキャンセルして「📝 下書き保存」を選べます）`
            );
            if (!ok) return;
          }
        }

        const existingId = localStorage.getItem(STORAGE_KEY_CLOUD_ID) || undefined;
        const scope = window.__hiyariScope || "org";
        const res = await fetch("/api/hiyari-reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: existingId,
            scope,
            status,
            data: parsed,
          }),
        });
        const out = await res.json();
        if (res.ok && out.report) {
          cachedReports = out.reports || cachedReports;
          document.getElementById("kyCloudCount").textContent = String(cachedReports.length);
          localStorage.setItem(STORAGE_KEY_CLOUD_ID, out.report.id);
          localStorage.setItem(STORAGE_KEY_CLOUD_STATUS, status);
          updateEditingBadge();

          const label = status === "draft" ? "📝 一時保存（下書き）としてDBに保存しました" : "✅ 完成・提出済として社内DBへ保存しました";
          alert(
            `${label}！\n\n現場: ${out.report.siteName || "未入力"}\n報告者: ${out.report.workerName || out.report.savedBy || "未入力"}\n内容: ${(out.report.situation || out.report.doingWhat || "未入力").slice(0, 50)}`
          );
          window.parent?.postMessage({ type: "HIYARI_SAVED_TO_DB", report: out.report }, "*");
        } else {
          alert(out.error || "保存に失敗しました");
        }
      } catch {
        alert("通信エラーが発生しました");
      } finally {
        btnDraft.disabled = false;
        btnComp.disabled = false;
      }
    }

    document.getElementById("btnKySaveDraft").addEventListener("click", () => saveToCloud("draft"));
    document.getElementById("btnKySaveComplete").addEventListener("click", () => saveToCloud("completed"));

    // フィルタータブ切替
    document.querySelectorAll("#kyStatusFilterTabs .ky-filter-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        statusFilter = btn.getAttribute("data-filter") || "all";
        document.querySelectorAll("#kyStatusFilterTabs .ky-filter-tab").forEach((b) => {
          const active = b.getAttribute("data-filter") === statusFilter;
          b.className = active
            ? "ky-filter-tab bg-slate-900 text-white font-extrabold px-3 py-1.5 rounded-lg cursor-pointer"
            : "ky-filter-tab bg-white text-slate-700 border border-slate-300 font-bold px-3 py-1.5 rounded-lg cursor-pointer";
        });
        renderCloudModalList();
      });
    });

    function renderCloudModalList() {
      const body = document.getElementById("kyCloudListBody");
      const kw = (document.getElementById("kyCloudSearch").value || "").trim().toLowerCase();

      const filtered = cachedReports.filter((r) => {
        const st = r.status === "draft" ? "draft" : "completed";
        if (statusFilter !== "all" && st !== statusFilter) return false;
        if (!kw) return true;
        return [r.title, r.siteName, r.workerName, r.jobType, r.company, r.where, r.doingWhat, r.situation, r.prevention, r.savedBy]
          .some((v) => String(v || "").toLowerCase().includes(kw));
      });

      if (filtered.length === 0) {
        body.innerHTML =
          '<div class="py-12 text-center text-slate-500 bg-white rounded-xl border border-slate-200">該当するヒヤリ・ハット報告書はありません</div>';
        return;
      }

      const currentEditId = localStorage.getItem(STORAGE_KEY_CLOUD_ID) || "";
      body.innerHTML = "";

      filtered.forEach((item) => {
        const isDraft = item.status === "draft";
        const isEditingThis = item.id === currentEditId;
        const statusBadge = isDraft
          ? '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-[10px]">📝 一時保存（下書き）</span>'
          : '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 font-extrabold text-[10px]">✅ 完成・提出済</span>';

        const siteLabel = escapeHtml(item.siteName || "現場名未入力");
        const whoLabel = escapeHtml(
          item.workerName
            ? `${item.workerName}${item.jobType ? `（${item.jobType}）` : ""}`
            : `未記入（保存アカウント: ${item.savedBy || "不明"}）`
        );
        const whereLabel = escapeHtml(item.where || "場所未入力");
        const dateLabel = escapeHtml(item.occurrenceDate || "発生日未入力");
        const updatedLabel = escapeHtml(String(item.updatedAt || "").slice(0, 16).replace("T", " "));

        const contentSummary = escapeHtml(
          [
            item.doingWhat ? `【作業】${item.doingWhat}` : "",
            item.situation ? `【状況】${item.situation}` : "",
            item.prevention ? `【対策】${item.prevention}` : "",
          ]
            .filter(Boolean)
            .join(" ／ ") || "本文・状況はまだ入力されていません"
        );

        const mediaBadges = [
          item.hasSketch ? '<span class="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 font-bold text-[10px]">📐 図解あり</span>' : "",
          item.hasPhoto ? '<span class="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">📷 写真あり</span>' : "",
          isEditingThis ? '<span class="px-1.5 py-0.5 rounded bg-slate-900 text-white font-bold text-[10px]">✏️ 現在表示中</span>' : "",
        ]
          .filter(Boolean)
          .join(" ");

        const row = document.createElement("div");
        row.className = `bg-white rounded-xl p-3 border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
          isEditingThis ? "border-indigo-500 ring-2 ring-indigo-200" : "border-slate-200 hover:border-slate-300"
        }`;
        row.innerHTML = `
          <div class="min-w-0 flex-1 space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">
              ${statusBadge}
              <span class="font-extrabold text-sm text-slate-900">🏗️ ${siteLabel}</span>
              ${mediaBadges}
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-700 font-semibold">
              <span>👤 報告者: <strong class="text-slate-950">${whoLabel}</strong></span>
              <span>📍 場所: ${whereLabel}</span>
              <span>📅 発生: ${dateLabel}</span>
            </div>
            <div class="text-[11px] text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5 line-clamp-2 leading-relaxed">
              ${contentSummary}
            </div>
            <div class="text-[10px] text-slate-400">
              最終更新: ${updatedLabel}（保存者: ${escapeHtml(item.savedBy || "担当者")}）
            </div>
          </div>
          <div class="flex sm:flex-col items-stretch gap-1.5 shrink-0">
            <button type="button" class="btn-cloud-load bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-3.5 py-2 rounded-lg cursor-pointer shadow-xs">
              📂 帳票に読込
            </button>
            <button type="button" class="btn-cloud-del bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 font-bold px-3 py-1.5 rounded-lg cursor-pointer">
              削除
            </button>
          </div>
        `;

        row.querySelector(".btn-cloud-load").addEventListener("click", () => {
          localStorage.setItem(STORAGE_KEY_CURRENT, JSON.stringify(item.data || {}));
          localStorage.setItem(STORAGE_KEY_CLOUD_ID, item.id);
          localStorage.setItem(STORAGE_KEY_CLOUD_STATUS, item.status || "completed");
          window.location.reload();
        });

        row.querySelector(".btn-cloud-del").addEventListener("click", async () => {
          if (!confirm(`「${item.siteName || "現場未入力"} / ${item.workerName || "報告者未入力"}」の報告書をDBから削除しますか？`)) return;
          const res = await fetch("/api/hiyari-reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "delete",
              id: item.id,
              scope: window.__hiyariScope || "org",
            }),
          });
          if (res.ok) {
            if (localStorage.getItem(STORAGE_KEY_CLOUD_ID) === item.id) {
              localStorage.removeItem(STORAGE_KEY_CLOUD_ID);
              localStorage.removeItem(STORAGE_KEY_CLOUD_STATUS);
              updateEditingBadge();
            }
            const d = await res.json();
            cachedReports = d.reports || [];
            document.getElementById("kyCloudCount").textContent = String(cachedReports.length);
            renderCloudModalList();
          }
        });

        body.appendChild(row);
      });
    }

    document.getElementById("btnKyOpenCloudList").addEventListener("click", async () => {
      await loadCloudData();
      renderCloudModalList();
      modal.classList.remove("hidden");
    });
    document.getElementById("btnCloseKyCloudModal").addEventListener("click", () => {
      modal.classList.add("hidden");
    });
    document.getElementById("kyCloudSearch").addEventListener("input", renderCloudModalList);
    document.getElementById("btnReloadKyCloud").addEventListener("click", async () => {
      await loadCloudData();
      renderCloudModalList();
    });

    await loadCloudData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initKyNippoBridge);
  } else {
    initKyNippoBridge();
  }
})();
