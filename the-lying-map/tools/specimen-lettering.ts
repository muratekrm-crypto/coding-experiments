// The page of tools/specimen-lettering.mjs. By itself the title writes itself and any text can be tried in any hand; asked
// by the tool it paints one sheet of specimens after another onto a canvas.
import { css, Paints, penOf, PIGMENTS, type Pen2D, type Pigment, type Pt } from '../src/ink/index.ts';
import {
  flourish, lay, lookOf, PEOPLE, quills, set, setAlong, setSpread, title, Writings,
  type LayOptions, type PersonName, type SetOptions, type Setting, type StyleName, type TitleOptions,
} from '../src/lettering/index.ts';

const main = document.querySelector('main')!;
const paints = new Paints();
const STYLES: readonly StyleName[] = ['engraver', 'open', 'italic', 'pencil', 'plain', 'sign', 'stone', ...(Object.keys(PEOPLE) as PersonName[])];

function sheet(width: number, height: number, ground: Pigment = 'paper', wash?: Pigment) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = penOf(canvas);
  ctx.fillStyle = css(PIGMENTS[ground]);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (wash) {
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = paints.get(ctx, wash, 'wash');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
  }
  main.replaceChildren(canvas);
  return ctx;
}

type Put = SetOptions & Omit<LayOptions, 'x' | 'y'>;
/** Writes a text and says how much room it took. */
function put(ctx: Pen2D, text: string, x: number, y: number, o: Put): Setting {
  const s = set(text, o);
  lay(ctx, paints, s, { ...lookOf(o.style), ...o, x, y });
  return s;
}

const LETTERS = [
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz', '0123456789 & £ $ € % @ #',
  '. , : ; ! ? ’ ‘ “ ” " \' - – — … ( ) [ ] / + = * « » ¿ ¡ § ° ½ ²',
  'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖØÙÚÛÜÝÞ', 'àáâãäåæçèéêëìíîïðñòóôõöøùúûüýþÿß', 'ĞğŞşİıÖöÜüÇç ŐőŠšŽžŁłŃńĄą жщ 水 ♥',
];
const WORDS = 'AVALON WATER Tower Village AT LAST, Yarrow & Low Water';

/** Everything one style can write */
function alphabet(style: StyleName, size: number): void {
  const wide = 1840;
  const big = LETTERS.map((t) => set(t, { style, size, width: wide - 60 }));
  const lines = big.reduce((n, s) => n + s.lines, 0);
  const small = [28, 20, 16, 14];
  const ctx = sheet(wide, (lines + 1) * size * 1.95 + small.reduce((sum, s) => sum + s * 2, 0) + 40, style === 'stone' ? 'stone' : 'paper');
  let y = size * 1.5;
  for (const s of big) {
    lay(ctx, paints, s, { ...lookOf(style), x: 40, y });
    const last = s.letters[s.letters.length - 1];
    y += last.y + size * 1.95;
  }
  put(ctx, WORDS, 40, y, { style, size });
  y += size * 0.8;
  for (const s of small) {
    y += s * 1.4;
    put(ctx, `${WORDS} (${s})`, 40, y, { style, size: s });
    y += s * 0.6;
  }
}

/** The names that lie on the map, each in its own colour */
const NAMES: [string, Pigment][] = [
  ['LAKE', 'river'], ['WOOD', 'sap'], ['WINTER', 'slate'], ['NIGHT', 'indigo'], ['BULL', 'oxblood'], ['HIGH', 'road'],
  ['HERE', 'red'], ['NOWHERE', 'ink'], ['LAKEWOOD', 'river'], ['WINTERWOOD', 'fir'], ['HIGHLAKE', 'indigo'], ['HIGH WATER', 'bark'],
];
function names(size: number, wash?: Pigment): void {
  const wide = 1840;
  const spacing = 0.12;
  const all = NAMES.map(([text, ink]) => ({ text, ink, s: set(text, { style: 'engraver', size, spacing }) }));
  let x = 40;
  let y = size * 1.7;
  const spots = all.map(({ s }) => {
    if (x > 40 && x + s.width > wide - 40) {
      x = 40;
      y += size * 1.9;
    }
    const at = { x, y };
    x += s.width + size * 1.1;
    return at;
  });
  const ctx = sheet(wide, y + size * 0.9, 'paper', wash);
  all.forEach(({ s, ink }, i) => lay(ctx, paints, s, { ...spots[i], ink }));
}

