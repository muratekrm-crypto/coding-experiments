// The page of tools/specimen-audio.mjs. A person can press every sound here; the tool renders them one after the other without a
// sound card, measures them and has their pictures drawn.
import { BUSES } from '../src/audio/engine/engine.ts';
import { momentary } from '../src/audio/engine/loudness.ts';
import { Random } from '../src/audio/engine/random.ts';
import { EVENT_NAMES, EVENTS, type EventName, type Params } from '../src/audio/effects/events.ts';
import { LAYERS, type LayerName } from '../src/audio/effects/room.ts';
import { Sounds, type Placing } from '../src/audio/effects/sounds.ts';
import { bands, dB, measure, powers, thirds, type Report } from '../tests/audio/measure.ts';

const RATE = 48_000;
const LEAD = 0.1;

interface Specimen {
  id: string;
  group: string;
  means: string;
  /** what its loudest moment should be, in LUFS */
  level?: number;
  seconds: number;
  /** Sets it going; gives back when it says it will end. */
  play(sounds: Sounds, at: number): number;
}

// The specimens ---------------------------------------------------------------------------------------------------------

const ACROSS = { x: 0.15, depth: 0.35, to: { x: 0.85, depth: 0.35 } };

/** Where one name covers different things, each is shown. */
const KINDS: { [K in EventName]?: Record<string, Params[K] & Placing> } = {
  riverRuns: { '': ACROSS, 'short': { x: 0.4, to: { x: 0.5, depth: 0.2 }, length: 1 } },
  riverDrains: { '': ACROSS, 'short': { x: 0.4, to: { x: 0.5, depth: 0.2 }, length: 1 } },
  lakeBursts: { '': {}, 'big': { size: 1, duration: 1.8 } },
  splash: { 'small': { size: 0.1 }, 'large': { size: 1 } },
  frost: { '': ACROSS, 'long': { ...ACROSS, length: 9 } },
  woodGrows: { '': ACROSS },
  woodSinks: { '': ACROSS },
  roadLaid: { '': ACROSS },
  planks: { '': ACROSS },
  boot: { grass: { ground: 'grass' }, mud: { ground: 'mud' }, snow: { ground: 'snow' }, ice: { ground: 'ice' }, wood: { ground: 'wood' }, stone: { ground: 'stone' }, run: { ground: 'grass', run: true } },
  sheep: { ewe: { who: 0 }, ram: { who: 1 }, lamb: { who: 2 } },
  geese: { water: { on: 'water' }, ice: { on: 'ice' }, grass: { on: 'grass' } },
  songbird: { blackbird: { who: 'blackbird' }, chaffinch: { who: 'chaffinch' }, tit: { who: 'tit' }, robin: { who: 'robin' }, pigeon: { who: 'pigeon' } },
  bull: { breathes: { does: 'breathes' }, snorts: { does: 'snorts' }, lows: { does: 'lows' } },
};

const GROUPS: [string, (name: EventName) => boolean][] = [
  ['The hand', (n) => EVENTS[n].bus === 'hand'],
  ['Water', (n) => ['riverRuns', 'riverDrains', 'lakeBursts', 'lakeFills', 'lakeDrains', 'splash', 'fishFlaps'].includes(n)],
  ['Winter', (n) => ['frost', 'thaw'].includes(n)],
  ['Wood and ground', (n) => ['woodGrows', 'woodSinks', 'logsKnock', 'landRises', 'landSinks', 'roadLaid', 'planks'].includes(n)],
  ['The post', (n) => EVENTS[n].bus === 'post'],
  ['Creatures', () => true],
];

const single: Specimen[] = EVENT_NAMES.filter((n) => EVENTS[n].bus !== 'interface').flatMap((name) => {
  const { means, level, seconds } = EVENTS[name];
  const group = GROUPS.find(([, is]) => is(name))![0];
  return Object.entries(KINDS[name] ?? { '': {} }).map(([kind, how]) => ({
    id: kind ? `${name}-${kind}` : name, group, means, seconds,
    level: name === 'splash' || name === 'bull' || name === 'boot' || kind === 'short' || kind === 'big' || kind === 'long' ? undefined : level,
    play: (sounds: Sounds, at: number) => sounds.play(name, { ...how, at } as Params[typeof name] & Placing).until,
  }));
});

