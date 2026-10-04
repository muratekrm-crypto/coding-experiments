// Regression: the city's data / exclusion modules must be BUNDLED by a production build.
// (An optional-chained `import.meta.glob?.()` is never transformed by Vite: the built app then
// shipped with no buildings, roads, trees or exclusions while dev and the unit tests looked fine.)
import { describe, it, expect } from 'vitest';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const root = fileURLToPath(new URL('../../../', import.meta.url));

describe('production bundle', () => {
  it('city sources never use import.meta.glob (optional-chained globs are not transformed)', () => {
    for (const f of ['sources.js', 'exclusions.js', 'index.js', 'sourceWorker.js']) {
      const src = readFileSync(new URL(`./${f}`, import.meta.url), 'utf8');
      expect(src.replace(/\/\/.*$/gm, ''), f).not.toMatch(/import\.meta\.glob/);
    }
  });

  it('a Vite build of the city bundles the data loaders, exclusions and airfield outlines', { timeout: 120000 }, async () => {
    const { build } = await import('vite');
    const out = await build({
      root,
      configFile: false,
      logLevel: 'silent',
      mode: 'production',
      worker: { format: 'es' },
      build: {
        write: false,
        target: 'es2022',
        minify: false,
        reportCompressedSize: false,
        lib: { entry: fileURLToPath(new URL('./index.js', import.meta.url)), formats: ['es'], fileName: 'city' },
        rollupOptions: { external: ['three'] },
      },
    });
    const outputs = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
    // main-thread code (chunks) vs worker bundles (emitted as assets)
    const main = outputs.filter((o) => o.type === 'chunk').map((o) => o.code).join('\n');
    const all = outputs.map((o) => (o.type === 'chunk' ? o.code : String(o.source))).join('\n');
    expect(all).not.toMatch(/import\.meta\.glob/);
    expect(main).toContain('buildings.bin: bad magic'); // src/data/buildings.js (main-thread fallback)
    expect(main).toContain('roads.bin: bad magic'); // src/data/roads.js
    expect(main).toContain('loadLandcover: unsupported source'); // src/data/landcover.js
    expect(main).toContain('bay-bridge-west'); // src/world/landmarks/exclusions.js
    expect(main).toContain('Harvey Milk Terminal 1'); // src/world/airports/exclusions.js
    expect(main).toContain('SFO airfield'); // src/world/airports/flatten.js
    // the decode worker is emitted with the data loaders inside
    const worker = outputs.filter((o) => o.type === 'asset' && /sourceWorker/.test(o.fileName)).map((o) => String(o.source)).join('\n');
    expect(worker).toContain('buildings.bin: bad magic');
    expect(worker).toContain('loadLandcover: unsupported source');
  });
});
