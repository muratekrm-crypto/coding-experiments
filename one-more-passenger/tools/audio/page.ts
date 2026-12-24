import { AudioEngine, type AudioFrame } from '../../src/audio/engine.ts';
import { Bank, TAKE_NAMES, type TakeName } from '../../src/audio/sfx/bank.ts';
import { Music, type Chair } from '../../src/audio/music/index.ts';
import { Kit, KIT, KIT_NAMES, type KitName } from '../../src/audio/music/kit.ts';
import { Sfx, SOUNDS } from '../../src/audio/sfx/index.ts';
import { css, INK } from '../../src/render/palette.ts';
import { measure, type Report } from './analysis.ts';
import { draw } from './picture.ts';
import { at, demo, muffled, SCENARIOS, type Scenario, type Stage } from './scenarios.ts';

// Runs in headless Chromium; render.mjs drives it. The engine is the game's own, on a sound card that writes into memory.

const SR = 48000;
const FPS = 60;
export interface Done {
  title: string;
  report: Report;
  /** Most nodes and voices at a time (nodes also for each half), ms of work per second of sound, nodes of the bare engine and at the end. */
  load: { nodes: number; voices: number; cost: number; left: number; idle: number; halves: [number, number] };
  wav: string;
  picture: string;
  /** For each asked stretch: loudest 100 ms in LUFS, left and right apart, and the share above 5 kHz. */
  parts: { left: number; right: number; harsh: number; rms: number }[];
  /** Everything the band was asked to play, if asked for. */
  wishes?: Wish[];
  /** With `wishes`: when the breath of the script itself reached the exhale, independent of the band's own clockwork. */
  exhales?: number[];
  /** The same for the start of the bar, where they breathe in. */
  inhales?: number[];
}
interface Clip {
  title: string;
  channels: Float32Array[];
  sr: number;
  called: number;
  load: Done['load'];
}

let bank: Bank | null = null;
let kit: Kit | null = null;
/** One written sound of the band: what was asked for, and when in audio time it should be heard. */
export interface Wish {
  t: number;
  bar: number;
  at: number;
  len: number;
  chair: string;
  what: string;
  vel: number;
  pitch: number[];
  section: string;
  marks: string;
}

async function run(sc: Scenario, seed: number, o: { solo?: Chair[]; wishes?: Wish[]; exhales?: number[]; inhales?: number[] } = {}): Promise<Clip> {
  const ctx = new OfflineAudioContext(2, Math.round(sc.seconds * SR), SR);
  const audio = new AudioEngine({ context: ctx, seed });
  audio.setVolume('master', 1);
  // One set of takes for all renders of a seed; making it again would only cost time.
  bank ??= audio.bank;
  Object.assign(audio, { bank });
  const sfx = new Sfx(audio);
  const s: Stage = {
    t: 0, dt: 1 / FPS, audio, sfx, mem: {}, music: null as unknown as Music,
    at: (x) => s.t >= x && s.t - s.dt < x,
    every: (gap, from = 0, to = 1e9) => s.t >= from && s.t <= to && Math.floor((s.t - from) / gap) !== Math.floor((s.t - s.dt - from) / gap),
  };
  if (sc.music) {
    kit ??= new Kit(1);
    while (!kit.prepare(1000));
    s.music = new Music(audio, sc.song, seed, kit);
    if (o.solo) s.music.solo(o.solo);
  }
  const breath = sc.breath ?? ((t: number) => ({ phase: (t / 2.4) % 1, period: 2.4 }));
  // The last frame at which the breath was at each place, to say later when a written note was due.
  const track: { t: number; pos: number }[] = [];
  let before = -1;
  const notes: (Omit<Wish, 't'> & { pos: number })[] = [];
  if (o.wishes) {
    s.music.onWrite = (bar, place, plays) => {
      for (const p of plays) {
        const marks = (['slide', 'fall', 'trill', 'mordent', 'short', 'tied', 'up'] as const).filter((k) => p[k]).join(' ');
        const x = Math.round(p.at * 1000) / 1000, e = 6 / 9;
        notes.push({ pos: bar + (x <= 6 ? (x / 6) * e : e + ((x - 6) / 3) * (1 - e)), bar, at: p.at, len: p.len, chair: p.chair, what: p.what ?? '', vel: p.vel, pitch: [...p.pitch], section: place.section.name, marks });
      }
    };
  }
  const load: Done['load'] = { nodes: 0, voices: 0, cost: 0, left: 0, idle: audio.stats().nodes, halves: [0, 0] };
  const frame = (k: number): void => {
    s.t = k / FPS;
    const f: AudioFrame = { time: s.t, breath: breath(s.t) };
    audio.update(f);
    sc.frame(s);
    if (o.wishes) track.push({ t: s.t, pos: s.music.conductor.pos });
    const { phase = 0 } = f.breath ?? {}, e = 6 / 9;
    if (before >= 0 && before < e && phase >= e) o.exhales?.push(s.t - ((phase - e) / (phase - before)) / FPS);
    if (before > e && phase < e) o.inhales?.push(s.t - (phase / (phase + 1 - before)) / FPS);
    before = phase;
    const st = audio.stats();
    load.nodes = Math.max(load.nodes, st.nodes);
    load.voices = Math.max(load.voices, st.voices);
    load.left = st.nodes;
    const half = s.t < sc.seconds / 2 ? 0 : 1;
    load.halves[half] = Math.max(load.halves[half], st.nodes);
  };
  frame(0);
  for (let k = 1; k < sc.seconds * FPS - 1; k++) {
    // Sleeps are rounded up to blocks of 128 samples; so is a real sound card.
    void ctx.suspend(k / FPS).then(() => {
      frame(k);
      void ctx.resume();
    });
  }
  const t0 = performance.now();
  const b = await ctx.startRendering();
  load.cost = (performance.now() - t0) / sc.seconds;
  if (o.wishes) {
    let i = 1;
    for (const n of notes.sort((x, y) => x.pos - y.pos)) {
      while (i < track.length - 1 && track[i]!.pos < n.pos) i++;
      const a = track[i - 1]!, z = track[i]!, { pos, ...rest } = n;
      o.wishes.push({ ...rest, t: a.t + ((pos - a.pos) / Math.max(1e-9, z.pos - a.pos)) * (z.t - a.t) });
    }
  }
  return { title: sc.about, channels: [b.getChannelData(0), b.getChannelData(1)], sr: SR, called: sc.called ?? 0, load };
}

