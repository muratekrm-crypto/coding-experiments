/** Red is kept for one purpose. No colour literal may be within 15° of red with real saturation, unless its line says `// red: allowed`. */
import fs from 'node:fs';
import path from 'node:path';
import { rel, walk } from '../lib/files.mjs';
import { scan } from './scan.mjs';

const WHERE = ['src/people', 'src/things', 'src/cases', 'src/rooms', 'src/paper', 'src/ui'];
const NAMED = 'red crimson firebrick darkred maroon indianred brown tomato lightcoral salmon rosybrown orangered'.split(' ');
const FIND = new RegExp(`(?<![\\w.&])#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\\w-])|\\b0x([0-9a-f]{6})\\b|\\brgba?\\(\\s*([\\d.]+)(%?)[\\s,]+([\\d.]+)%?[\\s,]+([\\d.]+)%?|\\bhsla?\\(\\s*(-?[\\d.]+)(?:deg)?[\\s,]+([\\d.]+)%[\\s,]+([\\d.]+)%|(?<=['"\`]\\s*)(${NAMED.join('|')})(?=\\s*['"\`])`, 'gi');

/** hue 0..360, saturation 0..1, chroma 0..1 of channels 0..255 */
export function hue(r, g, b) {
  const x = Math.max(r, g, b), n = Math.min(r, g, b), c = x - n, l = (x + n) / 510;
  const h = !c ? 0 : x === r ? ((g - b) / c * 60 + 360) % 360 : x === g ? (b - r) / c * 60 + 120 : (r - g) / c * 60 + 240;
  return { h, s: !c ? 0 : c / 255 / (1 - Math.abs(2 * l - 1)), c: c / 255 };
}
/** Below this a colour near red reads as brown, grey or black and not as red. */
export const isRed = ({ h, s, c }) => Math.min(h, 360 - h) <= 15 && s >= .28 && c >= .12;

function channels(m) {
  const hex = m[1] ?? m[2];
  if (hex) { const s = hex.length < 6 ? [...hex.slice(0, 3)].map(x => x + x).join('') : hex; return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); }
  if (m[3] !== undefined) return [m[3], m[5], m[6]].map(v => Number(v) * (m[4] ? 2.55 : 1));
  return null;
}
export function reds(text) {
  const out = [];
  for (const m of text.matchAll(FIND)) {
    const c = channels(m); let v;
    if (c) v = hue(...c); else if (m[7] !== undefined) { const l = m[9] / 100, s = m[8] / 100; v = { h: ((Number(m[7]) % 360) + 360) % 360, s, c: s * (1 - Math.abs(2 * l - 1)) }; } else { out.push([m[0], 'a red by name']); continue; }
    if (isRed(v)) out.push([m[0].replace(/\s+/g, ' '), `hue ${Math.round(v.h)}°, saturation ${Math.round(v.s * 100)} %`]);
  }
  return out;
}

export function lintColours(root) {
  const bad = []; let excused = 0, files = 0;
  for (const dir of WHERE) for (const f of walk(path.join(root, dir), f => /\.(ts|js|mjs|css|glsl|json)$/.test(f))) {
    files++; const src = fs.readFileSync(f, 'utf8'), lines = src.split('\n');
    scan(src).noComments.split('\n').forEach((l, i) => { for (const [what, why] of reds(l)) if (/\/[/*]\s*red: allowed/.test(lines[i])) excused++; else bad.push({ file: rel(f, root), at: i + 1, text: `red ${what} (${why}). Only where the story asks for it: // red: allowed` }); });
  }
  return { bad, note: `${files} files${excused ? `, ${excused} reds allowed by comment` : ''}` };
}
