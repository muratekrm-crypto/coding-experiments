/**
 * The room when nobody does anything: its own tone, a clock, the weather on the pane, trams at the stop outside, the harbour.
 * No loop can be heard, because nothing is a loop: every layer is laid out in stretches of 9 to 17 s that begin anywhere in the recording, run a little faster or slower and fade into each other;
 * on top of them single sounds at irregular moments. Everything is planned a few seconds ahead on the clock of the sound card, so it stands still when that does.
 */
import type { Sheets } from './sheets.ts';
import { CUES, SOUNDS } from './table.ts';

const AHEAD = 6, EACH = 2.5, FADE = 2.8;
type Layer = 'room.tone' | 'rain.light' | 'rain.hard' | 'wind.low';
interface Scene { layers: Record<Layer, number>; /** Seconds between two of these, from and to. 0: never */ tram: [number, number]; horn: [number, number]; gust: [number, number]; drop: [number, number]; fog: boolean }
export interface RoomState { weather: string; hour: number; view: string }

/** What one hears from where: clock, street and pane as factors, and how high the street is let through, in Hz. */
const VIEWS: Record<string, [clock: number, street: number, pane: number, cut: number]> = { hall: [1, 1, 1, 1100], desk: [1.1, .8, .8, 900], shelves: [.5, .5, .5, 600], window: [.6, 1.5, 1.5, 2400], door: [.5, 1.9, 1, 4200] };

export function sceneOf({ weather, hour }: RoomState): Scene {
  const w = weather.toLowerCase(), rain = /rain|storm|sleet/.test(w), hard = rain && /heavy|hard|storm|pour/.test(w), wind = /wind|storm|gale/.test(w), fog = /fog|mist/.test(w), late = hour >= 18 || hour < 6, night = hour >= 21 || hour < 5;
  return {
    layers: { 'room.tone': late ? .8 : 1, 'rain.light': rain ? hard ? .5 : 1 : 0, 'rain.hard': hard ? 1 : 0, 'wind.low': wind ? 1 : rain ? .35 : fog ? 0 : .3 },
    tram: night ? [150, 400] : late ? [70, 200] : fog ? [70, 160] : [40, 140], horn: fog ? [22, 60] : late ? [60, 170] : [110, 320], gust: wind ? [5, 19] : [0, 0], drop: rain ? hard ? [.15, 1.1] : [.5, 3.5] : [0, 0], fog,
  };
}

interface Event { at: number; go(at: number): number }

export class Room {
  private state: RoomState | null = null; private scene: Scene | null = null; private events = new Map<string, Event>(); private beds = new Map<Layer, { gain: GainNode; next: number; wet: number }>();
  private street: BiquadFilterNode; private streetGain: GainNode; private pane: GainNode; private inside: GainNode; private playing = new Set<AudioScheduledSourceNode>(); private beat = 0; private swells: { at: number; id: string }[] = [];
  constructor(private ctx: BaseAudioContext, out: AudioNode, private sheets: Sheets, private r: () => number, private caption: (id: string) => void) {
    const gain = () => ctx.createGain(); this.street = ctx.createBiquadFilter(); this.street.type = 'lowpass'; this.street.Q.value = .5; this.streetGain = gain(); this.pane = gain(); this.inside = gain();
    this.street.connect(this.streetGain).connect(out); this.pane.connect(out); this.inside.connect(out);
  }
  set(s: RoomState) {
    const first = !this.state, t = this.ctx.currentTime, was = this.scene, view = VIEWS[s.view] ?? VIEWS.hall!, tau = first ? .01 : .25; this.state = s; const c = this.scene = sceneOf(s), dull = c.fog ? .6 : 1;
    this.inside.gain.setTargetAtTime(view[0], t, tau); this.streetGain.gain.setTargetAtTime(view[1] * (c.fog ? .8 : 1), t, tau); this.pane.gain.setTargetAtTime(view[2], t, tau); this.street.frequency.setTargetAtTime(view[3] * dull, t, tau);
    for (const l of Object.keys(c.layers) as Layer[]) { let b = this.beds.get(l); if (!b) { b = { gain: this.ctx.createGain(), next: 0, wet: -1 }; b.gain.gain.value = 0; b.gain.connect(l === 'room.tone' ? this.inside : l === 'wind.low' ? this.streetGain : this.pane); this.beds.set(l, b); } if (b.wet !== c.layers[l]) { b.wet = c.layers[l]; b.gain.gain.setTargetAtTime(b.wet, t, first ? .4 : 1.6); } }
    for (const l of ['rain.hard', 'rain.light'] as const) if (c.layers[l] === 1 && was?.layers[l] !== 1) { this.caption(l); break; }
    const plan = (name: string, [a, b]: [number, number], soon: number, go: (at: number) => void) => {
      if (!b) { this.events.delete(name); return; } const gap = () => a + (b - a) * this.r() ** 1.4, old = this.events.get(name);
      this.events.set(name, { at: old ? Math.min(old.at, t + b) : t + gap() * soon, go: at => { go(at); return at + gap(); } });
    };
    plan('tram', c.tram, .45, at => this.tram(at)); plan('horn', c.horn, .5, at => { this.one('harbour.horn', at, this.street, .8 + .4 * this.r()); }); plan('gust', c.gust, .5, at => { this.one('wind.gust', at, this.pane, .6 + .7 * this.r()); });
    plan('drop', c.drop, 1, at => { this.one('pane.drop', at, this.pane, .3 + .9 * this.r() ** 2); }); plan('creak', [24, 85], .6, at => { this.one('room.creak', at, this.inside, .5 + .6 * this.r()); });
    if (!this.events.has('clock')) this.events.set('clock', { at: t + .4, go: at => { this.one(this.beat++ % 2 ? 'clock.tock' : 'clock.tick', at + this.r() * .004, this.inside, .85 + .3 * this.r()); return at + 1; } });
    this.pump();
  }
  /** Plans everything that begins within the next seconds. Call again before they are over. */
  pump() {
    const c = this.scene, t = this.ctx.currentTime; if (!c) return;
    for (const w of this.swells.filter(o => o.at <= t + EACH / 2)) { this.swells.splice(this.swells.indexOf(w), 1); this.caption(w.id); }
    for (const [l, b] of this.beds) { if (b.next < t) b.next = t; while (c.layers[l] && b.next < t + AHEAD && this.sheets.get(SOUNDS[l]!.sheet)) b.next = this.stretch(l, b); }
    for (const e of this.events.values()) for (let n = 0; e.at < t + AHEAD && n < 40; n++) { if (e.at < t) e.at = t + .05 + this.r(); e.at = e.go(e.at); }
  }
  /** Keeps itself going without a timer: a silent source that ends is an alarm clock that sleeps when the context does. */
  run() { const c = this.ctx.createConstantSource(); c.offset.value = 0; c.connect(this.inside); c.onended = () => { c.disconnect(); this.pump(); this.run(); }; c.start(); c.stop(this.ctx.currentTime + EACH); }

