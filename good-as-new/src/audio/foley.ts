/**
 * Everything the hands can be heard doing, by name. Call it in the same frame as the movement:
 *
 *   const foley = new Foley(sound);
 *   foley.at(boltInTheWorld);                    // where the hands are busy now
 *   foley.bolt.creak(torque, 13);                // every frame while the spanner is pulled
 *   foley.bolt.crack(13, tight);
 *   foley.bolt.spin(13, 6);                      // says how long it takes
 *   foley.bolt.tray(13, bolts / 20, trayInTheWorld);
 *
 * Bolts are as big as their spanner, in millimetres. Parts are as big as their longest side, in
 * metres. The last argument is always a place in the world and may be left out.
 *
 * What goes on for a while (creak, wipe, tape, scrape ...) is told every frame and stops by itself
 * an eighth of a second after nobody tells it any more.
 */
import { Rand } from './dsp/core.ts';
import { compose } from './dsp/hit-events.ts';
import type { HitArgs, HitEvent, SurfaceId } from './dsp/hit-events.ts';
import type { MaterialId } from './dsp/hit-bodies.ts';
import { HIT_OUTPUTS } from './dsp/hit.ts';
import type { Phrase } from './dsp/hit.ts';
import type { RubId } from './dsp/rub-recipes.ts';
import { RUB_OUTPUTS } from './dsp/rub.ts';
import type { RubParams } from './dsp/rub.ts';
import type { AudioGraph, Spot, VoiceHandle, VoiceKind } from './graph.ts';

export { crackLead } from './dsp/hit-events.ts';
export type { SurfaceId } from './dsp/hit-events.ts';
export type { MaterialId } from './dsp/hit-bodies.ts';
export { STRIPPED, YIELD } from './dsp/rub-recipes.ts';

/** What a rag can be drawn over. */
export type WipeId = 'paint' | 'grease' | 'glass' | 'iron';

export type FoleyEvent = HitEvent | 'bolt.creak' | 'bolt.spin' | 'wipe' | 'tape.pull' | 'gasket.scrape' | 'belt.walk' | 'cardboard' | 'hose.twist';

export interface FoleyOptions {
  /** Told about every event, with or without sound on this machine: for pictures of sounds, and for tests. */
  heard?: (event: FoleyEvent, numbers: readonly unknown[], at: Spot | undefined) => void;
}

/** Voices for blows and for rubbing. Several, because each can only be in one place at a time. */
const HITS = 4;
const RUBS = 3;
/** Milliseconds. A voice is told something new at most this often, so the next blow goes to another. */
const BUSY = 16;
/** A phrase is sent along again for this long, in case the message with it was replaced by the next. */
const REPEAT = 100;
/** Metres. Closer than this, two places sound the same. */
const SAME = 0.25;
/** Milliseconds after which a blow has died away, so that its voice may jump somewhere else. */
const GONE = 900;

/** Seconds a bolt needs to spin out if nobody says otherwise. Big ones are lazier. */
export function spinSeconds(size: number, turns: number): number {
  return Math.min(1.4, 0.1 + turns * 0.05 * (size / 13) ** 0.4);
}

interface Seat<K extends VoiceKind> {
  readonly voice: VoiceHandle<K>;
  /** The voice's only output. */
  readonly output: string;
  used: number;
  spot: Spot | undefined;
}

export class Foley {
  readonly #graph: AudioGraph;
  readonly #heard: FoleyOptions['heard'];
  readonly #chance = new Rand(0x6a09e667);
  readonly #hits: (Seat<'hit'> & { phrases: { phrase: Phrase; born: number }[] })[];
  readonly #rubs: (Seat<'rub'> & { kind: RubId | null })[];
  #place: Spot | undefined;
  #id = 0;

