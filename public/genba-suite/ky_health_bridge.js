(function () {
  "use strict";
  async function initHealthBridge() {
    if (document.getElementById("kyHealthTopBar")) return;
    try {
      const sp = new URLSearchParams(window.location.search);
      const sk = sp.get("site_key") || "";
      const sn = sp.get("site_name") || "";
      if (sk) localStorage.setItem("health_check_cf_site_key", sk);
      if (sn) localStorage.setItem("health_check_cf_site_name", sn);
    } catch (_) {}

    const bar = document.createElement("div");
    bar.id = "kyHealthTopBar";
    bar.style.cssText = "background:#1e1b4b;color:#fff;padding:6px 12px;font-size:12px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;border-bottom:1px solid #4338ca;";
    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span style="background:#fbbf24;color:#0f172a;font-weight:800;padding:2px 6px;border-radius:4px;font-size:10px;">自社システム連動</span>
        <button type="button" id="btnKyImportMembers" style="background:#0284c7;color:#fff;border:0;padding:4px 10px;border-radius:6px;font-weight:700;cursor:pointer;">
          👥 登録社員名簿からメンバー一括取込
        </button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" id="btnKySaveHealthDb" style="background:#10b981;color:#0f172a;border:0;padding:4px 10px;border-radius:6px;font-weight:800;cursor:pointer;">
          ☁️ 社内DBへ保存
        </button>
        <a href="/kouban" style="color:#fde68a;font-weight:700;text-decoration:none;">🏗️ 工番管理へ</a>
      </div>
    `;
    document.body.insertBefore(bar, document.body.firstChild);

    document.getElementById("btnKyImportMembers").onclick = async () => {
      try {
        const res = await fetch("/api/genba-suite?kind=health_check", { cache: "no-store" });
        const data = await res.json();
        const list = data?.masters?.members || [];
        if (!list.length) {
          alert("登録されている有効な社員メンバーが見つかりませんでした");
          return;
        }
        if (!confirm(`登録社員 ${list.length}名（${list.slice(0, 5).join("、")}...）を健康確認リストに読み込みますか？`)) return;
        const cur = JSON.parse(localStorage.getItem("health_check_members") || "[]");
        const merged = Array.from(new Set([...cur, ...list]));
        localStorage.setItem("health_check_members", JSON.stringify(merged));
        location.reload();
      } catch (_) {
        alert("社員名簿の取得に失敗しました");
      }
    };

    document.getElementById("btnKySaveHealthDb").onclick = async () => {
      try {
        const dateVal = document.getElementById("dateInput")?.value || new Date().toISOString().slice(0, 10);
        const siteName = localStorage.getItem("health_check_cf_site_name") || "現場";
        const payload = {
          date: dateVal,
          siteKey: localStorage.getItem("health_check_cf_site_key") || "",
          siteName,
          members: JSON.parse(localStorage.getItem("health_check_members") || "[]"),
          times: JSON.parse(localStorage.getItem("health_check_times") || "[]"),
          state: JSON.parse(localStorage.getItem("health_check_state") || "{}"),
          work: localStorage.getItem("health_check_work") || "",
          comment: localStorage.getItem("health_check_comment") || "",
        };
        const res = await fetch("/api/genba-suite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "health_check",
            title: `${dateVal} ${siteName} 健康確認記録`,
            payload,
          }),
        });
        if (res.ok) alert(`✅ 社内DBへ「${dateVal} ${siteName} 健康確認記録」を保存しました！`);
      } catch (_) {
        alert("保存エラーが発生しました");
      }
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initHealthBridge);
  else initHealthBridge();
})();