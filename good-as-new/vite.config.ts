import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, parseSync } from 'vite';
import type { Plugin } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));

/** Everything the place we publish to is willing to serve. */
const SERVED = new Set([
  'html', 'js', 'mjs', 'css', 'json', 'txt', 'csv', 'svg', 'xml', 'wasm',
  'png', 'jpg', 'webp', 'avif', 'mp3', 'ogg', 'wav', 'webm', 'mp4',
  'woff2', 'woff', 'ttf', 'otf', 'pdf',
]);

const servedTypes = [...SERVED].join('|');

/** `https://…`, `wss://…`, `//host.name/…`, or `/file.webp` from the root of the server. */
const ABSOLUTE = new RegExp(
  String.raw`^\s*(?:(?:https?|wss?):|//[^\s/]+\.[^\s]|/[^\s/][^\s]*\.(?:${servedTypes})(?:[?#]|$))`, 'i');

/** Names of XML dialects look like addresses, but nothing is ever loaded from them. */
const NAMESPACE = /^http:\/\/www\.w3\.org\//;

const isAbsolute = (url: string) => ABSOLUTE.test(url) && !NAMESPACE.test(url);

/**
 * Absolute addresses among the texts of a script. It goes through the syntax tree because a
 * minifier writes the same text with any of three kinds of quotes, and shaders are full of `//`.
 */
function absoluteInScript(name: string, code: string): string[] {
  const { program, errors } = parseSync(name, code);
  if (errors.length > 0) return [`(does not parse: ${errors[0]?.message})`];
  const found: string[] = [];
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (typeof value !== 'object' || value === null) return;
    const node = value as { type?: string; value?: unknown; quasis?: { value: { cooked: string } }[] };
    if (node.type === 'Literal' && typeof node.value === 'string') {
      if (isAbsolute(node.value)) found.push(node.value);
    } else if (node.type === 'TemplateLiteral') {
      const start = node.quasis?.[0]?.value.cooked ?? '';
      if (isAbsolute(start)) found.push(start);
    }
    Object.values(node).forEach(visit);
  };
  visit(program);
  // Code that is itself a text, like an AudioWorklet started from a blob, can import as well.
  for (const [, url] of code.matchAll(/\b(?:from|import)\s*\(?\s*\\?["'`]((?:https?:)?\/\/[^"'`\s\\]+)/g)) {
    if (url !== undefined && !found.includes(url)) found.push(url);
  }
  return found;
}

function absoluteInCss(code: string): string[] {
  const urls = code.matchAll(/(?:url\(\s*|@import\s+)["']?([^"')\s]+)/gi);
  return [...urls].map((match) => match[1] ?? '').filter(isRooted);
}

/** In markup and style sheets every address is written as one, so any leading slash counts. */
function isRooted(url: string): boolean {
  return url.startsWith('/') || isAbsolute(url);
}

function absoluteInMarkup(name: string, code: string): string[] {
  const found = absoluteInCss(code);
  for (const [tag] of code.matchAll(/<[a-z][^>]*>/gi)) {
    if (/^<a\s/i.test(tag)) continue; // A link somebody may click loads nothing by itself.
    for (const [, url] of tag.matchAll(/\s(?:src|href|xlink:href|srcset|poster|data)\s*=\s*["']?([^"'\s>]+)/gi)) {
      if (url !== undefined && isRooted(url)) found.push(url);
    }
  }
  for (const [, script] of code.matchAll(/<script\b[^>]*>([^]*?)<\/script>/gi)) {
    if (script?.trim()) found.push(...absoluteInScript(`${name}.js`, script));
  }
  return found;
}

/**
 * The game is published under a path we don't know, on a server with a fixed list of file types
 * and no way out to the network. A build that would break there has to fail here.
 */
function publishable(): Plugin {
  return {
    name: 'gan:publishable',
    apply: 'build',
    writeBundle: {
      order: 'post',
      sequential: true,
      handler({ dir }) {
        if (dir === undefined) return;
        const problems: string[] = [];
        for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
          if (entry.isDirectory()) continue;
          const path = join(entry.parentPath, entry.name);
          const name = path.slice(dir.length + 1);
          const type = extname(name).slice(1);
          if (!SERVED.has(type)) {
            problems.push(`${name}: this file type is not served`);
            continue;
          }
          const read = () => readFileSync(path, 'utf8');
          const urls = type === 'js' || type === 'mjs' ? absoluteInScript(name, read())
            : type === 'css' ? absoluteInCss(read())
            : type === 'html' || type === 'svg' ? absoluteInMarkup(name, read())
            : [];
          for (const url of urls) problems.push(`${name}: absolute address ${url}`);
        }
        if (problems.length > 0) this.error(`This build can't be published:\n  ${problems.join('\n  ')}`);
      },
    },
  };
}

/** Pictures and models that only bench pages show stay out of the game. */
function withoutBench(): Plugin {
  return {
    name: 'gan:without-bench',
    apply: 'build',
    writeBundle: {
      order: 'pre',
      sequential: true,
      handler({ dir }) {
        if (dir === undefined) return;
        for (const only of ['bench', join('assets', 'packs', 'samples.wasm')]) rmSync(join(dir, only), { recursive: true, force: true });
      },
    },
  };
}

function benchPages(): string[] {
  const dir = join(root, 'bench');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith('.html')).map((name) => join(dir, name));
}

/** Stands on the back of the complaints form, so that everybody talks about the same game. */
function buildName(): string {
  const day = new Date().toISOString().slice(0, 16).replace('T', ' ');
  try {
    return `${day} UTC, ${execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim()}`;
  } catch {
    return `${day} UTC`; // Not every copy of the sources has its history with it.
  }
}

export default defineConfig(({ mode, command }) => {
  const bench = mode === 'bench';
  const modules = join(root, 'node_modules');
  return {
    root,
    base: './',
    define: { 'import.meta.env.VITE_BUILD': JSON.stringify(command === 'build' ? buildName() : '') },
    // Not in node_modules: worktrees share that folder and would overwrite each other's cache.
    cacheDir: '.vite',
    server: {
      // In a worktree node_modules is a link that leads out of the project.
      fs: { allow: [root, ...(existsSync(modules) ? [realpathSync(modules)] : [])] },
    },
    build: {
      target: 'es2022',
      outDir: bench ? 'dist-bench' : 'dist',
      assetsInlineLimit: 0,
      sourcemap: false,
      // Every browser with WebGL 2 and es2022 preloads modules by itself.
      modulePreload: { polyfill: false },
      // three alone is above the default limit of 500 kB.
      chunkSizeWarningLimit: 1000,
      rolldownOptions: {
        input: [join(root, 'index.html'), join(root, 'listen.html'), ...(bench ? benchPages() : [])],
        output: {
          entryFileNames: 'js/[name]-[hash].js',
          chunkFileNames: 'js/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
          codeSplitting: { groups: [{ name: 'three', test: /[\\/]node_modules[\\/]three[\\/]/ }] },
        },
      },
    },
    plugins: bench ? [] : [withoutBench(), publishable()],
  };
});
