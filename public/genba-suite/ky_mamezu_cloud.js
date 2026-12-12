(function () {
  "use strict";
  async function mountMamezuCloudBar() {
    if (document.getElementById("kyMamezuCloudBar")) return;

    const bar = document.createElement("div");
    bar.id = "kyMamezuCloudBar";
    bar.style.cssText =
      "background:#1e1b4b;color:#fff;padding:5px 10px;font-size:11px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;border-bottom:1px solid #4338ca;z-index:50;flex-shrink:0;";
    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <span style="background:#fbbf24;color:#0f172a;font-weight:800;padding:2px 6px;border-radius:4px;font-size:10px;">VPS社内DB</span>
        <span id="kyMzScopeInfo" style="color:#a5b4fc;font-weight:700;"></span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
        <button type="button" id="btnKyMzSavePersonal" style="background:#0284c7;color:#fff;border:0;padding:4px 10px;border-radius:6px;font-weight:800;cursor:pointer;">
          👤 個人用保存
        </button>
        <button type="button" id="btnKyMzSaveOrg" style="background:#10b981;color:#0f172a;border:0;padding:4px 10px;border-radius:6px;font-weight:800;cursor:pointer;">
          🏢 組織共有保存
        </button>
        <button type="button" id="btnKyMzOpenList" style="background:#4f46e5;color:#fff;border:0;padding:4px 10px;border-radius:6px;font-weight:800;cursor:pointer;">
          🗂️ 保存一覧 (個人/組織)
        </button>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);

    const modal = document.createElement("div");
    modal.id = "kyMzCloudModal";
    modal.style.cssText =
      "display:none;position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.75);align-items:center;justify-content:center;padding:12px;";
    modal.innerHTML = `
      <div style="background:#0f172a;color:#fff;border:1px solid #4f46e5;border-radius:14px;width:100%;max-width:680px;max-height:85vh;display:flex;flex-direction:column;overflow:hidden;font-size:12px;">
        <div style="padding:10px 14px;background:#1e1b4b;display:flex;align-items:center;justify-content:space-between;">
          <div style="display:flex;gap:6px;">
            <button type="button" id="tabKyMzPersonal" style="padding:5px 12px;border-radius:8px;border:0;font-weight:800;cursor:pointer;background:#0284c7;color:#fff;">👤 個人用</button>
            <button type="button" id="tabKyMzOrg" style="padding:5px 12px;border-radius:8px;border:0;font-weight:800;cursor:pointer;background:#1e293b;color:#cbd5e1;">🏢 組織共有</button>
          </div>
          <button type="button" id="btnKyMzClose" style="background:transparent;border:0;color:#cbd5e1;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <div id="kyMzListBody" style="padding:12px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    let currentTab = "personal";

    function captureCurrentMamezu() {
      const canvas = document.getElementById("mamezu-canvas") || document.querySelector("canvas");
      const pngDataUrl = canvas ? canvas.toDataURL("image/png") : "";
      let objects = [];
      try {
        if (typeof state !== "undefined" && Array.isArray(state.objects)) {
          objects = state.objects.map((o) => { const c = { ...o }; delete c._img; return c; });
        }
      } catch (_) {}
      return { pngDataUrl, objects };
    }

    async function saveToDb(scope) {
      const defaultTitle = `豆図_${new Date().toLocaleDateString("ja-JP")}`;
      const title = prompt(scope === "personal" ? "👤 個人用豆図のタイトル:" : "🏢 組織共有豆図のタイトル:", defaultTitle);
      if (!title) return;
      const payload = captureCurrentMamezu();
      const res = await fetch("/api/genba-suite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "mamezu", scope, title, payload }),
      });
      if (res.ok) alert(`✅ ${scope === "personal" ? "個人用" : "組織共有"}に保存しました！`);
      else alert("❌ 保存に失敗しました");
    }

    async function loadList(scope) {
      currentTab = scope;
      document.getElementById("tabKyMzPersonal").style.background = scope === "personal" ? "#0284c7" : "#1e293b";
      document.getElementById("tabKyMzOrg").style.background = scope === "org" ? "#10b981" : "#1e293b";
      const body = document.getElementById("kyMzListBody");
      body.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:24px;">読み込み中...</div>';
      try {
        const res = await fetch(`/api/genba-suite?kind=mamezu&scope=${scope}`, { cache: "no-store" });
        const data = await res.json();
        if (data?.scope?.organizationName) {
          document.getElementById("kyMzScopeInfo").textContent =
            data.scope.accountType === "organization" ? `🏢 ${data.scope.organizationName}` : `👤 ${data.scope.userName}`;
        }
        const items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) {
          body.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:24px;">保存データはまだありません</div>';
          return;
        }
        body.innerHTML = "";
        items.forEach((it) => {
          const card = document.createElement("div");
          card.style.cssText = "background:#1e293b;border:1px solid #334155;border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px;";
          card.innerHTML = `
            <div style="height:96px;background:#fff;border-radius:6px;display:flex;align-items:center;justify-content:center;overflow:hidden;">
              ${it.payload?.pngDataUrl ? `<img src="${it.payload.pngDataUrl}" style="max-width:100%;max-height:100%;object-fit:contain;" />` : "No Image"}
            </div>
            <div style="font-weight:800;color:#fde68a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</div>
            <div style="font-size:10px;color:#94a3b8;">${it.savedBy || ""} / ${String(it.updatedAt || "").slice(0, 10)}</div>
            <div style="display:flex;gap:4px;">
              <button type="button" class="btn-load" style="flex:1;background:#10b981;color:#0f172a;border:0;padding:4px;border-radius:6px;font-weight:800;cursor:pointer;">読込</button>
              <button type="button" class="btn-del" style="background:#9f1239;color:#fff;border:0;padding:4px 8px;border-radius:6px;font-weight:700;cursor:pointer;">削除</button>
            </div>
          `;
          card.querySelector(".btn-load").onclick = () => {
            try {
              if (Array.isArray(it.payload?.objects) && it.payload.objects.length > 0 && typeof state !== "undefined") {
                state.objects = JSON.parse(JSON.stringify(it.payload.objects));
                if (typeof renderCanvas === "function") renderCanvas();
                modal.style.display = "none";
                return;
              }
              if (it.payload?.pngDataUrl && typeof insertBackgroundImageObject === "function") {
                insertBackgroundImageObject(it.payload.pngDataUrl, "image");
                modal.style.display = "none";
                return;
              }
            } catch (_) {}
            alert("読み込み完了（キャンバスを更新してください）");
            modal.style.display = "none";
          };
          card.querySelector(".btn-del").onclick = async () => {
            if (!confirm(`「${it.title}」を削除しますか？`)) return;
            await fetch("/api/genba-suite", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ kind: "mamezu", scope, action: "delete", id: it.id }),
            });
            loadList(scope);
          };
          body.appendChild(card);
        });
      } catch {
        body.innerHTML = '<div style="grid-column:1/-1;text-align:center;color:#fda4af;padding:24px;">取得エラー</div>';
      }
    }

    document.getElementById("btnKyMzSavePersonal").onclick = () => saveToDb("personal");
    document.getElementById("btnKyMzSaveOrg").onclick = () => saveToDb("org");
    document.getElementById("btnKyMzOpenList").onclick = () => { modal.style.display = "flex"; loadList(currentTab); };
    document.getElementById("tabKyMzPersonal").onclick = () => loadList("personal");
    document.getElementById("tabKyMzOrg").onclick = () => loadList("org");
    document.getElementById("btnKyMzClose").onclick = () => { modal.style.display = "none"; };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountMamezuCloudBar);
  else mountMamezuCloudBar();
})();
