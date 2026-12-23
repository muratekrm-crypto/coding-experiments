// The page of tools/specimen-people.mjs. By itself it shows people and animals moving; asked by the tool it paints model
// sheets, one after another, and measures.
import { css, Paints, Pen, penOf, PIGMENTS, pictures, seedOf, type PictureName, type Pen2D, type Pigment } from '../src/ink/index.ts';
import { Acting, ANGLER, ANGLER_BOX, drawStool, HANNE, Person, PERSON_BOX, POSTIE, VILLAGERS, type Look, type Posing } from '../src/ink/people/index.ts';
import { animalNames, animals, AnimalSheets, boxOf, drawAnimal, frameAt, type AnimalName, type Clip } from '../src/ink/animals/index.ts';
import type { Animal } from '../src/ink/animals/hand.ts';

const looks: Record<string, Look> = { postie: POSTIE, angler: ANGLER, hanne: HANNE, ...VILLAGERS };
const main = document.querySelector('main')!;
const put = (canvas: HTMLCanvasElement) => main.replaceChildren(canvas);
const zoo = (name: AnimalName) => animals[name] as unknown as Animal<unknown>;

const clear = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  return canvas;
};
const seeded = (name: PictureName, seed: number) => (seedOf(name) ^ Math.imul(seed, 0x9e3779b1)) >>> 0;

/** One figure on a sheet */
interface Cell {
  who: string;
  move: string;
  t: number;
  heading: number;
  o?: Posing;
  label?: string;
}

const paints = new Paints();
const boxFor = (who: string, move = '') => (who === 'angler' && !['leave', 'amble', 'halt', 'stand', 'start', 'walk', 'stop', 'wave'].includes(move) ? ANGLER_BOX : PERSON_BOX);

function person(ctx: Pen2D, { who, move, t, heading, o }: Cell, x: number, y: number, scale: number, frame = 0, shadow = true) {
  const p = new Person(looks[who], 5);
  p.pose(move, t, heading, o).draw(ctx, paints, { x, y, scale, frame, shadow });
  return p;
}

/** Rows of figures on a ground, in black if asked. */
function grid(rows: Cell[][], scale: number, ground: Pigment, { black = false, cell = [0.86, 0.94], foot = 0.16 }: { black?: boolean; cell?: number[]; foot?: number } = {}) {
  const [w, h] = [Math.round(cell[0] * scale), Math.round(cell[1] * scale) + 14];
  const canvas = clear(Math.max(...rows.map((r) => r.length)) * w, rows.length * h);
  const under = penOf(canvas);
  under.fillStyle = css(PIGMENTS[ground]);
  under.fillRect(0, 0, canvas.width, canvas.height);
  const layer = clear(canvas.width, canvas.height);
  const ctx = penOf(layer);
  let n = 0;
  const start = performance.now();
  rows.forEach((row, j) => row.forEach((c, i) => {
    person(ctx, c, Math.round((i + 0.5) * w), Math.round((j + 1) * h - foot * scale - 14), scale, i, !black);
    n++;
  }));
  ctx.getImageData(0, 0, 1, 1);
  const ms = performance.now() - start;
  if (black) blacken(ctx, layer);
  (under as CanvasRenderingContext2D).drawImage(layer, 0, 0);
  const words = under as CanvasRenderingContext2D;
  words.fillStyle = css(PIGMENTS.ink);
  words.font = '12px Georgia, serif';
  words.textAlign = 'center';
  rows.forEach((row, j) => row.forEach((c, i) => c.label && words.fillText(c.label, (i + 0.5) * w, (j + 1) * h - 4)));
  put(canvas);
  return { n, ms: +(ms / n).toFixed(2) };
}

function blacken(ctx: Pen2D, layer: HTMLCanvasElement) {
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = css(PIGMENTS.ink);
  ctx.fillRect(0, 0, layer.width, layer.height);
}

