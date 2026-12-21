// The interface made of diner things, as far as the source shows it (docs/SPEC.md, "Interface"; job M6-20). What the
// page makes of it, every button on every screen measured, every running animation and computed transition read, is
// tests/e2e/diner.spec.ts.
// - Motion: "Interface transitions 120 to 180 ms, ease-out. Counter digits roll in about 400 ms with a slight
//   overshoot. Ticket printing 250 ms in six steps. Nothing in the interface loops forever except the two "blink
//   until visited" hints." Every transition in the stylesheets lasts 120 to 180 ms and eases out (but the 0 s switch
//   of visibility that ends a fade); every animation is one MOTION names, with the timing it has there, and only the
//   new tab's blink repeats forever (the other hint, the Supply Locker's lamp, is the renderer's: D90); and no
//   interface code sets a transition or an animation of its own or calls the Web Animations API (the counter's
//   rolling is driven frame by frame: src/ui/counterdata.ts, D206).
// - Buttons: "Buttons look like enamel key tags: rounded rectangle, 10 px radius, 3 px chocolate outline, hard 4 px
//   offset shadow; they shift 1 px on hover and press 3 px into their shadow." One rule shapes every button, in rem
//   (10, 3, 4, 1 and 3 px at the design size, 1280 x 800 at 100%).
// - "Avoid the generic looks ...: dark-blue dashboard panels, purple gradients, glassy blur cards, pill buttons
//   everywhere, a cream page with a serif headline, numbered "01 / 02 / 03" labels." None in the stylesheets or the
//   string tables.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EN } from '../../src/content/strings/en.ts';
import { TR } from '../../src/content/strings/tr.ts';
import { MOTION, OUT, UI_MS } from './motiontable.ts';

const UI = 'src/ui';
const SHEETS = readdirSync(UI)
  .filter((f) => f.endsWith('.css'))
  .map((f) => join(UI, f));

/** A style rule (or a keyframe), with the at-rules it stands in. */
interface Rule {
  file: string;
  line: number;
  sel: string;
  at: string[];
  decls: [prop: string, value: string][];
}

/** Every rule of a stylesheet (comments blanked, lines kept). */
function parse(file: string): Rule[] {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  const out: Rule[] = [];
  const stack: string[] = [];
  let start = 0;
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') {
      const prelude = css.slice(start, i).trim();
      if (prelude.startsWith('@') && !prelude.startsWith('@font-face')) {
        stack.push(prelude);
        start = i + 1;
        continue;
      }
      const end = css.indexOf('}', i);
      const body = css.slice(i + 1, end);
      const decls: [string, string][] = [];
      for (const d of body.split(';')) {
        const k = d.indexOf(':');
        if (k < 0) continue;
        decls.push([d.slice(0, k).trim(), d.slice(k + 1).replace(/!important/, '').replace(/\s+/g, ' ').trim()]);
      }
      out.push({ file, line: css.slice(0, i).split('\n').length, sel: prelude, at: [...stack], decls });
      i = end;
      start = end + 1;
    } else if (c === '}') {
      stack.pop();
      start = i + 1;
    } else if (c === ';' && css.slice(start, i).trim().startsWith('@')) start = i + 1;
  }
  return out;
}

const RULES = SHEETS.flatMap(parse);
const where = (r: Rule): string => `${r.file}:${r.line} ${r.sel}`;

/** The custom properties set on :root, by name. */
const ROOT = new Map<string, string>();
for (const r of RULES) if (r.sel === ':root') for (const [p, v] of r.decls) if (p.startsWith('--')) ROOT.set(p, v);

/** A value with the :root's custom properties put in. */
function resolve(v: string): string {
  let s = v;
  for (let n = 0; n < 5 && s.includes('var('); n++) s = s.replace(/var\((--[\w-]+)(?:,\s*([^)]*))?\)/g, (m, name: string, fb?: string) => ROOT.get(name) ?? fb ?? m);
  return s;
}