function raw(name: TakeName, i: number, seed: number): Clip {
  bank ??= new Bank(seed);
  const t = bank.take(name, i);
  return { title: `take ${name} ${i}`, channels: [...t.channels], sr: t.sr, called: 0, load: { nodes: 0, voices: 0, cost: 0, left: 0, idle: 0, halves: [0, 0] } };
}

const n1 = (x: number): string => x.toFixed(1);
const line = (r: Report): string => `peak ${n1(r.peak)} dB  loudest ${n1(r.loud)}  whole ${n1(r.lufs)} LUFS  ${r.duration.toFixed(2)} s  first ${n1(r.first)} ms  hf ${(r.harsh * 100).toFixed(1)}%`;

function picture(list: readonly Clip[], cols: number, w: number, h: number): string {
  const c = document.createElement('canvas');
  c.width = cols * (w + 4) + 4;
  c.height = Math.ceil(list.length / cols) * (h + 4) + 4;
  const g = c.getContext('2d')!;
  g.fillStyle = css(INK);
  g.fillRect(0, 0, c.width, c.height);
  list.forEach((k, i) => {
    draw(g, 4 + (i % cols) * (w + 4), 4 + Math.floor(i / cols) * (h + 4), w, h, k.channels, k.sr, k.title, line(measure(k.channels, k.sr, k.called)), k.called ? [k.called] : []);
  });
  return c.toDataURL('image/png');
}

function wav(ch: readonly Float32Array[], sr: number): string {
  const n = ch[0]!.length, k = ch.length, v = new DataView(new ArrayBuffer(44 + n * k * 2));
  const text = (at: number, s: string): void => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + n * k * 2, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, k, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * k * 2, true);
  v.setUint16(32, k * 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, n * k * 2, true);
  for (let i = 0, p = 44; i < n; i++) for (const x of ch) (v.setInt16(p, Math.round(Math.max(-1, Math.min(1, x[i]!)) * 32767), true), (p += 2));
  let s = '';
  const b = new Uint8Array(v.buffer);
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}

type Job = { sound: string; params?: Record<string, unknown>; seconds?: number; muffle?: boolean; depth?: number } | { scenario: string; solo?: Chair[] } | { take: string; i?: number } | { piece: string; i?: number };

function piece(name: KitName, i: number, seed: number): Clip {
  kit ??= new Kit(seed);
  const p = kit.piece(name, i);
  return { title: `piece ${name} ${i}`, channels: [p.data], sr: p.sr, called: 0, load: { nodes: 0, voices: 0, cost: 0, left: 0, idle: 0, halves: [0, 0] } };
}

