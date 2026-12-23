// The page of tools/specimen-ink.mjs. By itself it shows every picture with its lines moving; asked by the tool it paints
// one sheet after another onto a canvas and says what each cost.
import {
  blob, css, disc, firstSet, fur, groups, Paints, Pen, penOf, PIGMENTS, pictures, press, seedOf, smooth, SpriteSheets, wool,
  type PictureName, type Pigment, type Pt,
} from '../src/ink/index.ts';

const main = document.querySelector('main')!;
const put = (canvas: HTMLCanvasElement) => main.replaceChildren(canvas);
/** the same variants the game gets */
const seeded = (name: PictureName, seed: number) => (seedOf(name) ^ Math.imul(seed, 0x9e3779b1)) >>> 0;

function sheet(width: number, height: number, ground: Pigment) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = penOf(canvas);
  ctx.fillStyle = css(PIGMENTS[ground]);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

interface Spot {
  name: PictureName;
  seed: number;
  frame: number;
  x: number;
  y: number;
}

/** Sets pictures in lines like words, each standing on the line's ground. */
function set(list: { name: PictureName; seed: number; frame?: number }[], scale: number, wide: number, gap = 14) {
  const k = scale / 100;
  const spots: Spot[] = [];
  let line: Spot[] = [];
  let x = gap;
  let up = 0;
  let down = 0;
  let y = gap;
  const close = () => {
    for (const s of line) s.y = Math.round(y + up);
    y += up + down + gap;
    x = gap;
    up = down = 0;
    line = [];
  };
  for (const { name, seed, frame = 0 } of list) {
    const [l, t, r, b] = pictures[name].box;
    if (line.length && x + (r - l) * k + gap > wide) close();
    const spot = { name, seed, frame, x: Math.round(x - l * k), y: 0 };
    x += (r - l) * k + gap;
    up = Math.max(up, -t * k);
    down = Math.max(down, b * k);
    line.push(spot);
    spots.push(spot);
  }
  close();
  return { spots, height: y };
}

let painted: SpriteSheets | undefined;