const strokes: Specimen[] = (['draw', 'rub', 'dry'] as const).map((kind) => ({
  id: `pen-${kind}`, group: 'The hand', seconds: 2.4,
  means: { draw: 'the nib: a slow line, a quick one, then loops', rub: 'the rubber: slow, quick, then to and fro', dry: 'the nib without ink: the same three strokes' }[kind],
  play(sounds, at) {
    for (let i = 0; i <= 138; i++) {
      const t = i / 60;
      const [speed, angle] = t < 0.7 ? [4 * Math.sin((t / 0.7) * Math.PI), 0.3]
        : t > 0.85 && t < 1.25 ? [12 * Math.sin(((t - 0.85) / 0.4) * Math.PI), 0.3]
          : t > 1.4 ? [7 + 2 * Math.sin(t * 20), (t - 1.4) * 9] : [0, 0];
      sounds.pen(kind, { speed, angle, at: at + t });
    }
    sounds.penUp(at + 2.3);
    return at + 2.4;
  },
}));

const buttons: Specimen[] = [
  {
    id: 'undo', group: 'Interface', means: EVENTS.undo.means + '. Here: one, then eight in a second', seconds: 2.4,
    play(sounds, at) {
      sounds.play('undo', { at });
      for (let i = 0; i < 8; i++) sounds.play('undo', { at: at + 1 + i * 0.125 });
      return at + 2.4;
    },
  },
  ...(['reset', 'press'] as const).map((name) => ({
    id: name, group: 'Interface', means: EVENTS[name].means, level: EVENTS[name].level, seconds: EVENTS[name].seconds,
    play: (sounds: Sounds, at: number) => sounds.play(name, { at }).until,
  })),
];

const layers: Specimen[] = LAYERS.map((name) => ({
  id: `room-${name}`, group: 'The room', seconds: 9,
  means: { air: 'meadow air', river: 'a small river near', lake: 'a lake lapping', wood: 'a wood', wind: 'winter wind', night: 'night, with crickets', mill: 'a mill wheel' }[name],
  play(sounds, at) {
    sounds.room({ [name]: 1 }, 0.4, at);
    sounds.tick(9 + at);
    return at + 9;
  },
}));

// Scenes ----------------------------------------------------------------------------------------------------------------

/** What a scene is played on. The tool can lay a hand on it, to hear one sound of the mixture alone. */
type Stage = Pick<Sounds, 'play' | 'pen' | 'penUp' | 'room' | 'hush' | 'tick'>;

function stroke(s: Stage, kind: 'draw' | 'rub', at: number, seconds: number): void {
  for (let t = 0; t <= seconds; t += 1 / 30) s.pen(kind, { speed: 8 * Math.sin((t / seconds) * Math.PI) ** 0.5, angle: 1.4 + 0.5 * Math.sin(t * 9), at: at + t });
  s.penUp(at + seconds);
}

function walk(s: Stage, at: number, steps: string, x0: number, x1: number, depth: number): number {
  const ground = { g: 'grass', m: 'mud', s: 'snow', i: 'ice', w: 'wood', o: 'stone' } as const;
  [...steps].forEach((c, i) => s.play('boot', { ground: ground[c as 'g'], at: at + i * 0.29, x: x0 + ((x1 - x0) * i) / steps.length, depth }));
  return at + steps.length * 0.29;
}

function deliver(s: Stage, at: number, x: number, depth: number): number {
  s.play('letterPulled', { at, x, depth });
  s.play('letterboxFlap', { at: at + 0.42, x, depth, move: 'opens' });
  s.play('letterFalls', { at: at + 0.62, x, depth });
  s.play('letterboxFlap', { at: at + 0.86, x, depth, move: 'shuts' });
  s.play('flagUp', { at: at + 1.25, x, depth });
  s.play('postmark', { at: at + 2.05 });
  return at + 2.05;
}