const kept: Clip[] = [];
const api = {
  sounds: () => SOUNDS,
  scenarios: () => Object.entries(SCENARIOS).map(([id, s]) => ({ id, about: s.about })),
  pieces: () => KIT_NAMES.map((name) => ({ name, n: KIT[name].n })),
  takes: () => { const b = new Bank(1); return TAKE_NAMES.map((name) => ({ name, n: b.count(name) })); },
  async render(job: Job, o: { seed?: number; full?: boolean; keep?: boolean; wide?: boolean; wishes?: boolean; parts?: [number, number][] } = {}): Promise<Done> {
    const seed = o.seed ?? 1;
    let clip: Clip;
    const wishes: Wish[] = [], exhales: number[] = [], inhales: number[] = [];
    if ('scenario' in job) {
      const sc = SCENARIOS[job.scenario];
      if (!sc) throw new Error(`No scenario ${job.scenario}`);
      clip = await run(sc, seed, { ...(job.solo && { solo: job.solo }), ...(o.wishes && { wishes, exhales, inhales }) });
    } else if ('piece' in job) clip = piece(job.piece as KitName, job.i ?? 0, seed);
    else if ('take' in job) clip = raw(job.take as TakeName, job.i ?? 0, seed);
    else {
      const info = SOUNDS.find((s) => s.id === job.sound);
      if (!info) throw new Error(`No sound ${job.sound}`);
      const d = demo(info, job.params ?? {}, job.seconds), own = Number(job.params?.['level'] ?? ('level' in info.params ? 1 : 0)), depth = job.depth ?? own;
      clip = await run(job.muffle ? muffled(d) : depth > 0 ? at(d, depth) : d, seed);
    }
    if (o.keep) kept.push(clip);
    return {
      title: clip.title, report: measure(clip.channels, clip.sr, clip.called), load: clip.load,
      parts: (o.parts ?? []).map(([a, b]) => {
        const [l, r] = clip.channels.map((x) => measure([x.slice(a * clip.sr, b * clip.sr)], clip.sr));
        return { left: l!.loud, right: r!.loud, harsh: l!.harsh, rms: l!.rms };
      }),
      wav: o.full === false ? '' : wav(clip.channels, clip.sr), picture: o.full === false ? '' : picture([clip], 1, o.wide ? 2400 : 1200, o.wide ? 700 : 560),
      ...(o.wishes && { wishes, exhales, inhales }),
    };
  },
  /** Makes all takes as the game does, `ms` per frame, and says what each frame cost. */
  async startup(ms = 4): Promise<{ total: number; frames: number; worst: number; over8: number; worstTakes: [string, number][]; mb: number }> {
    const b = new Bank(1), cost: number[] = [];
    for (let done = false; !done; ) {
      await new Promise((r) => requestAnimationFrame(r));
      const t = performance.now();
      done = b.prepare(ms);
      cost.push(performance.now() - t);
    }
    const c = new Bank(2), each: [string, number][] = [];
    let bytes = 0;
    for (const name of TAKE_NAMES) {
      for (let i = 0; i < c.count(name); i++) {
        const t = performance.now(), k = c.take(name, i);
        each.push([`${name}${i}`, Math.round((performance.now() - t) * 10) / 10]);
        bytes += k.channels.reduce((sum, x) => sum + x.byteLength, 0);
      }
    }
    return {
      total: Math.round(b.cost), frames: cost.length, worst: Math.max(...cost), over8: cost.filter((x) => x > 8).length,
      worstTakes: each.sort((x, y) => y[1] - x[1]).slice(0, 12), mb: Math.round(bytes / 1e5) / 10,
    };
  },
  /** The same for the band's kit. */
  async band(ms = 3): Promise<{ total: number; frames: number; worst: number; first: number; mb: number }> {
    const k = new Kit(2), cost: number[] = [];
    let first = 0, spent = 0;
    for (let done = false; !done; ) {
      await new Promise((r) => requestAnimationFrame(r));
      const t = performance.now();
      done = k.prepare(ms);
      cost.push(performance.now() - t);
      spent += performance.now() - t;
      if (!first && k.ready('ka', 3)) first = spent;
    }
    let bytes = 0;
    for (const name of KIT_NAMES) for (let i = 0; i < KIT[name].n; i++) bytes += k.piece(name, i).data.byteLength;
    return { total: Math.round(k.cost), frames: cost.length, worst: Math.max(...cost), first: Math.round(first), mb: Math.round(bytes / 1e5) / 10 };
  },
  /** One image of everything rendered with `keep`, and forgets it. */
  sheet: (cols = 4, w = 440, h = 270) => picture(kept.splice(0), cols, w, h),
};
export type Api = typeof api;
declare global {
  interface Window {
    __audio: Api;
  }
}
window.__audio = api;
