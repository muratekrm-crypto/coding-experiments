/**
 * What the cat wants. Mostly nothing: long pauses with nothing in them but its breath. Between them it washes, yawns, turns
 * round once and lies down, never the same thing twice within a minute, and it looks at whatever moves. Nothing here belongs
 * to the simulation: no rule asks what it does, and no saved shop knows. The same seed and the same pictures give the same cat.
 * All places are in its own space; see body.ts.
 */
import { chance, range, weighted, type Rng } from '../../shared/rng';
import type { Body, Touch } from './body';
import type { ClipName, PoseName } from './pack';
import { dot, length, minus, unit, type V3 } from './turns';

/** Something one could look at. `worth`: 0 nothing, 0.5 somebody who walks by, 1 a hand. */
export interface Sight {
  id: string;
  at: V3;
  worth: number;
}

export interface Around {
  /** The eyes of the player and where they look; null when they are nowhere near. */
  player: { eye: V3; way: V3; holds: V3 | null } | null;
  sights: readonly Sight[];
  /** 0 by day, 1 once the lamps burn. */
  dark: number;
  /** Whoever wants less motion gets a cat that sits. */
  isCalm: boolean;
  /** There is room to turn round and to lie down. */
  isWide: boolean;
}

export type Cry = 'mrrp' | 'meow';

export interface Mind {
  /** 0 to 1: how loud it purrs. */
  readonly purr: number;
  /** It has had enough of being stroked. */
  readonly isFull: boolean;
  /** What it does or looks at, for tests and for the diary. */
  readonly focus: string | null;
  step(dt: number, around: Around): Cry[];
  /** Something is heard there. `loud` 1: the bell over the door from two metres. */
  hear(at: V3, loud: number): void;
  /** Somebody taps on the glass before it. */
  tap(at: V3): void;
  /** A hand lies on it, null: no more. `at`: where the hand is. */
  stroke(touch: Touch | null, at?: V3): void;
  /** It has just come here. */
  arrive(): void;
}

/** Seconds within which it does not repeat itself. */
export const AGAIN = 62;
/** Seconds one has to look at it until it says something with its eyes, and until it says it again. */
const STARE = { after: 3, again: [24, 40] } as const;
/** Metres. */
const NEAR = { player: 3, stare: 4.5, greet: 1.5 } as const;
/** Seconds of stroking until it has had enough, and how long that lasts. */
const ENOUGH = { after: [9, 17], lasts: [22, 40] } as const;

/** What it may do in each pose: how gladly by day and after dark, and how many seconds it wants to have been in the pose before. */
const ACTS: Partial<Record<PoseName, readonly { name: ClipName; day: number; night: number; after: number }[]>> = {
  sit: [
    { name: 'wash', day: 3, night: 0, after: 10 }, { name: 'scratch', day: 1, night: 0, after: 12 }, { name: 'yawn', day: 1, night: 0, after: 8 },
    { name: 'smack', day: 0.8, night: 0, after: 5 }, { name: 'settle', day: 1.6, night: 0.6, after: 30 }, { name: 'rest', day: 1.4, night: 2, after: 25 },
  ],
  loaf: [
    { name: 'yawn', day: 1.2, night: 0, after: 12 }, { name: 'smack', day: 0.6, night: 0, after: 8 }, { name: 'rise', day: 1.1, night: 0.6, after: 45 },
    { name: 'curl_up', day: 1.4, night: 2, after: 40 }, { name: 'stretch', day: 0.6, night: 0, after: 60 },
  ],
  curl: [{ name: 'uncurl', day: 1, night: 0.4, after: 80 }],
};

/** For these it needs room. */
const LIES: ReadonlySet<ClipName> = new Set(['settle', 'rest', 'curl_up']);

