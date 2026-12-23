/** The sound of the game. Nobody else touches Web Audio. How to use it: docs/engine/audio.md. */
import { clock } from '../core/clock.ts';
import { Mix, mulberry } from './mix.ts';
import { Room, type RoomState } from './room.ts';
import { Sheets, type Fetch } from './sheets.ts';
import { CUES, DAMP, type Damp, EVERY, HOLD, LEAST, REMIND, SEQUENCES, SOUNDS, SURFACE, WEIGHT } from './table.ts';
import { Tune } from './tune.ts';
import type { Audio, Bus, Cue, HoldOpts, How, Mat, PlayOpts } from './types.ts';
export type { Audio, Bus, Cue, HoldOpts, How, Mat, PlayOpts, View } from './types.ts';

declare const DEV: boolean;
export interface Setup {
  /** Where the files lie, relative to the page. */
  base?: string;
  /** Another way to get at a file, for example out of the page itself. */
  fetch?: Fetch;
  /** Two games with the same seed and the same moves sound the same. */
  seed?: number;
  /** For tests: a context to render into instead of the loudspeaker. */
  context?: BaseAudioContext;
}
interface Voice { src: AudioBufferSourceNode; gain: GainNode; start: number; end: number }
interface Held { src: AudioBufferSourceNode; tone: BiquadFilterNode | null; gain: GainNode; pan: StereoPannerNode; level: number; gone: boolean }

const MOST = 32, LATE = .5, FALL = .018, LINGER = .12, AGAIN = 4;
const DUCKS = 'stamp.down', DOOR = 'door.open';

class Engine implements Audio {
  private ctx: BaseAudioContext | null = null; private mix: Mix | null = null; private house: Room | null = null; private broken = false; private opened = 0; private resting = false;
  private sheets: Sheets; private tune: Tune; private r: () => number; private told = new Set<string>();
  private bags = new Map<string, number[]>(); private last = new Map<string, number>(); private lastAt = new Map<string, number>(); private voices: Voice[] = []; private held = new Map<string, Held>();
  private volumes: Record<Bus, number> = { all: 1, hands: 1, room: 1, music: 1 }; private state: RoomState | null = null; private listeners = new Set<(key: string) => void>(); private heard = new Map<string, number>();

  constructor(private setup: Setup) {
    const base = setup.base ?? 'assets/audio/'; this.r = mulberry(setup.seed ?? 1926); this.tune = new Tune(t => this.report(t));
    this.sheets = new Sheets(setup.fetch ?? (async f => { const a = await fetch(base + f); if (!a.ok) throw new Error(String(a.status)); return a.arrayBuffer(); }), t => this.report(t));
    if (setup.context) this.open(setup.context);
  }
  /** One warning each in development, nothing in the build. */
  private report(text: string) { if (this.told.has(text)) return; this.told.add(text); if (typeof DEV !== 'undefined' && DEV) console.warn(`audio: ${text}`); }

  // ---- life ----
  load() { return this.sheets.load().then(() => this.house?.pump()); }
  unlock() {
    if (this.broken || this.setup.context) return;
    if (!this.ctx) { try { this.open(new AudioContext({ latencyHint: 'interactive' })); } catch (e) { this.broken = true; this.report(`no web audio: ${e instanceof Error ? e.message : String(e)}`); return; } void this.load(); this.opened = clock.now; }
    if (!this.resting) this.wake();
  }
  private open(ctx: BaseAudioContext) { this.ctx = ctx; this.mix = new Mix(ctx, this.volumes); this.tune.attach(ctx, this.mix.in.music); if (this.state) this.enter(this.state); }
  private wake() { const c = this.ctx; if (c && 'close' in c && c.state !== 'running' && c.state !== 'closed') (c as AudioContext).resume().catch(() => undefined); }
  pause(on: boolean) { this.resting = on; const c = this.ctx; if (!c || !('close' in c)) return; if (on) (c as AudioContext).suspend().catch(() => undefined); else this.wake(); }
  /** The context, if something may start in it now. While it sleeps, sounds are dropped and not saved up; only right after the first click they wait for it. */
  private ready(): BaseAudioContext | null { const c = this.ctx; if (!c || this.resting) return null; if (c.state === 'running' || this.setup.context) return c; if (c.state === 'closed') return null; this.wake(); return clock.now - this.opened < LATE * 1000 ? c : null; }
  private get time() { return this.setup.context ? this.setup.context.currentTime : clock.now / 1000; }

  volume(bus: Bus, v: number) { this.volumes[bus] = v; this.mix?.volume(bus, v); }

