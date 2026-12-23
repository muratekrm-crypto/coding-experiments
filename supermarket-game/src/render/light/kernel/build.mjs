/** Turns kernel.c into binary.ts, a WebAssembly module as text: node src/render/light/kernel/build.mjs. Needs clang and wasm-ld. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const folder = mkdtempSync(join(tmpdir(), 'kernel-'));
const file = join(folder, 'kernel.wasm');
try {
  execFileSync('clang', [
    '--target=wasm32', '-O3', '-ffast-math', '-msimd128', '-nostdlib', '-fno-builtin-memset', '-Wall',
    '-Wl,--no-entry', '-Wl,--strip-all', '-Wl,-z,stack-size=16384', '-o', file, join(here, 'kernel.c'),
  ], { stdio: 'inherit' });
  const source = createHash('sha256').update(readFileSync(join(here, 'kernel.c'))).digest('hex').slice(0, 16);
  const lines = readFileSync(file).toString('base64').match(/.{1,140}/g);
  writeFileSync(join(here, 'binary.ts'), `/** Made from kernel.c by build.mjs. A test compares \`source\` with the file. */
export const source = '${source}';
export const binary = [
${lines.map((line) => `  '${line}',`).join('\n')}
].join('');
`);
} finally {
  rmSync(folder, { recursive: true });
}
