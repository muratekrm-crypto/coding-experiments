/** Serves folders to the browser of a tool. Refuses the file types that the real viewer refuses, so that a mistake shows here. */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';

/** Every type the game may use: docs/architecture.md, section 13. */
const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json',
  txt: 'text/plain; charset=utf-8', csv: 'text/csv', svg: 'image/svg+xml', xml: 'application/xml', wasm: 'application/wasm',
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav',
  webm: 'video/webm', mp4: 'video/mp4', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', pdf: 'application/pdf',
};

/**
 * On a free port; the first folder that has a file wins. `answers` are functions for addresses that are no files:
 * the page gets its answer when the function is done.
 */
export async function serve(folders, answers = {}) {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://page').pathname).replace(/\/$/, '/index.html');
    if (answers[path]) {
      await answers[path]();
      return void response.writeHead(204).end();
    }
    const type = TYPES[extname(path).slice(1)];
    if (!type) return void response.writeHead(415).end();
    const file = folders.map((folder) => find(folder, path)).find(Boolean);
    if (!file) return void response.writeHead(404).end();
    response.writeHead(200, { 'content-type': type, 'content-length': file.size, 'cache-control': 'no-store' });
    createReadStream(file.path).pipe(response);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/`,
    close() {
      server.closeAllConnections();
      server.close();
    },
  };
}

function find(folder, name) {
  const path = join(folder, normalize(name));
  if (!path.startsWith(folder + sep)) return null;
  const stats = statSync(path, { throwIfNoEntry: false });
  return stats?.isFile() ? { path, size: stats.size } : null;
}
