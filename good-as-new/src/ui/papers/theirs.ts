/**
 * Somebody else's notebook, in your hand for as long as they wait. A small one with squared paper and
 * a rubber band that holds down what has been written full. One page, a line for every morning, in ink,
 * in columns that were ruled with a ruler, by a man who has corrected exercise books for forty years:
 * the paper bends towards the seam and his lines don't.
 *
 * Nothing on this page is stressed, and nothing here says that it might be worth reading.
 */
import { h, Paper } from '../desk.ts';
import type { Desk } from '../desk.ts';
import { THEIRS } from '../../content/ui.ts';
import { clear, hex, mix, stock } from '../look/colours.ts';
import { between, dice, wander } from '../look/dice.ts';
import { printLine } from '../look/sheet.ts';
import type { SheetSpec } from '../look/sheet.ts';
import { drawing } from '../look/strokes.ts';
import { lands } from '../motion.ts';
import { rowsOf } from './columns.ts';
import { choosable } from './marks.ts';

export interface Theirs {
  /** What stands on the page, a line for each, as `page()` in `content/words` gives them. */
  lines: readonly string[];
}

/** One square of the paper, in units. A line of writing takes two. */
export const SQUARE = 13;
export const LEAF = mix(stock('exercise'), hex('paper'), 0.35);
/** How much of the light is missing while the page is held away from it. Tests hold ink against it. */
export const SHADE = 0.3;
/** Pixels of the mouse from one end to the other, in units. */
const DRAG = 300;

const squares: SheetSpec['print'] = (pen, width, height, unit) => {
  const line = dice(171);
  const bend = wander(dice(5), 260);
  pen.strokeStyle = clear(hex('sanayi_blue'), 0.25);
  pen.lineWidth = 0.7 * unit;
  // Towards the seam the page goes down, and its lines with it.
  const dip = (x: number) => 9 * Math.max(0, 1 - x / 120) ** 2 + bend(x) * 1.6;
  for (let y = 9; y < height / unit + 12; y += SQUARE) {
    pen.beginPath();
    for (let x = 0; x <= width / unit + 8; x += 8) pen.lineTo(x * unit, (y - dip(x)) * unit);
    pen.stroke();
  }
  let x = 3;
  for (let i = 0; x < width / unit; i++) {
    printLine(pen, x * unit, 0, x * unit, height, 0.7 * unit, line);
    // Seen at a slant, squares get narrow.
    x += SQUARE * (0.55 + 0.45 * Math.min(1, x / 90));
  }
  const seam = pen.createLinearGradient(0, 0, 92 * unit, 0);
  seam.addColorStop(0, clear(hex('walnut'), 0.5));
  seam.addColorStop(0.25, clear(hex('walnut'), 0.16));
  seam.addColorStop(1, clear(hex('walnut'), 0));
  pen.fillStyle = seam;
  pen.fillRect(0, 0, width, height);
};

/** What he wrote on the other side presses through. Nobody can read it, but one sees that there is a week before this one. */
const through: SheetSpec['over'] = (pen, width, height, unit) => {
  const roll = dice(23);
  pen.strokeStyle = clear(hex('ink'), 0.055);
  pen.lineWidth = 1.3 * unit;
  for (let y = 46; y < height / unit - 30; y += SQUARE * 2) {
    let x = width / unit - 40 - between(roll, 0, 30);
    const until = between(roll, 0.12, 0.6) * (width / unit);
    while (x > until) {
      const word = between(roll, 14, 46);
      const wave = wander(roll, 2.6);
      pen.beginPath();
      for (let at = 0; at < word; at += 1.3) pen.lineTo((x - at) * unit, (y + wave(at) * 4.4) * unit);
      pen.stroke();
      x -= word + 7;
    }
  }
};

/** The leaves that are written full, bent back under the band. */
const leaves: SheetSpec['print'] = (pen, width, height, unit) => {
  const line = dice(12);
  for (let x = 3; x < width / unit; x += 3.1) {
    pen.strokeStyle = clear(hex('walnut'), between(line, 0.16, 0.42));
    printLine(pen, x * unit, 0, (x + between(line, -0.8, 0.8)) * unit, height, 0.7 * unit, line);
  }
};

