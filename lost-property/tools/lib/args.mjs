import fs from 'node:fs';

/** Reads a command line. `spec` says how many values each option takes: { size: 1, blind: 0, zoom: 4 }. A minus sign before a digit is a number, not an option. */
export function parse(argv, spec = {}) {
  const words = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) { words.push(a); continue; }
    const [name, inline] = a.slice(2).split(/=(.*)/s);
    if (!(name in spec)) throw new Problem(`There is no option --${name}.${Object.keys(spec).length ? ` Options: ${Object.keys(spec).map(k => '--' + k).join(' ')}` : ''}`);
    const n = spec[name];
    if (n === 0) { opt[name] = true; continue; }
    if (inline !== undefined && n === 1) { opt[name] = inline; continue; }
    const got = argv.slice(i + 1, i + 1 + n);
    if (got.length < n || got.some(v => v.startsWith('--'))) throw new Problem(`--${name} needs ${n === 1 ? 'a value' : n + ' values'}.`);
    opt[name] = n === 1 ? got[0] : got; i += n;
  }
  return { words, opt };
}

/** A mistake the user can put right: printed as one plain sentence, without a stack. */
export class Problem extends Error {}

export function numbers(list, what) {
  return list.map(v => { const n = Number(v); if (v === '' || v == null || !Number.isFinite(n)) throw new Problem(`${what}: "${v}" is not a number.`); return n; });
}

export function size(text) {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(text ?? '1920x1080');
  if (!m) throw new Problem(`"${text}" is not a size. Write it like 1280x720.`);
  return [Number(m[1]), Number(m[2])];
}

/** Runs the main function of a command: problems go to stderr in one line, exit code 1. */
export async function command(main) {
  try { process.exitCode = (await main()) ?? process.exitCode ?? 0; } catch (e) { console.error(e instanceof Problem ? e.message : e); process.exitCode = 1; }
}
/** True if this file was started from the command line and not imported. */
export function started(meta) {
  const first = process.argv[1];
  return !!first && [first, first + '.mjs'].some(f => fs.existsSync(f) && fs.realpathSync(f) === meta.filename);
}
