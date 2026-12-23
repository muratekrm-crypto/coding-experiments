/** A small file server. It answers like the place where the game will be published: below a path, with a strict content policy, own files only. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.map': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.webm': 'video/webm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };

export const POLICY = ["default-src 'none'", "script-src 'self' 'unsafe-inline' blob:", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'", "font-src 'self' data: blob:", "img-src 'self' data: blob:", "media-src 'self' data: blob:", "connect-src 'self' data: blob:", "frame-src 'self'"].join('; ');

const FRAME = '<!DOCTYPE html><title>frame</title><style>html,body{margin:0;height:100%;overflow:hidden}iframe{border:0;display:block;width:100%;height:100%}</style><iframe sandbox="allow-scripts allow-pointer-lock" allow="autoplay; fullscreen" src="index.html#test"></iframe>';

/** @param {{dirs: string[], base?: string, port?: number, page?: (html: string) => string, also?: (url: string, req, res) => boolean}} o  The first folder that has the file wins. */
export function serve({ dirs, base = '/some/folder/', port = 0, page = h => h, also }) {
  const server = http.createServer((req, res) => {
    let url; try { url = decodeURIComponent(req.url.split(/[?#]/)[0]); } catch { res.writeHead(400); return res.end(); }
    const head = { 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
    if (!url.startsWith(base)) { res.writeHead(url === '/' ? 302 : 404, url === '/' ? { location: base } : head); return res.end(); }
    const name = url.slice(base.length) || 'index.html';
    if (also?.(name, req, res)) return;
    if (name === '__frame') { res.writeHead(200, { ...head, 'content-type': TYPES['.html'] }); return res.end(FRAME); }
    const file = dirs.map(d => path.resolve(d, name)).find((f, i) => f.startsWith(path.resolve(dirs[i]) + path.sep) && fs.existsSync(f) && fs.statSync(f).isFile());
    if (!file) { res.writeHead(404, head); return res.end(); }
    const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    if (type.startsWith('text/html')) { res.writeHead(200, { ...head, 'content-type': type, 'content-security-policy': POLICY }); return res.end(page(fs.readFileSync(file, 'utf8'))); }
    res.writeHead(200, { ...head, 'content-type': type, 'content-length': fs.statSync(file).size });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok, no) => {
    server.once('error', no);
    server.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${server.address().port}${base}`, close: () => { server.closeAllConnections(); server.close(); } }));
  });
}
