import type { AudioEngine, AudioFrame, BusId } from '../engine.ts';
import { smallness } from '../depth.ts';
import type { TakeName } from './bank.ts';
import { clamp, dB, lerp, num, smooth } from './dsp.ts';
import { airflow, lungs } from './timing.ts';

// Sounds that last as long as something lasts. They are small chains of nodes whose knobs the game turns every frame.

/** Where a sound is besides left and right: `inside` as for `play`, `level` for Act III. */
export interface Spot {
  inside?: boolean;
  level?: number;
}

export interface Layer {
  src: AudioBufferSourceNode;
  amp: GainNode;
}

/** Common to all: some looping layers → own chain → level → place → bus. */
export class Loop {
  readonly level: GainNode;
  private readonly place: StereoPannerNode;
  private readonly layers: Layer[] = [];
  private readonly nodes: AudioNode[];
  protected readonly ctx: BaseAudioContext;
  dead = false;
  /** Which bus it belongs to. */
  get deck(): number {
    return this.spot.level ?? 0;
  }

  constructor(protected readonly audio: AudioEngine, bus: BusId, protected readonly spot: Spot = {}) {
    const ctx = (this.ctx = audio.ctx!);
    this.level = new GainNode(ctx, { gain: 0 });
    this.place = new StereoPannerNode(ctx);
    this.level.connect(this.place).connect(audio.input(bus, spot.inside, spot.level));
    this.nodes = [this.level, this.place];
    audio.loopNodes += 2;
  }

  protected own<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    this.audio.loopNodes++;
    return node;
  }

  /** A looping take, entered at a random place so that no two starts are the same. `i`: which one, if there are several. */
  protected layer(take: TakeName, to: AudioNode, gain = 0, rate = 1, i = 0): Layer {
    const buffer = this.audio.bank.buffer(take, i);
    const src = this.own(new AudioBufferSourceNode(this.ctx, { buffer, loop: true, playbackRate: rate }));
    // Smaller, once and for all: whoever turns the knob for speed need not know.
    if (this.spot.level) src.detune.value = 1200 * Math.log2(smallness(this.spot.level));
    const amp = this.own(new GainNode(this.ctx, { gain }));
    src.connect(amp).connect(to);
    src.start(0, this.audio.rng.range(0, buffer.duration));
    const l = { src, amp };
    this.layers.push(l);
    return l;
  }

  /** All knobs are turned here. A value that is no number leaves the knob where it is. */
  protected to(p: AudioParam, value: number, tau = 0.04): void {
    if (Number.isFinite(value) && tau > 0) p.setTargetAtTime(value, this.audio.now, tau);
  }

  at(x: number | undefined): void {
    this.to(this.place.pan, this.audio.pan(x));
  }

  /** Fades out and takes itself apart. */
  stop(wish = 0.1): void {
    if (this.dead) return;
    this.dead = true;
    const t = this.audio.now, fade = Math.max(0.001, num(wish, 0.1));
    this.level.gain.cancelScheduledValues(t);
    this.level.gain.setTargetAtTime(0, t, fade / 4);
    const end = t + fade * 1.6;
    for (const l of this.layers) l.src.stop(end);
    const off = this.audio.onUpdate(() => {
      if (this.audio.now < end + 0.02) return;
      for (const n of this.nodes) n.disconnect();
      this.audio.loopNodes -= this.nodes.length;
      off();
    });
  }
}

export interface SqueezeParams {
  /** 0..1, how hard the hand pushes now */
  force: number;
  /** 0..1, strain of the bus */
  strain?: number;
  /** 1 = an ordinary person, 0.7 thin, 1.6 huge */
  size?: number;
  x?: number;
}

/** Wet rubber. Force and strain tighten it: higher, narrower, and from a purr to a groan. */
export class Squeeze extends Loop {
  private readonly smoothRub: Layer;
  private readonly grit: Layer;
  private readonly wet: Layer;
  private readonly throat: BiquadFilterNode[];
  private readonly body: GainNode;
  private p: SqueezeParams;