const EIGHT = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** The moments of a movement that tell it */
function moments(who: string, move: string, n: number): { t: number; o: Posing }[] {
  const m = new Person(looks[who], 5).move(move);
  if (m.kind === 'loop') return Array.from({ length: n }, (_, i) => ({ t: (i / n) * m.seconds, o: {} }));
  if (m.kind === 'once') return Array.from({ length: n }, (_, i) => ({ t: (i / (n - 1)) * m.seconds, o: {} }));
  const end = m.seconds + 2;
  const leave = m.leave ?? m.seconds;
  const enter = Math.ceil(n * 0.45);
  const away = Math.ceil(n * 0.25);
  return Array.from({ length: n }, (_, i) => ({
    t: i < enter ? (m.seconds * (i + 0.6)) / enter : i < n - away ? m.seconds + (2 * (i - enter + 1)) / (n - away - enter + 1) : end + (leave * (i - (n - away) + 0.8)) / away, o: { end },
  }));
}

/** Trees, a cottage, people and animals together at the size they have in the game. */
function scene(where: 'meadow' | 'snow' | 'water' | 'night', scale: number) {
  const k = scale / 100;
  const canvas = clear(1080 * k, 520 * k);
  const under = penOf(canvas);
  const ground: Record<string, Pigment> = { meadow: 'meadow', snow: 'frost', water: 'water', night: 'meadow' };
  under.fillStyle = css(PIGMENTS[ground[where]]);
  under.fillRect(0, 0, canvas.width, canvas.height);
  const layer = clear(canvas.width, canvas.height);
  const ctx = penOf(layer);
  const things: { y: number; draw: () => void }[] = [];
  const place = (name: PictureName, x: number, y: number, seed = 1) => things.push({ y, draw: () => {
    const pen = new Pen(ctx, paints, { scale, seed: seeded(name, seed), x: x * k, y: y * k });
    pictures[name].draw(pen);
    pen.lift();
  } });
  const folk = (who: string, move: string, t: number, heading: number, x: number, y: number, o: Posing = {}, shadow = true) => things.push({ y, draw: () => void person(ctx, { who, move, t, heading, o }, x * k, y * k, scale, 0, shadow) });
  const beast = (name: AnimalName, move: string, frame: number, x: number, y: number, kind = 0, side: 1 | -1 = 1) => things.push({ y, draw: () => void drawAnimal(ctx, paints, { name, kind, move, frame, side, scale, x: x * k, y: y * k }) });
  const S = Math.PI / 2;
  const snow = where === 'snow';
  if (where === 'water') {
    const pen = new Pen(ctx, paints, { scale, seed: 3 });
    for (const [x, y, w, h] of [[250, 330, 60, 22], [700, 380, 50, 16]]) {
      const isle = Array.from({ length: 40 }, (_, i) => [x + Math.cos(i * 0.157) * w * (1 + 0.06 * Math.sin(i * 0.9)), y + Math.sin(i * 0.157) * h * (1 + 0.1 * Math.sin(i * 0.6))] as const);
      pen.body(isle, PIGMENTS.meadow);
      pen.stroke(isle, { closed: true, light: 0.5 });
    }
    pen.lift();
    folk('postie', 'islet', 3, S * 0.8, 250, 334);
    folk('angler', 'fish', 0, S * 0.5, 700, 384);
    beast('sheep', 'offended', 1, 470, 430, 0);
    beast('sheep', 'swim', 2, 110, 440, 1);
    beast('duck', 'swim', 0, 380, 250, 0);
    beast('duck', 'swim', 3, 420, 268, 1, -1);
    beast('duck', 'dive', 6, 560, 290, 2);
    beast('goose', 'land', 4, 860, 240, 0);
    beast('fish', 'jump', 3, 900, 420, 1);
    beast('heron', 'strike', 9, 980, 330);
    beast('frog', 'swim', 2, 600, 450);
    beast('swallow', 'fly', 1, 330, 100);
    beast('swallow', 'glide', 1, 450, 70, 1);
  } else {
    place(snow ? 'treeSnow' : 'oak', 120, 190);
    place('cottageThatch', 330, 180);
    place(snow ? 'spruceSnow' : 'spruce', 480, 170);
    place('letterbox', 210, 330);
    place('haystack', 930, 200);
    folk('postie', where === 'night' ? 'stand' : 'walk', 0.05, S * 0.5, 150, 330, where === 'night' ? { carrying: 'lantern' } : {});
    if (snow) folk('postie', 'shiver', 3, S * 0.8, 420, 340);
    else folk('postie', 'post', 1.5, Math.PI, 246, 332);
    folk('postie', 'haystack', 2, S * 1.3, 926, 201, {}, false);
    folk('angler', 'fish', 4, S * 0.5, 560, 330, { snow: snow ? 1 : 0, candle: where === 'night' });
    beast('bull', where === 'night' ? 'sleep' : snow ? 'snort' : 'paw', 6, 870, 300, 0, 1);
    beast('sheep', 'graze', 1, 420, 440, 0);
    beast('sheep', 'look', 1, 510, 470, 1, -1);
    beast('sheep', 'walk', 2, 300, 460, 2);
    beast('lamb', 'hop', 4, 590, 450, 0);
    beast('hare', snow ? 'run' : 'listen', 3, 90, 440, snow ? 1 : 0);
    beast('cat', where === 'night' ? 'walk' : 'sit', 0, 395, 200, where === 'night' ? 1 : 0);
    beast('crow', 'stand', 0, 690, 250, 1, -1);
    beast('crow', 'fly', 2, 720, 130, 0, -1);
    beast('songbird', 'sing', 3, 640, 200, 0);
    beast('goose', 'walk', 1, 190, 480, 1, -1);
    if (snow) beast('duck', 'skid', 1, 760, 440, 0);
    else beast('frog', 'sit', 0, 760, 450, 0);
    if (!snow) beast('butterfly', 'fly', 4, 660, 380, 0);
    folk('hanne', 'stand', 0, S * 1.2, 690, 460);
    folk('baker', 'wave', 1, S * 0.8, 800, 480);
    folk('shepherd', 'walk', 0.1, S * 1.7, 860, 470);
    folk('miller', 'stand', 1, S, 930, 480);
    folk('widow', 'stroll', 0.3, S * 0.4, 985, 470);
    folk('girl', 'walk', 0.2, 0, 1030, 430);
    folk('boy', 'lookUp', 2, S, 1040, 490);
  }
  things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
  under.drawImage(layer, 0, 0);
  if (where === 'night') {
    // As much of the night as it takes to judge figures in it: darkness, with holes where a light is.
    const dark = clear(canvas.width, canvas.height);
    const d = penOf(dark) as CanvasRenderingContext2D;
    d.fillStyle = 'rgb(112,130,176)';
    d.fillRect(0, 0, dark.width, dark.height);
    for (const [x, y, r] of [[156, 312, 95], [562, 272, 85]]) {
      const light = d.createRadialGradient(x * k, y * k, 0, x * k, y * k, r * k);
      light.addColorStop(0, 'rgba(255,238,200,1)');
      light.addColorStop(0.35, 'rgba(255,226,170,.75)');
      light.addColorStop(1, 'rgba(255,214,150,0)');
      d.fillStyle = light;
      d.fillRect(0, 0, dark.width, dark.height);
    }
    under.globalCompositeOperation = 'multiply';
    under.drawImage(dark, 0, 0);
    under.globalCompositeOperation = 'source-over';
  }
  put(canvas);
}

