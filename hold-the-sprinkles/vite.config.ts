import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

// Three builds from one source tree:
//   vite build               -> dist/       production, no test hooks
//   vite build --mode test   -> dist-test/  same game plus window.__hts (see src/testhooks)
//   vite build --mode demo   -> dist-demo/  the production game for a hosted preview page: three.js and the
//                                           fonts load from the jsDelivr CDN at the exact versions pinned in
//                                           package.json, so the upload holds only the game's own code
//                                           (docs/DECISIONS.md, D201). The game itself makes no network requests.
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

export default defineConfig(({ mode }) => {
  const hooks = mode !== 'production' && mode !== 'demo';
  return {
    base: './',
    define: {
      __TEST_HOOKS__: JSON.stringify(hooks),
    },
    plugins: mode === 'demo' ? [demo()] : [],
    build: {
      outDir: mode === 'test' ? 'dist-test' : mode === 'demo' ? 'dist-demo' : 'dist',
      target: 'es2022',
      sourcemap: mode === 'test',
      chunkSizeWarningLimit: 1500,
      reportCompressedSize: true,
      rollupOptions: mode === 'demo' ? { external: Object.keys(THREE_MODULES) } : {},
    },
    worker: { format: 'es' as const },
    server: { port: 5173, strictPort: true, host: '127.0.0.1' },
    preview: { port: mode === 'test' ? 4317 : 4318, strictPort: true, host: '127.0.0.1' },
  };
});