  constructor(audio: AudioEngine, p: SqueezeParams, spot: Spot) {
    super(audio, 'effects', spot);
    const { ctx } = this;
    this.p = { ...p };
    this.body = this.own(new GainNode(ctx, { gain: 1 }));
    const dry = this.own(new GainNode(ctx, { gain: 0.3 }));
    this.body.connect(dry).connect(this.level);
    // Two resonances, like a mouth going from "oo" to "ee": that is why rubber sounds like it complains.
    this.throat = [5, 6].map((Q, k) => {
      const f = this.own(new BiquadFilterNode(ctx, { type: 'bandpass', Q, frequency: k ? 1000 : 420 }));
      const g = this.own(new GainNode(ctx, { gain: k ? 1.7 : 2 }));
      this.body.connect(f).connect(g).connect(this.level);
      return f;
    });
    this.smoothRub = this.layer('rub', this.body);
    this.grit = this.layer('gritty', this.body);
    this.wet = this.layer('slosh', this.level);
    this.turn(0.001);
    this.level.gain.setValueAtTime(0, audio.now);
    this.level.gain.linearRampToValueAtTime(this.loud(), audio.now + 0.012);
  }

  set(p: Partial<SqueezeParams>): void {
    if (this.dead) return;
    Object.assign(this.p, p);
    this.turn(0.03);
    this.to(this.level.gain, this.loud(), 0.03);
  }

  /** `gone` = the person is in: it slides off upwards. Otherwise the rubber relaxes. */
  release(gone = true): void {
    if (this.dead) return;
    const f = this.pitch() * (gone ? 1.6 : 0.62);
    for (const l of [this.smoothRub, this.grit]) this.to(l.src.playbackRate, f, gone ? 0.025 : 0.05);
    this.stop(gone ? 0.07 : 0.16);
  }

  private loud(): number {
    return dB(lerp(-9, 1.5, clamp(this.p.force) ** 0.7));
  }

  private pitch(): number {
    const { force, strain = 0, size = 1 } = this.p;
    return (0.95 * 4.2 ** (0.6 * clamp(force) + 0.4 * clamp(strain))) / clamp(size, 0.4, 3) ** 0.55;
  }

  private turn(tau: number): void {
    const { force, strain = 0, x } = this.p;
    const rate = this.pitch(), tight = 0.45 * clamp(force) + 0.55 * clamp(strain);
    this.to(this.smoothRub.src.playbackRate, rate, tau);
    this.to(this.grit.src.playbackRate, rate * 1.01, tau);
    const g = smooth(0.3, 0.95, tight);
    this.to(this.smoothRub.amp.gain, 0.85 * Math.sqrt(1 - g * 0.9), tau);
    this.to(this.grit.amp.gain, 1.05 * Math.sqrt(g), tau);
    this.to(this.wet.src.playbackRate, lerp(0.8, 1.45, clamp(force)), tau);
    this.to(this.wet.amp.gain, lerp(0.8, 0.5, tight), tau);
    this.to(this.throat[0]!.frequency, lerp(400, 880, tight), tau);
    this.to(this.throat[1]!.frequency, lerp(950, 2300, tight), tau);
    this.at(x);
  }
}

export interface StrainParams {
  /** 0..1; at 0 the sound ends. */
  strain: number;
  x?: number;
}

/** Sputters from the first bubble, sings from about the middle, and climbs an octave and a half. */
export class Kettle extends Loop {
  private readonly sputter: Layer;
  private readonly sing: Layer;
  constructor(audio: AudioEngine, spot: Spot) {
    super(audio, 'effects', spot);
    const soft = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 4200, Q: -3 }));
    soft.connect(this.level);
    this.sputter = this.layer('sputter', soft, 0, 0.7);
    this.sing = this.layer('kettle', soft, 0, 0.7);
  }
  set({ strain, x }: StrainParams): void {
    const s = clamp(strain), rate = 0.62 * 2.9 ** s, g = smooth(0.25, 0.65, s);
    // The two lie a little apart on purpose; they beat.
    this.to(this.sputter.src.playbackRate, rate * 0.985, 0.12);
    this.to(this.sing.src.playbackRate, rate, 0.12);
    this.to(this.sputter.amp.gain, 0.9 * Math.sqrt(1 - g), 0.08);
    this.to(this.sing.amp.gain, 0.8 * Math.sqrt(g), 0.08);
    this.to(this.level.gain, dB(lerp(-18, -4, s ** 0.8)) * smooth(0, 0.05, s), 0.06);
    this.at(x);
  }
}

export class Tremble extends Loop {
  private readonly parts: Layer;
  constructor(audio: AudioEngine, spot: Spot) {
    super(audio, 'effects', spot);
    this.parts = this.layer('rattle', this.level, 1, 0.8);
  }
  set({ strain, x }: StrainParams): void {
    const s = clamp(strain);
    this.to(this.parts.src.playbackRate, lerp(0.8, 1.3, s), 0.1);
    this.to(this.level.gain, dB(lerp(-20, -5, s)) * smooth(0, 0.05, s), 0.05);
    this.at(x);
  }
}

