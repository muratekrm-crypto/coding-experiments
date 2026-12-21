// Nothing from elsewhere, nothing sent anywhere (job M7-3). The brief's out-of-scope list: "Accounts, servers,
// leaderboards, analytics, telemetry, advertising, in-app purchases." and "Any asset you did not make, other than
// open-licence fonts."; the saves: "Do not register a service worker"; TECH-004: the production build runs "with
// no server and no network requests". This is the static half of the rule, so that a later change cannot break it
// unseen: the source, the page and the production bundle open no connection and name no address outside the page
// but the namespace names below, and the build holds only the game's own kinds of file, with the notices and
// licences that the others' work in it asks every copy to carry (licences.txt). The browser half (every request of
// a played production build) is tests/e2e/offline.spec.ts.
//
// The bundle read is dist/ when it is newer than every source file (npm run check and verify build it just before
// this step), else a production build made here in a temporary folder and removed afterwards.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

/** Every file under a folder, as paths from the project's root with forward slashes. */
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p.split(sep).join('/')];
  });
}

/** A source file's code without its comments (a `//` after a colon, as in an address, is kept). */
function code(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

/**
 * The only addresses the game's text may hold, each with why it is harmless. A namespace name is an identifier
 * that the DOM compares as a string; nothing is fetched from it.
 */
const ADDRESSES: Record<string, string> = {
  'http://www.w3.org/2000/svg': 'the SVG namespace name, for createElementNS and the icon file; never fetched',
  'http://www.w3.org/1999/xhtml': 'the XHTML namespace name three.js passes to createElementNS; never fetched',
};
/** Addresses with a scheme that reaches a server, and protocol-relative ones (`'//host.tld/...'`). */
const SCHEMED = /\b(?:https?|wss?|ftp):\/\/[^\s"'`)<>\\]+/g;
const PROTOCOL_RELATIVE = /["'`(=]\s*\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;

/** Ways a page reaches the network or another site; none may appear in the game's code. */
const FORBIDDEN: [string, RegExp][] = [
  ['fetch', /\bfetch\s*\(/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['WebSocket', /\bWebSocket\b/],
  ['EventSource', /\bEventSource\b/],
  ['sendBeacon', /\bsendBeacon\b/],
  ['RTCPeerConnection', /\bRTCPeerConnection\b/],
  ['importScripts', /\bimportScripts\b/],
  ['a service worker', /\bserviceWorker\b|\bServiceWorker/],
  ['SharedWorker', /\bSharedWorker\b/],
  ['WebTransport', /\bWebTransport\b/],
  ['PaymentRequest', /\bPaymentRequest\b/],
  ['window.open', /\bwindow\.open\s*\(/],
  // (not GLSL's `layout(location = 0)` in three.js's shaders)
  ['leaving the page', /\blocation\.(?:assign|replace)\s*\(|(?<![\w$.(])location(?:\.href)?\s*=(?!=)|\b(?:window|document|self|top|parent|globalThis)\.location(?:\.href)?\s*=(?!=)/],
  ['a module or script from elsewhere', /\bimport\s*\(\s*["'`](?:[a-z]+:)?\/\/|\bfrom\s*["'`](?:[a-z]+:)?\/\//],
  ['a remote style sheet', /@import\s+(?:url\(\s*)?["']?(?:[a-z]+:)?\/\//],
];

/** The addresses in a text that are not on the list (nor among those it quotes), with the file they are in. */
function strangers(file: string, text: string, quoted: ReadonlySet<string> = new Set()): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(SCHEMED)) if (!(m[0] in ADDRESSES) && !quoted.has(m[0])) out.push(`${file}: ${m[0]}`);
  for (const m of text.matchAll(PROTOCOL_RELATIVE)) out.push(`${file}: ${m[0]}`);
  return out;
}

/** The forbidden ways to the network a piece of code uses. */
function forbidden(file: string, text: string): string[] {
  return FORBIDDEN.filter(([, re]) => re.test(text)).map(([what]) => `${file}: ${what}`);
}

/** The game's own source: the code and styles under src/, the page, and the files served as they are. */
const SOURCE = [...walk('src'), 'index.html', ...walk('public')];
/** The icons the page links (public/), each drawn here: the SVG written by hand, the PNGs rendered from it. */
const ICONS = ['apple-touch-icon.png', 'icon-32.png', 'icon.svg'];
/**
 * The build's one text file (public/), for a person to read; nothing links to it or fetches it. The licences of the
 * others' work in the build ask every copy to carry its copyright notice and licence: the MIT License's "The above
 * copyright notice and this permission notice shall be included in all copies or substantial portions of the
 * Software." (three.js, whose notice the minifier leaves out of the bundle, and the module-preload polyfill the
 * bundler writes into it) and OFL 1.1's second condition, "each copy contains the above copyright notice and this
 * license" (the three typefaces; D412). It quotes them word for word from their packages (checked below); after a
 * dependency's update changes one, copy the new text from its file in node_modules.
 */
const LICENCES = 'licences.txt';
/** Everything in public/, which every build copies as it is. */
const PUBLIC = [...ICONS, LICENCES].sort();

/** The @fontsource packages the font file bundles (src/ui/fonts.css), by package name. */
function fontPackages(): string[] {
  const css = readFileSync('src/ui/fonts.css', 'utf8');
  return [...new Set([...css.matchAll(/node_modules\/@fontsource\/([a-z0-9-]+)\//g)].map((m) => m[1]))].sort();
}

/** A font package's licence file: its first line gives each of the family's files with its copyright notice; then the licence's text. */
function fontLicence(pkg: string): { notices: string[]; text: string } {
  const all = readFileSync(`node_modules/@fontsource/${pkg}/LICENSE`, 'utf8');
  const nl = all.indexOf('\n');
  const notices = [...new Set(all.slice(0, nl).split(/\s+\S+\.ttf:\s+/).map((s) => s.trim()))];
  return { notices, text: all.slice(nl + 1).trim() };
}

/** Vite's bundler, Rolldown, writes a module-preload polyfill at the bundle's start (the one fetch allowed below). */
const POLYFILL = /relList[\s\S]{0,120}modulepreload/;

/**
 * What licences.txt owes, each with what it is: for every runtime dependency in package.json, its copyright notices
 * and licence (a font package's distinct notices and licence text; any other package's whole licence file), and the
 * bundler's licence file when the bundle holds its polyfill.
 */
function owed(polyfill: boolean): [string, string][] {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { dependencies: Record<string, string> };
  const out: [string, string][] = [];
  for (const name of Object.keys(pkg.dependencies).sort()) {
    const font = /^@fontsource\/(.+)$/.exec(name);
    if (font) {
      const { notices, text } = fontLicence(font[1]);
      for (const n of notices) out.push([`${name}: its copyright notice`, n]);
      out.push([`${name}: its licence's text`, text]);
    } else out.push([`${name}: its licence file`, readFileSync(`node_modules/${name}/LICENSE`, 'utf8').trim()]);
  }
  if (polyfill) out.push(['rolldown: its licence file, for the module-preload polyfill', readFileSync('node_modules/rolldown/LICENSE', 'utf8').trim()]);
  return out;
}

let made: string | null = null;
/** The production build to read: dist/ if it is newer than every source file, else one made here. */
function productionBuild(): string {
  if (made) return made;
  const inputs = [...SOURCE, 'vite.config.ts', 'package.json', 'package-lock.json'];
  const newest = Math.max(...inputs.map((f) => statSync(f).mtimeMs));
  if (existsSync('dist/index.html') && statSync('dist/index.html').mtimeMs >= newest) return (made = 'dist');
  const out = mkdtempSync(join(tmpdir(), 'hts-offline-'));
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], {
    stdio: 'pipe',
    timeout: 180_000,
  });
  return (made = out);
}

afterAll(() => {
  if (made && made !== 'dist') rmSync(made, { recursive: true, force: true });
});

/**
 * What a file of the build is: 'ok' for the page, its code and styles, a face of a bundled family, the icons and the
 * licences; else the kind of downloaded asset it would be.
 */
function kindOf(f: string, families: string[]): string {
  if (f === 'index.html' || PUBLIC.includes(f)) return 'ok';
  if (/^assets\/[A-Za-z0-9_-]+\.(js|css)$/.test(f)) return 'ok';
  const font = /^assets\/([a-z0-9-]+?)-(?:latin|latin-ext)-\d{3}-(?:normal|italic)-[A-Za-z0-9_-]+\.woff2$/.exec(f);
  if (font) return families.includes(font[1]) ? 'ok' : 'a font of a family not bundled on purpose';
  if (/\.(mp3|ogg|oga|opus|wav|flac|aac|m4a|weba|mid|midi)$/i.test(f)) return 'an audio file';
  if (/\.(glb|gltf|obj|fbx|dae|stl|3ds|ply|usdz|bin|drc)$/i.test(f)) return 'a model';
  if (/\.(png|jpe?g|gif|webp|avif|svg|ico|bmp|tiff?|ktx2?|basis|dds|hdr|exr|tga)$/i.test(f)) return 'a picture or texture';
  if (/\.(mp4|webm|ogv|mov|m4v)$/i.test(f)) return 'a video';
  if (/\.(ttf|otf|woff2?|eot)$/i.test(f)) return 'a font file';
  return 'a file of no known kind';
}

/** The build's files, from its root, with forward slashes. */
function buildFiles(dir: string): string[] {
  return walk(dir).map((f) => relative(dir, f).split(sep).join('/')).sort();
}

describe('nothing from elsewhere, nothing sent anywhere (OOS-002 to OOS-008, SAVE-014, TECH-004)', () => {
  it('the scan finds each thing it looks for, and lets the harmless look-alikes be', () => {
    // so that a pattern that has stopped matching cannot pass the checks below by finding nothing
    const caught = [
      "fetch('/score', { method: 'POST' })",
      'const x = new XMLHttpRequest();',
      "new WebSocket('wss://example.com/live')",
      "new EventSource('/events')",
      "navigator.sendBeacon('/hit', data)",
      'const pc = new RTCPeerConnection();',
      "importScripts('helper.js')",
      "navigator.serviceWorker.register('./sw.js')",
      "new SharedWorker('./w.js')",
      "new WebTransport('https://example.com')",
      'new PaymentRequest(methods, details)',
      "window.open('https://example.com/shop')",
      "location.href = 'https://example.com'",
      "window.location = '/elsewhere'",
      "location.assign('/elsewhere')",
      "import('https://cdn.example.com/x.js')",
      "import x from '//cdn.example.com/x.js'",
      "@import url('https://fonts.example.com/css');",
    ];
    for (const sample of caught) expect(forbidden('s', sample), sample).not.toEqual([]);
    for (const sample of ["'https://example.com/a'", "src='//cdn.example.com/a.js'", 'ws://127.0.0.1:1/'])
      expect(strangers('s', sample), sample).not.toEqual([]);
    const harmless = [
      "'Ants fetch from further away.'",
      'layout(location = 0) out highp vec4 pc_fragColor;',
      'if (location.search) read();',
      "document.createElementNS('http://www.w3.org/2000/svg', 'svg')",
      '// a comment: see the notes',
    ];
    for (const sample of harmless) expect([...forbidden('s', sample), ...strangers('s', sample)], sample).toEqual([]);
    const families = ['barlow-condensed'];
    expect(kindOf('assets/barlow-condensed-latin-700-normal-v1xN8_Wq.woff2', families)).toBe('ok');
    expect(kindOf('assets/roboto-latin-400-normal-abc.woff2', families)).toBe('a font of a family not bundled on purpose');
    expect(kindOf('assets/theme-abc.mp3', families)).toBe('an audio file');
    expect(kindOf('assets/donut.glb', families)).toBe('a model');
    expect(kindOf('assets/glaze.ktx2', families)).toBe('a picture or texture');
    expect(kindOf('assets/logo.png', families)).toBe('a picture or texture');
    expect(kindOf('assets/thing.wasm', families)).toBe('a file of no known kind');
    expect(kindOf('licences.txt', families)).toBe('ok');
    expect(kindOf('readme.txt', families)).toBe('a file of no known kind');
    expect(kindOf('assets/licences.txt', families)).toBe('a file of no known kind');
    // an address the licence file quotes is let be there, and only there
    const quoted = new Set(['https://example.org/font']);
    expect(strangers('s', "'https://example.org/font'", quoted)).toEqual([]);
    expect(strangers('s', "'https://example.org/font'")).not.toEqual([]);
    expect(strangers('s', "'https://example.org/other'", quoted)).not.toEqual([]);
  });

  it('the source opens no connection and names no address outside the page', () => {
    // the licence file may name the addresses the licences it quotes name (a project's page, the licence's FAQ),
    // for a person to read; nothing loads it
    const quoted = new Set(owed(true).flatMap(([, text]) => [...text.matchAll(SCHEMED)].map((m) => m[0])));
    const found: string[] = [];
    for (const file of SOURCE) {
      if (file.endsWith('.png')) continue;
      const text = readFileSync(file, 'utf8');
      found.push(...strangers(file, text, file === `public/${LICENCES}` ? quoted : undefined));
      if (/\.(ts|html|css)$/.test(file)) found.push(...forbidden(file, code(text)));
    }
    expect(found).toEqual([]);
  });

  it('the page loads only its own script and icons, and the styles only the bundled font files', () => {
    const html = readFileSync('index.html', 'utf8');
    const refs = [...html.matchAll(/\b(?:src|href)\s*=\s*"([^"]+)"/g)].map((m) => m[1]).sort();
    expect(refs).toEqual(['/src/main.ts', ...ICONS].sort());
    for (const file of SOURCE.filter((f) => f.endsWith('.css'))) {
      for (const m of readFileSync(file, 'utf8').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        expect(m[1], file).toMatch(/^\.\.\/\.\.\/node_modules\/@fontsource\/[a-z0-9-]+\/files\/[a-z0-9-]+\.woff2$/);
      }
    }
  });

  it('a worker is made only from one of the game\'s own modules', () => {
    const workers: string[] = [];
    for (const file of SOURCE.filter((f) => f.endsWith('.ts'))) {
      const text = code(readFileSync(file, 'utf8'));
      for (const m of text.matchAll(/new\s+(\w*Worker)\s*\(([^;]*)/g)) {
        workers.push(`${file}: new ${m[1]}`);
        expect(m[1], file).toBe('Worker');
        expect(m[2], file).toMatch(/^new URL\('\.\/[A-Za-z0-9]+\.ts', import\.meta\.url\)/);
      }
    }
    // the music kit, built off the page's thread (src/audio/jukebox.ts, src/audio/kitWorker.ts)
    expect(workers.length).toBeGreaterThan(0);
  });

  it('the production bundle opens no connection and names no address but namespace names', () => {
    const dir = productionBuild();
    const files = buildFiles(dir);
    const found: string[] = [];
    let preloads = 0;
    for (const file of files.filter((f) => /\.(js|css|html)$/.test(f))) {
      const text = readFileSync(join(dir, file), 'utf8');
      found.push(...strangers(file, text));
      // Vite's module-preload polyfill is the bundle's one fetch: where a browser lacks <link rel=modulepreload>
      // it fetches the href of each such link, and the page has none (asserted below), so it fetches nothing
      const fetches = [...text.matchAll(/\bfetch\(/g)];
      for (const m of fetches) {
        const before = text.slice(Math.max(0, m.index - 700), m.index);
        if (before.includes('modulepreload') && /^fetch\(\w+\.href,/.test(text.slice(m.index, m.index + 40))) preloads++;
        else found.push(`${file}: fetch( outside the module-preload polyfill`);
      }
      found.push(...forbidden(file, text.replace(/\bfetch\(/g, '')));
      // a worker only from a file of the build itself
      for (const m of text.matchAll(/new Worker\(([^;]{0,160})/g)) {
        const name = /new URL\(["'`]([A-Za-z0-9_.-]+\.js)["'`],import\.meta\.url\)/.exec(m[1]);
        if (!name || !files.includes(`assets/${name[1]}`)) found.push(`${file}: a worker not made from a file of the build: ${m[0]}`);
      }
      if (file.endsWith('.css')) {
        for (const u of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
          if (!u[1].startsWith('data:') && !files.includes(`assets/${u[1].replace(/^\.\//, '')}`)) found.push(`${file}: url(${u[1]}) is not a file of the build by a relative path`);
        }
      }
    }
    // the page names its files by relative paths (base './' in vite.config.ts), so that it runs from any folder of any
    // static host (TECH-004): an address from the root, such as /assets/..., is not found among the build's files
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    expect(html).not.toContain('modulepreload');
    for (const m of html.matchAll(/\b(?:src|href)\s*=\s*"([^"]+)"/g)) {
      if (!files.includes(m[1].replace(/^\.\//, ''))) found.push(`index.html: ${m[1]} is not a file of the build by a relative path`);
    }
    expect(preloads).toBeLessThanOrEqual(1);
    expect(found).toEqual([]);
  });

  it('the build holds only the game\'s own kinds of file: code, styles, the bundled font families, the icons and the licences (OOS-019, ART-005, AUD-001)', () => {
    const dir = productionBuild();
    const families = fontPackages();
    expect(families).toEqual(['atkinson-hyperlegible-next', 'barlow-condensed', 'ibm-plex-mono']);
    const files = buildFiles(dir);
    const strays = files.filter((f) => kindOf(f, families) !== 'ok').map((f) => `${f}: ${kindOf(f, families)}`);
    expect(strays).toEqual([]);
    // the page, its code, its styles, the music kit's worker, every face of the type table, the three icons and the
    // licences
    expect(files.filter((f) => f.endsWith('.woff2')).length).toBeGreaterThan(0);
    for (const f of PUBLIC) expect(files, f).toContain(f);
    // and the source holds nothing to ship but code, styles, those icons and the licences
    const sourceStrays = SOURCE.filter((f) => !/^src\/.+\.(ts|css)$/.test(f) && f !== 'index.html' && !(f.startsWith('public/') && PUBLIC.includes(f.slice('public/'.length))));
    expect(sourceStrays).toEqual([]);
    expect(walk('public').map((f) => f.replace(/^public\//, '')).sort()).toEqual(PUBLIC);
  });

  it('the build carries the copyright notices and licences of the others\' work in it, word for word from their packages (TECH-003, D412)', () => {
    const dir = productionBuild();
    const files = buildFiles(dir);
    expect(files).toContain(LICENCES);
    const text = readFileSync(join(dir, LICENCES), 'utf8');
    expect(text).toBe(readFileSync(`public/${LICENCES}`, 'utf8'));
    const bundle = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
    const due = owed(POLYFILL.test(bundle));
    // each font's notices, as split from its licence file's first line, are whole notices
    for (const [what, owedText] of due) {
      if (what.endsWith('copyright notice')) expect(owedText, what).toMatch(/^Copyright \d{4}(?:(?!\.ttf\b).)*$/);
    }
    expect(due.filter(([, owedText]) => !text.includes(owedText)).map(([what]) => what)).toEqual([]);
  });

  it('every bundled font is open-licence, with its licence text in its package', () => {
    for (const pkg of fontPackages()) {
      const meta = JSON.parse(readFileSync(`node_modules/@fontsource/${pkg}/package.json`, 'utf8')) as { license: string };
      expect(meta.license, pkg).toBe('OFL-1.1');
      expect(readFileSync(`node_modules/@fontsource/${pkg}/LICENSE`, 'utf8'), pkg).toContain('SIL Open Font License, Version 1.1');
    }
  });

  it('the icons are drawn here: the SVG is plain shapes in the palette, the PNGs are rendered from it at their sizes', () => {
    const svg = readFileSync('public/icon.svg', 'utf8');
    // nothing embedded or linked: no picture, no reference, no script, no style sheet, no data address
    expect(svg).not.toMatch(/<image|href|<script|<style|<foreignObject|data:|url\(/i);
    const tags = [...new Set([...svg.matchAll(/<([a-zA-Z]+)/g)].map((m) => m[1]))].sort();
    expect(tags).toEqual(['circle', 'g', 'path', 'svg']);
    // in the palette: each colour is one of the brief's palette or of the game's own tables (dough, glaze, sprinkles)
    const palette = ['docs/SPEC.md', 'src/content/toppings.ts', 'src/content/zones.ts'].map((f) => readFileSync(f, 'utf8').toUpperCase()).join('\n');
    const colours = [...svg.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase());
    expect(colours.length).toBeGreaterThan(0);
    for (const c of colours) expect(palette, c).toContain(c);
    // the PNGs: tools/make-icons.ts renders icon.svg at 32 and 180 pixels (D262)
    const maker = readFileSync('tools/make-icons.ts', 'utf8');
    for (const [file, size] of [['icon-32.png', 32], ['apple-touch-icon.png', 180]] as const) {
      expect(maker, file).toContain(`[${size}, '${file}']`);
      const png = readFileSync(`public/${file}`);
      expect(png.subarray(1, 4).toString('latin1'), file).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], file).toEqual([size, size]);
    }
  });
});
