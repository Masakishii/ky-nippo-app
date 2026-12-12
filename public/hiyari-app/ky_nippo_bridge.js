(function () {
  "use strict";

  const STORAGE_KEY_CURRENT = "hiyari_hatto_current_v4";

  async function initKyNippoBridge() {
    const headerInner = document.querySelector("header .max-w-6xl");
    if (!headerInner || document.getElementById("kyNippoCloudBar")) return;

    const bar = document.createElement("div");
    bar.id = "kyNippoCloudBar";
    bar.className =
      "flex flex-wrap items-center justify-between gap-2 bg-indigo-950/90 border border-indigo-500/40 rounded-xl px-3 py-1.5 text-xs";
    bar.innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="bg-amber-400 text-slate-950 font-extrabold px-2 py-0.5 rounded text-[10px]">自社システム連動</span>
        <select id="kyBridgeSiteSelect" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-[11px]">
          <option value="">🏗️ 登録現場から自動セット...</option>
        </select>
        <select id="kyBridgeMemberSelect" class="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-white text-[11px]">
          <option value="">👤 社員名簿から氏名セット...</option>
        </select>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" id="btnKySaveCloud" class="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3 py-1 rounded-lg shadow">
          ☁️ 社内DBへ提出・保存
        </button>
        <button type="button" id="btnKyOpenCloudList" class="bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-2.5 py-1 rounded-lg">
          🗂️ 社内提出一覧 (<span id="kyCloudCount">0</span>)
        </button>
      </div>
    `;
    headerInner.appendChild(bar);

    // クラウド一覧モーダル
    const modal = document.createElement("div");
    modal.id = "kyCloudModal";
    modal.className =
      "no-print hidden fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4";
    modal.innerHTML = `
      <div class="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-200 text-xs">
        <div class="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <span class="font-extrabold text-sm">☁️ 社内DB 提出済みヒヤリ・ハット報告書一覧</span>
          <button type="button" id="btnCloseKyCloudModal" class="text-slate-300 hover:text-white text-xl leading-none">&times;</button>
        </div>
        <div class="p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
          <input type="text" id="kyCloudSearch" placeholder="現場名・報告者・発生場所で検索..." class="flex-1 border border-slate-300 rounded-lg px-3 py-1.5 bg-white">
          <button type="button" id="btnReloadKyCloud" class="bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg">更新</button>
        </div>
        <div id="kyCloudListBody" class="flex-1 overflow-y-auto divide-y divide-slate-200 p-2"></div>
      </div>
    `;
    document.body.appendChild(modal);

    let cachedReports = [];
    let cachedMasters = { orgName: "", members: [], sites: [] };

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

    async function loadCloudData() {
      try {
        const res = await /*__HIYARI_2LAYER__*/ fetch("/api/hiyari-reports?scope=" + (window.__hiyariScope || "org"), { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        cachedReports = Array.isArray(json.reports) ? json.reports : [];
        cachedMasters = json.masters || cachedMasters;

        const cntEl = document.getElementById("kyCloudCount");
        if (cntEl) cntEl.textContent = String(cachedReports.length);

        const siteSel = document.getElementById("kyBridgeSiteSelect");
        if (siteSel && Array.isArray(cachedMasters.sites)) {
          siteSel.innerHTML =
            `<option value="">🏗️ 登録現場から自動セット (${cachedMasters.sites.length})...</option>` +
            cachedMasters.sites
              .map((s) => `<option value="${s.replace(/"/g, "&quot;")}">${s}</option>`)
              .join("");
        }

        const memSel = document.getElementById("kyBridgeMemberSelect");
        if (memSel && Array.isArray(cachedMasters.members)) {
          memSel.innerHTML =
            `<option value="">👤 社員名簿からセット (${cachedMasters.members.length})...</option>` +
            cachedMasters.members
              .map(
                (m) =>
                  `<option value="${m.name.replace(/"/g, "&quot;")}" data-job="${(
                    m.jobType || ""
                  ).replace(/"/g, "&quot;")}">${m.name}</option>`
              )
              .join("");
        }

        // 所属会社が空欄なら自社名を初期セット
        const compEl = document.querySelector('[data-field="company"]');
        if (compEl && !compEl.innerText.trim() && cachedMasters.orgName) {
          setFieldValue("company", cachedMasters.orgName);
        }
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

    document.getElementById("btnKySaveCloud").addEventListener("click", async () => {
      const btn = document.getElementById("btnKySaveCloud");
      btn.disabled = true;
      try {
        // 最新DOM入力を確実に保存させるため1フィールドのinputを発火
        const anyEl = document.querySelector('[data-field="siteName"]');
        if (anyEl) anyEl.dispatchEvent(new Event("input", { bubbles: true }));

        const raw = localStorage.getItem(STORAGE_KEY_CURRENT);
        const parsed = raw ? JSON.parse(raw) : {};
        const res = await fetch("/api/hiyari-reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: parsed }),
        });
        const out = await res.json();
        if (res.ok) {
          cachedReports = out.reports || cachedReports;
          document.getElementById("kyCloudCount").textContent = String(cachedReports.length);
          alert(`✅ 社内DBへ提出・保存しました！\n件名: ${out.report?.title || ""}`);
          window.parent?.postMessage({ type: "HIYARI_SAVED_TO_DB", report: out.report }, "*");
        } else {
          alert(out.error || "保存に失敗しました");
        }
      } catch {
        alert("通信エラーが発生しました");
      } finally {
        btn.disabled = false;
      }
    });

    function renderCloudModalList() {
      const body = document.getElementById("kyCloudListBody");
      const kw = (document.getElementById("kyCloudSearch").value || "").trim().toLowerCase();
      const filtered = cachedReports.filter((r) => {
        if (!kw) return true;
        return [r.title, r.siteName, r.workerName, r.where, r.situation].some((v) =>
          String(v || "").toLowerCase().includes(kw)
        );
      });

      if (filtered.length === 0) {
        body.innerHTML =
          '<div class="py-10 text-center text-slate-400">提出されたヒヤリ・ハット報告書はまだありません</div>';
        return;
      }

      body.innerHTML = "";
      filtered.forEach((item) => {
        const row = document.createElement("div");
        row.className = "flex items-center justify-between gap-2 p-2.5 hover:bg-slate-50 rounded-lg";
        row.innerHTML = `
          <div class="min-w-0 flex-1">
            <div class="font-extrabold text-slate-900 truncate">
              ${item.hasSketchOrPhoto ? "📐 " : ""}${item.title}
            </div>
            <div class="text-[11px] text-slate-500 truncate">
              場所: ${item.where || "未入力"} / 更新: ${String(item.updatedAt || "").slice(0, 16).replace("T", " ")}
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" class="btn-cloud-load bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3 py-1.5 rounded-lg">帳票に読込</button>
            <button type="button" class="btn-cloud-del bg-rose-100 hover:bg-rose-600 hover:text-white text-rose-700 font-bold px-2.5 py-1.5 rounded-lg">削除</button>
          </div>
        `;
        row.querySelector(".btn-cloud-load").addEventListener("click", () => {
          localStorage.setItem(STORAGE_KEY_CURRENT, JSON.stringify(item.data || {}));
          window.location.reload();
        });
        row.querySelector(".btn-cloud-del").addEventListener("click", async () => {
          if (!confirm(`「${item.title}」を社内DBから削除しますか？`)) return;
          const res = await fetch("/api/hiyari-reports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "delete", id: item.id }),
          });
          if (res.ok) {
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

;(function(){
  function addScopeSwitch(){
    const bar = document.getElementById("kyNippoBridgeBar") || document.body.firstElementChild;
    if (!bar || document.getElementById("kyHiyariScopeSelect")) return;
    const sel = document.createElement("select");
    sel.id = "kyHiyariScopeSelect";
    sel.style.cssText = "background:#0f172a;color:#fde68a;border:1px solid #fbbf24;border-radius:6px;padding:3px 6px;font-size:11px;font-weight:800;margin-left:6px;";
    sel.innerHTML = "<option value=\"org\">🏢 組織共有(提出)</option><option value=\"personal\">👤 個人用(下書き)</option>";
    sel.value = localStorage.getItem("ky_hiyari_scope") || "org";
    window.__hiyariScope = sel.value;
    sel.onchange = () => {
      window.__hiyariScope = sel.value;
      localStorage.setItem("ky_hiyari_scope", sel.value);
      location.reload();
    };
    bar.appendChild(sel);

    const origFetch = window.fetch;
    window.fetch = function(input, init) {
      try {
        const u = typeof input === "string" ? input : input?.url || "";
        if (u.startsWith("/api/hiyari-reports") && init && init.method === "POST" && typeof init.body === "string") {
          const parsed = JSON.parse(init.body);
          if (!parsed.scope) parsed.scope = window.__hiyariScope || "org";
          init = { ...init, body: JSON.stringify(parsed) };
        }
      } catch(_){}
      return origFetch.call(this, input, init);
    };
  }
  setTimeout(addScopeSwitch, 600);
})();