const SCENES: Record<string, { seconds: number; means: string; run(s: Stage): void }> = {
  'scene-lake': {
    seconds: 18,
    means: 'rub out a river beside a lake; the lake bursts; undo three times; close the gap; walk; deliver',
    run(s) {
      s.room({ air: 1, river: { level: 0.7, x: 0.35, depth: 0.5 }, lake: { level: 0.8, x: 0.75, depth: 0.4 } }, 0.5, 0);
      s.tick(18);
      walk(s, 0.5, 'ggggg', 0.1, 0.25, 0.3);
      s.play('sheep', { at: 1.3, x: 0.1, depth: 0.6 });
      s.play('hover', { at: 2.0 });
      s.play('hover', { at: 2.25 });
      s.play('nibDown', { at: 2.5 });
      stroke(s, 'rub', 2.5, 0.55);
      s.play('riverDrains', { at: 2.62, x: 0.4, depth: 0.7, to: { x: 0.45, depth: 0.1 }, length: 4 });
      s.play('inkDrop', { at: 2.95 });
      s.play('lakeBursts', { at: 2.95, x: 0.6, depth: 0.4, size: 0.6 });
      s.play('duck', { at: 3.9, x: 0.8, depth: 0.4 });
      s.room({ air: 1, lake: { level: 1, x: 0.6, depth: 0.35 } }, 1.2, 3);
      const undo = (at: number) => {
        s.hush('land', at);
        s.play('undo', { at });
      };
      undo(5.6);
      s.play('lakeDrains', { at: 5.6, x: 0.6, depth: 0.4, duration: 0.6, louder: -2 });
      undo(5.82);
      s.play('riverRuns', { at: 5.82, x: 0.4, depth: 0.7, to: { x: 0.45, depth: 0.1 }, duration: 0.3 });
      undo(6.02);
      s.room({ air: 1, river: { level: 0.7, x: 0.35, depth: 0.5 }, lake: { level: 0.8, x: 0.75, depth: 0.4 } }, 0.8, 6);
      s.play('nibDown', { at: 7.4 });
      stroke(s, 'draw', 7.4, 0.7);
      s.play('lakeDrains', { at: 7.95, x: 0.55, depth: 0.4 });
      s.play('fishFlaps', { at: 9.5, x: 0.55, depth: 0.4 });
      const there = walk(s, 10.2, 'gggmmmmggggg', 0.25, 0.8, 0.3);
      s.play('songbird', { at: 11, who: 'blackbird', x: 0.9, depth: 0.8 });
      const done = deliver(s, there + 0.15, 0.82, 0.3);
      s.play('sheep', { at: done + 1.0, who: 2, x: 0.2, depth: 0.5 });
    },
  },
  'scene-winter': {
    seconds: 17,
    means: 'winter dropped on a lake with a wood beside it; geese; over the ice; winter lifted again',
    run(s) {
      s.room({ air: 0.7, lake: { level: 0.9, x: 0.6, depth: 0.4 }, wood: { level: 0.7, x: 0.15, depth: 0.5 } }, 0.5, 0);
      s.tick(17);
      s.play('woodGrows', { at: 0.8, x: 0.02, depth: 0.5, to: { x: 0.3, depth: 0.5 } });
      s.play('slipLift', { at: 3.4 });
      s.play('hover', { at: 3.8 });
      s.play('hover', { at: 4.05 });
      s.play('slipDrop', { at: 4.4 });
      s.play('frost', { at: 4.5, x: 0.35, depth: 0.4, to: { x: 0.9, depth: 0.4 }, length: 6 });
      s.room({ wind: 1, wood: { level: 0.35, x: 0.15, depth: 0.5 } }, 1.5, 4.6);
      s.play('geese', { at: 5.5, on: 'ice', x: 0.7, depth: 0.4 });
      walk(s, 8.2, 'ssssiiiiiiii', 0.3, 0.75, 0.35);
      s.play('songbird', { at: 9.6, who: 'robin', x: 0.1, depth: 0.7 });
      s.play('slipLift', { at: 12.2 });
      s.play('thaw', { at: 12.3, x: 0.6, depth: 0.4 });
      s.play('splash', { at: 12.9, x: 0.75, depth: 0.35, size: 0.7 });
      s.room({ air: 0.7, lake: { level: 0.9, x: 0.6, depth: 0.4 }, wood: { level: 0.7, x: 0.15, depth: 0.5 } }, 1.5, 12.4);
      s.play('undo', { at: 14.6 });
      s.play('cuckoo', { at: 15, x: 0.9, depth: 1 });
    },
  },
  'session': {
    seconds: 60,
    means: 'a minute of play thrown together by chance, for the long-term spectrum',
    run(s) {
      const r = new Random(5);
      const rooms: Partial<Record<LayerName, number>>[] = [{ air: 1, river: 0.7 }, { air: 0.8, lake: 0.9 }, { air: 0.5, wood: 1 }, { wind: 1 }, { night: 1, lake: 0.5 }];
      const big: ((at: number) => void)[] = [
        (at) => s.play('riverDrains', { at, x: r.next(), to: { x: r.next(), depth: 0.1 } }),
        (at) => s.play('riverRuns', { at, x: r.next(), to: { x: r.next(), depth: 0.1 } }),
        (at) => s.play('lakeBursts', { at, x: r.next() }),
        (at) => s.play('lakeDrains', { at, x: r.next() }),
        (at) => s.play('lakeFills', { at, x: r.next() }),
        (at) => s.play('frost', { at, ...ACROSS }),
        (at) => s.play('thaw', { at, x: r.next() }),
        (at) => s.play('woodGrows', { at, x: 0.2, to: { x: 0.7, depth: 0.4 } }),
        (at) => s.play('landRises', { at, x: r.next() }),
        (at) => s.play('roadLaid', { at, ...ACROSS }),
      ];
      rooms.forEach((room, i) => s.room(room, 2, i * 12));
      s.tick(60);
      for (let t = 1; t < 54; ) {
        const now = t;
        s.play('hover', { at: now });
        s.play('nibDown', { at: now + 0.4 });
        stroke(s, r.chance(0.5) ? 'draw' : 'rub', now + 0.4, 0.6);
        r.pick(big)(now + 0.55);
        if (r.chance(0.4)) for (let k = 0; k < 3; k++) s.play('undo', { at: now + 2.4 + k * 0.2 });
        const steps = r.pick(['ggggggg', 'mmggggg', 'sssiiii', 'wwwgggg', 'ooooooo']);
        const there = walk(s, now + 3, steps, r.next(), r.next(), 0.3);
        if (r.chance(0.4)) s.play(r.pick(['sheep', 'duck', 'cuckoo', 'songbird'] as const), { at: now + 3.4, x: r.next(), depth: r.next() });
        t = r.chance(0.35) ? deliver(s, there + 0.2, r.next(), 0.3) + 1.5 : there + 0.4;
      }
    },
  },
};

