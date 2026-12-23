/** What the T key shows: every word of the visible side in reading order, and other marks described in brackets without judging them. */
import { isRun } from './paper.ts';
import { parse, plain } from './text.ts';
import type { Block, Doc, Say, Setting, Wear } from './types.ts';

/** Where the words for marks are. {words} in them is replaced. */
export const MARK_KEYS = 'mark';
export interface TranscriptOptions { /** 'front', 'back' or a page number from 1. Default: everything. */ side?: 'front' | 'back' | number; /** The lamp has been low over it: pressed writing can be read. */ low?: boolean }

export function transcribe(doc: Doc, say: Say, o: TranscriptOptions = {}): string {
  const mark = (id: string, words = '') => `[${say(`${MARK_KEYS}.${id}`).replace('{words}', words)}]`, out: string[] = [];
  const text = (q: Setting & { key?: string; raw?: string; value?: string }) => {
    const s = q.raw ?? ((q.key ?? q.value) ? say((q.key ?? q.value)!) : ''); if (!s) return '';
    if (q.strength != null && q.strength < .15) { if (!((q.press ?? .4) > .1)) return ''; return o.low ? mark('pressed', plain(s)) : mark('traces'); }
    if (q.struck) return mark('struck', plain(s)); return parse(s).map(p => (p.struck ? mark('struck', p.text) : p.text)).join('').replace(/\u00ad/g, '').replace(/\t/g, '  ');
  };
  const block = (b: Block) => {
    if ('stamp' in b) out.push(mark('stamp', plain(b.raw ?? (b.key ? say(b.key) : '')).split('|').map(t => t.trim()).filter(Boolean).join(' · ')));
    else if ('flow' in b) for (const p of b.flow) { if ('space' in p || 'line' in p) continue; out.push(text({ ...(b.strength != null ? { strength: b.strength } : {}), ...(b.press != null ? { press: b.press } : {}), ...p })); }
    else if ('table' in b) { const h = b.table.map(c => (c.head ? plain(say(c.head)) : '')).filter(Boolean); if (h.length) out.push(h.join(' | ')); for (const r of b.rows) out.push(r.cells.map(c => (c == null ? '' : typeof c === 'string' ? text({ key: c }) : text(c))).filter(Boolean).join(' | ')); }
    else if ('field' in b || 'value' in b) { const h = 'field' in b && b.field ? plain(say(b.field)) : '', v = b.value || b.raw != null ? text(b) : ''; out.push([h, v || mark('empty')].filter(Boolean).join(h && !/[.:?]$/.test(h) ? ': ' : ' ')); }
    else if ('draw' in b) { if (b.alt) out.push(mark('drawing', plain(say(b.alt)))); }
    else if (isRun(b)) out.push(text(b));
  };
  const wear = (w: Wear) => { const k = 'fold' in w ? (w.fold === 'half' ? 'half' : w.fold === 'thirds' ? 'thirds' : w.fold === 'quarters' ? 'quarters' : 'creased') : 'stain' in w ? `stain.${w.kind ?? 'tea'}` : 'torn' in w ? `torn.${w.torn}` : 'wet' in w ? 'wet' : 'burnt' in w ? `burnt.${w.burnt}` : 'hole' in w ? 'hole' : 'dogear' in w ? 'dogear' : 'crumpled'; const t = mark(k); if (!out.includes(t)) out.push(t); };
  const sides: Block[][] = typeof o.side === 'number' ? [doc.pages?.[o.side - 1] ?? []] : o.side === 'front' ? [doc.body] : o.side === 'back' ? [doc.back ?? []] : [doc.body, ...(doc.pages ?? []), ...(doc.back ? [doc.back] : [])].filter(b => b.length);
  sides.forEach((b, i) => { if (i) out.push(''); b.forEach(block); }); (doc.wear ?? []).forEach(wear);
  return out.filter((t, i) => t || (i && out[i - 1])).join('\n').trim();
}