  constructor(graph: AudioGraph, { heard }: FoleyOptions = {}) {
    this.#graph = graph;
    this.#heard = heard;
    this.#hits = Array.from({ length: HITS }, () => ({ voice: graph.voice('hit'), output: HIT_OUTPUTS[0], used: -Infinity, spot: undefined, phrases: [] }));
    this.#rubs = Array.from({ length: RUBS }, () => ({ voice: graph.voice('rub'), output: RUB_OUTPUTS[0], used: -Infinity, spot: undefined, kind: null }));
  }

  /** Where the hands are busy from now on. */
  at(spot: Spot): void {
    this.#place = spot;
  }

  readonly bolt = {
    /**
     * A thread under load, every frame. `torque` 1 is as tight as it should be; above it the creak
     * begins to shake, and at 1.4 the thread goes. It creaks while the torque changes. If the bolt
     * turns and the torque stays, say how fast in `turning`, 0 to 1. An ear needs a third of a
     * second between 1.1 and 1.4 to understand the warning, so let the torque climb slowly there.
     */
    creak: (torque: number, size = 13, turning = NaN, at?: Spot): void => {
      this.#rub('bolt.creak', 'thread', { load: torque, size, speed: turning }, [torque, size, turning], at);
    },
    /** It lets go. The crack itself comes `crackLead(tight)` seconds after its first tick. */
    crack: (size: number, tight: number, at?: Spot): void => this.#hit('bolt.crack', at, size, tight),
    /** Spins out, or in. Gives the seconds until it has. */
    spin: (size: number, turns: number, seconds = spinSeconds(size, turns), at?: Spot): number => {
      this.#rub('bolt.spin', 'spin', { size, spin: { id: ++this.#id, turns, seconds } }, [size, turns, seconds], at);
      return seconds;
    },
    /** Falls into the tray. `full` 0 to 1: how many lie there already. */
    tray: (size: number, full = 0, at?: Spot): void => this.#hit('bolt.tray', at, size, full),
    /** Its head meets its seat. */
    seat: (size: number, at?: Spot): void => this.#hit('bolt.seat', at, size),
    /** The thread is gone. */
    strip: (size: number, at?: Spot): void => this.#hit('bolt.strip', at, size),
  };

  readonly spanner = {
    fit: (size: number, at?: Spot): void => this.#hit('spanner.fit', at, size),
    slip: (size: number, at?: Spot): void => this.#hit('spanner.slip', at, size),
  };

  readonly ratchet = {
    /** One tooth. `speed` 0 to 1. */
    click: (speed = 0.4, at?: Spot): void => this.#hit('ratchet.click', at, speed),
  };

  readonly part = {
    /** One wiggle that doesn't free it yet. */
    stick: (size: number, material: MaterialId, at?: Spot): void => this.#hit('part.stick', at, size, material),
    pop: (size: number, material: MaterialId, at?: Spot): void => this.#hit('part.pop', at, size, material),
    set: (on: SurfaceId, size = 0.2, material: MaterialId = 'aluminium', at?: Spot): void => this.#hit('part.set', at, on, size, material),
  };

  /** The hand against something that is in the way. `force` 0 to 1. */
  knock(material: MaterialId, force = 0.5, at?: Spot): void {
    this.#hit('knock', at, material, force);
  }

  drop(material: MaterialId, size: number, on: SurfaceId, at?: Spot): void {
    this.#hit('drop', at, material, size, on);
  }

  /** A rag, every frame. `speed` 0 to 1, 1 is as fast as an arm goes. */
  wipe(speed: number, surface: WipeId = 'paint', at?: Spot): void {
    this.#rub('wipe', `rag-${surface}`, { speed }, [speed, surface], at);
  }

  readonly tape = {
    /** From the roll, every frame. */
    pull: (speed: number, at?: Spot): void => this.#rub('tape.pull', 'tape', { speed }, [speed], at),
    press: (at?: Spot): void => this.#hit('tape.press', at),
  };