const scenes: Specimen[] = Object.entries(SCENES).map(([id, { seconds, means, run }]) => ({
  id, group: 'Scenes', means, seconds,
  play(sounds, at) {
    // Scenes are written from their own nought.
    run({
      play: (name, how) => sounds.play(name, { ...how, at: at + (how?.at ?? 0) } as never),
      pen: (kind, move) => sounds.pen(kind, { ...move, at: at + move.at! }),
      penUp: (t = 0) => sounds.penUp(at + t),
      room: (l, fade, t = 0) => sounds.room(l, fade, at + t),
      hush: (bus, t = 0, fade) => sounds.hush(bus, at + t, fade),
      tick: (ahead) => sounds.tick(ahead! + at),
    });
    return at + seconds;
  },
}));

const specimens: Specimen[] = [...scenes, ...single, ...strokes, ...buttons, ...layers];

// Pictures --------------------------------------------------------------------------------------------------------------

const PAPER = [243, 234, 211];
const INK = [27, 42, 84];
const LOW = 40;
const HIGH = 16_000;

function painting(takes: { left: Float32Array; right: Float32Array }[], title: string, wide = 320, marks: { at: number; text: string }[] = []): string {
  const TOP = 26, WAVE = 74, TALL = 256, FOOT = 18, SIDE = 40, GAP = 14;
  const canvas = document.createElement('canvas');
  canvas.width = SIDE + takes.length * (wide + GAP);
  canvas.height = TOP + WAVE + 6 + TALL + FOOT;
  const c = canvas.getContext('2d')!;
  c.fillStyle = `rgb(${PAPER})`;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#2A2320';
  c.font = '14px Georgia, serif';
  c.fillText(title, SIDE, 17);
  c.font = '11px Georgia, serif';
  const floor = TOP + WAVE + 6;
  const yOf = (f: number) => floor + TALL * (1 - Math.log(f / LOW) / Math.log(HIGH / LOW));
  // One scale for all takes, so that they can be compared.
  let top = 1e-9;
  const pictures = takes.map(({ left, right }) => {
    const seconds = left.length / RATE;
    const mono = left.map((v, i) => v + right[i]);
    const rows = Array.from({ length: TALL }, (_, y) => LOW * (HIGH / LOW) ** (1 - (y + 0.5) / TALL));
    const columns = Array.from({ length: wide }, (_, x) => {
      const at = ((x + 0.5) / wide) * seconds * RATE;
      // Low notes need a long look and quick ones a short one.
      const looks = ([[4096, 250], [2048, 1200], [512, Infinity]] as const).map(([n, below]) => ({ n, below, p: powers(mono, Math.round(at - n / 2), n) }));
      return rows.map((f) => {
        const { n, p } = looks.find((l) => f < l.below)!;
        const k = (f * n) / RATE;
        const i = Math.floor(k);
        const v = (p[i] ?? 0) + ((p[i + 1] ?? 0) - (p[i] ?? 0)) * (k - i);
        if (v > top) top = v;
        return v;
      });
    });
    return { columns, seconds, left, right };
  });
  pictures.forEach(({ columns, seconds, left, right }, i) => {
    const x0 = SIDE + i * (wide + GAP);
    const image = c.createImageData(wide, TALL);
    columns.forEach((column, x) => column.forEach((v, y) => {
      const d = Math.min(1, Math.max(0, 1 + (10 * Math.log10(v / top + 1e-12)) / 66));
      const k = d ** 1.25;
      const o = (y * wide + x) * 4;
      for (let j = 0; j < 3; j++) image.data[o + j] = PAPER[j] + (INK[j] - PAPER[j]) * k;
      image.data[o + 3] = 255;
    }));
    c.putImageData(image, x0, floor);
    // Left above the line, right below it.
    const mid = TOP + WAVE / 2;
    const highest = takes.reduce((m, t) => Math.max(m, t.left.reduce((a, v) => Math.max(a, Math.abs(v)), 0), t.right.reduce((a, v) => Math.max(a, Math.abs(v)), 0)), 1e-6);
    c.fillStyle = '#1B4B8F';
    for (let x = 0; x < wide; x++) {
      const a = Math.floor((x / wide) * left.length);
      const b = Math.max(a + 1, Math.floor(((x + 1) / wide) * left.length));
      let l = 0, r = 0;
      for (let k = a; k < b; k++) {
        l = Math.max(l, Math.abs(left[k]));
        r = Math.max(r, Math.abs(right[k]));
      }
      const u = (l / highest) * (WAVE / 2);
      c.fillRect(x0 + x, mid - u, 1, u + (r / highest) * (WAVE / 2) + 0.5);
    }
    c.fillStyle = '#6E5E4C';
    c.strokeStyle = 'rgba(110, 94, 76, .28)';
    for (const f of [100, 250, 500, 1000, 2500, 5000, 10_000]) {
      c.beginPath();
      c.moveTo(x0, yOf(f));
      c.lineTo(x0 + wide, yOf(f));
      c.stroke();
      if (i === 0) c.fillText(f >= 1000 ? `${f / 1000}k` : String(f), 6, yOf(f) + 4);
    }
    const step = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10].find((v) => seconds / v < 9) ?? 10;
    for (let t = 0; t < seconds; t += step) {
      const x = x0 + (t / seconds) * wide;
      c.fillRect(x, floor + TALL, 1, 4);
      c.fillText(step < 0.1 ? t.toFixed(2) : t.toFixed(1), x + 2, floor + TALL + 14);
    }
    c.fillText(`peak ${dB(highest).toFixed(0)} dB`, x0 + wide - 66, TOP + 8);
    c.fillStyle = '#B02C1A';
    let row = 0;
    for (const { at, text } of marks) {
      const x = x0 + (at / seconds) * wide;
      c.fillRect(x, TOP, 1, WAVE);
      c.fillText(text, x + 2, TOP + 8 + 11 * (row++ % 5));
    }
  });
  return canvas.toDataURL('image/png').split(',')[1];
}

