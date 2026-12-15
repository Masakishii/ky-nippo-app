(function () {
  if (window.self !== window.top) return; // ハブ(iframe)内では親のボタンを使うため非表示
  if (document.getElementById("ky-storage-float-link")) return;

  var appKey = "ky_standalone_storage_cfg_" + (location.pathname.replace(/[^a-zA-Z0-9]/g, "_") || "app");

  window.getStandaloneStorageConfig = function () {
    try {
      return JSON.parse(localStorage.getItem(appKey) || "null");
    } catch (_) {
      return null;
    }
  };

  function openStandaloneModal() {
    var existing = document.getElementById("ky-standalone-storage-modal");
    if (existing) existing.remove();

    var cur = window.getStandaloneStorageConfig() || {
      provider: "nextcloud",
      url: "",
      username: "",
      password: "",
      remotePath: "KY-Nippo/Backups"
    };

    var overlay = document.createElement("div");
    overlay.id = "ky-standalone-storage-modal";
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,0.72);display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif;";

    overlay.innerHTML =
      '<div style="width:100%;max-width:440px;background:#ffffff;color:#0f172a;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,0.35);overflow:hidden;">' +
        '<div style="background:#1e1b4b;color:#fff;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;">' +
          '<div style="font-weight:800;font-size:14px;">☁️ 単体モード：外部保存設定</div>' +
          '<button type="button" id="ky-sm-close" style="background:none;border:none;color:#cbd5e1;font-size:18px;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div style="padding:14px 16px;font-size:12px;line-height:1.5;display:flex;flex-direction:column;gap:10px;">' +
          '<div style="background:#eef2ff;border:1px solid #c7d2fe;color:#312e81;padding:8px 10px;border-radius:8px;font-size:11px;">' +
            '現在 <b>KY-Nippo 未ログイン（単体起動）</b> のため、このアプリ個別の保存先をブラウザに保存します。<br>' +
            'KY-Nippo にログインしている場合は <a href="/settings/storage" style="color:#4338ca;font-weight:700;text-decoration:underline;">一元管理設定</a> が自動適用されます。' +
          '</div>' +
          '<label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">接続先' +
            '<select id="ky-sm-provider" style="padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;">' +
              '<option value="nextcloud"' + (cur.provider === "nextcloud" ? " selected" : "") + '>Nextcloud (WebDAV)</option>' +
              '<option value="sharepoint"' + (cur.provider === "sharepoint" ? " selected" : "") + '>SharePoint</option>' +
            '</select>' +
          '</label>' +
          '<label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">WebDAV / サイトURL' +
            '<input id="ky-sm-url" type="url" placeholder="https://example.com/remote.php/dav/files/user/" style="padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;" />' +
          '</label>' +
          '<label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">ユーザー名 / クライアントID' +
            '<input id="ky-sm-user" type="text" style="padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;" />' +
          '</label>' +
          '<label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">アプリパスワード / シークレット' +
            '<input id="ky-sm-pass" type="password" style="padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;" />' +
          '</label>' +
          '<label style="display:flex;flex-direction:column;gap:4px;font-weight:700;">保存先フォルダパス' +
            '<input id="ky-sm-path" type="text" placeholder="KY-Nippo/Backups" style="padding:7px 8px;border:1px solid #cbd5e1;border-radius:8px;" />' +
          '</label>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">' +
            '<button type="button" id="ky-sm-clear" style="padding:7px 12px;border-radius:8px;border:1px solid #fecaca;background:#fff1f2;color:#be123c;font-weight:700;cursor:pointer;">削除</button>' +
            '<button type="button" id="ky-sm-save" style="padding:7px 16px;border-radius:8px;border:none;background:#4338ca;color:#fff;font-weight:700;cursor:pointer;">💾 このアプリに保存</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);
    document.getElementById("ky-sm-url").value = cur.url || "";
    document.getElementById("ky-sm-user").value = cur.username || "";
    document.getElementById("ky-sm-pass").value = cur.password || "";
    document.getElementById("ky-sm-path").value = cur.remotePath || "KY-Nippo/Backups";

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) overlay.remove();
    });
    document.getElementById("ky-sm-close").onclick = function () {
      overlay.remove();
    };
    document.getElementById("ky-sm-clear").onclick = function () {
      localStorage.removeItem(appKey);
      alert("このアプリの個別外部保存設定を削除しました。");
      overlay.remove();
    };
    document.getElementById("ky-sm-save").onclick = function () {
      var nextCfg = {
        provider: document.getElementById("ky-sm-provider").value,
        url: document.getElementById("ky-sm-url").value.trim(),
        username: document.getElementById("ky-sm-user").value.trim(),
        password: document.getElementById("ky-sm-pass").value,
        remotePath: document.getElementById("ky-sm-path").value.trim() || "KY-Nippo/Backups"
      };
      localStorage.setItem(appKey, JSON.stringify(nextCfg));
      alert("このアプリの個別外部保存設定を保存しました。");
      overlay.remove();
    };
  }

  var btn = document.createElement("button");
  btn.id = "ky-storage-float-link";
  btn.type = "button";
  btn.title = "Nextcloud / SharePoint 外部保存設定を開く";
  btn.textContent = "☁️ 外部保存設定";
  btn.style.cssText = [
    "position:fixed",
    "bottom:16px",
    "right:16px",
    "z-index:99999",
    "display:inline-flex",
    "align-items:center",
    "gap:6px",
    "padding:8px 14px",
    "border-radius:9999px",
    "border:1px solid #a5b4fc",
    "background:rgba(255,255,255,0.95)",
    "color:#312e81",
    "font-size:12px",
    "font-weight:700",
    "cursor:pointer",
    "box-shadow:0 4px 12px rgba(0,0,0,0.15)",
    "font-family:sans-serif"
  ].join(";");

  btn.onclick = function () {
    fetch("/api/storage-sync/config?scope=personal", { cache: "no-store" })
      .then(function (res) {
        if (res.ok) {
          window.location.href = "/settings/storage";
        } else {
          openStandaloneModal();
        }
      })
      .catch(function () {
        openStandaloneModal();
      });
  };

  document.body.appendChild(btn);
})();