export function theirs(desk: Desk, { lines }: Theirs): { back: Promise<void>; close(): void; readonly light: number } {
  const whole = new Paper(desk, { name: 'theirs', sheet: null, sound: 'paper.slide', weight: 0.4 });
  const cover = new Paper(desk, {
    name: 'cover', layer: whole.text,
    sheet: { colour: mix(hex('sour_cherry'), hex('soot'), 0.25), seed: 61, body: 'card', lift: 1.5 },
  });
  const full = new Paper(desk, { name: 'full', layer: cover.text, sheet: { colour: mix(stock('exercise'), hex('walnut'), 0.16), seed: 62, lift: 0.4, print: leaves } });
  const page = new Paper(desk, {
    name: 'week', layer: cover.text,
    sheet: { colour: LEAF, seed: 64, lift: 0.5, print: squares, over: through, stains: [{ kind: 'fold', x: 0.985, y: 0 }] },
  });
  const table = h('div.mornings', { role: 'table' }, ...rowsOf(lines).map(({ date, degrees, sky, text }) => h('div.morning', { role: 'row' },
    h('span.date', { role: 'cell' }, date), h('span.degrees', { role: 'cell' }, degrees ?? ''), h('span.sky', { role: 'cell' }, sky ?? ''), h('span.did', { role: 'cell', lang: 'tr' }, text))));
  page.text.append(table);
  const shade = h('div.shade', { 'aria-hidden': 'true' });
  page.element.append(shade);
  // Longer than any cover, and cut off where it goes round the edge.
  const band = drawing(['M7 -6C10 120 2 260 8 380C11 450 5 540 7 760', 'M5.6 -6C8.6 120 .6 260 6.6 380C9.6 450 3.6 540 5.6 760'], 'stroke band');

  // Your own scrap, held under the thumb that holds the book.
  const scrap = new Paper(desk, {
    name: 'thumbed', layer: whole.element, turn: 2.4,
    sheet: { colour: mix(stock('manila'), stock('form'), 0.55), seed: 47, body: 'card', edges: { left: 'torn', bottom: 'perf' }, lift: 0.9 },
  });
  const turn = h('p.pencil', null, h('span', null, THEIRS.light));
  const give = h('p.pencil', null, h('span', null, THEIRS.give));

  let light = 0;
  /** 0 as it was put into your hand, 1 square in the light. */
  const hold = (to: number) => {
    light = Math.min(1, Math.max(0, to));
    const away = 1 - light;
    const { style } = whole.text;
    // Not even a hair of a turn is left at the end: then the letters are as sharp as they can be.
    style.transform = away === 0 ? 'none' : `perspective(${1500 * whole.unit}px) rotateX(${7 * away}deg) rotateY(${-9 * away}deg) rotate(${-2.2 * away}deg) scale(${1 - 0.035 * away})`;
    const dark = SHADE * away;
    const at = 20 + 45 * light;
    shade.style.background = `radial-gradient(130% 120% at ${at}% ${-10 + 20 * light}%, ${clear(hex('soot'), dark * 0.45)}, ${clear(hex('soot'), dark)} 85%)`;
    const words = light > 0.5 ? THEIRS.shade : THEIRS.light;
    if (turn.firstChild!.textContent !== words) {
      turn.firstChild!.textContent = words;
      turn.setAttribute('aria-label', words);
    }
  };
  const swing = (to: number) => {
    const from = light;
    desk.motion.run(whole, 'light', 170, lands, (t) => hold(from + (to - from) * t));
    desk.sound('paper.slide', page.element, 0.2);
  };

  let settle!: () => void;
  const back = new Promise<void>((resolve) => { settle = resolve; });
  const close = () => {
    if (whole.gone) return;
    whole.away('above');
    settle();
  };
  const nudge = (by: 1 | -1): boolean => {
    const to = Math.min(1, Math.max(0, light + by * 0.25));
    if (to === light) return true;
    desk.motion.stop(whole);
    hold(to);
    return true;
  };
  choosable(desk, turn, THEIRS.light, () => swing(light > 0.5 ? 0 : 1), { on: turn.firstChild as HTMLElement, seed: 21, nudge });
  choosable(desk, give, THEIRS.give, close, { on: give.firstChild as HTMLElement, seed: 24 });
  scrap.text.append(turn, give);

  // The book itself can be turned with the hand that holds it. For the keys there is the scrap.
  let from = { x: 0, light: 0 };
  desk.finger.can(cover.element, THEIRS.light, {
    drag(x, _y, phase) {
      if (phase === 'begin') from = { x, light };
      else hold(from.light + (x - from.x) / (DRAG * whole.unit));
    },
    nudge,
  }, 'presentation');

  whole.lay('above');
  cover.set();
  full.set();
  page.set();
  cover.text.append(band);
  scrap.set();
  hold(0);
  whole.draw();
  whole.take({ keys: 'list', takesMouse: true, back: close });
  desk.finger.mark(turn, desk.finger.byKey);
  return { back, close, get light() { return light; } };
}
