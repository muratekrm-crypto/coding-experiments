// Bundles the game into one self-contained HTML file.
//   node tools/build.mjs            src/main.ts       -> dist/index.html
//   node tools/build.mjs proto      src/proto/main.ts -> dist/proto.html
//   --watch   build again on every change      --dev   readable code with an inline source map
//   --names  as small as ever, but functions keep their names: for `tools/play/hitch.mjs`
//   --out f.html   write there instead: a copy to test, while others build into dist/
// Both write to dist/index.dev.html (dist/proto.dev.html …), so that the file to be shared is only ever written by a plain build.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The licences ask that this goes with every copy. Which packages end up in the bundle: docs/credits.md. */
const NOTICE = '/*! Third-party software built into this file.\n\n' + ['pixi.js/LICENSE', 'colord/LICENSE.md', 'earcut/LICENSE', 'eventemitter3/LICENSE', 'ismobilejs/LICENSE', 'parse-svg-path/LICENSE']
  .map((file) => `== ${file.split('/')[0]} ==\n${readFileSync(join(ROOT, 'node_modules', file), 'utf8').trim()}`).join('\n\n') + '\n*/';

export const LOADERS = {
  '.ttf': 'dataurl', '.woff2': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl',
  '.glsl': 'text', '.vert': 'text', '.frag': 'text',
};

export function entryOf(name = 'index', dev = false) {
  const entry = name === 'index' ? 'src/main.ts' : `src/${name}/main.ts`;
  if (!existsSync(join(ROOT, entry))) throw new Error(`No entry point ${entry}`);
  return { entry: join(ROOT, entry), out: join(ROOT, 'dist', `${name}${dev ? '.dev' : ''}.html`) };
}

function page(js) {
  const template = readFileSync(join(ROOT, 'src/index.template.html'), 'utf8');
  // Inside a <script> only these sequences could end or confuse it. In JavaScript they occur only in strings and regexes.
  const safe = js.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  return template.replace('<!--SCRIPT-->', () => `<script>\n${safe}</script>`);
}

function options(name, dev, to, names) {
  const { entry, out: usual } = entryOf(name, dev);
  const out = to ? resolve(to) : usual;
  return {
    absWorkingDir: ROOT,
    entryPoints: [entry],
    bundle: true,
    write: false,
    outfile: out.replace(/\.html$/, '.js'),
    format: 'iife',
    platform: 'browser',
    target: ['es2022', 'chrome109', 'firefox115', 'safari16.4'],
    charset: 'utf8',
    minify: !dev && !names,
    minifyWhitespace: !dev,
    sourcemap: dev ? 'inline' : false,
    legalComments: 'none',
    banner: { js: NOTICE },
    loader: LOADERS,
    logLevel: 'warning',
    plugins: [
      {
        name: 'html',
        setup(build) {
          let t = 0;
          build.onStart(() => void (t = performance.now()));
          build.onEnd((result) => {
            if (result.errors.length || !result.outputFiles) return;
            const js = result.outputFiles.find((f) => f.path.endsWith('.js'));
            const html = page(js.text);
            mkdirSync(dirname(out), { recursive: true });
            // Swap in one move, so that a tool never opens a half-written page.
            writeFileSync(out + '.tmp', html);
            renameSync(out + '.tmp', out);
            const kb = Math.round(Buffer.byteLength(html) / 1024);
            console.log(`${relative(ROOT, out)}  ${kb} KB  ${Math.round(performance.now() - t)} ms`);
          });
        },
      },
    ],
  };
}

export async function build(name = 'index', { dev = false, out, names = false } = {}) {
  await esbuild.build(options(name, dev, out, names));
  return out ? resolve(out) : entryOf(name, dev).out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--out');
  const [, out] = at < 0 ? [] : args.splice(at, 2);
  const names = args.filter((a) => !a.startsWith('-'));
  const dev = args.includes('--dev') || args.includes('--watch');
  try {
    for (const name of names.length ? names : ['index']) {
      if (args.includes('--watch')) {
        const ctx = await esbuild.context(options(name, dev));
        await ctx.watch();
        console.log(`Watching ${relative(ROOT, entryOf(name).entry)}, writing ${relative(ROOT, entryOf(name, dev).out)}`);
      } else await build(name, { dev, out, names: args.includes('--names') });
    }
  } catch (e) {
    if (!e.errors) console.error(e.message); // esbuild has printed its own
    process.exit(1);
  }
}
