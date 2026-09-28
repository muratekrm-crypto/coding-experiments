// Static server. `node tools/serve.mjs` (project root, :5173) | `--dist` (dist/) | PORT=0 for a free port.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2',
  '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.pak': 'application/octet-stream', '.avif': 'image/avif', '.gif': 'image/gif' };
export function startServer({ dist = false, port = 5173, quiet = false } = {}) {
  const root = dist ? path.join(ROOT, 'dist') : ROOT;
  const server = http.createServer((req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.normalize(path.join(root, p));
      if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
      // Read the whole file, then send exactly what was read: agents regenerate data files while tests run,
      // and a streamed file that changes size after stat() left the browser waiting forever for the missing
      // bytes of content-length (intermittent page-load stalls).
      fs.readFile(file, (err, buf) => {
        if (err) { res.writeHead(err.code === 'ENOENT' || err.code === 'EISDIR' ? 404 : 500, { 'content-type': 'text/plain' }).end('not found: ' + p); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'content-length': buf.length, 'cache-control': 'no-store' });
        res.end(buf);
      });
    } catch (e) { res.writeHead(500).end(String(e)); }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => { const a = server.address().port; if (!quiet) console.log(`[serve] ${dist ? 'dist' : 'dev'}: http://127.0.0.1:${a}/`); resolve({ port: a, close: () => new Promise((r) => server.close(() => r())) }); });
  });
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) startServer({ dist: process.argv.includes('--dist'), port: process.env.PORT !== undefined ? Number(process.env.PORT) : 5173 });