// Rendering -------------------------------------------------------------------------------------------------------------

async function render(specimen: Specimen, seed: number, seconds: number, tweak?: (s: Sounds) => void) {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const sounds = new Sounds({ context, seed });
  tweak?.(sounds);
  const before = performance.now();
  const until = specimen.play(sounds, LEAD);
  const making = performance.now() - before;
  const buffer = await context.startRendering();
  return { left: buffer.getChannelData(0), right: buffer.getChannelData(1), until, making };
}

/** Sixteen bits, as base64: what a tool can write to disk as it is. */
function wav(left: Float32Array, right: Float32Array): string {
  const bytes = new Uint8Array(44 + left.length * 4);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + left.length * 4, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), true);
    view.setInt16(46 + i * 4, Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), true);
  }
  let s = '';
  for (let i = 0; i < bytes.length; i += 32_768) s += String.fromCharCode(...bytes.subarray(i, i + 32_768));
  return btoa(s);
}

// One thing is rendered at a time, but while it is, the one before is measured and painted.
let ahead: { id: string; take: ReturnType<typeof render> } | undefined;
const takeOf = (s: Specimen, seed: number) => render(s, seed, LEAD + s.seconds * 1.25 + 0.9);

/** One specimen in three takes: numbers, files, a picture. `next` is what will be asked for after it. */
async function make(id: string, next?: string) {
  const specimen = specimens.find((s) => s.id === id)!;
  const reports: (Report & { making: number })[] = [];
  const takes: { left: Float32Array; right: Float32Array }[] = [];
  const wavs: string[] = [];
  let coming = ahead?.id === id ? ahead.take : takeOf(specimen, 1);
  ahead = undefined;
  for (const seed of [1, 2, 3]) {
    const take = await coming;
    const following = specimens.find((s) => s.id === next);
    if (seed < 3) coming = takeOf(specimen, seed + 1);
    else if (following) ahead = { id: following.id, take: takeOf(following, 1) };
    reports.push({ ...measure(take.left, take.right, LEAD, take.until), making: take.making });
    wavs.push(wav(take.left, take.right));
    takes.push(take);
  }
  // The picture ends where there is nothing more to see.
  const long = Math.min(takes[0].left.length, Math.ceil((LEAD + Math.max(...reports.map((r) => r.length)) + 0.06) * RATE));
  const picture = painting(takes.map((t) => ({ left: t.left.subarray(0, long), right: t.right.subarray(0, long) })), `${id}: ${specimen.means}`);
  return { reports, wavs, picture };
}

