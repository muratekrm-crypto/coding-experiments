// What the tests of the whole desk need inside a browser. Bundled by graph.test.ts.
import { EVENTS, EVENT_NAMES, type EventName } from '../../src/audio/effects/events.ts';
import { Sounds } from '../../src/audio/effects/sounds.ts';
import { Engine } from '../../src/audio/engine/engine.ts';
import { momentary, peak } from '../../src/audio/engine/loudness.ts';
import { dB, measure, RATE, ridge } from './measure.ts';

type Tracks = [left: Float32Array, right: Float32Array];

/** Plays `act` into a silent file of so many seconds. What it returns comes back beside the sound. */
async function hear<T>(seconds: number, act: (s: Sounds, context: OfflineAudioContext) => T, seed = 1): Promise<{ tracks: Tracks; said: T }> {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const said = act(new Sounds({ context, seed }), context);
  const buffer = await context.startRendering();
  return { tracks: [buffer.getChannelData(0), buffer.getChannelData(1)], said };
}

const cut = (tracks: Tracks, from: number, to: number) => tracks.map((x) => x.subarray(Math.round(from * RATE), Math.round(to * RATE))) as Tracks;
const top = (tracks: Tracks) => dB(peak(...tracks));
/** The sharpest corner of a stretch, dB: where a click would be. */
const corner = (tracks: Tracks, from: number, to: number) => {
  let c = 0;
  for (const x of cut(tracks, from, to)) for (let i = 1; i < x.length - 1; i++) c = Math.max(c, Math.abs(x[i + 1] - 2 * x[i] + x[i - 1]));
  return dB(c);
};
const finite = (tracks: Tracks) => tracks.every((x) => x.every(Number.isFinite));
const loud = (tracks: Tracks) => momentary(...tracks).reduce((a, b) => Math.max(a, b), -120);

const bench = {
  /** Every event of the list one after the other through one desk. The hills are given time to fall silent in between. */
  async everything() {
    const gap = 1.6;
    let end = 0.1;
    const plan = EVENT_NAMES.map((name) => {
      const at = end;
      end += EVENTS[name].seconds * 1.7 + gap;
      return { name, at };
    });
    const { tracks, said } = await hear(end, (s) => plan.map(({ name, at }) => s.play(name, { at } as never).until));
    return plan.map(({ name, at }, i) => {
      const until = said[i];
      const own = cut(tracks, at - 0.1, until + 0.3);
      const r = measure(...own, 0.1, 0.1 + until - at);
      return { name, bus: EVENTS[name].bus, until: until - at, ...r, finite: finite(own), before: top(cut(tracks, at - 0.05, at - 0.001)) };
    });
  },

  /** Someone hammers at everything at once for two seconds. */
  async storm() {
    const { tracks, said } = await hear(5, (s) => {
      s.room({ air: 1, river: 1, lake: 1, wood: 1, wind: 1, night: 1, mill: 1 }, 0.1, 0);
      let most = 0;
      for (let i = 0; i < 400; i++) s.play(EVENT_NAMES[(i * 7) % EVENT_NAMES.length] as 'boot', { at: 0.1 + i * 0.005, x: (i % 11) / 10, depth: (i % 7) / 6 });
      for (let t = 0; t < 5; t += 0.002) most = Math.max(most, s.sounding(t));
      return most;
    });
    return { most: said, peak: top(tracks), finite: finite(tracks) };
  },

  /** Ten undos in a second and a quarter: the note of each, and how the loudness goes. */
  async undos() {
    const { tracks } = await hear(2.6, (s) => {
      for (let i = 0; i < 10; i++) s.play('undo', { at: 0.1 + i * 0.125 });
    });
    const notes = Array.from({ length: 10 }, (_, i) => {
      const from = 0.1 + i * 0.125;
      return ridge(cut(tracks, from + 0.01, from + 0.125)[0], { low: 250, high: 1400, n: 4096, hop: 4096, floor: -200 })[0].hertz;
    });
    return { notes, peak: top(tracks), loudness: loud(tracks) };
  },

  /** The same sound left alone and cut short in different ways: how sharp the sharpest corner is at the cut and without it. */
  async cuts() {
    const whole = async (act: (s: Sounds, p: { stop(at?: number, fade?: number): void }) => void) => {
      const { tracks } = await hear(2.2, (s) => {
        s.room({ river: 1 }, 0.05, 0);
        act(s, s.play('bull', { does: 'lows', at: 0.1 }));
      });
      return { corner: corner(tracks, 0.9, 1.3), after: top(cut(tracks, 1.9, 2.1)) };
    };
    return {
      alone: await whole(() => {}),
      stop: await whole((_, p) => p.stop(1)),
      hush: await whole((s) => s.hush('land', 1)),
      slider: await whole((s) => s.engine.volume('all', 0, 0.12, 1)),
      duck: await whole((s) => s.engine.duck('land', 1, 12, 0.3, 0.3)),
    };
  },

  /** A soft tone goes through the desk untouched, and on time; an absurdly loud one is held. */
  async desk() {
    const through = async (level: number) => {
      const context = new OfflineAudioContext(2, RATE, RATE);
      const engine = new Engine({ context });
      const tone = context.createOscillator();
      tone.frequency.value = 441;
      const gain = context.createGain();
      gain.gain.value = 10 ** (level / 20);
      tone.connect(gain).connect(engine.bus('music')!.input);
      tone.start(engine.start(0.1));
      const b = await context.startRendering();
      const x = b.getChannelData(0);
      const late = x.findIndex((v) => Math.abs(v) > 10 ** (level / 20) * 0.02) / RATE - 0.1;
      return { change: dB(peak(x.subarray(RATE / 2))) - level, highest: dB(peak(x)), late: late * 1000 };
    };
    return { soft: await through(-20), loud: await through(20) };
  },

  /** Taken away before it began. */
  async takenBack() {
    const { tracks } = await hear(1.5, (s) => {
      s.play('postmark', { at: 1 });
      s.hush('post', 0.5);
    });
    return top(tracks);
  },
};

export type Bench = typeof bench;
export type { EventName };
Object.assign(window, { Sounds, Engine, bench });
