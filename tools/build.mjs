// Single-file bundler: esbuild -> one self-contained HTML (works from file://, no network needed).
//
//   node tools/build.mjs                         -> dist/index.html  (minified production build of src/main.js)
//   node tools/build.mjs --dev                   -> dist/index.html  (unminified + inline sourcemap)
//   node tools/build.mjs --entry src/dev/x.js --out .scratch/x/index.html --title "X" --dev
//   node tools/build.mjs --watch ...             -> rebuild on change
import { build, context } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };

const dev = flag('dev') || flag('watch');
const entry = resolve(root, opt('entry', 'src/main.js'));
const out = resolve(root, opt('out', 'dist/index.html'));
const title = opt('title', 'Piston Cup Championship — Los Angeles International Speedway');
const templatePath = resolve(root, opt('template', 'src/index.template.html'));

function assemble(js) {
  const tpl = existsSync(templatePath) ? readFileSync(templatePath, 'utf8')
    : '<!doctype html><html><head><meta charset="utf-8"><title>{{TITLE}}</title></head><body><canvas id="view"></canvas><div id="ui"></div><script>{{SCRIPT}}</script></body></html>';
  // </script> inside the bundle would terminate the tag early.
  const safe = js.replace(/<\/script/gi, '<\\/script');
  return tpl.replace('{{TITLE}}', title).replace('{{SCRIPT}}', () => safe);
}

const common = {
  entryPoints: [entry],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  write: false,
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  legalComments: 'none',
  logLevel: 'info',
  define: { 'process.env.NODE_ENV': JSON.stringify(dev ? 'development' : 'production') },
  loader: { '.glsl': 'text', '.vert': 'text', '.frag': 'text' },
};

function emit(result) {
  const js = result.outputFiles[0].text;
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, assemble(js));
  console.log(`[build] ${relative(root, entry)} -> ${relative(root, out)}  (${(js.length / 1024).toFixed(0)} KB js, ${dev ? 'dev' : 'prod'})`);
}

if (flag('watch')) {
  const ctx = await context({ ...common, plugins: [{ name: 'emit', setup(b) { b.onEnd((r) => { if (r.outputFiles) emit(r); }); } }] });
  await ctx.watch();
  console.log('[build] watching…');
} else {
  emit(await build(common));
}
