// Bundles src/main.js (+ imported CSS) into ONE self-contained file: dist/index.html.
// The single file opens directly from disk (file://) — no server needed to play.
//   node tools/build.mjs            -> minified production build
//   node tools/build.mjs --dev      -> unminified, inline sourcemap (used by tools/dev.mjs)
//   node tools/build.mjs --dev --entry src/dev/sandbox-cars.js --out dist/sandbox-cars.html   -> module sandbox page
import * as esbuild from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function build({ dev = false, entry = 'src/main.js', out = 'dist/index.html' } = {}) {
  const t0 = performance.now();
  const result = await esbuild.build({
    entryPoints: [path.join(root, entry)],
    bundle: true,
    format: 'iife',
    target: ['es2022'],
    minify: !dev,
    sourcemap: dev ? 'inline' : false,
    write: false,
    outdir: path.join(root, 'dist'),
    loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.svg': 'text', '.glsl': 'text', '.json': 'json' },
    define: { __DEV__: dev ? 'true' : 'false' },
    logLevel: 'warning',
  });
  let js = '', css = '';
  for (const f of result.outputFiles) {
    if (f.path.endsWith('.js')) js += f.text;
    else if (f.path.endsWith('.css')) css += f.text;
  }
  const template = await readFile(path.join(root, 'index.html'), 'utf8');
  // Escape "</script" sequences inside the bundle so the inline script cannot terminate early.
  const safeJs = js.replace(/<\/script/gi, '<\\/script');
  const html = template
    .replace('/*__INLINE_CSS__*/', () => css)
    .replace('/*__INLINE_JS__*/', () => safeJs);
  await mkdir(path.join(root, 'dist'), { recursive: true });
  await mkdir(path.dirname(path.join(root, out)), { recursive: true });
  await writeFile(path.join(root, out), html);
  const kb = (Buffer.byteLength(html) / 1024).toFixed(0);
  console.log(`built ${out} (${kb} KB) in ${(performance.now() - t0).toFixed(0)} ms${dev ? ' [dev]' : ''}`);
  return { bytes: Buffer.byteLength(html) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2);
  const val = (n, d) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
  build({ dev: a.includes('--dev'), entry: val('--entry', 'src/main.js'), out: val('--out', 'dist/index.html') })
    .catch((e) => { console.error(e); process.exit(1); });
}