/** Every movement of an animal as a strip, a line for each individual. */
function strips(names: AnimalName[], scale: number, ground: Pigment, { kinds, black = false }: { kinds?: number[]; black?: boolean } = {}) {
  const k = scale / 100;
  const wide = 1880;
  const spots: { name: AnimalName; kind: number; move: string; frame: number; x: number; y: number; end: boolean }[] = [];
  let [x, y, high] = [8, 8, 0];
  for (const name of names) {
    const { kinds: all, moves } = zoo(name);
    for (const kind of kinds ?? all.map((_, i) => i)) {
      for (const [move, { frames }] of Object.entries(moves)) {
        const [l, t, r, b] = boxOf(name, move, 1);
        const [w, h] = [(r - l) * k + 4, (b - t) * k + 18];
        if (x + w * Math.min(frames, Math.floor(wide / w)) > wide) [x, y, high] = [8, y + high, 0];
        for (let frame = 0; frame < frames; frame++) {
          if (x + w > wide) [x, y, high] = [8, y + high, 0];
          spots.push({ name, kind, move, frame, x: Math.round(x - l * k), y: Math.round(y - t * k), end: frame === 0 });
          x += w;
          high = Math.max(high, h);
        }
        x += 14;
      }
    }
  }
  const canvas = clear(wide, y + high);
  const under = penOf(canvas) as CanvasRenderingContext2D;
  under.fillStyle = css(PIGMENTS[ground]);
  under.fillRect(0, 0, canvas.width, canvas.height);
  const layer = clear(canvas.width, canvas.height);
  const ctx = penOf(layer);
  const start = performance.now();
  for (const { name, kind, move, frame, x, y } of spots) drawAnimal(ctx, paints, { name, kind, move, frame, scale, x, y });
  ctx.getImageData(0, 0, 1, 1);
  const ms = performance.now() - start;
  if (black) blacken(ctx, layer);
  under.drawImage(layer, 0, 0);
  under.fillStyle = css(PIGMENTS.ink);
  under.font = '12px Georgia, serif';
  for (const s of spots) if (s.end) under.fillText(`${s.name} ${s.move}`, s.x + boxOf(s.name, s.move, 1)[0] * k, s.y + boxOf(s.name, s.move, 1)[3] * k + 11);
  put(canvas);
  return { n: spots.length, ms: +(ms / spots.length).toFixed(2) };
}