/** Everybody aboard, from "oh" to the last chance, `seconds` long: through a wall there would be nothing left of a kettle, but voices come through. */
export class Wail extends Loop {
  constructor(audio: AudioEngine, spot: Spot, seconds: number, x: number) {
    super(audio, 'effects', spot);
    const { ctx } = this, now = audio.now, mouth = this.own(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 420, Q: 1.6 }));
    mouth.connect(this.level);
    const throat = this.own(new GainNode(ctx, { gain: 0.5 }));
    throat.connect(this.level);
    for (const [rate, gain] of [[0.8, 1], [1.19, 0.6]] as const) {
      const l = this.layer('alarm', mouth, gain, rate);
      l.amp.connect(throat);
      l.src.playbackRate.linearRampToValueAtTime(rate, now);
      l.src.playbackRate.linearRampToValueAtTime(rate * 1.75, now + seconds);
    }
    mouth.frequency.setValueAtTime(420, now);
    mouth.frequency.linearRampToValueAtTime(980, now + seconds);
    this.level.gain.setTargetAtTime(dB(-3), now, 0.05);
    this.level.gain.setTargetAtTime(dB(6), now + 0.2, seconds * 0.45);
    this.at(x);
  }
}

export interface MotorParams {
  /** 0 idles, 1 screams in first gear */
  rev?: number;
  /** 0..1, how full the bus is: lower, duller, more effort */
  load?: number;
  x?: number;
}

export class Motor extends Loop {
  private readonly pipe: BiquadFilterNode;
  private readonly putt: Layer;
  /** Extra fade, for driving away. */
  readonly far: GainNode;
  constructor(audio: AudioEngine, spot: Spot) {
    super(audio, 'effects', spot);
    this.far = this.own(new GainNode(this.ctx, { gain: 1 }));
    this.pipe = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 900, Q: 1 }));
    this.pipe.connect(this.far).connect(this.level);
    this.putt = this.layer('motor', this.pipe, 1, 0.9);
  }
  set({ rev = 0, load = 0, x }: MotorParams, tau = 0.09): void {
    const r = clamp(rev), l = clamp(load);
    this.to(this.putt.src.playbackRate, 0.92 * 5.4 ** r * lerp(1, 0.8, l), tau);
    this.to(this.pipe.frequency, lerp(1300, 2100, r) * lerp(1, 0.75, l), tau);
    this.to(this.level.gain, dB(lerp(-14, -5, r) + 1.5 * l), tau);
    if (x !== undefined) this.at(x);
  }
}

export interface CrowdParams {
  /** How many are aboard; 0 ends it. */
  people: number;
  /** 0 = gossip, 1 = panic */
  mood?: number;
  /** Middle and width of the crowd on the screen */
  x?: number;
  width?: number;
}

/**
 * The people inside. Single voices that you can nearly follow while there are few, a murmur of 7, then of 26, and the alarmed one
 * on top. All of it breathes: they hush and draw air on the inhale, and talk on the exhale.
 */
export class Crowd extends Loop {
  private readonly few: Layer;
  private readonly many: Layer;
  private readonly alarm: Layer;
  private readonly lungs: Layer;
  /** Hundreds, and the hall they are in. Only there once they are. */
  private throng: Layer | null = null;
  /** A city: more than any hall holds. Act IV begins with 50,000. */
  private city: Layer | null = null;
  private readonly mouth: BiquadFilterNode;
  private readonly throat: BiquadFilterNode;
  private p: Required<CrowdParams> = { people: 0, mood: 0, x: 960, width: 900 };
  private nextWord = 0;
  private readonly offUpdate: () => void;