/** What Hanne wrote in the margins. Twelve words at the most. */
const NOTES = [
  'That is not a river. I sneezed.', 'A bridge is a road holding its breath.', 'You always did stand on the wrong side of the water.',
  'Winter goes where it is told. More than some.', 'Nobody asked the bull.', 'Leave him be. He thinks he has a bite.',
  'I moved this hill twice. The sheep noticed.', 'It was never deeper than I drew it.', 'One wet foot is an accident. Two is a habit.',
  'Go round? Nobody ever went round for me.', 'Bring a coat. I changed my mind.', 'If you can read this, you are standing on it.',
];
function notes(size: number): void {
  const ctx = sheet(1500, 40 + 6 * size * 6.2);
  NOTES.forEach((text, i) => {
    put(ctx, text, 60 + (i % 2) * 740, size * 2.4 + Math.floor(i / 2) * size * 6.2, { style: 'pencil', size, width: size * 24, even: true, seed: i + 1 });
  });
}

/** The people who are written to, in the hand of whoever wrote. Ten words at the most. */
const ENVELOPES: [PersonName, string][] = [
  ['schoolmaster', 'The Headmaster,\nRetired, but Still Correct'], ['child', 'Granny,\nthe House with the Good Biscuits'],
  ['hurry', 'Dr Quill,\nWherever He Has Got To'], ['grand', 'Lady Ottoline Frayne,\nThe Island, by Appointment'],
  ['frail', 'Mrs Teasel,\nTop of the Hill (Sorry)'], ['mason', 'Mr Stubbs,\nThe Wall, Other Side'],
  ['clerk', 'The Keeper, Lighthouse No. 2\n(No. 1 Is Under Water)'], ['contrary', 'Miss Wren,\nNot Next Door to Mr Pym'],
  ['farmer', 'The Bull,\nUpper Field. Do Not Bend'], ['schoolmaster', 'The Night Nurse, Mill Lane.\nKnock Quietly'],
  ['hurry', 'The Ferryman,\nEither Side'], ['child', 'The Moon,\nNear the Chapel'],
];
function envelopes(size: number): void {
  const w = size * 17;
  const h = size * 8;
  const ctx = sheet(3 * (w + 30) + 30, 4 * (h + 30) + 30, 'paperShade');
  ENVELOPES.forEach(([style, text], i) => {
    const x = 30 + (i % 3) * (w + 30);
    const y = 30 + Math.floor(i / 3) * (h + 30);
    ctx.fillStyle = css(PIGMENTS.cream);
    ctx.fillRect(x, y, w, h);
    const s = set(text, { style, size, width: w * 0.9, leading: 1.05 });
    lay(ctx, paints, s, { ...lookOf(style), x: x + (w - s.width) / 2 - s.box.left, y: y + (h - s.height) / 2 - s.box.top });
  });
}

/** Text as small as it stands on buttons */
function buttons(): void {
  const ctx = sheet(900, 560);
  let y = 10;
  for (const size of [9, 10, 11, 12, 13, 15, 18]) {
    y += size * 2;
    put(ctx, `Sound  Music  Undo  Start again  Bigger letters  Colours apart  Less movement  ${size} px`, 24, y, { style: 'plain', size });
    y += size * 1.7;
    put(ctx, 'Hold the paper up to the light, il0O1 rn m, 1 of 24 stamps, “Spare paper”', 24, y, { style: 'plain', size });
    y += size * 1.2;
  }
}

