// table-apps: 豆図表テスト + 表計算アプリ 静的配信（依存なし）
// PORT 既定 3009 / HOST 既定 127.0.0.1（Cloudflare Tunnel 前提）
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const PORT = Number(process.env.PORT || 3009);
const HOST = process.env.HOST || '127.0.0.1';
const UI = 'table-apps-v1';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };

const INDEX = `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>表アプリ</title>
<style>body{font-family:sans-serif;margin:2rem;line-height:1.8}a{display:block;font-size:1.2rem;margin:.6rem 0}</style>
</head><body><h1>表アプリ</h1>
<a href="/mamezu-table-test/">豆図 表テストアプリ</a>
<a href="/spreadsheet/">表計算アプリ</a>
</body></html>`;

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/api/health') {
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(JSON.stringify({ ok: true, app: 'table-apps', ui: UI, port: PORT, routes: ['/mamezu-table-test/', '/spreadsheet/'] }));
    }
    if (path === '/') {
      res.writeHead(200, { 'content-type': TYPES['.html'] });
      return res.end(INDEX);
    }
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end('forbidden'); }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('not found');
  }
}).listen(PORT, HOST, () => console.log(`table-apps ${UI} http://${HOST}:${PORT}/`));