/** One scene, with each sound in it heard alone as well, to see whether it stands clear of the rest. */
async function scene(id: string, alone = true) {
  const specimen = specimens.find((s) => s.id === id)!;
  const { seconds, run } = SCENES[id];
  const full = await render(specimen, 1, LEAD + seconds);
  // Every call in its order; the pen's strokes are the ones without an entry.
  const events: { name: string; at: number; to: number; pass: number }[] = [];
  let down = NaN;
  run({
    play: (name, how) => {
      const at = LEAD + (how?.at ?? 0);
      events.push({ name, at, to: at + Math.max(0.4, Math.min(1.3, EVENTS[name].seconds)), pass: 0 });
      return { until: 0, stop() {} };
    },
    pen: (_, { at = 0 }) => void (down = down < at ? down : at),
    penUp: (t = 0) => {
      events.push({ name: 'pen', at: LEAD + down, to: LEAD + t + 0.1, pass: 0 });
      down = NaN;
    },
    room() {}, hush() {}, tick() {},
  });
  const edges = thirds(63, 12_000);
  const rows: { name: string; at: number; loudness: number; clear: number; band: number }[] = [];
  if (alone) {
    // Sounds that do not meet can be heard alone in one go. Of a walk, one step in four has to do.
    let passes = 0;
    let steps = 0;
    for (const [i, e] of events.entries()) {
      if (e.name === 'boot' && steps++ % 4) {
        e.pass = -1;
        continue;
      }
      while (events.slice(0, i).some((o) => o.pass === e.pass && o.to + 0.3 > e.at && e.to + 0.3 > o.at)) e.pass++;
      passes = Math.max(passes, e.pass + 1);
    }
    for (let pass = 0; pass < passes; pass++) {
      const mine = events.filter((e) => e.pass === pass);
      const solo = await render(specimen, 1, Math.min(LEAD + seconds, Math.max(...mine.map((e) => e.to)) + 0.1), (s) => {
        const { play, pen } = s;
        let n = 0;
        const calls = events.filter((e) => e.name !== 'pen');
        // Everything else is still made and placed, only too soft to hear: so the same takes are used at the same moments.
        s.play = ((name: EventName, how: Placing) => play.call(s, name, (calls[n++].pass === pass ? how : { ...how, louder: -200 }) as never)) as never;
        s.pen = (kind, move) => pen.call(s, kind, events.some((e) => e.name === 'pen' && e.pass === pass && move.at! >= e.at - 0.01 && move.at! < e.to) ? move : { ...move, speed: 0 });
        s.engine.volume('room', 0, 0.001);
      });
      for (const { name, at, to } of mine) {
        const cut = (x: Float32Array) => x.subarray(Math.floor(at * RATE), Math.floor(to * RATE));
        const one = momentary(cut(solo.left), cut(solo.right)).reduce((a, b) => Math.max(a, b), -120);
        const own = bands([solo.left, solo.right], edges, at, to, 2048);
        const all = bands([full.left, full.right], edges, at, to, 2048);
        // Its best band against everything else in that band.
        let clear = -99, band = 0;
        const top = Math.max(...own);
        own.forEach((m, k) => {
          const rest = 10 * Math.log10(Math.max(1e-12, 10 ** (all[k] / 10) - 10 ** (m / 10)));
          if (m > top - 20 && m - rest > clear) [clear, band] = [m - rest, edges[k]];
        });
        rows.push({ name, at: at - LEAD, loudness: one, clear: Math.min(clear, 40), band });
      }
    }
  }
  const long = bands([full.left, full.right], edges, 0, seconds);
  return {
    wav: wav(full.left, full.right),
    report: measure(full.left, full.right, LEAD, seconds),
    making: full.making,
    rows: rows.sort((a, b) => a.at - b.at),
    spectrum: long.map((level, i) => ({ hertz: Math.round(edges[i] * 2 ** (1 / 6)), level })),
    picture: painting([full], `${id}: ${specimen.means}`, 1240, events.filter((e, i) => e.name !== 'hover' && e.name !== events[i - 1]?.name).map((e) => ({ at: e.at, text: id === 'session' ? '' : e.name }))),
  };
}

