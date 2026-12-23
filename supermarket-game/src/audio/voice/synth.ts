/**
 * A voice from nothing: vocal cords, breath and hiss go through the hollows of throat, mouth and nose (after Klatt, 1980).
 * No clock and no browser here: the same tracks and the same seed give the same samples, in the game and in a test.
 */
import { createRng, random, type Rng } from '../../shared/rng';
import { POINTS, pulseOf, type Pulse } from './glottis';
import { FRAMES, type Tracks } from './tracks';

/** Nothing a voice does lies above half of it. */
export const VOICE_RATE = 24000;
/** Samples after which the hollows are set anew: too short a time for a step to be heard. */
const BLOCK = 20;

/** What does not change while somebody speaks. */
export interface Throat {
  /** Hz of the hollows above the fourth, which only colour the voice. */
  above: readonly number[];
  /** How damped the hollows are: 1 is usual, more sounds softer and duller. */
  damped: number;
  /** Unevenness from one swing of the cords to the next, in length and strength: 0.005 is healthy, 0.03 hoarse. */
  rough: number;
  /** Breath that always comes with the voice. */
  airy: number;
}

/** Two poles, one hollow. Its gain is 1 for the lowest tones, so they can stand in a row. */
class Hollow {
  private a = 1;
  private b = 0;
  private c = 0;
  private y1 = 0;
  private y2 = 0;

  tune(frequency: number, width: number): void {
    const r = Math.exp((-Math.PI * width) / VOICE_RATE);
    this.c = -r * r;
    this.b = 2 * r * Math.cos((2 * Math.PI * Math.min(frequency, VOICE_RATE * 0.45)) / VOICE_RATE);
    this.a = 1 - this.b - this.c;
  }
  pass(x: number): number {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** The opposite: a tone the nose swallows. */
class Notch {
  private a = 1;
  private b = 0;
  private c = 0;
  private x1 = 0;
  private x2 = 0;

  tune(frequency: number, width: number): void {
    const r = Math.exp((-Math.PI * width) / VOICE_RATE);
    const c = -r * r;
    const b = 2 * r * Math.cos((2 * Math.PI * frequency) / VOICE_RATE);
    const a = 1 - b - c;
    [this.a, this.b, this.c] = [1 / a, -b / a, -c / a];
  }
  pass(x: number): number {
    const y = this.a * x + this.b * this.x1 + this.c * this.x2;
    this.x2 = this.x1;
    this.x1 = x;
    return y;
  }
}

/** Where the nose sounds, and what it swallows when the mouth is shut. */
const NOSE = { tone: 270, width: 110, swallows: 850 };
/** Against the cords, how loud a full breath and a full hiss are. */
const BREATH = 0.085;
const HISS = 0.62;
/** How much air is heard beside a whistled tone. */
const WHISTLED = 0.5;

export function render(tracks: Tracks, { above, damped, rough, airy }: Throat, seed: number): Float32Array {
  const rng: Rng = createRng(seed, 'voice');
  const frames = tracks.pitch.length;
  const length = Math.floor((frames * VOICE_RATE) / FRAMES);
  const out = new Float32Array(length);
  const [h1, h2, h3, h4, nose, teeth] = [new Hollow(), new Hollow(), new Hollow(), new Hollow(), new Hollow(), new Hollow()];
  const swallow = new Notch();
  const upper = above.map((f, i) => {
    const hollow = new Hollow();
    hollow.tune(f, (240 + 130 * i) * damped);
    return hollow;
  });

  let [phase, long, strong, before] = [0, 1, 1, 0];
  let pulse: Pulse = pulseOf(1);
  /** The slow drift that keeps a held tone alive. */
  let [drift, driftTo] = [0, 0];

  for (let from = 0; from < length; from += BLOCK) {
    const at = Math.min(frames - 1, (from * FRAMES) / VOICE_RATE);
    const i = Math.floor(at);
    const k = at - i;
    const read = (track: Float32Array) => {
      const now = track[i] as number;
      return now + ((track[Math.min(frames - 1, i + 1)] as number) - now) * k;
    };
    if (from % 1000 === 0) driftTo = random(rng) - 0.5;
    drift += (driftTo - drift) * 0.02;
    const step = (read(tracks.pitch) * (1 + drift * 0.012)) / VOICE_RATE;
    const [voice, breath, hiss, slack, shut] = [read(tracks.voice), read(tracks.breath), read(tracks.hiss), read(tracks.slack), read(tracks.nose)];
    const f1 = read(tracks.f1);
    // An open throat, as in a sigh, damps the lowest hollow most.
    h1.tune(f1, (50 + 0.03 * f1 + 40 * Math.max(0, slack - 1) + 130 * breath + 60 * shut) * damped);
    h2.tune(read(tracks.f2), (75 + 60 * breath + 70 * shut) * damped);
    h3.tune(read(tracks.f3), (120 + 60 * breath + 60 * shut) * damped);
    h4.tune(read(tracks.f4), 190 * damped);
    nose.tune(NOSE.tone, NOSE.width);
    // Where both are the same nothing of them is heard.
    swallow.tune(NOSE.tone + (NOSE.swallows - NOSE.tone) * shut, NOSE.width);
    const whistle = read(tracks.whistle);
    if (whistle > 0.001) teeth.tune(step * VOICE_RATE, 90);
    else if (hiss > 0.001) teeth.tune(read(tracks.hissAt), read(tracks.hissWide));

    for (let n = from; n < Math.min(length, from + BLOCK); n++) {
      phase += step * long;
      if (phase >= 1) {
        phase -= 1;
        long = 1 + rough * 1.4 * (random(rng) - 0.5);
        strong = 1 + rough * 4 * (random(rng) - 0.5);
        pulse = pulseOf(slack);
      }
      if (whistle > 0.001) {
        const turn = 2 * Math.PI * phase;
        out[n] = whistle * (Math.sin(turn) + 0.05 * Math.sin(2 * turn)) + WHISTLED * whistle * teeth.pass(random(rng) * 2 - 1);
        continue;
      }
      const point = phase * POINTS;
      const whole = Math.floor(point);
      const low = pulse.wave[whole] as number;
      const cords = low + ((pulse.wave[whole + 1] as number) - low) * (point - whole);
      const noise = random(rng) * 2 - 1;
      // Breath comes in puffs, when the cords are apart.
      const apart = phase < pulse.shuts ? 0.35 + 1.3 * Math.sin((Math.PI * phase) / pulse.shuts) ** 2 : 0.35;
      const puffs = voice > 0.02 ? apart : 1;
      let x = voice * strong * cords + BREATH * noise * (breath + airy * voice) * puffs;
      x = nose.pass(swallow.pass(x));
      x = h4.pass(h3.pass(h2.pass(h1.pass(x))));
      for (const hollow of upper) x = hollow.pass(x);
      if (hiss > 0.001) {
        // Only what rushes: the difference takes the low tones out.
        const y = teeth.pass(noise);
        x += HISS * hiss * (y - before) * (voice > 0.1 ? 0.4 + 0.6 * apart : 1);
        before = y;
      }
      out[n] = x;
    }
  }
  return out;
}
