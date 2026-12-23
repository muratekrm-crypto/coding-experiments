import { clamp, dB, lerp } from '../sfx/dsp.ts';
import type { Kit } from './kit.ts';

// The clarinet is the only one who is played live: its notes run into each other, and no two of them bend alike.

/** Strength of the partials in dB. A closed pipe has hardly any even ones; blown harder and higher they come up. */
const SPECTRA = {
  soft: [0, -40, -15, -44, -25, -46, -34, -48, -42, -54],
  hard: [0, -27, -4, -25, -8, -22, -12, -22, -15, -24, -19, -27, -22, -30, -26, -33, -30, -37, -35, -41],
  high: [0, -13, -8, -17, -15, -20, -22, -24, -28, -30, -34, -36],
};

/** A knob, and where it should go: always "from t on, towards v", so that anything planned can be taken back at any time. */
type Knob = AudioParam;
export interface Move {
  /** Seconds after the note's place in the bar. */
  late: number;
  /** In eighths after it. */
  at: number;
  run(t: number): void;
}

export interface ReedNote {
  hz: number;
  upper: number;
  /** Eighths, and seconds of one */
  len: number;
  eighth: number;
  vel: number;
  slide: boolean;
  fall: boolean;
  trill: boolean;
  mordent: boolean;
  short: boolean;
  /** Slurred from the note before. */
  tied: boolean;
  nervous: number;
}

export class Clarinet {
  readonly nodes: AudioNode[] = [];
  private readonly pitch: Knob[] = [];
  private readonly colour: Record<keyof typeof SPECTRA, Knob>;
  private readonly lip: Knob;
  private readonly air: Knob;
  private readonly shake: Knob;
  private readonly speed: Knob;
  private readonly sources: AudioScheduledSourceNode[] = [];

