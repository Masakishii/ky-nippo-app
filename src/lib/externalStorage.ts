import { prisma } from "@/lib/prisma";
import { decryptJson } from "@/lib/crypto";

export interface ExternalSyncParams {
  scopeKey: string;
  relativePath: string;
  content: Buffer | string;
  contentType?: string;
}

export function normalizeScopeKey(s: string): string {
  return String(s || "item").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64);
}

function joinCleanPath(...parts: string[]): string {
  return parts
    .flatMap((p) => String(p || "").split("/"))
    .map((seg) => seg.trim())
    .filter((seg) => seg && seg !== "." && seg !== "..")
    .join("/");
}

export async function uploadToNextcloud(
  creds: Record<string, string>,
  fullRelPath: string,
  buf: Buffer,
  contentType: string
): Promise<void> {
  const user = (creds.user || "").trim();
  const pass = creds.pass || "";
  let baseUrl = (creds.url || "").trim().replace(/\/+$/, "");

  if (!baseUrl || !user || !pass) {
    throw new Error("Nextcloud の URL・ログイン名・アプリパスワードが不足しています");
  }
  if (!baseUrl.includes("/remote.php/dav/")) {
    baseUrl = `${baseUrl}/remote.php/dav/files/${encodeURIComponent(user)}`;
  }

  const authHeader = "Basic " + Buffer.from(`${user}:${pass}`, "utf8").toString("base64");
  const segments = joinCleanPath(fullRelPath).split("/").filter(Boolean);
  if (segments.length === 0) throw new Error("保存先パスが空です");

  // 親フォルダを順に作成 (MKCOL)
  let currentUrl = baseUrl;
  for (let i = 0; i < segments.length - 1; i++) {
    currentUrl += "/" + encodeURIComponent(segments[i]);
    const mkRes = await fetch(currentUrl, {
      method: "MKCOL",
      headers: { Authorization: authHeader },
    });
    // 201:作成済, 405:既存, 301/200:既存扱い
    if (![200, 201, 204, 301, 405].includes(mkRes.status)) {
      const errText = await mkRes.text().catch(() => "");
      throw new Error(`Nextcloud MKCOL失敗 (${mkRes.status}): ${errText.slice(0, 120)}`);
    }
  }

  const fileUrl = currentUrl + "/" + encodeURIComponent(segments[segments.length - 1]);
  const putRes = await fetch(fileUrl, {
    method: "PUT",
    headers: {
      Authorization: authHeader,
      "Content-Type": contentType,
    },
    body: new Uint8Array(buf),
  });

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => "");
    throw new Error(`Nextcloud PUT失敗 (${putRes.status}): ${errText.slice(0, 120)}`);
  }
}