  constructor(audio: AudioEngine, spot: Spot) {
    super(audio, 'crowd', spot);
    this.mouth = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 3000, Q: -2 }));
    this.mouth.connect(this.level);
    this.few = this.layer('few', this.mouth);
    this.many = this.layer('many', this.mouth);
    this.alarm = this.layer('alarm', this.mouth);
    this.throat = this.own(new BiquadFilterNode(this.ctx, { type: 'bandpass', frequency: 900, Q: 0.9 }));
    this.throat.connect(this.level);
    this.lungs = this.layer('air', this.throat);
    this.to(this.level.gain, 1, 0.15);
    this.offUpdate = audio.onUpdate((f) => this.breathe(f));
  }

  set(p: CrowdParams): void {
    Object.assign(this.p, p);
  }

  override stop(fade?: number): void {
    if (!this.dead) this.offUpdate();
    super.stop(fade);
  }

  private breathe(_: AudioFrame): void {
    const { people, mood, x, width } = this.p, m = clamp(mood);
    const { breath, rng } = this.audio;
    const full = lungs(breath), flow = airflow(breath), out = Math.max(0, -flow), into = Math.max(0, flow);
    // How much of a crowd it is: 0 at one person, 1 at about a hundred, slowly on from there.
    const size = Math.log10(Math.max(1, people)) / 2;
    const voice = lerp(1 - 0.5 * into, 1, m * 0.7) + 0.3 * out;
    const loud = dB(lerp(-20, -10, Math.min(1.25, size))) * voice;
    const fewG = smooth(2, 7, people) * (1 - 0.75 * smooth(18, 60, people)), manyG = smooth(12, 60, people);
    const calm = Math.sqrt(1 - 0.85 * smooth(0.35, 1, m));
    // Of a whole city one hears less, not more: it is there all the time, and the band and the shove must get over it.
    const sinks = people > 20_000 ? dB(-6 * smooth(4.3, 5.2, Math.log10(people))) : 1;
    this.to(this.few.amp.gain, loud * fewG * calm);
    // From 150 on, the few you could tell apart sink into the many: denser and deeper, and only a little louder, because there will be 2,000.
    const mass = smooth(150, 700, people);
    if (people > 150) this.throng ??= this.layer('throng', this.mouth);
    this.to(this.many.amp.gain, loud * sinks * manyG * calm * Math.sqrt(1 - 0.75 * mass));
    if (this.throng) {
      this.to(this.throng.amp.gain, loud * sinks * Math.sqrt(mass) * calm * 1.12);
      this.to(this.throng.src.playbackRate, lerp(1, 0.94, smooth(500, 2000, people)) * (1 + 0.1 * m) * (0.985 + 0.03 * full));
    }
    if (people > 20_000) {
      // The talk sinks into something like the sea; it is wide and low, and does not grow much between a town and a million.
      const k = smooth(4.3, 6, Math.log10(people));
      this.city ??= this.layer('multitude', this.mouth);
      this.to(this.city.amp.gain, loud * lerp(0.4, 0.68, k) * (0.55 + 0.75 * out));
      this.to(this.city.src.playbackRate, lerp(1.05, 0.88, k) * (0.97 + 0.06 * full));
    } else if (this.city) this.to(this.city.amp.gain, 0, 0.3);
    this.to(this.alarm.amp.gain, loud * smooth(0.3, 1, m) * smooth(2, 25, people) * 1.05);
    // Voices rise with worry, and sag a little as the air runs out.
    const pitch = (1 + 0.14 * m) * (0.985 + 0.03 * full);
    for (const l of [this.few, this.many]) this.to(l.src.playbackRate, pitch);
    this.to(this.alarm.src.playbackRate, pitch * 0.97);
    this.to(this.mouth.frequency, lerp(1500, 3400, 0.45 * m + 0.55 * (0.35 + 0.65 * out)));
    // The breath itself: a bright "hhh" in, a dark "haa" out.
    this.to(this.throat.frequency, into > 0 ? lerp(900, 1900, breath.phase / breath.exhale) : lerp(1000, 520, full < 1 ? 1 - full : 0));
    this.to(this.lungs.amp.gain, dB(lerp(-24, -9.5, Math.min(1.2, size))) * Math.max(into * 0.8, out) ** 1.3 * smooth(0, 5, people));
    this.at(x);

    const now = this.audio.now;
    if (people > 0 && now >= this.nextWord) {
      const every = lerp(lerp(2.6, 0.75, clamp(size * 1.6)), 0.34, m) * rng.range(0.6, 1.5);
      // People start to talk when air comes out.
      const wait = into > 0.5 && m < 0.6 ? 0.25 : 0;
      this.nextWord = now + every + wait;
      if (wait === 0) {
        this.audio.play({
          take: m > rng.range(0.25, 0.85) ? 'panic' : 'calm', bus: 'crowd', inside: this.spot.inside, level: this.spot.level, rank: 0, max: 5,
          x: x + rng.range(-0.5, 0.5) * width, gain: lerp(-10, -14, clamp(size)) + 3 * m, rate: (1 + 0.1 * m) * rng.range(0.95, 1.05) * smallness(this.spot.level), dull: 3200 + 1600 * m,
        });
      }
    }
  }
}