function wholeTitle(ctx: Pen2D, x: number, y: number, o: TitleOptions, dressed: boolean, upTo = 1): void {
  const t = title(o);
  lay(ctx, paints, t.whole, { x, y, upTo });
  if (!dressed) return;
  const { size } = o;
  lay(ctx, paints, flourish({ size, wide: o.shape === 'tall' ? 5.4 : 8 }), { x, y: y + size * 0.86, upTo });
  if (o.shape !== 'line') lay(ctx, paints, quills(size * 0.7, t.the.width), { x: x + t.the.x, y: y + t.the.y - t.the.height * 0.46, upTo });
}
function page(size: number, living: number, shape: 'wide' | 'tall' | 'line'): void {
  const wide = shape === 'tall' ? size * 9 : shape === 'wide' ? size * 13.5 : size * 16.5;
  const above = shape === 'tall' ? 4.6 : shape === 'wide' ? 3.1 : 1.8;
  const ctx = sheet(wide, size * (above + 2.1));
  wholeTitle(ctx, wide / 2, size * above, { size, living, shape }, true);
}
/** From the lie to the truth, and every stop between */
function states(size: number): void {
  const steps = [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1];
  const ctx = sheet(size * 13, size * 3.1 * steps.length + size * 0.6);
  steps.forEach((living, i) => wholeTitle(ctx, size * 6.5, size * 3.1 * (i + 1) - size * 0.4, { size, living }, false));
}

/** A note, a name and an envelope on their way onto the paper, with the nib */
function strip(size: number): void {
  const steps = [0.08, 0.22, 0.4, 0.6, 0.8, 0.95, 1];
  const list: [string, StyleName, number][] = [['You forgot the ferry. Again.', 'pencil', size], ['WINTER', 'engraver', size * 1.8], ['Lady Frayne, The Island', 'grand', size]];
  const wide = size * 20;
  const ctx = sheet(wide * list.length, steps.length * size * 3 + size);
  list.forEach(([text, style, cap], n) => {
    const s = set(text, { style, size: cap });
    steps.forEach((t, i) => {
      const x = wide * n + size * 1.5;
      const y = (i + 1) * size * 3 - size * 0.4;
      lay(ctx, paints, s, { ...lookOf(style), x, y, upTo: t });
      const nib = s.nib(t);
      ctx.fillStyle = css(PIGMENTS[nib.down ? 'red' : 'rose']);
      ctx.beginPath();
      ctx.arc(x + nib.x, y + nib.y, 3, 0, 7);
      ctx.fill();
    });
  });
}

/** Names that follow the water, and names that stand far apart */
function rivers(): void {
  const ctx = sheet(1500, 900);
  const bend = (x: number, y: number, long: number, high: number): Pt[] =>
    Array.from({ length: 60 }, (_, i) => [x + (long * i) / 59, y + Math.sin((i / 59) * 5.4) * high]);
  const list: [string, StyleName, number, Pt[], number | undefined, Pigment][] = [
    ['the Mill Brook', 'italic', 30, bend(60, 110, 620, 34), undefined, 'river'], ['RIVER YARE', 'engraver', 34, bend(60, 280, 620, 44), 0.86, 'river'],
    ['the Lesser Ouse', 'italic', 22, bend(60, 430, 560, 30), undefined, 'river'], ['You never could wait for a ferry.', 'pencil', 26, bend(60, 560, 640, 30), undefined, 'graphite'],
    ['HIGH ROAD', 'engraver', 20, bend(60, 690, 560, 26), 0.6, 'road'],
  ];
  for (const [text, style, size, line, fill, ink] of list) {
    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = css(PIGMENTS.water);
    ctx.lineWidth = size * 1.7;
    ctx.beginPath();
    for (const [x, y] of line) ctx.lineTo(x, y - size * 0.35);
    ctx.stroke();
    ctx.globalAlpha = 1;
    lay(ctx, paints, setAlong(text, line, { style, size, fill }), { ...lookOf(style), ink });
  }
  const spots = [...'NOWHERE'].map((_, i) => ({ x: 830 + (i % 4) * 170 + (i > 3 ? 85 : 0), y: i > 3 ? 420 : 200, angle: (i % 3 - 1) * 0.06 }));
  ctx.strokeStyle = css(PIGMENTS.hair);
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.3;
  for (const { x, y } of spots) ctx.strokeRect(x - 80, y - 125, 160, 160);
  ctx.globalAlpha = 1;
  lay(ctx, paints, setSpread('NOWHERE', spots, { style: 'engraver', size: 90 }), {});
  for (const [i, align] of (['left', 'middle', 'right'] as const).entries()) {
    put(ctx, 'It was never deeper than I drew it, you know.', [800, 1125, 1450][i], 560, { style: 'pencil', size: 18, width: 205, align });
  }
  put(ctx, 'QUARRY\nKEEP OUT', 900, 760, { style: 'sign', size: 34, align: 'middle', leading: 0.85, ink: 'bark' });
  ctx.fillStyle = css(PIGMENTS.stone);
  ctx.fillRect(1060, 670, 340, 190);
  put(ctx, 'A village\nstood here', 1230, 750, { style: 'stone', size: 40, align: 'middle', leading: 0.8 });
}

