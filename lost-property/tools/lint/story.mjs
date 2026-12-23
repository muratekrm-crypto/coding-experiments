/** Runs lintStory() from src/story/lint.ts, if it exists. It may return texts or objects { file?, at?, text | message, level? }; level 'warn' does not fail. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export async function lintStory(root) {
  const entry = path.join(root, 'src/story/lint.ts'); if (!fs.existsSync(entry)) return { bad: [], note: 'src/story/lint.ts does not exist yet: skipped' };
  const dir = path.join(root, '.play/lint'), out = path.join(dir, `story-${process.pid}.mjs`), file = 'src/story/lint.ts';
  try {
    await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', target: 'node22', logLevel: 'silent', loader: { '.glsl': 'text' }, define: { DEV: 'true' } });
    const m = await import(pathToFileURL(out).href); if (typeof m.lintStory !== 'function') return { bad: [{ file, text: 'exports no lintStory()' }], note: '' };
    const got = await m.lintStory(), list = Array.isArray(got) ? got : got?.problems ?? got?.errors ?? [];
    const all = list.map(p => typeof p === 'string' ? { file: 'story', text: p } : { file: p.file ?? p.where ?? p.case ?? 'story', at: p.at ?? p.line ?? p.key, text: p.text ?? p.message ?? p.what ?? JSON.stringify(p), warn: /^(warn|warning|info|hint)$/.test(p.level ?? '') });
    return { bad: all.filter(p => !p.warn), warn: all.filter(p => p.warn), note: 'lintStory()' };
  } catch (e) { return { bad: [{ file, text: `does not run: ${e.errors?.[0]?.text ?? e.message}` }], note: '' }; } finally { fs.rmSync(out, { force: true }); }
}
