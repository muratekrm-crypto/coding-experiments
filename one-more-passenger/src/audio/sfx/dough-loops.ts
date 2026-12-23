import type { AudioEngine } from '../engine.ts';
import { clamp, dB, lerp, smooth } from './dsp.ts';
import { Loop } from './loops.ts';

// The two things a hand does to the belly for as long as it likes: knead it, and push a bubble along.

export interface KneadParams {
  /** 0..1, how deep the hand is in */
  pressure: number;
  /** 0..1, how fast it moves: 1 is about the width of the belly in half a second. Default 0 */
  speed?: number;
  /** 0..1, how taut the belly is there. Default 0.3 */
  strain?: number;
  /** 0 at the bottom, where the weight is, 1 at the top. Default 0.5 */
  height?: number;
  x?: number;
}

/**
 * Wet dough. Where the squeeze at the door gets higher the harder you push, this gets lower: you are not forcing something thin through a
 * hole but leaning on something enormous. Speed brings the folds, pressure the weight, strain the rubber.
 */
export class Knead extends Loop {
  private readonly fold: ReturnType<Loop['layer']>;
  private readonly rub: ReturnType<Loop['layer']>;
  private readonly grit: ReturnType<Loop['layer']>;
  private readonly wet: ReturnType<Loop['layer']>;
  private readonly hollow: BiquadFilterNode[];
  private readonly lid: BiquadFilterNode;
  private p: Required<Omit<KneadParams, 'x'>> & { x?: number | undefined };

  constructor(audio: AudioEngine, p: KneadParams, inside: boolean) {
    super(audio, 'effects', inside);
    const { ctx } = this;
    this.p = { speed: 0, strain: 0.3, height: 0.5, ...p };
    this.lid = this.own(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 2600, Q: -2 }));
    this.lid.connect(this.level);
    // The belly is a barrel: two hollows that move with the place of the hand and with how far it is in.
    const skin = this.own(new GainNode(ctx, { gain: 1 }));
    this.hollow = [4, 4.5].map((Q, k) => {
      const f = this.own(new BiquadFilterNode(ctx, { type: 'bandpass', Q, frequency: k ? 640 : 260 }));
      skin.connect(f).connect(this.own(new GainNode(ctx, { gain: k ? 1.5 : 2.1 }))).connect(this.lid);
      return f;
    });
    this.fold = this.layer('folds', this.lid);
    this.rub = this.layer('rub', skin);
    this.grit = this.layer('gritty', skin);
    this.wet = this.layer('slosh', this.lid);
    this.turn(0.001);
    this.level.gain.setValueAtTime(0, audio.now);
    this.level.gain.linearRampToValueAtTime(this.loud(), audio.now + 0.012);
  }

  set(p: Partial<KneadParams>): void {
    if (this.dead) return;
    Object.assign(this.p, p);
    this.turn(0.045);
    // Quick to answer, slower to calm down: dough goes on moving when the hand has stopped.
    this.to(this.level.gain, this.loud(), 0.05);
  }

  /** The hand goes away and the dough comes after it. */
  release(): void {
    if (this.dead) return;
    for (const l of [this.rub, this.grit, this.fold]) this.to(l.src.playbackRate, l.src.playbackRate.value * 0.6, 0.09);
    this.stop(0.24);
  }

  private loud(): number {
    const { pressure, speed } = this.p, p = clamp(pressure), v = clamp(speed);
    // A hand that rests in dough still sinks a little.
    return dB(lerp(-11, 1.5, p ** 0.7)) * lerp(0.3, 1, v ** 0.55) * smooth(0, 0.03, p);
  }

  private turn(tau: number): void {
    const { pressure, speed, strain, height, x } = this.p, p = clamp(pressure), v = clamp(speed), s = clamp(strain), h = clamp(height);
    const low = lerp(1.18, 0.74, p) * lerp(0.92, 1.12, h);
    this.to(this.fold.src.playbackRate, low * lerp(0.62, 1.5, v), tau);
    this.to(this.fold.amp.gain, lerp(0.75, 1.15, p), tau);
    const drag = low * lerp(0.5, 0.95, v) * lerp(1, 1.5, s);
    this.to(this.rub.src.playbackRate, drag, tau);
    this.to(this.grit.src.playbackRate, drag * 1.01, tau);
    const g = smooth(0.35, 1, 0.45 * p + 0.6 * s);
    this.to(this.rub.amp.gain, 0.5 * Math.sqrt(1 - 0.9 * g), tau);
    this.to(this.grit.amp.gain, 0.62 * Math.sqrt(g), tau);
    this.to(this.wet.src.playbackRate, low * lerp(0.5, 0.95, v), tau);
    this.to(this.wet.amp.gain, lerp(0.25, 0.62, v), tau);
    this.to(this.hollow[0]!.frequency, lerp(210, 330, h) * lerp(1, 1.45, s), tau);
    this.to(this.hollow[1]!.frequency, lerp(520, 820, h) * lerp(1, 1.5, s), tau);
    this.to(this.lid.frequency, lerp(1700, 3300, v), tau);
    this.at(x);
  }
}

