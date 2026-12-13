"use client";

import { useEffect, useState } from "react";

type Provider = "nextcloud" | "sharepoint" | "gdrive" | "sftp" | "smb";

interface SyncConfig {
  id: string;
  provider: Provider;
  remotePath: string;
  isActive: boolean;
  lastSyncAt: string | null;
  lastStatus: string | null;
}

const PROVIDER_LABELS: Record<Provider, string> = {
  nextcloud: "Nextcloud (WebDAV)",
  sharepoint: "SharePoint (Microsoft 365)",
  gdrive: "Google ドライブ",
  sftp: "自社サーバー (SFTP)",
  smb: "自社サーバー (SMB / 共有フォルダ)",
};

export default function StorageSettingsPage() {
  const [scope, setScope] = useState<"org" | "personal">("personal");
  const [canManageOrg, setCanManageOrg] = useState(false);
  const [configs, setConfigs] = useState<SyncConfig[]>([]);
  const [provider, setProvider] = useState<Provider>("nextcloud");
  const [remotePath, setRemotePath] = useState("KY-Nippo/Backups");
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [isActive, setIsActive] = useState(true);
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);

  async function loadConfigs(targetScope: "org" | "personal") {
    const res = await fetch(`/api/storage-sync/config?scope=${targetScope}`);
    const data = await res.json();
    if (typeof data.canManageOrg === "boolean") {
      setCanManageOrg(data.canManageOrg);
      if (!data.canManageOrg && targetScope === "org") {
        setScope("personal");
      }
    }
    if (data.ok) {
      setConfigs(data.configs || []);
    }
  }

  useEffect(() => {
    loadConfigs(scope);
  }, [scope]);

  function updateCred(key: string, val: string) {
    setCreds((prev) => ({ ...prev, [key]: val }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const res = await fetch("/api/storage-sync/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          provider,
          remotePath,
          isActive,
          credentials: creds,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setMessage("保存しました（認証情報は暗号化して保管されます）");
        setCreds({});
        await loadConfigs(scope);
      } else {
        setMessage(`エラー: ${data.error || "保存に失敗しました"}`);
      }
    } catch {
      setMessage("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold">ファイル保存・外部同期設定</h1>

      {/* 対象スコープ切替 */}
      <div className="flex gap-2">
        {canManageOrg && (
        <button
          type="button"
          onClick={() => setScope("org")}
          className={`px-4 py-2 rounded border ${
            scope === "org" ? "bg-blue-600 text-white" : "bg-white text-gray-700"
          }`}
        >
          法人・組織データ
        </button>
        )}
        <button
          type="button"
          onClick={() => setScope("personal")}
          className={`px-4 py-2 rounded border ${
            scope === "personal" ? "bg-blue-600 text-white" : "bg-white text-gray-700"
          }`}
        >
          個人データ
        </button>
      </div>

      {/* 登録済み一覧 */}
      <div className="border rounded p-4 bg-gray-50 space-y-2">
        <h2 className="font-semibold">登録済みの保存先</h2>
        {configs.length === 0 ? (
          <p className="text-sm text-gray-500">まだ外部保存先は登録されていません（VPS内のみ保存中）。</p>
        ) : (
          <ul className="space-y-2">
            {configs.map((c) => (
              <li key={c.id} className="p-3 bg-white border rounded text-sm flex justify-between items-center">
                <div>
                  <div className="font-medium">
                    {PROVIDER_LABELS[c.provider]} — <span className="text-gray-600">{c.remotePath}</span>
                  </div>
                  <div className="text-xs text-gray-500">
                    状態: {c.isActive ? "有効" : "停止"} / 最終同期:{" "}
                    {c.lastSyncAt ? new Date(c.lastSyncAt).toLocaleString("ja-JP") : "未実行"} /{" "}
                    {c.lastStatus || "-"}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 新規・更新フォーム */}
      <form onSubmit={handleSave} className="border rounded p-4 space-y-4 bg-white">
        <h2 className="font-semibold">保存先の追加・更新</h2>

        <div>
          <label className="block text-sm font-medium mb-1">保存先の種類</label>
          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value as Provider);
              setCreds({});
            }}
            className="w-full border rounded px-3 py-2"
          >
            {Object.entries(PROVIDER_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">保存先フォルダパス</label>
          <input
            type="text"
            value={remotePath}
            onChange={(e) => setRemotePath(e.target.value)}
            placeholder="KY-Nippo/Backups"
            className="w-full border rounded px-3 py-2"
            required
          />
        </div>

        {/* プロバイダ別入力欄 */}
        {provider === "nextcloud" && (
          <>
            <input
              type="url"
              placeholder="WebDAV URL (例: https://cloud.example.com/remote.php/dav/files/USER/)"
              value={creds.url || ""}
              onChange={(e) => updateCred("url", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            <input
              type="text"
              placeholder="ログイン名 (またはメールアドレス)"
              value={creds.user || ""}
              onChange={(e) => updateCred("user", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            <input
              type="password"
              placeholder="アプリパスワード"
              value={creds.pass || ""}
              onChange={(e) => updateCred("pass", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
          </>
        )}

        {(provider === "sftp" || provider === "smb") && (
          <>
            <input
              type="text"
              placeholder="ホスト名 / IPアドレス"
              value={creds.host || ""}
              onChange={(e) => updateCred("host", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            {provider === "sftp" && (
              <input
                type="number"
                placeholder="ポート番号 (通常 22)"
                value={creds.port || "22"}
                onChange={(e) => updateCred("port", e.target.value)}
                className="w-full border rounded px-3 py-2"
              />
            )}
            <input
              type="text"
              placeholder="ユーザー名"
              value={creds.user || ""}
              onChange={(e) => updateCred("user", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            <input
              type="password"
              placeholder="パスワード"
              value={creds.pass || ""}
              onChange={(e) => updateCred("pass", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
          </>
        )}

        {provider === "sharepoint" && (
          <>
            <input
              type="url"
              placeholder="SharePoint サイトURL (例: https://contoso.sharepoint.com/sites/Genba)"
              value={creds.siteUrl || ""}
              onChange={(e) => updateCred("siteUrl", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            <input
              type="text"
              placeholder="Microsoft Entra ID: テナントID (Tenant ID)"
              value={creds.tenantId || ""}
              onChange={(e) => updateCred("tenantId", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            <input
              type="text"
              placeholder="アプリ(クライアント) ID (Client ID)"
              value={creds.clientId || ""}
              onChange={(e) => updateCred("clientId", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
            <input
              type="password"
              placeholder="クライアント シークレット (Client Secret)"
              value={creds.clientSecret || ""}
              onChange={(e) => updateCred("clientSecret", e.target.value)}
              className="w-full border rounded px-3 py-2"
              required
            />
          </>
        )}

        {provider === "gdrive" && (
          <textarea
            rows={3}
            placeholder='rclone authorize で取得した OAuth トークン JSON ({"access_token":...})'
            value={creds.token || ""}
            onChange={(e) => updateCred("token", e.target.value)}
            className="w-full border rounded px-3 py-2 font-mono text-xs"
            required
          />
        )}

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          この保存先への自動同期を有効にする
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "保存中..." : "設定を保存"}
          </button>
          {(provider === "nextcloud" || provider === "sharepoint") && (
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setLoading(true);
                setMessage("接続テスト中...");
                try {
                  const res = await fetch("/api/storage-sync/test", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ scope, provider, remotePath, credentials: creds }),
                  });
                  const data = await res.json();
                  setMessage(data.ok ? "✅ " + data.message : "❌ " + (data.error || "接続テスト失敗"));
                  if (data.ok) loadConfigs(scope);
                } catch {
                  setMessage("❌ 通信エラーが発生しました");
                } finally {
                  setLoading(false);
                }
              }}
              className="px-5 py-2 bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-50"
            >
              接続テスト実行
            </button>
          )}
        </div>

        {message && <p className="text-sm text-blue-700">{message}</p>}
      </form>
    </div>
  );
}
