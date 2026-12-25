import { readFileSync } from 'node:fs';
import { createLogger, defineConfig, type Logger, type Plugin } from 'vite';
import { fromDiskScript, noScriptHtml } from './src/app/fromdisk.ts';

// Four builds from one source tree:
//   vite build               -> dist/       production, no test hooks
//   vite build --mode test   -> dist-test/  same game plus window.__hts (see src/testhooks)
//   vite build --mode demo   -> dist-demo/  the production game for a hosted preview page: three.js and the
//                                           fonts load from the jsDelivr CDN at the exact versions pinned in
//                                           package.json, so the upload holds only the game's own code
//                                           (docs/DECISIONS.md, D201). The game itself makes no network requests.
//   vite build --mode trial  -> dist-trial/ the trial shift: the production game, over after zone 3 with a card that says so
//                                           (src/app/trial.ts). Its saves are the full game's.
// Relative base so the build runs from any static host or from a desktop wrapper.

const PKG = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { dependencies: Record<string, string> };
const CDN = 'https://cdn.jsdelivr.net/npm/';
/** The three.js modules the game imports, by the specifier it imports them with. */
const THREE_MODULES: Record<string, string> = {
  three: 'build/three.module.min.js',
  'three/examples/jsm/utils/BufferGeometryUtils.js': 'examples/jsm/utils/BufferGeometryUtils.js',
};
const SEARCH =
  'A first-person 3D incremental game in the browser: remove exactly 31,415,926 sprinkles from a giant glazed donut, starting with a pair of tweezers. ' +
  'Walk the donut, buy tools and crews from a catalog, finish zones and fill order tickets until the last sprinkle. ' +
  'An idle or clicker game played on foot, in a diner kitchen.';

/** The hosted preview's differences from the production build (mode demo only). */
function demo(): Plugin {
  const version = (name: string): string => {
    const v = PKG.dependencies[name];
    if (!v || !/^\d+\.\d+\.\d+$/.test(v)) throw new Error(`demo build: ${name} must be pinned to an exact version in package.json`);
    return v;
  };
  const imports = Object.fromEntries(Object.entries(THREE_MODULES).map(([spec, path]) => [spec, `${CDN}three@${version('three')}/${path}`]));
  return {
    name: 'hts-demo',
    enforce: 'pre',
    transform(code, id) {
      if (!id.replace(/\\/g, '/').endsWith('/src/ui/fonts.css')) return null;
      return code.replace(/\.\.\/\.\.\/node_modules\/(@fontsource\/[a-z0-9-]+)\//g, (_m, pkg: string) => `${CDN}${pkg}@${version(pkg)}/`);
    },
    transformIndexHtml(html) {
      return html
        .replace('</title>', `</title>\n    <meta name="claude:search" content="${SEARCH}" />`)
        .replace('<script type="module"', `<script type="importmap">${JSON.stringify({ imports })}</script>\n    <script type="module"`);
    },
  };
}

/**
 * The words of the string tables that the page must say without the game's code: opened straight from the disk, and
 * with scripts switched off (src/app/fromdisk.ts). In every build and on the dev server.
 */
function saidByThePage(): Plugin {
  return {
    name: 'hts-said-by-the-page',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('</title>', `</title>\n    <script>${fromDiskScript()}</script>`).replace('<noscript></noscript>', `<noscript>${noScriptHtml()}</noscript>`),
    },
  };
}

/**
 * A build that warns fails (docs/SPEC.md, verification layer 1: "production build with no errors and no warnings").
 * Vite itself ends well after a warning, and one went unseen in the check's log for days (docs/DECISIONS.md, D454).
 */
function noWarnings(): { logger: Logger; plugin: Plugin } {
  const logger = createLogger();
  const said: string[] = [];
  for (const kind of ['warn', 'warnOnce'] as const) {
    const say = logger[kind].bind(logger);
    logger[kind] = (msg, options) => {
      said.push(msg.trim());
      say(msg, options);
    };
  }
  return {
    logger,
    plugin: {
      name: 'hts-no-warnings',
      apply: 'build',
      closeBundle() {
        if (said.length) throw new Error(`the build warned ${said.length} time(s), and a warning is a failure here:\n${said.join('\n')}`);
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const quiet = noWarnings();
  const hooks = mode !== 'production' && mode !== 'demo' && mode !== 'trial';
  return {
    base: './',
    define: {
      __TEST_HOOKS__: JSON.stringify(hooks),
      __TRIAL__: JSON.stringify(mode === 'trial'),
    },
    customLogger: quiet.logger,
    plugins: mode === 'demo' ? [demo(), saidByThePage(), quiet.plugin] : [saidByThePage(), quiet.plugin],
    build: {
      outDir: mode === 'test' ? 'dist-test' : mode === 'demo' ? 'dist-demo' : mode === 'trial' ? 'dist-trial' : 'dist',
      target: 'es2022',
      sourcemap: mode === 'test',
      // Vite's notice counts minified bytes before gzip. The brief's budget is 1.5 MB after it, about 4.8 MB before it
      // at this code's ratio (1,579 kB to 489 kB in December 2026), so the notice speaks up a little short of that.
      chunkSizeWarningLimit: 4500,
      reportCompressedSize: true,
      rollupOptions: mode === 'demo' ? { external: Object.keys(THREE_MODULES) } : {},
    },
    worker: { format: 'es' as const },
    server: { port: 5173, strictPort: true, host: '127.0.0.1' },
    preview: { port: mode === 'test' ? 4317 : 4318, strictPort: true, host: '127.0.0.1' },
  };
});