export interface BubbleParams {
  /** 0..1, how fast it is being pushed; it says nothing while it is still. */
  speed: number;
  /** 0..1, how much air is in it: small ones squeak, large ones moan. Default 0.4 */
  size?: number;
  /** 0..1, how close to the way out. It gets excited. Default 0 */
  near?: number;
  x?: number;
}

/** A bubble under the skin that does not want to go. */
export class Bubble extends Loop {
  private readonly squeak: ReturnType<Loop['layer']>;
  private readonly under: ReturnType<Loop['layer']>;
  private readonly belly: BiquadFilterNode;
  private p: Required<Omit<BubbleParams, 'x'>> & { x?: number | undefined };

  constructor(audio: AudioEngine, p: BubbleParams, inside: boolean) {
    super(audio, 'effects', inside);
    this.p = { size: 0.4, near: 0, ...p };
    this.belly = this.own(new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency: 2600, Q: 1 }));
    this.belly.connect(this.level);
    this.squeak = this.layer('chirps', this.belly);
    this.under = this.layer('slosh', this.belly);
    this.turn(0.001);
    this.level.gain.setValueAtTime(0, audio.now);
    this.level.gain.linearRampToValueAtTime(this.loud(), audio.now + 0.01);
  }

  set(p: Partial<BubbleParams>): void {
    if (this.dead) return;
    Object.assign(this.p, p);
    this.turn(0.035);
    this.to(this.level.gain, this.loud(), 0.03);
  }

  /** `out`: it has gone through the hole, squeaking upwards. Otherwise it is left where it is. */
  release(out = false): void {
    if (this.dead) return;
    this.to(this.squeak.src.playbackRate, this.pitch() * (out ? 1.7 : 0.7), out ? 0.03 : 0.06);
    this.stop(out ? 0.07 : 0.14);
  }

  private loud(): number {
    const v = clamp(this.p.speed);
    return smooth(0.01, 0.14, v) * dB(lerp(-10, -1, v ** 0.6));
  }
  private pitch(): number {
    const { speed, size, near } = this.p;
    return lerp(1.75, 0.62, clamp(size) ** 0.7) * lerp(0.82, 1.22, clamp(speed)) * lerp(1, 1.3, clamp(near));
  }
  private turn(tau: number): void {
    const { size, x } = this.p;
    this.to(this.squeak.src.playbackRate, this.pitch(), tau);
    this.to(this.squeak.amp.gain, 0.95, tau);
    this.to(this.under.src.playbackRate, lerp(1.1, 0.55, clamp(size)), tau);
    this.to(this.under.amp.gain, lerp(0.3, 0.75, clamp(size)), tau);
    this.to(this.belly.frequency, lerp(3400, 1700, clamp(size)), tau);
    this.at(x);
  }
}