const api = {
  looks: Object.keys(looks), animalNames,
  moves: (who: string) => Object.keys(new Person(looks[who]).moves),

  eight: (who: string[], move: string, scale: number, ground: Pigment, black = false, t = 0) =>
    grid(who.map((w) => EIGHT.map((heading) => ({ who: w, move, t, heading }))), scale, ground, { black, cell: who.includes('angler') ? [1.3, move === 'fish' ? 1.2 : 1.5] : [0.8, t ? 1.06 : 0.86], foot: who.includes('angler') && move === 'fish' ? 0.4 : 0.14 }),

  /** Each movement a row, its key moments side by side. */
  strip: (who: string, moves: string[], scale: number, heading: number, ground: Pigment, black = false, n = 10, o: Posing = {}, cell = [0.84, 0.98]) =>
    grid(moves.map((move) => moments(who, move, n).map((m) => ({ who, move, t: m.t, heading, o: { ...m.o, ...o }, label: `${move} ${m.t.toFixed(2)}` }))), scale, ground, { black, cell, foot: who === 'angler' ? 0.36 : 0.14 }),

  /** One telling moment of every movement */
  poses(who: string, scale: number, ground: Pigment, black: boolean) {
    const telling: Record<string, [number, number]> = {
      stand: [0, 1], walk: [0.02, 0], run: [0.3, 0], start: [0.3, 0], stop: [0.3, 0], turn: [0.1, 1], wave: [1, 1], water: [0.33, 0.3], shrug: [0.6, 1.5], lookUp: [1, 0.4], holdHat: [1, 0.6], lift: [1, 1], islet: [4, 0.6], haystack: [2, 0.7], shiver: [3, 0.5], post: [1.5, 0], joy: [0.42, 0.8], ice: [2.55, 0.4],
      fish: [0, 0.6], catch: [4.4, 0.6], boot: [4.8, 0.6], dry: [1.9, 0.6], tree: [2.6, 0.6], lifted: [1, 0.6], asleep: [3.4, 0.6], lookOver: [1.6, 0], rise: [3, 0.5], up: [0, 0.6], leave: [1, 0.4], amble: [0.2, 0.3], halt: [0.4, 0.4], stroll: [0.2, 0.4],
    };
    const cells: Cell[] = api.moves(who).map((move) => ({ who, move, t: telling[move]?.[0] ?? 0, heading: telling[move]?.[1] ?? 0.8, label: move }));
    if (who === 'postie') cells.push({ who, move: 'stand', t: 0, heading: 0.5, o: { carrying: 'lantern' }, label: 'lantern' }, { who, move: 'walk', t: 0.05, heading: 0.4, o: { carrying: 'sign' }, label: 'signpost' });
    if (who === 'angler') cells.push({ who, move: 'fish', t: 0, heading: 0.8, o: { snow: 1 }, label: 'in the snow' }, { who, move: 'fish', t: 0, heading: 0.8, o: { candle: true }, label: 'in the dark' });
    const across = who === 'angler' ? 6 : 7;
    const rows = Array.from({ length: Math.ceil(cells.length / across) }, (_, i) => cells.slice(i * across, (i + 1) * across));
    return grid(rows, scale, ground, { black, cell: who === 'angler' ? [1.4, 1.42] : [0.94, 1.26], foot: who === 'angler' ? 0.42 : 0.16 });
  },

  /** A little story in pictures: what is played, and when. The land lies still, so they come forward as they walk. */
  story(who: string, list: [t: number, name: string][], from: number, until: number, every: number, scale: number, heading: number, cell: [number, number], across: number) {
    const p = new Person(looks[who], 5);
    const acting = new Acting(p);
    const n = Math.round((until - from) / every) + 1;
    const [w, h] = [cell[0] * scale, cell[1] * scale + 14];
    const canvas = clear(across * w, Math.ceil(n / across) * h);
    const ctx = penOf(canvas) as CanvasRenderingContext2D;
    ctx.fillStyle = css(PIGMENTS.meadow);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '12px Georgia, serif';
    const queue = [...list];
    let gone = 0;
    let shown = 0;
    let left: number | undefined;
    for (let i = 0; shown < n; i++) {
      const t = i / 120;
      while (queue.length && queue[0][0] <= t) acting.play(queue.shift()![1], t);
      gone += acting.speed(t) / 120;
      acting.pose(t, heading);
      if (acting.doing === 'leave') left ??= gone;
      if (t < from + shown * every - 1e-6) continue;
      const [x, y] = [((shown % across) + 0.36) * w, (Math.floor(shown / across) + 1) * h - 14 - 0.34 * scale];
      if (left !== undefined) drawStool(ctx, paints, { x: x + left * Math.cos(heading) * scale, y: y + left * Math.sin(heading) * 0.766 * scale, scale, heading, seed: 5, frame: i });
      p.draw(ctx, paints, { x: x + gone * Math.cos(heading) * scale, y: y + gone * Math.sin(heading) * 0.766 * scale, scale, frame: i });
      ctx.fillStyle = css(PIGMENTS.ink);
      ctx.fillText(`${acting.doing} ${t.toFixed(2)}`, x - 0.3 * w, (Math.floor(shown / across) + 1) * h - 4);
      shown++;
    }
    put(canvas);
  },

  /** Walks over the land, and marks where each foot stands: marks straight under one another mean that it holds still. */
  ground(who: string, move: string, scale: number, heading: number) {
    const p = new Person(looks[who], 5);
    const { seconds, travel } = p.move(move);
    const speed = p.speed(move);
    const size = looks[who].size;
    const go = (t: number) => (travel ? (travel(t) * size) / 100 : speed * t);
    const time = travel ? seconds : seconds * 1.4;
    const n = Math.max(6, Math.round(time * 12));
    const canvas = clear(1880, 260 + scale * 0.9);
    const ctx = penOf(canvas);
    ctx.fillStyle = css(PIGMENTS.meadow);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const layer = clear(canvas.width, canvas.height);
    const on = penOf(layer);
    let worst = 0;
    const down: Record<string, Record<string, [number, number]>> = { L: {}, R: {} };
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * time;
      const [x, y] = [100 + go(t) * Math.cos(heading) * scale, scale + go(t) * Math.sin(heading) * 0.766 * scale];
      p.pose(move, t, heading).draw(on, paints, { x: 80 + (i * 1700) / n, y: scale * 0.9, scale, frame: i });
      (['L', 'R'] as const).forEach((side, f) => {
        const { pose, k } = p.bones;
        const [, , up] = f ? pose.footR : pose.footL;
        if (up > 0.02 || pose.rise > 0.02) {
          down[side] = {};
          return;
        }
        // It lands on its heel and leaves from its ball: each of the two has to hold still while it bears.
        const part = (f ? pose.toeR : pose.toeL)[0] < 0 ? 'ball' : 'heel';
        const s = p.spots[`foot${side}`];
        const at: [number, number] = [x / scale + s[0], y / scale + s[1]];
        const first = (down[side][part] ??= at);
        worst = Math.max(worst, Math.hypot(at[0] - first[0], at[1] - first[1]) / k);
        ctx.fillStyle = css(PIGMENTS[f ? 'red' : 'river']);
        ctx.fillRect(at[0] * scale - 2, scale * 1.2 + 60 + (at[1] - y / scale) * scale + i * 3, part === 'ball' ? 5 : 2, 3);
      });
    }
    ctx.drawImage(layer, 0, 0);
    put(canvas);
    return { move, heading: +heading.toFixed(2), 'worst slip in hundredths of a cell': +(worst * 100).toFixed(3) };
  },

  scene, strips,

  /** Paints all frames of some animals and says whether any ink is outside its frame. */
  spill(names: AnimalName[], scale: number) {
    const out: string[] = [];
    const size = Math.ceil(scale * 2.4);
    const one = clear(size, size);
    const ctx = penOf(one) as CanvasRenderingContext2D;
    for (const name of names) zoo(name).kinds.forEach((_, kind) => Object.entries(zoo(name).moves).forEach(([move, { frames }]) => ([1, -1] as const).forEach((side) => {
      const [l, t, r, b] = boxOf(name, move, side).map((v) => (v * scale) / 100 + size / 2);
      ctx.clearRect(0, 0, size, size);
      for (let frame = 0; frame < frames; frame++) drawAnimal(ctx, paints, { name, kind, move, frame, side, scale, x: size / 2, y: size / 2 });
      ctx.clearRect(l, t, r - l, b - t);
      const { data } = ctx.getImageData(0, 0, size, size);
      let far = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] < 8) continue;
        const [x, y] = [((i - 3) / 4) % size, Math.floor((i - 3) / 4 / size)];
        far = Math.max(far, l - x, x - r, t - y, y - b);
      }
      if (far > 1) out.push(`${name} ${kind} ${move} ${side > 0 ? 'right' : 'left'}: ${far.toFixed(0)} px outside`);
    })));
    return out;
  },

  cost(who: string, move: string, scale: number, n: number) {
    const canvas = clear(scale * 2.2, scale * 2);
    const ctx = penOf(canvas);
    const p = new Person(looks[who], 5);
    const spent = [0, 0, 0];
    let strokes = 0;
    for (let i = -40; i < n; i++) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const a = performance.now();
      p.pose(move, i < 0 ? 0 : i / 12, i * 0.3);
      const b = performance.now();
      const pen = p.draw(ctx, paints, { x: canvas.width / 2, y: canvas.height * 0.7, scale, frame: i });
      const c = performance.now();
      ctx.getImageData(0, 0, 1, 1);
      const d = performance.now();
      if (i < 0) continue;
      [b - a, c - b, d - c].forEach((v, j) => (spent[j] += v));
      strokes += pen.strokes;
    }
    return { who, move, scale, pose: +(spent[0] / n).toFixed(2), draw: +(spent[1] / n).toFixed(2), raster: +(spent[2] / n).toFixed(2), strokes: Math.round(strokes / n) };
  },

  async sheets(scale: number, budget: number) {
    const all = new AnimalSheets({ scale });
    let [slices, longest] = [0, 0];
    for (let done = false; !done; slices++) {
      const start = performance.now();
      done = all.next(budget);
      longest = Math.max(longest, performance.now() - start);
      await new Promise(requestAnimationFrame);
    }
    return { clips: all.clips.length, drawings: all.clips.reduce((n, c) => n + c.frames.length, 0), painting: Math.round(all.spent), slices, longest: Math.round(longest), sheets: all.sheets.map((s) => `${s.width} x ${s.height}`), megabytes: +(all.bytes / 2 ** 20).toFixed(1) };
  },

  /** Stops the living page: the tool wants the canvas and the processor for itself. */
  stop() {
    turn++;
    document.querySelector('header')!.remove();
  },
};
Object.assign(window, { specimen: api });

