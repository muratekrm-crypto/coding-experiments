/**
 * The body of the cat: one pose or one clip, and over it everything that goes on all the time. It breathes, turns its ears and
 * then its head, blinks, moves its tail, gives way to a hand. What it wants is decided in mind.ts; this only knows how.
 * Places are in the space of the cat: x to its left, y up, z ahead, from the middle of what it sits on.
 */
import { random, range, type Rng } from '../../shared/rng';
import { createClips, type Clip } from './clips';
import type { CatPack, Channel, ClipName, Note, PoseName } from './pack';
import type { Row, Skeleton } from './stand';
import { about, add, apply, euler, minus, mul, turned, type M3, type V3 } from './turns';

/** What a neck can do, in degrees against the chest, and what is left for the eyes. */
export const NECK = { aside: 82, up: 42, down: 48 } as const;
export const EYES = { aside: 15, up: 11, down: 13 } as const;
/** An ear turns outwards and back, and further back when the cat means it. */
export const EARS = { aside: 62, back: 46 } as const;
/** Degrees the lids turn between shut and open. */
const LIDS = { upper: -59, lower: 31 } as const;

/** Where each clip begins and where it ends. A clip that goes over others has no place of its own. */
const WAY: Record<Exclude<ClipName, 'yawn' | 'smack'>, readonly [from: PoseName | null, to: PoseName]> = {
  jump_up: [null, 'sit'], jump_down: ['sit', 'sit'], settle: ['sit', 'loaf'], rest: ['sit', 'loaf'], rise: ['loaf', 'sit'], curl_up: ['loaf', 'curl'], uncurl: ['curl', 'loaf'],
  stretch: ['loaf', 'sit'], wash: ['sit', 'sit'], scratch: ['sit', 'sit'],
};
/** How much it can look about meanwhile. */
const FREE: Partial<Record<ClipName, number>> = { rest: 0.7, rise: 0.8 };

/** A hand on its back: how far along it from the brow to the tail, 0 to 1, how firmly, and how fast it goes. */
export interface Touch {
  along: number;
  firm: number;
}

