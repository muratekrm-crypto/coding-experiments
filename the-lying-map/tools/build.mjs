// Makes the whole game one file: dist/index.html. With --debug: dist-debug/index.html, readable, with source map.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import * as esbuild from 'esbuild';

export const root = resolve(import.meta.dirname, '..');

/**
 * Text that ends a script element, or starts a comment inside one, may stand in strings of the bundle.
 * `\x3C` means `<` in strings, templates and patterns alike, and says nothing to the HTML parser.
 * @param {string} js
 */
export const safeInline = (js) => js.replace(/<(?=\/script|!--)/gi, '\\x3C');

/** @param {{ debug?: boolean, out?: string }} [options] `out` is the folder to write to */
export async function build({ debug = false, out = join(root, debug ? 'dist-debug' : 'dist') } = {}) {
  const { version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const bundle = await esbuild.build({
    absWorkingDir: root,
    entryPoints: ['src/main.ts'],
    bundle: true,
    write: false,
    format: 'iife',
    target: 'es2022',
    minify: !debug,
    sourcemap: debug ? 'inline' : false,
    legalComments: 'inline',
    define: { VERSION: JSON.stringify(version) },
  });
  const js = safeInline(bundle.outputFiles[0].text.trimEnd());

  let html = await readFile(join(root, 'index.html'), 'utf8');
  if (!debug) {
    const css = /(?<=<style>)[^]*?(?=<\/style>)/;
    const small = await esbuild.transform(html.match(css)?.[0] ?? '', { loader: 'css', minify: true });
    html = html.replace(css, () => small.code.trim()).replace(/\n+/g, '\n');
  }
  const tag = '<script src="src/main.ts"></script>';
  if (!html.includes(tag)) throw new Error(`index.html must hold ${tag}`);
  // A function, because "$&" and its like in the bundle would be read as patterns in a plain replacement.
  html = html.replace(tag, () => `<script>\n${js}\n</script>`);

  await mkdir(out, { recursive: true });
  const file = join(out, 'index.html');
  await writeFile(file, html);
  return { file, bytes: Buffer.byteLength(html), gzip: gzipSync(html).length };
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const { file, bytes, gzip } = await build({ debug: process.argv.includes('--debug') });
  const kb = (/** @type {number} */ n) => `${(n / 1024).toFixed(0)} kB`;
  console.log(`${file}  ${kb(bytes)}  (${kb(gzip)} gzipped)`);
}