Object.assign(window, {
  Sounds,
  specimen: { ids: single.concat(strokes, buttons, layers).map((s) => s.id), scenes: Object.keys(SCENES), make, scene, levels: Object.fromEntries(specimens.map((s) => [s.id, s.level])) },
});

// The page for a person -------------------------------------------------------------------------------------------------

function page(): void {
  const sounds = new Sounds({ seed: Date.now() >>> 0 });
  sounds.wakeOn(window);
  Object.assign(window, { sounds });
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const e = document.createElement(tag);
    e.textContent = text;
    e.className = className;
    return e;
  };
  const slider = (name: string, value: number, act: (v: number) => void) => {
    const label = el('label', name);
    const input = Object.assign(el('input'), { type: 'range', min: '0', max: '1', step: '0.01', value: String(value) });
    input.addEventListener('input', () => act(Number(input.value)));
    label.append(input);
    return label;
  };
  const frame = () => {
    sounds.tick();
    sounds.warm(3);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  const bar = document.querySelector('#bar')!;
  bar.append(slider('all', 1, (v) => sounds.volume('all', v)));
  for (const bus of BUSES) if (bus !== 'music') bar.append(slider(bus, 1, (v) => sounds.volume(bus, v)));

  const list = document.querySelector('#list')!;
  const known = (window as { report?: Record<string, string> }).report ?? {};
  const part = (title: string) => {
    list.append(el('h2', title));
  };

  part('The paper');
  list.append(el('p', 'Draw with the left button, rub with the right (or hold Shift), dry nib with Alt.'));
  const sheet = Object.assign(el('canvas'), { id: 'sheet', width: 760, height: 220 });
  const pen = sheet.getContext('2d')!;
  let last: { x: number; y: number; t: number; kind: 'draw' | 'rub' | 'dry' } | undefined;
  sheet.addEventListener('contextmenu', (e) => e.preventDefault());
  sheet.addEventListener('pointerdown', (e) => {
    sheet.setPointerCapture(e.pointerId);
    last = { x: e.offsetX, y: e.offsetY, t: e.timeStamp, kind: e.altKey ? 'dry' : e.shiftKey || e.button === 2 ? 'rub' : 'draw' };
    void sounds.wake().then(() => sounds.play('nibDown'));
  });
  sheet.addEventListener('pointermove', (e) => {
    if (!last || e.timeStamp - last.t < 8) return;
    const [dx, dy, dt] = [e.offsetX - last.x, e.offsetY - last.y, (e.timeStamp - last.t) / 1000];
    sounds.pen(last.kind, { speed: Math.hypot(dx, dy) / 90 / dt, angle: Math.atan2(dy, dx) });
    pen.strokeStyle = last.kind === 'rub' ? '#F3EAD3' : last.kind === 'dry' ? '#cfc3a6' : '#1B4B8F';
    pen.lineWidth = last.kind === 'rub' ? 22 : 3;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(last.x, last.y);
    pen.lineTo(e.offsetX, e.offsetY);
    pen.stroke();
    Object.assign(last, { x: e.offsetX, y: e.offsetY, t: e.timeStamp });
  });
  const up = () => {
    sounds.penUp();
    last = undefined;
  };
  sheet.addEventListener('pointerup', up);
  sheet.addEventListener('pointercancel', up);
  list.append(sheet);

  part('The room');
  const mixture: Partial<Record<LayerName, number>> = {};
  const row = el('p');
  for (const name of LAYERS) {
    row.append(slider(name, 0, (v) => {
      mixture[name] = v;
      sounds.room(mixture, 0.6);
    }), ' ');
  }
  list.append(row);

  const act = async (s: Specimen) => {
    await sounds.wake();
    s.play(sounds, sounds.now + 0.03);
  };
  for (const group of ['Scenes', ...GROUPS.map(([g]) => g), 'Interface', 'The room']) {
    if (group !== 'The room') part(group);
    for (const s of specimens.filter((v) => v.group === group)) {
      const box = el('div', '', group === 'Scenes' ? 'one wide' : 'one');
      const words = el('div');
      const button = el('button', s.id);
      button.addEventListener('click', () => void act(s));
      if (group !== 'The room') words.append(button);
      words.append(el('small', s.means), el('small', known[s.id] ?? ''));
      box.append(words);
      if (known[s.id]) box.append(Object.assign(el('img'), { src: `pictures/${s.id}.png`, alt: `Waveform and spectrogram of ${s.id}`, loading: 'lazy' }));
      list.append(box);
    }
  }
}
if (document.querySelector('#list')) page();