  readonly wire = {
    /** Half a turn. `tight` 0 to 1. */
    twist: (tight = 0.5, at?: Spot): void => this.#hit('wire.twist', at, tight),
  };

  /** Taken, shaken out or put down. `much` 0 to 1. */
  cloth(much = 0.5, at?: Spot): void {
    this.#hit('cloth', at, much);
  }

  readonly tea = {
    set: (at?: Spot): void => this.#hit('tea.set', at),
    spoon: (rounds = 3, at?: Spot): void => this.#hit('tea.spoon', at, rounds),
  };

  /** A scraper on an old gasket, every frame. `press` 0 to 1. */
  scrape(speed: number, press = 0.6, at?: Spot): void {
    this.#rub('gasket.scrape', 'scrape', { speed, load: press }, [speed, press], at);
  }

  /** A belt walked over the rim of a pulley, every frame. `pull` 0 to 1. */
  belt(speed: number, pull = 0.5, at?: Spot): void {
    this.#rub('belt.walk', 'belt', { speed, load: pull }, [speed, pull], at);
  }

  /** Opening, pushing or cutting a box, every frame. */
  cardboard(speed: number, at?: Spot): void {
    this.#rub('cardboard', 'cardboard', { speed }, [speed], at);
  }

  /** A hose twisted on its pipe, every frame. `wound` 0 to 1: how far it is already. */
  hose(speed: number, wound = 0.5, at?: Spot): void {
    this.#rub('hose.twist', 'hose', { speed, load: wound }, [speed, wound], at);
  }

  /** Ends all of it for good. */
  stop(): void {
    for (const { voice } of [...this.#hits, ...this.#rubs]) voice.stop();
  }

  #hit<E extends HitEvent>(event: E, at: Spot | undefined, ...args: HitArgs<E>): void {
    const spot = at ?? this.#place;
    this.#heard?.(event, args, spot);
    const now = performance.now();
    // What nobody could hear must not all sound at once when the sound begins.
    if (this.#graph.state !== 'running') return;
    const seat = this.#hits.reduce((a, b) => (awkward(b, spot, now) < awkward(a, spot, now) ? b : a));
    this.#sit(seat, spot, now);
    seat.phrases = seat.phrases.filter(({ born }) => now - born < REPEAT);
    seat.phrases.push({ phrase: { id: ++this.#id, ...compose(event, this.#chance, ...args) }, born: now });
    seat.voice.set({ phrases: seat.phrases.map(({ phrase }) => phrase) });
  }

  #rub(event: FoleyEvent, kind: RubId, params: Partial<RubParams>, numbers: readonly unknown[], at: Spot | undefined): void {
    const spot = at ?? this.#place;
    this.#heard?.(event, numbers, spot);
    if (this.#graph.state !== 'running') return;
    const seat = this.#rubs.find((one) => one.kind === kind) ?? this.#rubs.reduce((a, b) => (b.used < a.used ? b : a));
    seat.kind = kind;
    this.#sit(seat, spot, performance.now());
    seat.voice.set({ kind, ...params });
  }

  #sit<K extends VoiceKind>(seat: Seat<K>, spot: Spot | undefined, now: number): void {
    const silent = now - seat.used > GONE;
    seat.used = now;
    if (!spot || (seat.spot && apart(seat.spot, spot) < 0.01)) return;
    seat.spot = spot;
    seat.voice.move(seat.output, spot, silent ? 0 : undefined);
  }
}

function apart([a, b, c]: Spot, [x, y, z]: Spot): number {
  return Math.hypot(a - x, b - y, c - z);
}

/** How badly a voice fits: one that can't answer at once is worst, one that has to move comes next. */
function awkward(seat: Seat<'hit'>, spot: Spot | undefined, now: number): number {
  const age = Math.min(10000, now - seat.used);
  const far = spot && seat.spot && apart(seat.spot, spot) > SAME;
  return (age < BUSY ? 4e4 : 0) + (far ? 2e4 : 0) - age;
}
