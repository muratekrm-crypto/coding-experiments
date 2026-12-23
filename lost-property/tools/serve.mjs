#!/usr/bin/env node
/**
 * Serves the game for development, builds again when a file changes and reloads the page.
 *   node tools/serve.mjs [--port 5173] [--fixture]
 * Builds into .play/dev, so dist/ stays what `build` made of it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { buildGame } from './build.mjs';
import { root } from './lib/files.mjs';
import { Problem, command, parse, started } from './lib/args.mjs';
import { serve } from './lib/static.mjs';

const RELOAD = `<script>new EventSource('__changes').onmessage = () => location.reload();</script></body>`;

export async function dev({ port = 5173, fixture = false, out = path.join(root, '.play/dev'), log = console.log } = {}) {
  const open = new Set(); let timer, busy = Promise.resolve();
  const make = () => busy = busy.then(async () => {
    const t = performance.now();
    try { const r = await buildGame({ out, dev: true, fixture }); log(`built in ${Math.round(performance.now() - t)} ms${r.standIn ? ' (stand-in, not the game)' : ''}`); for (const res of open) res.write('data: now\n\n'); } catch (e) { log(e.message); }
  });
  await make();
  const watchers = ['src', 'strings', 'assets', 'index.html', 'tests/play/fixture'].map(p => path.join(root, p)).filter(p => fs.existsSync(p))
    .map(p => fs.watch(p, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(make, 120); }));
  const server = await serve({
    dirs: [out], base: '/game/', port, page: h => h.replace('</body>', RELOAD),
    also(name, req, res) { if (name !== '__changes') return false; res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write(':\n\n'); open.add(res); req.on('close', () => open.delete(res)); return true; },
  });
  return { url: server.url, close() { clearTimeout(timer); watchers.forEach(w => w.close()); server.close(); } };
}

if (started(import.meta)) await command(async () => {
  const { opt } = parse(process.argv.slice(2), { port: 1, fixture: 0 });
  const s = await dev({ port: Number(opt.port ?? 5173), fixture: opt.fixture }).catch(e => { throw e.code === 'EADDRINUSE' ? new Problem(`Port ${opt.port ?? 5173} is taken; choose another with --port.`) : e; });
  console.log(`${s.url}   (test hooks: ${s.url}#test)   Ctrl+C stops it.`); await new Promise(() => {});
});