  // ---- captions ----
  onCaption(fn: (key: string) => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private caption = (id: string) => { const c = CUES[id]; if (!c) return; const t = this.time; if (t - (this.heard.get(c.key) ?? -999) < (REMIND[id] ?? AGAIN)) return; this.heard.set(c.key, t); for (const f of this.listeners) f(c.key); };

  // ---- single sounds ----
  play(id: string, o: PlayOpts = {}, damp?: Damp) {
    const many = SEQUENCES[id]; if (many) { this.caption(id); for (const [one, ms, g] of many) this.sound(one, { ...o, delay: (o.delay ?? 0) + ms, gain: (o.gain ?? 1) * g }); return; }
    const t = this.time, least = EVERY[id] ?? LEAST; if (!o.delay) { if (t - (this.lastAt.get(id) ?? -9) < least) return; this.lastAt.set(id, t); }
    this.caption(id); this.sound(id, o, damp);
  }
  touch(mat: Mat, how: How, on: Mat = 'wood', o: PlayOpts = {}) {
    if (how === 'take') { this.play(`take.${mat}`, o); return; }
    const s = SURFACE[on], damp = DAMP[s]; this.play(`${how}.${mat}`, { ...o, gain: (o.gain ?? 1) * damp.left }, damp);
    if (how === 'put' && WEIGHT[mat]) this.sound(`on.${s}`, { ...o, gain: (o.gain ?? 1) * WEIGHT[mat] });
  }
  /** The next take: all of them once in a new order, and never the same twice in a row. */
  private pick(id: string, n: number): number {
    let bag = this.bags.get(id); if (!bag?.length) { bag = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [bag[i], bag[j]] = [bag[j]!, bag[i]!]; } if (n > 1 && bag[n - 1] === this.last.get(id)) bag.unshift(bag.pop()!); this.bags.set(id, bag); }
    const i = bag.pop()!; this.last.set(id, i); return i;
  }
  private sound(id: string, o: PlayOpts, damp?: Damp): Voice | null {
    const s = SOUNDS[id]; if (!s) { this.report(`no sound called ${id}`); return null; } if (s.loop) { this.report(`${id} is a sound to hold, not to play`); return null; }
    const ctx = this.ready(), sheet = ctx && this.sheets.get(s.sheet); if (!ctx || !this.mix || !sheet) return null;
    const force = clamp(o.force ?? .7), t = ctx.currentTime + (o.delay ?? 0) / 1000, [from, len, g] = s.takes[this.pick(id, s.takes.length)] as [number, number, number], rate = (o.rate ?? 1) * (.97 + .06 * this.r()), level = g * (o.gain ?? 1) * (.3 + force) * 10 ** ((this.r() - .5) * 3 / 20), end = t + len / rate;
    const src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner(); src.buffer = sheet.buffer; src.playbackRate.value = rate; gain.gain.value = level; pan.pan.value = place(o.x);
    let head: AudioNode = src; const filter = (type: BiquadFilterType, hz: number, off = 0) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = -off; f.Q.value = .5; head = head.connect(f); };
    if (force < .6) filter('lowpass', 1200 + 12000 * (force / .6) ** 2); if (damp?.off) filter('highshelf', damp.from, id.startsWith('tap.') ? damp.off / 2 : damp.off);
    head.connect(gain).connect(pan).connect(this.mix.in.hands); src.start(t, from + sheet.shift, len);
    const v: Voice = { src, gain, start: t, end }; src.onended = () => { const i = this.voices.indexOf(v); if (i >= 0) this.voices.splice(i, 1); pan.disconnect(); };
    this.voices.push(v); const now = this.voices.filter(w => w.start <= t && w.end > t); if (now.length > MOST) drop(now[0]!, t);
    if (id === DUCKS) this.mix.under(t); if (id === DOOR) this.house?.doorOpen(t); return v;
  }

  // ---- held sounds ----
  hold(id: string, force: number, o: HoldOpts = {}) {
    const s = SOUNDS[id], how = HOLD[id]; if (!s?.loop || !how) { this.report(`no sound to hold called ${id}`); return; }
    let h = this.held.get(id); const f = clamp(force), ctx = this.ready(); if (f > 0 && !h) this.caption(id); if (!ctx || !this.mix) return; const t = ctx.currentTime;
    if (h && h.gone) h = undefined;
    if (!h) {
      const sheet = this.sheets.get(s.sheet); if (!f || !sheet) return; const [from, len, g] = s.takes[0] as [number, number, number], a = from + sheet.shift, src = ctx.createBufferSource(), gain = ctx.createGain(), pan = ctx.createStereoPanner(), tone = how.steady ? null : ctx.createBiquadFilter();
      src.buffer = sheet.buffer; src.loop = true; src.loopStart = a; src.loopEnd = a + len; gain.gain.value = 0; if (tone) { tone.type = 'lowpass'; tone.Q.value = .5; tone.frequency.value = how.from!; src.connect(tone).connect(gain); } else src.connect(gain); gain.connect(pan).connect(this.mix.in.hands);
      const n: Held = h = { src, tone, gain, pan, level: g, gone: false }; this.held.set(id, n); src.onended = () => { n.gone = true; pan.disconnect(); if (this.held.get(id) === n) this.held.delete(id); }; src.start(t, a + (how.steady ? 0 : this.r() * len));
    }
    const stay = o.stay ?? how.steady ?? false, v = h.level * (o.gain ?? 1) * (how.steady ? f / .7 : 1.25 * f ** 1.4), p = h.gain.gain; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, v ? .014 : FALL);
    if (o.x !== undefined) h.pan.pan.setTargetAtTime(place(o.x), t, .03); h.src.playbackRate.setTargetAtTime((o.rate ?? 1) * (how.steady ? 1 : .86 + .24 * f), t, .03); h.tone?.frequency.setTargetAtTime(how.from! * (how.to! / how.from!) ** f, t, .02);
    // The end is planned with every call and put off by the next one, so that a forgotten hand falls silent by itself.
    if (!f) h.src.stop(t + .3); else if (stay) h.src.stop(t + 36000); else { p.setTargetAtTime(0, t + LINGER, FALL); h.src.stop(t + LINGER + .3); }
    if (!f) { h.gone = true; if (this.held.get(id) === h) this.held.delete(id); }
  }

  // ---- the pencil ----
  write(line: string | number, ms: number, o: PlayOpts = {}) {
    const words = typeof line === 'string' ? line.split(/\s+/).filter(Boolean) : []; if (typeof line === 'number') for (let left = line; left > 0;) { const n = Math.min(left, 2 + Math.floor(this.r() * 6)); words.push('x'.repeat(n)); left -= n + 1; }
    const units = words.reduce((s, w) => s + w.length + 1.6, 0), each = ms / Math.max(1, units), going: Voice[] = []; let at = 0;
    for (const w of words) {
      const long = w.length * each, n = Math.max(1, Math.round(long / 125)), step = long / n; // nobody hears single letters; a stroke every eighth of a second is a hand that writes
      for (let i = 0; i < n; i++) { const v = this.sound('pencil.stroke', { ...o, rate: (o.rate ?? 1) * (.95 + .16 * this.r()), gain: (o.gain ?? 1) * (i ? .65 + .4 * this.r() : 1), delay: at + i * step + this.r() * step * .15 }); if (v) going.push(v); }
      at += long; if (/[.!?]$/.test(w)) { const v = this.sound('pencil.dot', { ...o, delay: at }); if (v) going.push(v); } at += 1.6 * each;
    }
    return () => { const t = this.ctx?.currentTime ?? 0; for (const v of going) if (v.end > t) drop(v, t); going.length = 0; };
  }

  // ---- room and music ----
  room(s: RoomState) { const o = this.state; if (o && o.weather === s.weather && o.view === s.view && Math.floor(o.hour) === Math.floor(s.hour)) return; this.state = { ...s }; if (this.mix) this.enter(this.state); }
  private enter(s: RoomState) { const ctx = this.ctx!; if (!this.house) { this.house = new Room(ctx, this.mix!.in.room, this.sheets, mulberry((this.setup.seed ?? 1926) + 7), this.caption); if (!this.setup.context) this.house.run(); } this.house.set(s); }
  music(cue: string | null) { this.tune.set(cue); }
  addMusic(cues: Record<string, Cue>) { this.tune.add(cues); }
  /** For rendering offline: plan the next seconds of the room. */
  pump() { this.house?.pump(); }
}

const clamp = (v: number) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const place = (x = 960) => Math.max(-1, Math.min(1, (x - 960) / 960)) * .35;
const drop = (v: Voice, t: number) => { v.gain.gain.setTargetAtTime(0, t, .008); v.src.stop(t + .05); };

export const createAudio = (setup: Setup = {}) => new Engine(setup);
/** The ids of everything that can be played, held or put together. */
export const audioIds = { play: Object.keys(SOUNDS).filter(i => !SOUNDS[i]!.loop), hold: Object.keys(HOLD), together: Object.keys(SEQUENCES) };
export const audio: Audio = createAudio();
