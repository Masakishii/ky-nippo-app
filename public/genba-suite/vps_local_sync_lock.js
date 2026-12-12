(function () {
  "use strict";
  const LOCAL_SYNC_BASE = "/api/genba-sync";

  // 1. 過去の localStorage に残っている外部同期URL (workers.dev等) を自動で /api/genba-sync に補正
  try {
    const jsonKeys = [
      "genba_kouban_settings_v1",
      "genba_cloud_sync_config_v1",
      "genba_fieldnote_cloud_sync_v1",
      "mamezu_studio_cloud_cfg_v1",
      "sticky_board_cfg_v1",
    ];
    for (const k of jsonKeys) {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const obj = JSON.parse(raw);
      let changed = false;
      for (const field of ["syncUrl", "activeUrl", "apiUrl", "serverUrl", "serverApiUrl"]) {
        if (typeof obj[field] === "string" && /^https?:\/\//i.test(obj[field])) {
          obj[field] = LOCAL_SYNC_BASE;
          changed = true;
        }
      }
      if (changed) localStorage.setItem(k, JSON.stringify(obj));
    }
    const strKeys = ["health_check_cf_url"];
    for (const k of strKeys) {
      const v = localStorage.getItem(k);
      if (v && /^https?:\/\//i.test(v)) localStorage.setItem(k, LOCAL_SYNC_BASE);
    }
  } catch (_) {}

  // 2. 万一外部の workers.dev へ fetch が飛ぼうとした場合は VPS 内の /api/genba-sync へ透過リダイレクト
  const origFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      const urlStr = typeof input === "string" ? input : (input && input.url) || "";
      if (urlStr.includes("workers.dev")) {
        const u = new URL(urlStr);
        const redirected = LOCAL_SYNC_BASE + u.pathname + u.search;
        return origFetch.call(this, redirected, init);
      }
    } catch (_) {}
    return origFetch.apply(this, arguments);
  };
})();