/** Split at the commas that are not inside brackets. */
function topSplit(v: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const c of v) {
    if (c === '(') depth++;
    if (c === ')') depth--;
    if (c === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const TOKEN = /[a-z-]+\([^)]*\)|[^\s]+/g;
const TIME = /^(-?[\d.]+)(ms|s)$/;
const ms = (t: string): number => {
  const m = TIME.exec(t);
  if (!m) return NaN;
  return Number(m[1]) * (m[2] === 's' ? 1000 : 1);
};
const EASES = /^(ease|ease-in|ease-out|ease-in-out|linear|step-start|step-end|cubic-bezier\(.*\)|steps\(.*\)|linear\(.*\))$/;
/** The interface's ease-out curve (--ease-out), and the keyword. */
const EASE_OUT = new Set(['ease-out', OUT]);

/** An `animation` shorthand, read. */
function readAnimation(v: string): { name: string; ms: number; delay: number; ease: string; runs: number } | null {
  if (v === 'none') return null;
  const toks = resolve(v).match(TOKEN) ?? [];
  const times = toks.filter((t) => TIME.test(t)).map(ms);
  const ease = toks.find((t) => EASES.test(t)) ?? 'ease';
  const count = toks.find((t) => t === 'infinite' || /^\d+(\.\d+)?$/.test(t));
  const KEYWORDS = /^(none|forwards|backwards|both|normal|reverse|alternate|alternate-reverse|running|paused|infinite)$/;
  const name = toks.find((t) => !TIME.test(t) && !EASES.test(t) && !KEYWORDS.test(t) && !/^\d/.test(t)) ?? '';
  return { name, ms: times[0] ?? 0, delay: times[1] ?? 0, ease, runs: count === 'infinite' ? Infinity : count ? Number(count) : 1 };
}

describe('motion: every transition and animation in the stylesheets (UI-013)', () => {
  const transitions: string[] = [];
  const animations: string[] = [];
  for (const r of RULES) {
    if (r.at.some((a) => a.startsWith('@keyframes'))) continue;
    for (const [p, v] of r.decls) {
      if (p.startsWith('transition')) transitions.push(`${where(r)} | ${p}: ${v}`);
      if (p.startsWith('animation')) animations.push(`${where(r)} | ${p}: ${v}`);
    }
  }

  it('finds them all: the stylesheets have their transitions and animations, and --ease-out is the curve MOTION names', () => {
    expect(ROOT.get('--ease-out')).toBe(OUT);
    expect(SHEETS.length).toBeGreaterThanOrEqual(4);
    expect(transitions.length).toBeGreaterThan(20);
    expect(animations.length).toBeGreaterThan(20);
  });

  it('lasts 120 to 180 ms and eases out, every transition (a 0 s switch of visibility at the end of a fade aside)', () => {
    const bad: string[] = [];
    let items = 0;
    for (const r of RULES) {
      if (r.at.some((a) => a.startsWith('@keyframes'))) continue;
      for (const [p, raw] of r.decls) {
        const v = resolve(raw);
        if (p === 'transition') {
          if (v === 'none') continue;
          for (const item of topSplit(v)) {
            items++;
            const toks = item.match(TOKEN) ?? [];
            const times = toks.filter((t) => TIME.test(t)).map(ms);
            const prop = toks.find((t) => !TIME.test(t) && !EASES.test(t)) ?? 'all';
            const ease = toks.find((t) => EASES.test(t)) ?? 'ease';
            const dur = times[0] ?? 0;
            if (prop === 'visibility' && dur === 0 && (times[1] ?? 0) <= UI_MS[1]) continue;
            if (dur < UI_MS[0] || dur > UI_MS[1]) bad.push(`${where(r)}: ${item} (${dur} ms)`);
            else if (!EASE_OUT.has(ease)) bad.push(`${where(r)}: ${item} (does not ease out)`);
          }
        } else if (p === 'transition-duration') {
          for (const d of topSplit(v)) if (ms(d) !== 0 && (ms(d) < UI_MS[0] || ms(d) > UI_MS[1])) bad.push(`${where(r)}: ${p}: ${v}`);
        } else if (p === 'transition-timing-function') {
          for (const e of topSplit(v)) if (!EASE_OUT.has(e)) bad.push(`${where(r)}: ${p}: ${v}`);
        } else if (p.startsWith('transition') && !['transition-delay', 'transition-property', 'transition-behavior'].includes(p)) bad.push(`${where(r)}: ${p} is not read here`);
      }
    }
    expect(items).toBeGreaterThan(20);
    expect(bad).toEqual([]);
  });

  it('runs only the animations MOTION names, each in its own time; only the new tab\'s blink loops', () => {
    const bad: string[] = [];
    const used = new Set<string>();
    for (const r of RULES) {
      if (r.at.some((a) => a.startsWith('@keyframes'))) continue;
      for (const [p, raw] of r.decls) {
        const v = resolve(raw);
        if (p === 'animation') {
          for (const item of topSplit(v)) {
            const a = readAnimation(item);
            if (!a) continue;
            used.add(a.name);
            const m = MOTION[a.name];
            if (!m) {
              bad.push(`${where(r)}: ${a.name} is not in MOTION`);
              continue;
            }
            if (!m.timings.some((t) => t.ms === a.ms && t.ease === a.ease)) bad.push(`${where(r)}: ${a.name} ${a.ms} ms ${a.ease}, not as MOTION has it`);
            if (a.runs !== (m.runs ?? 1)) bad.push(`${where(r)}: ${a.name} runs ${a.runs} times, MOTION says ${m.runs ?? 1}`);
            if (m.kind === 'interface' && (a.ms < UI_MS[0] || a.ms > UI_MS[1] || !EASE_OUT.has(a.ease))) bad.push(`${where(r)}: ${a.name} is an interface transition: 120 to 180 ms, ease-out`);
          }
        } else if (p === 'animation-name') {
          for (const n of topSplit(v)) {
            used.add(n);
            if (n !== 'none' && !MOTION[n]) bad.push(`${where(r)}: ${n} is not in MOTION`);
          }
        } else if (p === 'animation-duration') {
          // a longer stay for the same animation: the banner's for Last Call and the call home
          if (!r.sel.includes('hud-banner') || ms(v) !== 7000) bad.push(`${where(r)}: ${p}: ${v}`);
        } else if (p === 'animation-iteration-count') {
          if (v !== '1') bad.push(`${where(r)}: ${p}: ${v}`);
        } else if (p.startsWith('animation') && p !== 'animation-delay' && p !== 'animation-fill-mode' && p !== 'animation-play-state') bad.push(`${where(r)}: ${p} is not read here`);
      }
    }
    expect(bad).toEqual([]);
    // the table holds what the stylesheets run, and nothing they do not; every keyframes rule is one of them
    const defined = new Set(RULES.flatMap((r) => r.at.filter((a) => a.startsWith('@keyframes')).map((a) => a.split(/\s+/)[1])));
    expect([...used].filter((n) => n !== 'none').sort()).toEqual(Object.keys(MOTION).sort());
    expect([...defined].sort()).toEqual(Object.keys(MOTION).sort());
    const loops = Object.entries(MOTION).filter(([, m]) => m.runs === Infinity);
    expect(loops.map(([n]) => n)).toEqual(['tab-blink']);
    console.log(`motion: ${Object.keys(MOTION).length} animations (${Object.values(MOTION).filter((m) => m.kind === 'interface').length} interface, ${Object.values(MOTION).filter((m) => m.kind === 'named').length} named, ${Object.values(MOTION).filter((m) => m.kind === 'ride').length} ride, ${loops.length} loop)`);
  });

  it('leaves motion to the stylesheets: no interface code sets a transition or an animation, or animates through the Web Animations API', () => {
    const dirs = ['src/ui', 'src/app', 'src/platform', 'src/audio', 'src/i18n'];
    const files = [...dirs.flatMap((d) => readdirSync(d, { recursive: true }).map((f) => join(d, String(f)))), 'src/main.ts'].filter((f) => f.endsWith('.ts'));
    const bad: string[] = [];
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      src.split('\n').forEach((line, i) => {
        if (/\.animate\(/.test(line)) bad.push(`${f}:${i + 1}: ${line.trim()}`);
        const set = /\.style\.(transition|animation)\w*\s*=\s*([^;]+)/.exec(line) ?? /setProperty\(\s*'(transition|animation)[\w-]*'\s*,\s*([^)]+)\)/.exec(line);
        if (set && set[2].trim() !== "'none'") bad.push(`${f}:${i + 1}: ${line.trim()}`);
        if (/cssText/.test(line) && /(transition|animation)/.test(line)) bad.push(`${f}:${i + 1}: ${line.trim()}`);
      });
    }
    expect(files.length).toBeGreaterThan(40);
    expect(bad).toEqual([]);
  });
});

