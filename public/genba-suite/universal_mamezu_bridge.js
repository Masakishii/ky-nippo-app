(function () {
  "use strict";
  const KEY = "genba_shared_mamezu_bridge_v1";
  const LATEST_OBJ_KEY = "genba_shared_mamezu_latest_obj_v1";
  const origSetItem = Storage.prototype.setItem;
  const origGetItem = Storage.prototype.getItem;

  function normalizeToArray(raw) {
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object" && (parsed.pngDataUrl || parsed.dataUrl)) {
        return [{
          id: parsed.id || "mz_bridge_" + (parsed.updatedAt || Date.now()),
          title: parsed.title || "豆図スタジオ Pro",
          dataUrl: parsed.dataUrl || parsed.pngDataUrl,
          pngDataUrl: parsed.pngDataUrl || parsed.dataUrl,
          objects: parsed.objects || [],
          createdAt: parsed.createdAt || new Date().toLocaleString("ja-JP"),
          updatedAt: parsed.updatedAt || Date.now(),
        }];
      }
    } catch (_) {}
    return [];
  }

  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && k === KEY) {
      try {
        const parsed = JSON.parse(v);
        if (parsed && !Array.isArray(parsed) && (parsed.pngDataUrl || parsed.dataUrl)) {
          const item = {
            id: "mz_v5_" + Date.now(),
            title: parsed.title || "豆図スタジオ Pro",
            dataUrl: parsed.pngDataUrl || parsed.dataUrl,
            pngDataUrl: parsed.pngDataUrl || parsed.dataUrl,
            objects: parsed.objects || [],
            createdAt: new Date().toLocaleString("ja-JP"),
            updatedAt: parsed.updatedAt || Date.now(),
          };
          origSetItem.call(localStorage, LATEST_OBJ_KEY, JSON.stringify(item));
          const prevArr = normalizeToArray(origGetItem.call(localStorage, KEY));
          return origSetItem.call(localStorage, KEY, JSON.stringify([item, ...prevArr].slice(0, 30)));
        } else if (Array.isArray(parsed) && parsed.length > 0) {
          const top = parsed[0];
          if (top && (top.dataUrl || top.pngDataUrl)) {
            origSetItem.call(localStorage, LATEST_OBJ_KEY, JSON.stringify({
              id: top.id || "mz_arr_" + Date.now(),
              title: top.title || "共有豆図",
              pngDataUrl: top.pngDataUrl || top.dataUrl,
              dataUrl: top.dataUrl || top.pngDataUrl,
              objects: top.objects || [],
              updatedAt: Date.now(),
            }));
          }
        }
      } catch (_) {}
    }
    return origSetItem.call(this, k, v);
  };

  if (typeof document !== "undefined" && (document.title.includes("ヒヤリ") || location.pathname.includes("/hiyari-app/index.html"))) {
    Storage.prototype.getItem = function (k) {
      if (this === localStorage && k === KEY) {
        const latest = origGetItem.call(localStorage, LATEST_OBJ_KEY);
        if (latest) return latest;
      }
      return origGetItem.call(this, k);
    };
  }
})();