  private stretch(l: Layer, b: { gain: GainNode; next: number }): number {
    const s = SOUNDS[l]!, sheet = this.sheets.get(s.sheet)!, [at, long, g] = s.takes[0] as [number, number, number], len = 9 + 8 * this.r(), src = this.ctx.createBufferSource(), e = this.ctx.createGain(), level = g * (.82 + .36 * this.r()), from = at + sheet.shift;
    src.buffer = sheet.buffer; src.loop = true; src.loopStart = from; src.loopEnd = from + long; src.playbackRate.value = .97 + .06 * this.r(); src.connect(e).connect(b.gain);
    e.gain.value = 0; e.gain.setValueCurveAtTime(curve(level, 0), b.next, FADE); e.gain.setValueCurveAtTime(curve(level, 1), b.next + len - FADE, FADE); this.start(src, b.next, from + this.r() * long, len); return b.next + len - FADE;
  }
  private start(src: AudioBufferSourceNode, at: number, from: number, len?: number) { src.start(at, from); if (len) src.stop(at + len + .05); this.playing.add(src); src.onended = () => { this.playing.delete(src); src.disconnect(); }; }
  private one(id: string, at: number, out: AudioNode, gain: number): number {
    const s = SOUNDS[id], sheet = s && this.sheets.get(s.sheet); if (!s || !sheet) return 0; const [from, len, g] = s.takes[Math.floor(this.r() * s.takes.length)] as [number, number, number], src = this.ctx.createBufferSource(), e = this.ctx.createGain(), p = this.ctx.createStereoPanner(), k = .97 + .06 * this.r();
    src.buffer = sheet.buffer; src.playbackRate.value = k; e.gain.value = g * gain; p.pan.value = (this.r() - .5) * .8; src.connect(e).connect(p).connect(out); src.start(at, from + sheet.shift, len); this.playing.add(src); src.onended = () => { this.playing.delete(src); p.disconnect(); };
    if (CUES[id]) this.swells.push({ at: at + (s.swell ? .8 : 0), id }); return len / k;
  }
  /** It comes, rings on two of three days, and goes. In fog it rings always, and more often. */
  private tram(at: number) { const len = this.one('tram.pass', at, this.street, .75 + .5 * this.r()); if (!len) return; if (this.scene!.fog || this.r() < .66) this.one('tram.gong', at + len * (.2 + .2 * this.r()), this.street, .9 + .4 * this.r()); if (this.scene!.fog || this.r() < .25) this.one('tram.gong', at + len * .62, this.street, .7); }
  /** The street comes in while the door stands open. */
  doorOpen(at: number, s = 1.1) { const v = VIEWS[this.state?.view ?? 'hall'] ?? VIEWS.hall!, f = this.street.frequency, g = this.streetGain.gain, p = this.pane.gain; f.setTargetAtTime(6000, at + .1, .12); g.setTargetAtTime(v[1] * 2.6, at + .1, .12); p.setTargetAtTime(v[2] * 2, at + .1, .12); f.setTargetAtTime(v[3], at + s, .07); g.setTargetAtTime(v[1], at + s, .07); p.setTargetAtTime(v[2], at + s, .07); }
}
const curve = (g: number, down: 0 | 1) => Float32Array.from({ length: 33 }, (_, i) => g * Math.sin((down ? 1 - i / 32 : i / 32) * Math.PI / 2));