describe('buttons: enamel key tags (UI-008)', () => {
  it('sizes the tag in rem: 10 px corners, a 3 px outline, a 4 px shadow, 1 px over and 3 px under the pointer at the design size', () => {
    const px = (name: string): number => {
      const v = ROOT.get(name) ?? '';
      const m = /^([\d.]+)rem$/.exec(v);
      if (!m) throw new Error(`${name} is ${v}, not in rem`);
      return Number(m[1]) * 16;
    };
    expect([px('--tag-radius'), px('--tag-line'), px('--tag-drop'), px('--tag-hover'), px('--tag-press')]).toEqual([10, 3, 4, 1, 3]);
  });

  it('shapes every button in one rule, and no button class sets its own corners, outline, shadow or motion', () => {
    const base = RULES.filter((r) => r.sel === 'button' && r.at.length === 0);
    expect(base).toHaveLength(1);
    const d = Object.fromEntries(base[0].decls);
    expect(d['border-radius']).toBe('var(--tag-radius)');
    expect(d.border).toBe('var(--tag-line) solid var(--choc)');
    expect(d['box-shadow']).toBe('calc(var(--tag-drop) - var(--push)) calc(var(--tag-drop) - var(--push)) 0 var(--choc)');
    expect(d.transform).toBe('translate(var(--push), var(--push))');
    const states = Object.fromEntries(RULES.filter((r) => /^button:(hover|active)$/.test(r.sel)).map((r) => [r.sel, Object.fromEntries(r.decls)['--push']]));
    expect(states).toEqual({ 'button:hover': 'var(--tag-hover)', 'button:active': 'var(--tag-press)' });
    // the classes the interface gives its buttons (every class named where src/ui makes a <button>), and the rules
    // that style an element by one of them: corners, outline and shadow are the tag's (its tokens, or none for a tag
    // lying flat), and the motion is the base rule's
    const classes = new Set<string>();
    for (const f of readdirSync(UI).filter((x) => x.endsWith('.ts'))) {
      for (const line of readFileSync(join(UI, f), 'utf8').split('\n')) {
        const at = line.search(/el(<HTMLButtonElement>)?\('button',/);
        if (at < 0) continue;
        const rest = line.slice(at + line.slice(at).indexOf(',') + 1);
        const words = [...rest.matchAll(/'([^']*)'/g)].map((m) => m[1]).concat([...rest.matchAll(/`([^`]*)`/g)].map((m) => m[1].replace(/\$\{[^}]*\}/g, ' ')));
        for (const w of words) for (const c of w.split(/\s+/)) if (/^[a-z][\w-]*$/.test(c)) classes.add(c);
      }
    }
    // a state any element can be in, not a button's
    classes.delete('hidden');
    expect(classes.size).toBeGreaterThan(25);
    const TAGGED = /var\(--(tag-|push)/;
    const bad: string[] = [];
    for (const r of RULES) {
      if (r.at.some((a) => a.startsWith('@keyframes'))) continue;
      for (const sel of topSplit(r.sel)) {
        // the last compound of the selector names the element styled; a button's class there
        const last = sel.split(/[\s>+~]+/).pop() ?? '';
        if (/::?(before|after)/.test(last)) continue;
        if (![...last.matchAll(/\.([\w-]+)/g)].some((m) => classes.has(m[1]))) continue;
        for (const [p, v] of r.decls) {
          if (p === 'border-radius' && !TAGGED.test(v)) bad.push(`${where(r)}: ${p}: ${v}`);
          if (p === 'box-shadow' && !TAGGED.test(v) && v !== 'none') bad.push(`${where(r)}: ${p}: ${v}`);
          if ((p === 'border' || p === 'border-width' || p === 'border-color') && !TAGGED.test(v)) bad.push(`${where(r)}: ${p}: ${v}`);
          if (p.startsWith('transition') || p === 'transform') bad.push(`${where(r)}: ${p}: ${v}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('the generic looks, avoided (UI-009)', () => {
  /** Every colour written in a value: hex and rgb(a). */
  const colours = (v: string): [number, number, number][] => {
    const out: [number, number, number][] = [];
    for (const m of v.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
      const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
      out.push([parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]);
    }
    for (const m of v.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/g)) out.push([Number(m[1]), Number(m[2]), Number(m[3])]);
    return out;
  };
  /** Hue (degrees), saturation and lightness of a colour. */
  const hsl = ([r, g, b]: [number, number, number]): [number, number, number] => {
    const [R, G, B] = [r / 255, g / 255, b / 255];
    const max = Math.max(R, G, B);
    const min = Math.min(R, G, B);
    const l = (max + min) / 2;
    const d = max - min;
    if (d === 0) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = max === R ? ((G - B) / d + 6) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
    return [h * 60, s, l];
  };
  const purple = (c: [number, number, number]): boolean => {
    const [h, s, l] = hsl(c);
    return h >= 255 && h <= 310 && s > 0.25 && l > 0.1 && l < 0.9;
  };
  const darkBlue = (c: [number, number, number]): boolean => {
    const [h, s, l] = hsl(c);
    return h >= 200 && h <= 250 && s > 0.2 && l < 0.35;
  };
  const decls = RULES.filter((r) => !r.at.some((a) => a.startsWith('@keyframes'))).flatMap((r) => r.decls.map(([p, v]) => ({ r, p, v: resolve(v) })));

  it('has no glassy blur: no backdrop filter, and nothing blurred', () => {
    expect(decls.filter(({ p, v }) => p.includes('backdrop') || /blur\(/.test(v)).map(({ r, p }) => `${where(r)}: ${p}`)).toEqual([]);
  });

  it('has no purple gradient, and no dark-blue panel', () => {
    const bad: string[] = [];
    for (const { r, p, v } of decls) {
      if (/gradient\(/.test(v) && colours(v).some(purple)) bad.push(`${where(r)}: ${p}: a purple gradient`);
      if (p.startsWith('background') && colours(v).some(darkBlue)) bad.push(`${where(r)}: ${p}: dark blue`);
    }
    expect(bad).toEqual([]);
  });

  it('has no pill shapes: corners are a tag\'s or a card\'s, or a whole circle (a dot, a ring)', () => {
    const bad: string[] = [];
    for (const { r, p, v } of decls) {
      if (!p.includes('radius')) continue;
      for (const t of v.split(/\s+/)) {
        if (t === '50%' || t === '0') continue;
        const m = /^([\d.]+)(px|rem)$/.exec(t);
        // a tag's corners are 10 px, the laminated menu's 18 px; a pill's are half its height
        if (!m || Number(m[1]) * (m[2] === 'px' ? 1 : 16) > 18) bad.push(`${where(r)}: ${p}: ${v}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('has no serif face: the three bundled roles, falling back to sans-serif and monospace only', () => {
    const bad = decls.filter(({ p, v }) => (p === 'font-family' || p.startsWith('--font')) && /(^|,\s*)serif\b|Georgia|Times/i.test(v)).map(({ r, p, v }) => `${where(r)}: ${p}: ${v}`);
    expect(bad).toEqual([]);
    for (const role of ['--font-display', '--font-body', '--font-mono']) expect(ROOT.get(role)).toMatch(/(sans-serif|monospace)$/);
  });

  it('has no numbered "01 / 02 / 03" labels: no string starts with a zero-padded number, no list counts with leading zeros', () => {
    const padded = /^\s*0\d(\s|[./·)-]|$)/;
    const bad = [...Object.entries(EN), ...Object.entries(TR)].filter(([, s]) => padded.test(s)).map(([k, s]) => `${k}: ${s}`);
    expect(bad).toEqual([]);
    expect(decls.filter(({ v }) => /leading-zero/.test(v)).map(({ r }) => where(r))).toEqual([]);
  });
});