const api = {
  groups,

  show(names: PictureName[], scale: number, seeds: number[], ground: Pigment, wide: number, frames = 1) {
    const list = names.flatMap((name) => seeds.flatMap((seed) => Array.from({ length: frames }, (_, frame) => ({ name, seed, frame }))));
    const { spots, height } = set(list, scale, wide);
    const { canvas, ctx: under } = sheet(wide, height, ground);
    // On its own clear layer, as on a sprite sheet: the rubber goes through to nothing.
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const ctx = penOf(layer);
    const paints = new Paints();
    const start = performance.now();
    let strokes = 0;
    for (const { name, seed, frame, x, y } of spots) {
      const pen = new Pen(ctx, paints, { scale, seed: seeded(name, seed), frame, x, y });
      pictures[name].draw(pen);
      pen.lift();
      strokes += pen.strokes;
    }
    ctx.getImageData(0, 0, 1, 1);
    under.drawImage(layer, 0, 0);
    put(canvas);
    return { ms: Math.round(performance.now() - start), strokes, height };
  },

  /** A piece of each picture, `zoom` times as large, in its three redrawings one under the other: is the line alive? */
  boil(names: PictureName[], scale: number, zoom: number) {
    const piece = 150;
    const { canvas, ctx } = sheet(names.length * piece * zoom, 3 * piece * zoom, 'paper');
    const paints = new Paints();
    ctx.imageSmoothingEnabled = false;
    names.forEach((name, i) => {
      const [l, t, r, b] = pictures[name].box;
      const k = scale / 100;
      for (let frame = 0; frame < 3; frame++) {
        const one = document.createElement('canvas');
        one.width = one.height = piece;
        const pen = new Pen(penOf(one), paints, { scale, seed: seeded(name, 1), frame, x: piece / 2 - (l * 0.45 + r * 0.55) * k, y: piece / 2 - (t * 0.6 + b * 0.4) * k });
        pictures[name].draw(pen);
        pen.lift();
        ctx.drawImage(one, i * piece * zoom, frame * piece * zoom, piece * zoom, piece * zoom);
      }
    });
    put(canvas);
  },

  /** Paints the whole first set the way the game does, in slices, and measures it. */
  async paint(scale: number, budget: number) {
    const begun = performance.now();
    const sheets = new SpriteSheets({ scale });
    const planned = performance.now() - begun;
    let slices = 0;
    let longest = 0;
    for (let done = false; !done; slices++) {
      const start = performance.now();
      done = sheets.next(budget);
      longest = Math.max(longest, performance.now() - start);
      if (budget < 1000) await new Promise(requestAnimationFrame);
    }
    painted = sheets;
    return {
      pictures: sheets.sprites.length, planned: Math.round(planned), painting: Math.round(sheets.spent), slices, longest: Math.round(longest),
      sheets: sheets.sheets.map((s) => `${s.width} x ${s.height}`), megabytes: +(sheets.bytes / 2 ** 20).toFixed(1),
    };
  },

  /** One of the painted sheets, on a ground. */
  painted(i: number, ground: Pigment) {
    const from = painted?.sheets[i];
    if (!from) return false;
    const { canvas, ctx } = sheet(from.width, from.height, ground);
    ctx.drawImage(from, 0, 0);
    put(canvas);
    return true;
  },

  /** The hand by itself: lines, shade, colour, coats. */
  hand(k: number) {
    const { canvas, ctx: under } = sheet(1160 * k, 900 * k, 'paper');
    const layer = document.createElement('canvas');
    layer.width = canvas.width;
    layer.height = canvas.height;
    const paints = new Paints();
    // One unit is one pixel at k = 1.
    const pen = new Pen(penOf(layer), paints, { scale: 100 * k, seed: 7, nib: 1.4 * Math.pow(k, 0.8) });
    const { r } = pen;
    const wave = (x: number, y: number, w = 190): Pt[] => [[x, y], [x + w * 0.24, y - 14], [x + w * 0.5, y + 4], [x + w * 0.76, y + 14], [x + w, y - 6]];
    [
      { press: press.even }, { press: press.swell, w: 2 }, { press: press.taper, w: 2.4 }, { press: press.gather, w: 2.4 },
      { nib: { angle: -0.7, thin: 0.16 }, w: 4.4 }, { dry: 0.55, w: 1.2 }, { dry: 0.6, w: 6 }, { medium: 'pencil' as const, ink: 'graphite' as const, w: 1.6 },
    ].forEach((o, i) => pen.stroke(wave(30, 40 + i * 34), o));
    // Letters' strokes: a broad nib held at an angle
    const nib = { angle: -0.72, thin: 0.14 };
    pen.stroke([[40, 372], [56, 330], [84, 316], [96, 336], [78, 372], [62, 392], [84, 400], [112, 380], [126, 344]], { nib, w: 6 });
    pen.stroke([[150, 318], [142, 360], [146, 394], [172, 396], [190, 366], [196, 330]], { nib, w: 6 });

    const box = (x: number, y: number, w: number, h: number): Pt[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const across = (x: number, w: number) => (px: number) => (px - x) / w;
    const a = box(270, 24, 130, 90);
    pen.hatch(a, { dark: across(270, 130) });
    const b = box(420, 24, 130, 90);
    pen.hatch(b, { dark: across(420, 130), cross: 0.4 });
    const c = box(570, 24, 130, 90);
    pen.hatch(c, { bow: 0.2, dark: (x, y) => Math.abs((y - 69) / 45) * 0.9 });
    const d = disc(r, 785, 70, 52);
    pen.hatch(d, { flow: (x, y) => Math.atan2(y - 70, x - 785) + Math.PI / 2, dark: (x, y) => 0.45 + (x - 785) * 0.008 + (y - 70) * 0.006 });
    pen.stroke(d, { closed: true, light: 0.6 });
    const e = disc(r, 910, 70, 52);
    pen.stipple(e, { gap: 4, w: 1.2, dark: (x, y) => 0.4 + (x - 910) * 0.008 + (y - 70) * 0.007 });
    pen.stroke(e, { closed: true, light: 0.6 });
    const f = disc(r, 1040, 70, 52);
    pen.wash(f, { pigment: 'sienna', tone: 0.6, bloom: 0.8 });
    pen.hatch(f, { bow: -0.24, angle: 2.3, cross: 0.6, dark: (x, y) => 0.34 + (x - 1040) * 0.009 + (y - 70) * 0.007 });
    pen.stroke(f, { closed: true, light: 0.6 });

    (['meadow', 'sap', 'river', 'water', 'ochre', 'sienna', 'paperShade', 'indigo', 'lamp', 'red', 'frostShade', 'slate'] as const).forEach((pigment, i) => {
      const spot = blob(r, 310 + (i % 6) * 145, 178 + Math.floor(i / 6) * 92, 58, 34, { rough: 0.12 });
      pen.wash(spot, { pigment, tone: 0.85, rim: 0.7, bloom: i % 2 ? 0.9 : 0 });
      pen.stroke(spot, { closed: true, w: 0.7, light: 0.5 });
    });
    // Glazes: two colours over each other make a third
    pen.wash(blob(r, 320, 366, 56, 40), { pigment: 'water', tone: 0.8 });
    pen.wash(blob(r, 372, 378, 56, 36), { pigment: 'ochre', tone: 0.7 });
    pen.wash(blob(r, 344, 404, 50, 30), { pigment: 'rose', tone: 0.5 });

    const coats: [number, Pigment, Pigment][] = [[520, 'hair', 'bark'], [700, 'sienna', 'road'], [880, 'paperShade', 'shade'], [1050, 'slate', 'indigo']];
    coats.forEach(([x, pigment, shade], i) => {
      const body = smooth([[x - 66, 380], [x - 52, 348], [x - 10, 336], [x + 38, 344], [x + 62, 372], [x + 56, 410], [x, 420], [x - 52, 412]], true);
      if (i % 2) wool(pen, body, { pigment: i === 1 ? 'white' : pigment, shade, tone: i === 1 ? 0.3 : 0.5, size: 12 });
      else fur(pen, body, { pigment, shade, size: 9, lie: (px, py) => 0.1 + (py - 380) * 0.006 + (px - x) * 0.004 });
    });

    // The same line in three redrawings, under each other
    for (let frame = 0; frame < 3; frame++) {
      const again = new Pen(penOf(layer), paints, { scale: 100 * k, seed: 12, frame, nib: 1.4 * Math.pow(k, 0.8), x: (40 + frame * 380) * k, y: 470 * k });
      const shape = smooth([[20, 60], [60, 10], [140, 0], [220, 24], [300, 10], [330, 60], [290, 110], [190, 96], [100, 118], [40, 100]], true);
      again.wash(shape, { pigment: 'meadow', tone: 0.7, bloom: 0.8 });
      again.hatch(shape, { gap: 6, dark: (x, y) => x * 0.0016 + y * 0.0044 - 0.12 });
      again.stroke(shape, { closed: true, light: 0.6, w: 1.2 });
      again.lift();
    }
    // Colour of every pigment as ink, broad and dry
    (Object.keys(PIGMENTS) as Pigment[]).forEach((ink, i) => pen.stroke([[34 + (i % 15) * 74, 636 + Math.floor(i / 15) * 60], [58 + (i % 15) * 74, 622 + Math.floor(i / 15) * 60], [92 + (i % 15) * 74, 634 + Math.floor(i / 15) * 60]], { ink, w: 9, dry: 0.35, press: press.swell }));
    pen.lift();
    under.drawImage(layer, 0, 0);
    put(canvas);
  },

  /** Stops the living page: the tool wants the canvas and the processor for itself. */
  stop() {
    turn++;
    document.querySelector('header')!.remove();
  },
};

const scale = document.querySelector<HTMLSelectElement>('#scale')!;
const ground = document.querySelector<HTMLSelectElement>('#ground')!;
const boil = document.querySelector<HTMLInputElement>('#boil')!;
const cost = document.querySelector<HTMLOutputElement>('#cost')!;
/** goes up whenever something else is to be shown, and whatever was under way gives up */
let turn = 0;

/** Paints the sheets in slices like the game, then lets the redrawings take turns, each picture in its own rhythm. */
async function live() {
  const mine = ++turn;
  const ratio = Math.min(2, devicePixelRatio);
  const wanted = firstSet().map((w) => ({ ...w, finer: ratio }));
  const sheets = new SpriteSheets({ scale: +scale.value, wanted, size: 4096 });
  while (!sheets.next(12)) {
    cost.textContent = `${Math.round(sheets.progress * 100)} %`;
    await new Promise(requestAnimationFrame);
    if (mine !== turn) return;
  }
  cost.textContent = `${sheets.sprites.length} pictures, three times each, in ${(sheets.spent / 1000).toFixed(1)} s, ${(sheets.bytes / 2 ** 20).toFixed(0)} MB`;
  const places = set(wanted.map(({ name, seed = 1 }) => ({ name, seed })), +scale.value * ratio, innerWidth * ratio, 18 * ratio);
  const { canvas, ctx } = sheet(innerWidth * ratio, places.height, ground.value as Pigment);
  canvas.style.width = `${canvas.width / ratio}px`;
  put(canvas);
  let last = -1;
  const draw = (ms: number) => {
    if (mine !== turn) return;
    requestAnimationFrame(draw);
    const beat = boil.checked ? Math.floor(ms / 160) : 0;
    if (beat === last) return;
    last = beat;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    places.spots.forEach(({ x, y }, i) => {
      const s = sheets.sprites[i];
      const from = s.frames[(beat + i) % s.frames.length];
      ctx.drawImage(sheets.sheets[s.sheet], from.x, from.y, s.width, s.height, x - Math.round(s.anchor.x * s.width), y - Math.round(s.anchor.y * s.height), s.width, s.height);
    });
  };
  requestAnimationFrame(draw);
}
scale.onchange = ground.onchange = () => void live();
void live();

Object.assign(window, { specimen: api });