export async function uploadToSharePoint(
  creds: Record<string, string>,
  fullRelPath: string,
  buf: Buffer,
  contentType: string
): Promise<void> {
  const tenantId = (creds.tenantId || creds.tenant_id || "").trim();
  const clientId = (creds.clientId || creds.client_id || "").trim();
  const clientSecret = (creds.clientSecret || creds.client_secret || "").trim();
  const siteUrl = (creds.siteUrl || creds.site_url || creds.url || "").trim();
  let siteId = (creds.siteId || creds.site_id || "").trim();

  if (!tenantId || !clientId || !clientSecret || (!siteUrl && !siteId)) {
    throw new Error("SharePoint の Tenant ID / Client ID / Client Secret / サイトURL が不足しています");
  }

  // 1. OAuth2 アクセストークン取得
  const tokenRes = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        scope: "https://graph.microsoft.com/.default",
        grant_type: "client_credentials",
      }),
    }
  );
  const tokenData = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(`SharePoint 認証失敗 (${tokenRes.status}): ${tokenData.error_description || tokenData.error || "不明"}`);
  }
  const accessToken = String(tokenData.access_token);

  // 2. Site ID 解決
  if (!siteId) {
    const u = new URL(siteUrl);
    const cleanPathname = u.pathname.replace(/\/+$/, "");
    const resolveEndpoint =
      cleanPathname && cleanPathname !== "/"
        ? `https://graph.microsoft.com/v1.0/sites/${u.hostname}:${cleanPathname}`
        : `https://graph.microsoft.com/v1.0/sites/${u.hostname}`;
    const siteRes = await fetch(resolveEndpoint, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const siteData = await siteRes.json().catch(() => ({}));
    if (!siteRes.ok || !siteData.id) {
      throw new Error(`SharePoint サイト取得失敗 (${siteRes.status}): ${siteData.error?.message || "URLを確認してください"}`);
    }
    siteId = String(siteData.id);
  }

  const encodedPath = joinCleanPath(fullRelPath)
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");

  // 3. ファイルアップロード（4MB以下は直接PUT、4MB超はUpload Session）
  if (buf.byteLength <= 4 * 1024 * 1024) {
    const putUrl = `https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/drive/root:/${encodedPath}:/content`;
    const putRes = await fetch(putUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": contentType,
      },
      body: new Uint8Array(buf),
    });
    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      throw new Error(`SharePoint アップロード失敗 (${putRes.status}): ${errData.error?.message || "権限を確認してください"}`);
    }
  } else {
    const sessUrl = `https://graph.microsoft.com/v1.0/sites/${encodeURIComponent(siteId)}/drive/root:/${encodedPath}:/createUploadSession`;
    const sessRes = await fetch(sessUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        item: { "@microsoft.graph.conflictBehavior": "replace" },
      }),
    });
    const sessData = await sessRes.json().catch(() => ({}));
    if (!sessRes.ok || !sessData.uploadUrl) {
      throw new Error(`SharePoint セッション作成失敗 (${sessRes.status})`);
    }
    const chunkSize = 327680 * 10; // 約3.2MB
    for (let offset = 0; offset < buf.byteLength; offset += chunkSize) {
      const end = Math.min(offset + chunkSize, buf.byteLength);
      const chunk = buf.subarray(offset, end);
      const cRes = await fetch(sessData.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Length": String(chunk.byteLength),
          "Content-Range": `bytes ${offset}-${end - 1}/${buf.byteLength}`,
        },
        body: new Uint8Array(chunk),
      });
      if (!cRes.ok && cRes.status !== 202) {
        throw new Error(`SharePoint 分割アップロード失敗 (${cRes.status})`);
      }
    }
  }
}

export async function testExternalStorage(
  provider: string,
  remotePath: string,
  creds: Record<string, string>
): Promise<void> {
  const fullPath = joinCleanPath(remotePath || "KY-Nippo", ".ky_nippo_connection_test.txt");
  const buf = Buffer.from(`KY-Nippo connection test: ${new Date().toISOString()}\n`, "utf8");
  if (provider === "nextcloud") {
    await uploadToNextcloud(creds, fullPath, buf, "text/plain; charset=utf-8");
  } else if (provider === "sharepoint") {
    await uploadToSharePoint(creds, fullPath, buf, "text/plain; charset=utf-8");
  } else {
    throw new Error(`未対応のプロバイダです: ${provider}`);
  }
}

export async function syncToExternalStorage(params: ExternalSyncParams): Promise<void> {
  const scopeKey = normalizeScopeKey(params.scopeKey);
  const configs = await prisma.storageSyncConfig.findMany({
    where: {
      scopeKey,
      isActive: true,
      provider: { in: ["nextcloud", "sharepoint"] },
    },
  });
  if (!configs.length) return;

  const buf = typeof params.content === "string" ? Buffer.from(params.content, "utf8") : params.content;
  const contentType = params.contentType || "application/octet-stream";

  await Promise.allSettled(
    configs.map(async (cfg) => {
      try {
        const creds = decryptJson<Record<string, string>>(cfg.credentialsEnc);
        const fullPath = joinCleanPath(cfg.remotePath || "KY-Nippo", params.relativePath);
        if (cfg.provider === "nextcloud") {
          await uploadToNextcloud(creds, fullPath, buf, contentType);
        } else if (cfg.provider === "sharepoint") {
          await uploadToSharePoint(creds, fullPath, buf, contentType);
        }
        await prisma.storageSyncConfig.update({
          where: { id: cfg.id },
          data: { lastSyncAt: new Date(), lastStatus: `OK: ${params.relativePath}` },
        });
      } catch (e: any) {
        const msg = String(e?.message || e || "sync failed").slice(0, 240);
        await prisma.storageSyncConfig.update({
          where: { id: cfg.id },
          data: { lastSyncAt: new Date(), lastStatus: `ERR: ${msg}` },
        }).catch(() => {});
      }
    })
  );
}