const $ = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const who = $<HTMLSelectElement>('who');
for (const name of [...Object.keys(looks), 'all animals', ...animalNames]) who.append(new Option(name));
let turn = 0;

/** Everything one of them can do, side by side, drawn as the game does it: people anew twelve times a second. */
async function live() {
  const mine = ++turn;
  const ratio = Math.min(2, devicePixelRatio);
  const scale = +$<HTMLSelectElement>('scale').value * ratio;
  const people = who.value in looks;
  const ground = $<HTMLSelectElement>('ground').value as Pigment;
  const k = scale / 100;
  const wide = innerWidth * ratio;
  const spots: { x: number; y: number; name: string; clip?: Clip }[] = [];
  let [x, y, high] = [10, 10, 0];
  const add = (name: string, [l, t, r, b]: readonly number[], clip?: Clip) => {
    const [w, h] = [Math.max((r - l) * k, name.length * 6 * ratio) + 12, (b - t) * k + 24 * ratio];
    if (x + w > wide) [x, y, high] = [10, y + high, 0];
    spots.push({ x: Math.round(x + (w - (r - l) * k) / 2 - l * k), y: Math.round(y - t * k), name, clip });
    x += w;
    high = Math.max(high, h);
  };
  let sheets: AnimalSheets | undefined;
  if (people) for (const move of api.moves(who.value)) add(move, boxFor(who.value, move).map((v) => v * 100));
  else {
    const names = who.value === 'all animals' ? animalNames : [who.value as AnimalName];
    sheets = new AnimalSheets({ scale, wanted: names.map((name) => ({ name })), size: 4096 });
    while (!sheets.next(12)) {
      $<HTMLOutputElement>('cost').textContent = `${Math.round(sheets.progress * 100)} %`;
      await new Promise(requestAnimationFrame);
      if (mine !== turn) return;
    }
    for (const clip of sheets.clips) if (clip.side > 0) add(`${clip.name} ${clip.move}`, boxOf(clip.name, clip.move, 1), clip);
  }
  const canvas = clear(wide, y + high);
  canvas.style.width = `${canvas.width / ratio}px`;
  const under = penOf(canvas) as CanvasRenderingContext2D;
  const layer = clear(canvas.width, canvas.height);
  const ctx = penOf(layer) as CanvasRenderingContext2D;
  put(canvas);
  const folk = spots.map(({ name }) => (people ? { p: new Person(looks[who.value], 5), name } : undefined));
  let last = -1;
  const draw = (ms: number) => {
    if (mine !== turn) return;
    requestAnimationFrame(draw);
    const beat = Math.floor(ms / (1000 / 12));
    if (beat === last) return;
    last = beat;
    const t = beat / 12;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, layer.width, layer.height);
    const turned = $<HTMLInputElement>('round').checked ? t * 0.8 : (+$<HTMLInputElement>('heading').value * Math.PI) / 180;
    const start = performance.now();
    spots.forEach(({ x, y, clip }, i) => {
      const f = folk[i];
      if (f) {
        const m = f.p.move(f.name);
        const stay = m.kind === 'hold' ? m.seconds + 4 : m.seconds;
        const whole = m.kind === 'loop' ? Infinity : stay + (m.kind === 'hold' ? m.leave ?? m.seconds : 0) + 0.8;
        f.p.pose(f.name, m.kind === 'loop' ? t : t % whole, turned, { end: stay }).draw(ctx, paints, { x, y, scale, frame: beat });
      } else if (clip) {
        const s = clip.frames[frameAt(clip, clip.loop ? t : t % (clip.seconds + 0.8))];
        ctx.drawImage(sheets!.sheets[clip.sheet], s.x, s.y, clip.width, clip.height, x - Math.round(clip.anchor.x * clip.width), y - Math.round(clip.anchor.y * clip.height), clip.width, clip.height);
      }
    });
    const spent = performance.now() - start;
    if ($<HTMLInputElement>('black').checked) blacken(ctx, layer);
    under.fillStyle = css(PIGMENTS[ground]);
    under.fillRect(0, 0, canvas.width, canvas.height);
    under.drawImage(layer, 0, 0);
    under.fillStyle = css(PIGMENTS[ground === 'indigo' ? 'cream' : 'ink']);
    under.font = `${12 * ratio}px Georgia, serif`;
    under.textAlign = 'center';
    spots.forEach(({ x, y, name, clip }) => under.fillText(name, x + (clip ? ((boxOf(clip.name, clip.move, 1)[0] + boxOf(clip.name, clip.move, 1)[2]) / 2) * k : 0), y + (clip ? boxOf(clip.name, clip.move, 1)[3] : boxFor(who.value, name)[3] * 100) * k + 14 * ratio));
    if (people && beat % 6 === 0) $<HTMLOutputElement>('cost').textContent = `${(spent / spots.length).toFixed(1)} ms for one drawing`;
  };
  if (!people) $<HTMLOutputElement>('cost').textContent = `${sheets!.clips.length} movements in ${(sheets!.spent / 1000).toFixed(1)} s, ${(sheets!.bytes / 2 ** 20).toFixed(0)} MB`;
  requestAnimationFrame(draw);
}
for (const id of ['who', 'scale', 'ground']) $(id).onchange = () => void live();
void live();