export function createMind(body: Body, rng: Rng): Mind {
  let now = 0;
  let next = range(rng, 6, 20);
  let since = 0;
  const done = new Map<ClipName, number>();
  let focus: { id: string; worth: number; until: number; since: number } | null = null;
  /** What it has seen enough of, until when. */
  const stale = new Map<string, number>();
  let glance: V3 | null = null;
  /** Head turns that are already decided, but the ear is quicker. */
  let later: { at: number; run: () => void }[] = [];
  let nextBlink = range(rng, 3, 9);
  let nextTwitch = range(rng, 8, 30);
  let [stared, stareAgain] = [0, 0];
  /** How awake it is, 0 to 1. */
  let awake = 1;
  let peekUntil = 0;
  let hand: { touch: Touch; at: V3 } | null = null;
  let [stroked, limit, fullUntil, nextLash] = [0, range(rng, ...ENOUGH.after), 0, 0];
  let purr = 0;
  let purrUntil = 0;
  let greetAgain = 0;
  /** Once a week it says a whole word. */
  let isMeowDue = chance(rng, 1 / 7);
  /** What it says in the next picture. */
  let cries: Cry[] = [];
  let sounds = 0;
  /** It has looked, and it was not worth it. */
  let unimpressed = 0;
  let glanceUntil = 0;
  /** Places where something was heard. */
  const spots = new Map<string, V3>();

  const isAsleep = () => body.pose === 'curl' && now > peekUntil;
  const isFull = () => now < fullUntil;

  function turnTo(id: string, worth: number, seconds: number): void {
    focus = { id, worth, until: now + seconds, since: now };
  }

  /** The ear first, then the head. */
  function attend(id: string, at: V3, worth: number, seconds: number, wait = range(rng, 0.14, 0.34)): void {
    body.prick(at[0] > 0 ? 'l' : 'r', at, seconds * 0.8);
    if (chance(rng, 0.5)) later.push({ at: now + wait * 0.6, run: () => body.prick(at[0] > 0 ? 'r' : 'l', at, seconds * 0.5) });
    later.push({ at: now + wait, run: () => turnTo(id, worth, seconds) });
  }

  function lookAbout({ sights, player }: Around): void {
    const list = [...sights];
    if (player) {
      const far = length(player.eye);
      if (far < NEAR.player) list.push({ id: 'player', at: player.holds ?? player.eye, worth: player.holds ? 0.85 : 0.6 });
    }
    const places = new Map(list.map((sight) => [sight.id, sight.at]));
    if (hand) places.set('hand', hand.at);
    if (focus && (now > focus.until || (!places.has(focus.id) && !focus.id.startsWith('place')))) {
      stale.set(focus.id, now + range(rng, 6, 22));
      focus = null;
      glance = null;
    }
    let best: Sight | null = null;
    for (const sight of list) {
      const worth = (stale.get(sight.id) ?? 0) > now ? sight.worth * 0.2 : sight.worth;
      if (worth > 0.25 && worth > (best?.worth ?? 0)) best = { ...sight, worth };
    }
    if (best && best.id !== focus?.id && later.length === 0 && (!focus || best.worth > focus.worth + 0.22)) attend(best.id, best.at, best.worth, range(rng, 2, 4 + 4 * best.worth));
    const at = focus && (places.get(focus.id) ?? spots.get(focus.id));
    if (focus && at) body.look(at, focus.worth);
    else {
      if (!glance || now > glanceUntil) {
        // Somewhere along the street, seldom up, and often just ahead.
        const [aside, high] = [range(rng, -1.1, 1.1), range(rng, -0.35, 0.22)];
        glance = chance(rng, 0.3) ? [0, 0.28, 3] : [3 * Math.sin(aside), 0.28 + 3 * high, 3 * Math.cos(aside)];
        glanceUntil = now + range(rng, 3.5, 13);
      }
      body.look(glance, 0.25);
    }
  }

  /** Whoever looks at it for a while, and does nothing else, is told something. */
  function answer(dt: number, player: Around['player']): void {
    const to = player ? minus(body.gaze.from, player.eye) : null;
    const isMeant = player !== null && to !== null && length(to) < NEAR.stare && dot(unit(to), player.way) > 1 - 0.022 * (1 + 0.25 / Math.max(length(to), 0.3));
    stared = isMeant ? stared + dt : Math.max(0, stared - 2 * dt);
    if (!isMeant || stared < STARE.after || now < stareAgain || isAsleep() || body.clip || hand) return;
    stareAgain = now + range(rng, ...STARE.again);
    stared = 0;
    turnTo('player', 0.95, 4.2);
    later.push({ at: now + range(rng, 0.55, 0.95), run: () => body.blink(true) });
  }

  function act({ dark, isCalm, isWide }: Around): void {
    if (body.clip) {
      next = Math.max(next, 1.5);
      return;
    }
    if (next > 0 || isCalm || hand || (focus?.worth ?? 0) > 0.5 || now < peekUntil) return;
    const isNight = dark > 0.5;
    const may = (ACTS[body.pose] ?? [])
      .filter(({ name, day, night, after }) => (isWide || !LIES.has(name)) && (isNight ? night : day) > 0 && since > after && now - (done.get(name) ?? -AGAIN) >= AGAIN);
    next = range(rng, 9, 36);
    if (may.length === 0) return;
    const { name } = weighted(rng, may, ({ day, night }) => (isNight ? night : day));
    if (!body.play(name)) return;
    done.set(name, now);
    if (name !== 'yawn' && name !== 'smack' && name !== 'wash' && name !== 'scratch') since = 0;
    if (name === 'curl_up') focus = null;
  }

  function feel(dt: number): void {
    if (hand) {
      stroked += dt;
      if (!isFull() && stroked > limit) {
        fullUntil = now + range(rng, ...ENOUGH.lasts);
        limit = range(rng, ...ENOUGH.after);
        nextLash = 0;
      }
      if (isFull()) {
        if (now >= nextLash) {
          body.lash(range(rng, 0.7, 1.1));
          nextLash = now + range(rng, 0.7, 1.7);
          if (chance(rng, 0.4)) turnTo('hand', 1, 1.2);
        }
      } else {
        purrUntil = now + range(rng, 2, 4.5);
      }
    } else stroked = Math.max(0, stroked - dt * 0.3);
    if (isFull()) purrUntil = 0;
    purr = Math.min(1, Math.max(0, purr + (now < purrUntil ? dt / 1.6 : -dt / 0.7)));
  }

  function close(dt: number): void {
    const wide = (focus?.worth ?? 0) > 0.3 ? 1 : body.pose === 'loaf' ? 0.5 : 0.82;
    awake += (wide - awake) * Math.min(1, dt * ((focus?.worth ?? 0) > 0.3 ? 6 : 0.12));
    const isUp = now < peekUntil;
    body.wake(body.pose === 'curl' && !body.clip ? (isUp ? 0.62 : 0) : unimpressed > now ? Math.min(awake, 0.62) : awake, isUp ? 1 : 0);
    nextBlink -= dt;
    if (nextBlink <= 0) {
      if (!isAsleep()) body.blink();
      nextBlink = chance(rng, 0.2) ? 0.35 : range(rng, 4, 15);
    }
    nextTwitch -= dt;
    if (nextTwitch <= 0) {
      if (isAsleep() || body.pose === 'loaf') body.twitch();
      nextTwitch = chance(rng, 0.4) ? range(rng, 0.4, 1.2) : range(rng, 9, 45);
    }
  }

  return {
    get purr() {
      return purr;
    },
    get isFull() {
      return isFull();
    },
    get focus() {
      return body.clip?.name ?? focus?.id ?? (isAsleep() ? 'asleep' : null);
    },
    step(dt, around) {
      now += dt;
      since += dt;
      next -= dt;
      const due = later.filter(({ at }) => at <= now);
      later = later.filter(({ at }) => at > now);
      for (const { run } of due) run();
      feel(dt);
      answer(dt, around.player);
      if (!isAsleep()) lookAbout(around);
      act(around);
      close(dt);
      const { player } = around;
      if (player && !isAsleep() && !body.clip && length(player.eye) < NEAR.greet && now > greetAgain && focus?.id === 'player' && now - focus.since > 0.4) {
        greetAgain = now + range(rng, 70, 160);
        cries.push(isMeowDue ? 'meow' : 'mrrp');
        isMeowDue = false;
      }
      const said = cries;
      cries = [];
      return said;
    },
    hear(at, loud) {
      const near = loud * Math.min(1, 2 / Math.max(length(at), 0.5));
      if (near < 0.06) return;
      const seconds = range(rng, 0.8, 2.2);
      const side = at[0] > 0 ? 'l' : 'r';
      later.push({ at: now + range(rng, 0.06, 0.2), run: () => body.prick(side, at, seconds) });
      if (near < 0.3 || body.clip || hand) return;
      if (body.pose === 'curl') {
        if (near > 0.55 && chance(rng, 0.5)) later.push({ at: now + 0.6, run: () => (peekUntil = now + range(rng, 2.5, 5)) });
        return;
      }
      if ((focus?.worth ?? 0) > 0.8 || !chance(rng, 0.35 + near)) return;
      const id = `place ${++sounds}`;
      spots.clear();
      spots.set(id, at);
      later.push({ at: now + range(rng, 0.35, 0.7), run: () => turnTo(id, 0.6 + 0.3 * near, range(rng, 1.4, 3.2)) });
    },
    tap(at) {
      later = [];
      const side = at[0] > 0 ? 'l' : 'r';
      later.push({ at: now + 0.12, run: () => body.prick(side, at, 3.4) });
      if (body.clip) return;
      const id = `place ${++sounds}`;
      spots.clear();
      spots.set(id, at);
      const waits = range(rng, 0.75, 1.1);
      unimpressed = now + waits + 3.4;
      if (body.pose === 'curl') later.push({ at: now + waits, run: () => (peekUntil = now + 3) });
      later.push({ at: now + waits, run: () => turnTo(id, 0.9, 2.5) }, { at: now + waits + 2.6, run: () => body.lash(0.25) });
      next = Math.max(next, 6);
    },
    stroke(touch, at = [0, 0.3, 0]) {
      if (touch && !hand) {
        next = Math.max(next, 5);
        if (now > greetAgain && !isFull() && body.pose !== 'curl') {
          greetAgain = now + range(rng, 70, 160);
          cries.push('mrrp');
        }
      }
      hand = touch ? { touch, at } : null;
      body.touch(touch && isFull() ? { along: touch.along, firm: touch.firm * 0.25 } : touch);
    },
    arrive() {
      focus = null;
      glance = null;
      later = [];
      since = 0;
      next = range(rng, 8, 22);
      isMeowDue = chance(rng, 1 / 7);
    },
  };
}
