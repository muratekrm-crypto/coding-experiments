/** Serves the project to the test browser: through Vite from the sources, or a finished build. */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { SourceMap } from 'node:module';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));

/** A build has to work under a path nobody knows beforehand, so it never gets to see `/`. */
const SOMEWHERE = '/some/where/';

const TYPES = {
  html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css',
  json: 'application/json', txt: 'text/plain; charset=utf-8', svg: 'image/svg+xml', png: 'image/png',
  jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif', wasm: 'application/wasm', woff2: 'font/woff2',
  woff: 'font/woff', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', mp4: 'video/mp4', webm: 'video/webm',
};

/**
 * `url` ends with a slash. `locate` turns addresses inside a message into files and lines of the
 * sources, because the browser counts lines in what Vite made of them.
 * @returns {Promise<{ url: string, locate(message: string): string, close(): Promise<void> }>}
 */
export async function serve({ dist = null } = {}) {
  return dist === null ? serveSources() : serveFolder(resolve(dist));
}

async function serveSources() {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({
    root: ROOT,
    configFile: join(ROOT, 'vite.config.ts'),
    logLevel: 'error',
    clearScreen: false,
    // Unknown addresses have to be a 404. The default answers them with index.html.
    appType: 'mpa',
    // node_modules is shared by links, so nothing may be written there.
    cacheDir: join(ROOT, '.vite', 'tools'),
    // three is a module already. Without the bundling step there is no cache two runs could fight
    // over, and no reload in the middle of a test when a new import turns up.
    optimizeDeps: { noDiscovery: true, include: [] },
    // Nothing may change a page while it is being tested. The socket stays, or Vite's client complains.
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null, forwardConsole: false, open: false },
  });
  await vite.listen();
  const { port } = vite.httpServer.address();
  const url = `http://127.0.0.1:${port}/`;
  const { moduleGraph } = vite.environments.client;
  const locate = (message) => message.replaceAll(new RegExp(`${url}([^\\s:)]*)(?::(\\d+))?(?::(\\d+))?`, 'g'),
    (_, path, line, column) => {
      if (line === undefined) return path;
      const map = moduleGraph.urlToModuleMap.get(`/${path}`)?.transformResult?.map;
      const entry = map?.mappings ? new SourceMap(map).findEntry(Number(line) - 1, Number(column ?? 1) - 1) : {};
      return `${path}:${entry.originalLine === undefined ? line : entry.originalLine + 1}`;
    });
  return { url, locate, close: () => vite.close() };
}

async function serveFolder(folder) {
  if (!statSync(folder, { throwIfNoEntry: false })?.isDirectory()) throw new Error(`There is no folder ${folder}`);
  const server = createServer((request, response) => {
    const refuse = () => response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    let path;
    try {
      path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {
      return refuse();
    }
    if (!path.startsWith(SOMEWHERE)) return refuse();
    let file = resolve(folder, path.slice(SOMEWHERE.length));
    if (file !== folder && !file.startsWith(folder + sep)) return refuse();
    if (path.endsWith('/')) file = join(file, 'index.html');
    const type = TYPES[extname(file).slice(1).toLowerCase()];
    const info = statSync(file, { throwIfNoEntry: false });
    if (type === undefined || !info?.isFile()) return refuse();
    response.writeHead(200, { 'content-type': type, 'content-length': info.size, 'cache-control': 'no-store' });
    createReadStream(file).pipe(response);
  });
  await new Promise((done, failed) => server.once('error', failed).listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${server.address().port}${SOMEWHERE}`;
  return {
    url,
    locate: (message) => message.replaceAll(url, ''),
    close: () => new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections();
    }),
  };
}