/** Milliseconds for one thing, the middle of many */
function cost(): string[] {
  const ctx = sheet(1500, 400);
  const time = (n: number, f: (i: number) => void) => {
    const all: number[] = [];
    for (let i = 0; i < n; i++) {
      const t = performance.now();
      f(i);
      ctx.getImageData(0, 0, 1, 1);
      all.push(performance.now() - t);
    }
    const first = all[0];
    all.sort((a, b) => a - b);
    return `${all[n >> 1].toFixed(1)} ms (first ${first.toFixed(1)}, slowest ${all[n - 1].toFixed(1)})`;
  };
  const kept = new Writings(paints);
  return [
    `a name, WINTER at 60 px: ${time(41, (i) => put(ctx, 'WINTER', 20, 90, { style: 'engraver', size: 60, seed: i }))}`,
    `a note of eight words at 22 px: ${time(41, (i) => put(ctx, NOTES[1], 20, 90, { style: 'pencil', size: 22, seed: i }))}`,
    `an envelope at 34 px: ${time(41, (i) => put(ctx, ENVELOPES[3][1], 20, 90, { style: 'grand', size: 34, seed: i }))}`,
    `the title at 120 px: ${time(21, (i) => wholeTitle(ctx, 750, 260, { size: 120, seed: i }, false))}`,
    `the title with its ornament: ${time(21, (i) => wholeTitle(ctx, 750, 260, { size: 120, seed: i }, true))}`,
    `a note that is kept: ${time(41, () => void kept.draw(ctx, 20, 90, NOTES[1], { style: 'pencil', size: 22 }))}`,
  ];
}

/** The page by itself */
let live = 0;
function show(): void {
  const field = document.querySelector<HTMLInputElement>('#text')!;
  const style = document.querySelector<HTMLSelectElement>('#style')!;
  const size = document.querySelector<HTMLInputElement>('#size')!;
  const living = document.querySelector<HTMLInputElement>('#living')!;
  style.replaceChildren(...STYLES.map((s) => new Option(s)));
  let began = performance.now();
  const wide = Math.max(600, Math.min(1500, main.clientWidth));
  const ctx = sheet(wide, 900);
  const again = () => {
    began = performance.now();
    live ||= requestAnimationFrame(tick);
  };
  const draw = () => {
    const now = (performance.now() - began) / 1000;
    ctx.fillStyle = css(PIGMENTS.paper);
    ctx.fillRect(0, 0, wide, 900);
    const cap = wide / 13.5;
    wholeTitle(ctx, wide / 2, cap * 2.9, { size: cap, living: +living.value }, true, Math.min(1, now / 5));
    const text = field.value || 'You never could wait for a ferry.';
    const s = set(text, { style: style.value as StyleName, size: +size.value, width: wide - 80 });
    const t = Math.min(1, (now * 900) / s.way);
    lay(ctx, paints, s, { ...lookOf(style.value as StyleName), x: 40, y: cap * 5.6 + +size.value, upTo: t });
    return now < 5 || t < 1;
  };
  const tick = () => {
    live = draw() ? requestAnimationFrame(tick) : 0;
  };
  for (const e of [field, style, size]) e.addEventListener('input', again);
  living.addEventListener('input', () => void draw());
  again();
}
const stop = () => {
  cancelAnimationFrame(live);
  live = 0;
  document.querySelector('header')!.remove();
};
show();

Object.assign(window, { specimen: { STYLES, alphabet, names, notes, envelopes, buttons, page, states, strip, rivers, cost, stop } });