export interface Body {
  readonly skeleton: Skeleton;
  /** All channels as they were worked out last. */
  readonly row: Row;
  /** The pose it stays in, or will be in when the clip is over. */
  readonly pose: PoseName;
  readonly clip: { readonly name: ClipName; readonly at: number; readonly seconds: number } | null;
  /** How far its lids are open, 0 to 1, and how it breathes, about 0. */
  readonly lids: number;
  readonly breath: number;
  /** The way its head looks, and the place between its eyes. */
  readonly gaze: { from: V3; way: V3 };
  /** At once. Only while nobody looks. */
  stay(pose: PoseName): void;
  /** False if it cannot from here, or is at something else. */
  play(name: ClipName): boolean;
  /** Looks there, null: ahead. `haste` 1 is what a gull is worth. */
  look(at: V3 | null, haste?: number): void;
  /** Turns an ear to a place, for so many seconds. */
  prick(ear: 'l' | 'r', at: V3, seconds: number): void;
  /** Shuts its eyes for so long; a slow blink is a word. */
  blink(slow?: boolean): void;
  /** How wide it opens them when it does not blink, and how far it lifts its head out of its sleep. */
  wake(open: number, peek?: number): void;
  /** One lash of the tail. 1 is a warning. */
  lash(force: number): void;
  touch(hand: Touch | null): void;
  /** A paw or an ear stirs in its sleep. */
  twitch(): void;
  /** Goes on by so many seconds. Returns what happened meanwhile. */
  step(dt: number): Note[];
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** The nearest way round from one angle to another. */
const nearest = (angle: number): number => angle - 360 * Math.round(angle / 360);
const DEGREES = 180 / Math.PI;

/** Goes to its goal fast and without passing it. */
class Spring {
  value = 0;
  speed = 0;
  to(goal: number, dt: number, rate: number): number {
    const gone = this.value - goal;
    const next = (this.speed + rate * gone) * dt;
    const fall = Math.exp(-rate * dt);
    this.value = goal + (gone + next) * fall;
    this.speed = (this.speed - rate * next) * fall;
    return this.value;
  }
  put(value: number): void {
    [this.value, this.speed] = [value, 0];
  }
}

/** `skeleton`: the one its skin hangs on. */
export function createBody(pack: CatPack, skeleton: Skeleton, rng: Rng): Body {
  const { layout, index, turns, places } = skeleton;
  const clips = createClips(pack, layout);
  const poses = Object.fromEntries(Object.entries(pack.meta.poses).map(([name, row]) => [name, Float64Array.from(row)])) as Record<PoseName, Row>;
  const row: Row = Float64Array.from(poses.sit);
  const at = (channel: Channel, k = 0): number => layout.at[channel] + k;
  const get = (channel: Channel, k = 0): number => row[at(channel, k)] as number;
  const more = (channel: Channel, k: number, value: number): void => void (row[at(channel, k)] = get(channel, k) + value);
  const head = index('head');
  const chest = index('chest');
  const eyes = (['l', 'r'] as const).map((s, i) => ({
    eye: index(`eye_${s}`), upper: index(`lid_${s}`), lower: index(`under_${s}`), frame: pack.meta.eye.frames[i] as unknown as M3,
  }));

  let pose: PoseName = 'sit';
  let clip: { clip: Clip; at: number } | null = null;
  let over: { clip: Clip; at: number } | null = null;
  let goal: V3 | null = null;
  let haste = 0.5;
  /** How much its looking about counts beside what the clip wants. */
  const free = new Spring();
  free.put(1);
  const [aside, nod, lean, eyeAside, eyeNod] = [new Spring(), new Spring(), new Spring(), new Spring(), new Spring()];
  const ears = { l: { aside: new Spring(), back: new Spring(), goal: null as V3 | null, left: 0 }, r: { aside: new Spring(), back: new Spring(), goal: null as V3 | null, left: 0 } };
  const [open, peek] = [new Spring(), new Spring()];
  open.put(1);
  let [openTo, peekTo] = [1, 0];
  /** Seconds since a blink began, and how long it takes. */
  let blinking: { at: number; slow: boolean } | null = null;
  let breath = random(rng) * 6;
  let breathed = 0;
  let lids = 1;
  /** What the tail does by itself: a lift of its tip that comes and goes, and when the next one is due. */
  let flick = { at: 9, seconds: 1, force: 0, side: 1 };
  let nextFlick = range(rng, 2, 6);
  let lashes = 0;
  const tailSway = new Spring();
  let stirs = { at: 9, what: 0 };
  let hand: Touch | null = null;
  const [felt, along] = [new Spring(), new Spring()];
  const gaze = { from: [0, 0.3, 0.1] as V3, way: [0, 0, 1] as V3 };

  /** From the clip or the pose to the row, and what one could hear of it. */
  function move(dt: number): Note[] {
    const notes: Note[] = [];
    row.set(poses[pose]);
    if (clip) {
      const before = clip.at;
      clip.at += dt;
      for (const [time, note] of clip.clip.notes) if (time > before && time <= clip.at) notes.push(note);
      if (clip.at >= clip.clip.seconds) clip = null;
      else clip.clip.write(row, clip.at);
    }
    // Out of its sleep it lifts its head and looks, and may lie down again.
    const up = peek.to(peekTo, dt, 5);
    if (!clip && pose === 'curl' && up > 0.004) {
      const rest = Float64Array.from(row);
      clips.uncurl.write(row, 0.58 * Math.min(1, up));
      // Only the head: the ring stays as it is.
      for (const channel of ['hips', 'hips_turn', 'spine_1', 'spine_2', 'chest', 'tail', 'shape'] as const) for (let k = 0; k < layout.width[channel]; k++) row[at(channel, k)] = rest[at(channel, k)] as number;
    }
    if (over) {
      const before = over.at;
      over.at += dt;
      for (const [time, note] of over.clip.notes) if (time > before && time <= over.at) notes.push(note);
      if (over.at >= over.clip.seconds) over = null;
      else over.clip.write(row, over.at);
    }
    return notes;
  }

  /** What a hand does to it: the head goes up against the palm, the back follows it, the hind part rises at the end. */
  function lie(dt: number): void {
    const firm = felt.to(hand ? hand.firm : 0, dt, hand ? 7 : 4);
    if (hand) along.to(hand.along, dt, 12);
    if (firm < 0.002) return;
    const s = along.value;
    const bump = (middle: number, wide: number): number => firm * Math.exp(-(((s - middle) / wide) ** 2));
    const [brow, shoulders, rump] = [bump(0.06, 0.2), bump(0.45, 0.24), bump(0.95, 0.26)];
    more('head', 0, -13 * brow + 5 * rump);
    more('head', 2, 7 * brow);
    more('head_shift', 1, 0.008 * brow);
    more('chest', 0, 3 * shoulders);
    more('hips', 1, 0.004 * shoulders + (pose === 'sit' ? 0.012 : 0.008) * rump);
    more('hips_turn', 0, 5 * rump);
    for (const s2 of ['ear_l', 'ear_r'] as const) {
      // A hand that goes over the head lays them down.
      more(s2, 0, -30 * brow);
      more(s2, 2, (s2 === 'ear_l' ? -24 : 24) * brow);
    }
    // The end of the tail comes up.
    lift(0.045 * rump + 0.012 * firm, 0);
  }

  /** Lifts the last points of the line the tail lies on, and moves them away from the body. */
  function lift(high: number, out: number): void {
    const first = at('tail');
    const [x, z] = [row[first + 18] as number, row[first + 20] as number];
    const far = Math.max(Math.hypot(x, z), 1e-3);
    for (let i = 3; i < 7; i++) {
      const share = ((i - 2) / 4) ** 2;
      row[first + i * 3] = (row[first + i * 3] as number) + (x / far) * out * share;
      row[first + i * 3 + 1] = (row[first + i * 3 + 1] as number) + high * share;
      row[first + i * 3 + 2] = (row[first + i * 3 + 2] as number) + (z / far) * out * share;
    }
  }

  function swing(dt: number): void {
    flick.at += dt;
    nextFlick -= dt;
    if (nextFlick <= 0) {
      const isSleeping = pose === 'curl' || open.value < 0.2;
      flick = { at: 0, seconds: range(rng, 0.55, 1.1), force: isSleeping ? 0.25 : range(rng, 0.3, 1), side: random(rng) < 0.6 ? 1 : -0.4 };
      // Sometimes two or three in a row, then nothing for a long time.
      nextFlick = random(rng) < 0.35 ? flick.seconds + range(rng, 0.1, 0.5) : range(rng, 3, isSleeping ? 30 : 14);
    }
    lashes = Math.max(0, lashes - dt * 0.55);
    const wave = lashes > 0.02 ? Math.sin(breath * 2.6 + 9 * lashes) * Math.min(1, lashes) : 0;
    const t = flick.at / flick.seconds;
    const tip = t < 1 ? Math.sin(Math.PI * smooth(t)) * flick.force : 0;
    const isUp = clip !== null && clip.clip.name !== 'wash' && clip.clip.name !== 'scratch';
    if (isUp) return;
    lift(0.034 * tip + 0.05 * Math.max(0, wave), tailSway.to(0.012 * tip * flick.side + 0.022 * wave, dt, 14));
  }

  function breathe(dt: number): void {
    const isAsleep = pose === 'curl';
    breath += dt * (hand ? 2.1 : isAsleep ? 1.55 : 1.9);
    // In faster than out, and a rest before the next one.
    const phase = (breath / (2 * Math.PI)) % 1;
    breathed = phase < 0.4 ? smooth(phase / 0.4) : phase < 0.86 ? 1 - smooth((phase - 0.4) / 0.46) : 0;
    const deep = isAsleep ? 0.036 : 0.026;
    more('blade_l', 1, 0.0014 * breathed);
    more('blade_r', 1, 0.0014 * breathed);
    more('head_shift', 1, 0.0012 * breathed);
    breathed *= deep;
  }

  /** Head first, then the eyes make up for the rest; both within what they can do. */
  function turnHead(dt: number): void {
    const wants = clip ? (FREE[clip.clip.name] ?? 0) : pose === 'curl' ? 0.85 * clamp(peek.value * 1.6 - 0.6, 0, 1) : over ? 0.4 : 1;
    const share = free.to(wants, dt, 6);
    skeleton.stand(row);
    const m = turns[chest] as M3;
    const facing = Math.atan2(m[2], m[8]) * DEGREES;
    let [yaw, pitch] = [0, get('head')];
    if (goal) {
      const way = minus(goal, add(places[head] as V3, [0, 0.045, 0]));
      yaw = nearest(Math.atan2(way[0], way[2]) * DEGREES - facing);
      pitch = -Math.atan2(way[1], Math.hypot(way[0], way[2])) * DEGREES;
    }
    const toYaw = clamp(yaw, -NECK.aside, NECK.aside);
    const toPitch = clamp(pitch, -NECK.up, NECK.down);
    const rate = lerp(5, 15, haste);
    // Small ways are for the eyes alone.
    const nearYaw = Math.abs(toYaw - aside.value) < 6 && goal ? aside.value : toYaw;
    aside.to(nearYaw, dt, rate);
    nod.to(toPitch, dt, rate);
    lean.to(clamp(-aside.value * 0.08, -7, 7), dt, 6);
    const own = [get('head'), nearest(get('head', 1) - facing), get('head', 2)] as const;
    row[at('head')] = lerp(own[0], nod.value, share);
    row[at('head', 1)] = facing + lerp(own[1], aside.value, share);
    row[at('head', 2)] = own[2] + lean.value * share;
    // The shoulders go along with it a little.
    more('chest', 1, 0.10 * aside.value * share);
    const left = [yaw - aside.value, pitch - nod.value] as const;
    eyeAside.to(clamp(left[0], -EYES.aside, EYES.aside) * share, dt, 26);
    eyeNod.to(clamp(left[1], -EYES.up, EYES.down) * share, dt, 26);
  }

  function turnEars(dt: number): void {
    const annoyed = Math.min(1, lashes);
    for (const s of ['l', 'r'] as const) {
      const ear = ears[s];
      ear.left -= dt;
      if (ear.left <= 0) ear.goal = null;
      const m = s === 'l' ? 1 : -1;
      let [to, back] = [0, 0];
      if (ear.goal) {
        const way = minus(ear.goal, places[head] as V3);
        const from = nearest(Math.atan2(way[0], way[2]) * DEGREES - get('head', 1)) * m;
        // Outwards it can turn far, inwards hardly at all; what is behind it is heard by an ear laid back.
        to = clamp(from, -12, EARS.aside);
        back = clamp((Math.abs(from) - 70) / 110, 0, 1) * 22;
      }
      ear.aside.to(to, dt, 18);
      ear.back.to(Math.min(EARS.back, back + 30 * annoyed), dt, 14);
      more(`ear_${s}`, 0, -ear.back.value);
      more(`ear_${s}`, 1, ear.aside.value * m);
      more(`ear_${s}`, 2, -0.35 * ear.back.value * m);
    }
    stirs.at += dt;
    if (stirs.at < 0.32) {
      const t = Math.sin((stirs.at / 0.32) * Math.PI * 3) * (1 - stirs.at / 0.32);
      if (stirs.what < 0.55) more('ear_r', 0, -24 * Math.abs(t));
      else if (stirs.what < 0.75) more('ear_l', 0, -20 * Math.abs(t));
      else more('fore_r_toes', 0, 16 * t);
    }
  }

  /** Lids and eyeballs are turned after the legs stand: nothing else hangs on them. */
  function look(dt: number): void {
    let wide = open.to(openTo, dt, 5) * clamp(get('lid'), 0, 1);
    if (blinking) {
      blinking.at += dt;
      const { slow, at: t } = blinking;
      const [shuts, stays, opens] = slow ? [0.55, 0.45, 0.7] : [0.07, 0.03, 0.12];
      const shut = t < shuts ? smooth(t / shuts) : t < shuts + stays ? 1 : 1 - smooth(Math.min(1, (t - shuts - stays) / opens));
      wide *= 1 - (slow ? 0.94 : 1) * shut;
      if (t > shuts + stays + opens) blinking = null;
    }
    wide = Math.max(0, wide * (1 - 0.96 * clamp(felt.value * 1.4, 0, 1)));
    lids = wide;
    const ball = mul(euler(0, eyeAside.value, 0), euler(eyeNod.value, 0, 0));
    for (const { eye, upper, lower, frame } of eyes) {
      const held = turns[head] as M3;
      turns[eye] = mul(held, ball);
      // The upper lid goes along with an eye that looks down.
      const more2 = clamp(eyeNod.value, -8, 12) * 0.6;
      const lid = (angle: number): M3 => mul(mul(held, frame), mul(about([1, 0, 0], angle / DEGREES), turned(frame)));
      turns[upper] = lid(LIDS.upper * wide + more2 * wide);
      turns[lower] = lid(LIDS.lower * wide + more2 * wide);
    }
    gaze.from = add(places[head] as V3, apply(turns[head] as M3, [0, 0.05, 0.08]));
    gaze.way = apply(mul(turns[head] as M3, ball), [0, 0, 1]);
  }

  return {
    skeleton, row, gaze,
    get pose() {
      return pose;
    },
    get clip() {
      return clip && { name: clip.clip.name, at: clip.at, seconds: clip.clip.seconds };
    },
    get lids() {
      return lids;
    },
    get breath() {
      return breathed;
    },
    stay(next) {
      [pose, clip, over] = [next, null, null];
      free.put(next === 'curl' ? 0 : 1);
    },
    play(name) {
      if (name === 'yawn' || name === 'smack') {
        if (over || clip) return false;
        over = { clip: clips[name], at: 0 };
        return true;
      }
      const [from, to] = WAY[name];
      if (clip || (from !== null && from !== pose)) return false;
      over = null;
      pose = to;
      clip = { clip: clips[name], at: 0 };
      return true;
    },
    look(next, how = 0.5) {
      [goal, haste] = [next, how];
    },
    prick(s, place, seconds) {
      ears[s].goal = place;
      ears[s].left = seconds;
    },
    blink(slow = false) {
      if (!blinking || (slow && !blinking.slow)) blinking = { at: 0, slow };
    },
    wake(wide, up = 0) {
      [openTo, peekTo] = [wide, up];
    },
    lash(force) {
      lashes = Math.max(lashes, force * 1.6);
    },
    touch(next) {
      if (next && !hand && felt.value < 0.02) along.put(next.along);
      hand = next;
    },
    twitch() {
      stirs = { at: 0, what: random(rng) };
    },
    step(dt) {
      const notes = move(dt);
      breathe(dt);
      swing(dt);
      lie(dt);
      turnHead(dt);
      turnEars(dt);
      skeleton.stand(row);
      look(dt);
      return notes;
    },
  };
}