  constructor(private readonly ctx: BaseAudioContext, kit: Kit, to: AudioNode) {
    const own = <T extends AudioNode>(n: T): T => (this.nodes.push(n), n);
    const start = <T extends AudioScheduledSourceNode>(n: T): T => (own(n).start(), this.sources.push(n), n);
    // Vibrato and an unsteady lip move all three waves together.
    const bend = own(new GainNode(ctx, { gain: 1 }));
    const lfo = start(new OscillatorNode(ctx, { frequency: 5.2 }));
    const depth = own(new GainNode(ctx, { gain: 0 }));
    lfo.connect(depth).connect(bend);
    this.shake = depth.gain;
    this.speed = lfo.frequency;
    const sway = start(new AudioBufferSourceNode(ctx, { buffer: kit.ready('sway'), loop: true }));
    sway.connect(own(new GainNode(ctx, { gain: 12 }))).connect(bend);

    const amp = own(new GainNode(ctx, { gain: 0 }));
    this.lip = amp.gain;
    // A little of the vibrato is loudness: it comes from the jaw.
    const tremor = own(new GainNode(ctx, { gain: 1 }));
    depth.connect(own(new GainNode(ctx, { gain: 0.006 }))).connect(tremor.gain);

    const colour = {} as Record<keyof typeof SPECTRA, Knob>;
    for (const [name, levels] of Object.entries(SPECTRA) as [keyof typeof SPECTRA, number[]][]) {
      const imag = new Float32Array(levels.length + 1), real = new Float32Array(levels.length + 1);
      levels.forEach((l, i) => (imag[i + 1] = dB(l) * (i % 4 === 2 ? -1 : 1)));
      const osc = start(new OscillatorNode(ctx, { periodicWave: new PeriodicWave(ctx, { real, imag, disableNormalization: true }) }));
      const g = own(new GainNode(ctx, { gain: 0 }));
      bend.connect(osc.detune);
      osc.connect(g).connect(amp);
      this.pitch.push(osc.frequency);
      colour[name] = g.gain;
    }
    this.colour = colour;
    // Wood, holes and bell: fixed bumps that the notes move through.
    const chain: AudioNode[] = [
      new BiquadFilterNode(ctx, { type: 'peaking', frequency: 1250, Q: 1.1, gain: 5 }), new BiquadFilterNode(ctx, { type: 'peaking', frequency: 2900, Q: 1.6, gain: 5 }),
      new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 5200, Q: -2 }),
    ];
    const wind = start(new AudioBufferSourceNode(ctx, { buffer: kit.ready('wind'), loop: true }));
    const air = own(new GainNode(ctx, { gain: 0 }));
    this.air = air.gain;
    wind.connect(air).connect(tremor);
    let last: AudioNode = amp.connect(tremor);
    for (const n of chain) last = last.connect(own(n));
    last.connect(to);
    for (const p of this.pitch) p.value = 440;
  }

  private go(k: Knob, v: number, t: number, tau: number): void {
    k.setTargetAtTime(v, t, Math.max(0.0005, tau));
  }

  private tune(hz: number, t: number, tau: number): void {
    for (const p of this.pitch) this.go(p, hz, t, tau);
  }

  private blow(vel: number, hz: number, t: number, tau: number): void {
    const v = clamp(vel), up = clamp((hz - 520) / 380);
    const hard = v ** 1.6;
    this.go(this.colour.soft, 1 - hard * 0.8, t, tau);
    this.go(this.colour.hard, hard * (1 - 0.75 * up), t, tau);
    this.go(this.colour.high, hard * up * 0.95, t, tau);
    this.go(this.lip, 0.16 * v ** 1.1, t, tau);
  }

  /** One note as a list of movements. */
  note(n: ReedNote, followed: boolean): Move[] {
    const out: Move[] = [], secs = n.len * n.eighth;
    const add = (at: number, late: number, run: (t: number) => void): void => void out.push({ at, late, run });
    const { hz, vel } = n, rise = 0.007 + 0.012 * (1 - vel);

    // Tongue: shuts the reed for a moment, and a puff of air gets out before the note does.
    if (!n.tied) {
      add(0, -0.013, (t) => (this.go(this.lip, 0.012, t, 0.004), this.go(this.shake, 0, t, 0.01)));
      add(0, -0.006, (t) => this.go(this.air, 0.05 + 0.05 * vel, t, 0.003));
    }
    add(0, 0.012, (t) => this.go(this.air, 0.012 + 0.02 * vel, t, 0.03));
    if (n.slide) {
      // From a good whole tone below.
      add(0, -0.004, (t) => this.tune(hz * 2 ** (-2.3 / 12), t, n.tied ? 0.012 : 0.001));
      add(0, 0.022, (t) => this.tune(hz, t, Math.min(0.045, secs * 0.12)));
    } else add(0, -0.003, (t) => this.tune(hz, t, n.tied ? 0.006 : 0.0012));
    add(0, 0, (t) => this.blow(vel, hz, t, n.tied ? 0.02 : rise));
    if (n.mordent) {
      add(0, 0.055, (t) => this.tune(n.upper, t, 0.004));
      add(0, 0.115, (t) => this.tune(hz, t, 0.005));
    }
    const stop = n.short ? n.len * 0.45 : n.len, gap = n.short || !followed;
    if (n.trill) {
      const step = lerp(0.07, 0.055, n.nervous), end = stop * n.eighth - 0.05;
      for (let t0 = 0.08, k = 1; t0 < end; t0 += step, k++) add(t0 / n.eighth, 0, (t) => this.tune(k % 2 ? n.upper : hz, t, 0.0035));
      if (secs > 0.1) add(stop, -0.045, (t) => this.tune(hz, t, 0.0035));
    } else if (secs > 0.36 && !n.short) {
      // Straight first, then the jaw starts to work, deeper and faster the longer it holds.
      add(Math.min(0.9, n.len * 0.3), 0, (t) => (this.go(this.shake, lerp(20, 34, vel), t, 0.12), this.go(this.speed, lerp(5.1, 6.6, n.nervous), t, 0.2)));
      if (!n.fall) add(n.len * 0.35, 0, (t) => this.blow(vel * 1.12, hz, t, secs * 0.2));
    }
    if (n.fall) {
      const from = n.len * 0.42;
      add(from, 0, (t) => {
        this.tune(hz * 2 ** (-9 / 12), t, secs * 0.42);
        this.go(this.lip, 0.02, t, secs * 0.2);
        this.go(this.colour.hard, 0.1, t, secs * 0.2);
        this.go(this.colour.high, 0, t, secs * 0.15);
        this.go(this.air, 0.07, t, secs * 0.1);
        this.go(this.shake, 45, t, 0.1);
      });
    }
    if (gap || n.fall) add(stop, n.fall ? -0.05 : -0.01, (t) => (this.go(this.lip, 0, t, 0.022), this.go(this.air, 0, t, 0.035), this.go(this.shake, 0, t, 0.03)));
    return out;
  }

  /** Forget all movements planned for `t` or later. */
  retract(t: number): void {
    for (const k of [...this.pitch, ...Object.values(this.colour), this.lip, this.air, this.shake, this.speed]) k.cancelScheduledValues(t);
  }

  /** Out of the mouth. */
  hush(t: number, tau = 0.02): void {
    this.retract(t);
    this.go(this.lip, 0, t, tau);
    this.go(this.air, 0, t, tau);
  }

  /** Somebody sat on the player. */
  collapse(t: number): void {
    this.retract(t);
    this.tune(70, t, 0.38);
    this.go(this.shake, 160, t, 0.1);
    this.go(this.speed, 9, t, 0.05);
    this.go(this.lip, 0, t + 0.25, 0.2);
    this.go(this.air, 0.1, t, 0.05);
    this.go(this.air, 0, t + 0.7, 0.12);
    this.go(this.shake, 0, t + 1.6, 0.05);
    this.go(this.speed, 5.2, t + 1.6, 0.05);
  }

  dispose(): void {
    for (const s of this.sources) s.stop();
    for (const n of this.nodes) n.disconnect();
  }
}
