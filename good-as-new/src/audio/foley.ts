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
 * What goes on for a while (creak, wipe, tape, pour, hiss ...) is told every frame and stops by
 * itself an eighth of a second after nobody tells it any more. What stands in the shop and runs by
 * itself, such as the stove, the compressor and the tubes, is a matter for `room.ts`.
 */
import { AIR_OUTPUTS } from './dsp/air.ts';
import type { AirParams } from './dsp/air.ts';
import type { AirId } from './dsp/air-recipes.ts';
import { Rand } from './dsp/core.ts';
import { compose } from './dsp/hit-events.ts';
import type { HitArgs, HitEvent, Score, SurfaceId } from './dsp/hit-events.ts';
import type { MaterialId } from './dsp/hit-bodies.ts';
import { composeShop, tubeTries } from './dsp/hit-shop.ts';
import type { DripId, GroundId, ShopArgs, ShopEvent } from './dsp/hit-shop.ts';
import { SHUTTER_OUTPUTS } from './dsp/hit-shutter.ts';
import { HIT_OUTPUTS } from './dsp/hit.ts';
import type { Phrase } from './dsp/hit.ts';
import { LIQUID_OUTPUTS } from './dsp/liquid.ts';
import type { Drop, LiquidParams } from './dsp/liquid.ts';
import type { FlowId, VesselId } from './dsp/liquid-recipes.ts';
import type { RubId } from './dsp/rub-recipes.ts';
import { RUB_OUTPUTS } from './dsp/rub.ts';
import type { RubParams } from './dsp/rub.ts';
import type { AudioGraph, Spot, VoiceHandle, VoiceKind } from './graph.ts';

export { crackLead } from './dsp/hit-events.ts';
export type { SurfaceId } from './dsp/hit-events.ts';
export type { MaterialId } from './dsp/hit-bodies.ts';
export type { DripId, GroundId } from './dsp/hit-shop.ts';
export type { VesselId } from './dsp/liquid-recipes.ts';
export { STRIPPED, YIELD } from './dsp/rub-recipes.ts';

/** What a rag can be drawn over. */
export type WipeId = 'paint' | 'grease' | 'glass' | 'iron';

export type FoleyEvent = HitEvent | ShopEvent | `liquid.${FlowId | 'splash'}` | `air.${AirId}` | 'shutter.move' | 'hinge' | 'drawer.slide' | 'chair' | 'chalk.draw'
  | 'paper.tear' | 'bolt.creak' | 'bolt.spin' | 'wipe' | 'tape.pull' | 'gasket.scrape' | 'belt.walk' | 'cardboard' | 'hose.twist';

export interface FoleyOptions {
  /** Told about every event, with or without sound on this machine: for pictures of sounds, and for tests. */
  heard?: (event: FoleyEvent, numbers: readonly unknown[], at: Spot | undefined) => void;
  /** Milliseconds that never go back. For tools that play faster than the clock on the wall. */
  clock?: () => number;
}

/** Voices for blows and for rubbing. Several, because each can only be in one place at a time. */
const HITS = 4;
const RUBS = 3;
const LIQUIDS = 2;
const AIRS = 2;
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

/** Seconds a spoon needs once around. */
const ROUND = 0.29;

interface Seat<K extends VoiceKind> {
  readonly voice: VoiceHandle<K>;
  /** The voice's only output. */
  readonly output: string;
  used: number;
  spot: Spot | undefined;
}

/** A voice that does one kind of thing at a time and is told every frame. */
interface Steady<K extends VoiceKind, Kind> extends Seat<K> {
  kind: Kind | null;
}

export class Foley {
  readonly #graph: AudioGraph;
  readonly #heard: FoleyOptions['heard'];
  readonly #clock: () => number;
  readonly #chance = new Rand(0x6a09e667);
  readonly #hits: (Seat<'hit'> & { phrases: { phrase: Phrase; born: number }[] })[];
  readonly #rubs: Steady<'rub', RubId>[];
  readonly #liquids: (Steady<'liquid', FlowId> & { drops: { drop: Drop; born: number }[] })[];
  readonly #airs: Steady<'air', AirId>[];
  readonly #shutter: Seat<'shutter'>;
  #place: Spot | undefined;
  #id = 0;
  /** When the last hose let go, and how far round the spoon is. */
  #gushed = -Infinity;
  #stirred = -Infinity;
  #round = 0;

  constructor(graph: AudioGraph, { heard, clock = () => performance.now() }: FoleyOptions = {}) {
    this.#graph = graph;
    this.#heard = heard;
    this.#clock = clock;
    const seat = <K extends VoiceKind>(kind: K, output: string): Seat<K> => ({ voice: graph.voice(kind), output, used: -Infinity, spot: undefined });
    this.#hits = Array.from({ length: HITS }, () => ({ ...seat('hit', HIT_OUTPUTS[0]), phrases: [] }));
    this.#rubs = Array.from({ length: RUBS }, () => ({ ...seat('rub', RUB_OUTPUTS[0]), kind: null }));
    this.#liquids = Array.from({ length: LIQUIDS }, () => ({ ...seat('liquid', LIQUID_OUTPUTS[0]), kind: null, drops: [] }));
    this.#airs = Array.from({ length: AIRS }, () => ({ ...seat('air', AIR_OUTPUTS[0]), kind: null }));
    this.#shutter = seat('shutter', SHUTTER_OUTPUTS[0]);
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
    /** Out of the pot, every frame. `flow` 0.2 is how Şeref does it; its note climbs with `fill`, 0 to 1. */
    pour: (flow: number, fill: number, at?: Spot): void => this.#flow('pour', { flow, fill, into: 'glass', thick: 0 }, [flow, fill], at),
    /** The spoon goes round, every frame: the tea, and the glass wherever the spoon meets it. */
    stir: (speed: number, at?: Spot): void => {
      this.#flow('stir', { flow: speed, fill: 0.85, into: 'glass', thick: 0 }, [speed], at);
      const now = this.#clock();
      this.#round += (Math.min(100, now - this.#stirred) / 1000 / ROUND) * (0.4 + 0.6 * speed);
      this.#stirred = now;
      if (this.#round < 1) return;
      this.#round = 0;
      this.#hit('tea.spoon', at, 1);
    },
  };

  readonly liquid = {
    /** A drop, `size` millimetres across: 2 is a tear, 6 the fattest there is. */
    drip: (size: number, on: DripId | 'water' = 'concrete', at?: Spot): void => {
      if (on === 'water') this.#drop('drip', { size }, [size, on], at);
      else this.#shop('drip', at, size, on);
    },
    /** `much` 0.1 is a handful, 1 a bucketful. */
    splash: (much: number, at?: Spot): void => this.#drop('liquid.splash', { size: 5, much }, [much], at),
    /** A stream from above, every frame. `thick` 0 is water, 1 cold oil. The note of the vessel climbs with `fill`. */
    pour: (flow: number, fill: number, into: VesselId = 'engine', thick = 0, at?: Spot): void =>
      this.#flow('pour', { flow, fill, into, thick }, [flow, fill, into, thick], at),
    /** Something runs out and air climbs in, every frame: a sump, a radiator, a drain. */
    gurgle: (flow: number, into: VesselId = 'bucket', thick = 0, at?: Spot): void =>
      this.#flow('gurgle', { flow, fill: 0.2, into, thick }, [flow, into, thick], at),
    /** A hose lets go, every frame for as long as there is pressure. The bang at the beginning comes by itself. */
    gush: (force: number, at?: Spot): void => {
      const now = this.#clock();
      if (now - this.#gushed > 400) {
        this.#hit('part.pop', at, 0.12 + 0.25 * force, 'rubber');
        this.#drop('liquid.splash', { size: 5, much: Math.min(1, 0.25 + 0.6 * force) }, [force], at);
      }
      this.#gushed = now;
      this.#flow('gush', { flow: force, into: 'floor', thick: 0 }, [force], at);
    },
    /** Water on a flame, every frame: at 0.35 it sings, at 0.6 it is quiet, at 1 it rolls. */
    boil: (heat: number, at?: Spot): void => this.#flow('boil', { flow: heat, fill: 0.6, into: 'kettle', thick: 0 }, [heat], at),
    tap: (flow: number, fill = 0, into: VesselId = 'sink', at?: Spot): void => this.#flow('tap', { flow, fill, into, thick: 0 }, [flow, fill, into], at),
  };

  readonly air = {
    /** A leak, every frame: `bar` of pressure behind a hole of so many millimetres. */
    hiss: (bar: number, hole = 2, at?: Spot): void => this.#blow('hiss', bar / 6, hole, at),
    /** Out of a radiator cap or a split hose, every frame. 0.25 is a wisp, 1 a geyser. */
    steam: (force: number, at?: Spot): void => this.#blow('steam', force, 0, at),
    /** The air gun, every frame. `press` 0 to 1, `gap` in millimetres to what it is held against: closer than 40 it begins to scream. */
    gun: (press: number, gap = 80, at?: Spot): void => this.#blow('gun', press, gap, at),
    /** Yours or somebody's, every frame. `effort` 0 to 1. In is through the nose. */
    breath: (effort: number, out: boolean, at?: Spot): void => this.#blow('breath', effort, out ? 10 : 0, at),
  };

  /** The rolling shutter. */
  readonly shutter = {
    /** Every frame while it moves: 0 stands on the ground, 1 is rolled up. Chain, slats and springs follow from that. */
    move: (open: number, at?: Spot): void => {
      this.#heard?.('shutter.move', [open], at ?? this.#place);
      if (this.#graph.state !== 'running') return;
      this.#sit(this.#shutter, at ?? this.#place, this.#clock());
      this.#shutter.voice.set({ open });
    },
    /** The bar meets the ground. `speed` 1 is let go. */
    land: (speed = 0.5, at?: Spot): void => this.#shop('shutter.land', at, speed),
    /** All of it is on the drum. */
    stop: (speed = 0.5, at?: Spot): void => this.#shop('shutter.stop', at, speed),
  };

  readonly bonnet = {
    latch: (at?: Spot): void => this.#shop('bonnet.latch', at),
    /** Up or down on its hinges, every frame. */
    lift: (speed: number, at?: Spot): void => this.#rub('hinge', 'hinge', { speed, load: 0.75 }, [speed, 0.75], at),
    /** The stay finds its hole. */
    stay: (at?: Spot): void => this.#shop('bonnet.stay', at),
    /** `height` 0 is laid down and pressed, 1 is let go from the top. */
    drop: (height = 0.5, at?: Spot): void => this.#shop('bonnet.drop', at, height),
  };

  /** Doors of cars. `good` 1 is as it left the factory, 0 hangs in its hinges. */
  readonly carDoor = {
    open: (good = 0.7, at?: Spot): void => this.#shop('car.open', at, good),
    swing: (speed: number, good = 0.7, at?: Spot): void => this.#rub('hinge', 'hinge', { speed: speed * (1 - 0.8 * good), load: 0.4 }, [speed, good], at),
    shut: (force = 0.5, good = 0.7, at?: Spot): void => this.#shop('car.shut', at, force, good),
  };

  /** The steel door at the back. */
  readonly door = {
    open: (at?: Spot): void => this.#shop('door.open', at),
    swing: (speed: number, at?: Spot): void => this.#rub('hinge', 'hinge', { speed, load: 0.2 }, [speed, 0.2], at),
    shut: (force = 0.5, at?: Spot): void => this.#shop('door.shut', at, force),
  };

  /** A drawer of the bench. `full` 0 to 1. */
  readonly drawer = {
    slide: (speed: number, full = 0.5, at?: Spot): void => this.#rub('drawer.slide', 'drawer', { speed, load: full }, [speed, full], at),
    shut: (force = 0.5, full = 0.5, at?: Spot): void => this.#shop('drawer.shut', at, force, full),
  };

  readonly stove = {
    door: (force = 0.5, at?: Spot): void => this.#shop('stove.door', at, force),
    log: (at?: Spot): void => this.#shop('stove.log', at),
  };

  readonly light = {
    switch: (at?: Spot): void => this.#shop('switch', at),
    /** A tube tries until it stays. `old` 0 to 1. Gives the number of times it flickers first. */
    tube: (old = 0.4, at?: Spot): number => {
      this.#shop('tube.start', at, old);
      return tubeTries(old);
    },
  };

  readonly jack = {
    /** One stroke of the handle. `weight` 0 to 1: how much hangs on it. */
    pump: (weight = 0.5, at?: Spot): void => this.#shop('jack.pump', at, weight),
    /** The valve is open and the oil runs back, every frame. */
    down: (speed = 0.5, at?: Spot): void => this.#blow('hiss', 0.015 + 0.03 * speed, 1.2, at),
  };

  /** Somebody sits down, leans back, gets up; every frame. `weight` 0 to 1. */
  chair(speed: number, weight = 0.6, at?: Spot): void {
    this.#rub('chair', 'wood', { speed, load: weight }, [speed, weight], at);
  }

  readonly chalk = {
    draw: (speed: number, press = 0.5, at?: Spot): void => this.#rub('chalk.draw', 'chalk', { speed, load: press }, [speed, press], at),
    tap: (at?: Spot): void => this.#shop('chalk.tap', at),
  };

  /** From the roll. */
  readonly paper = {
    tear: (speed: number, at?: Spot): void => this.#rub('paper.tear', 'paper', { speed }, [speed], at),
    snap: (at?: Spot): void => this.#shop('paper.snap', at),
  };

  /** One foot, from the heel on. `weight` 0 creeps, 1 is in a hurry. */
  step(on: GroundId = 'concrete', weight = 0.5, at?: Spot): void {
    this.#shop('step', at, on, weight);
  }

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
    for (const { voice } of [...this.#hits, ...this.#rubs, ...this.#liquids, ...this.#airs, this.#shutter]) voice.stop();
  }

  #hit<E extends HitEvent>(event: E, at: Spot | undefined, ...args: HitArgs<E>): void {
    this.#strike(event, args, at, () => compose(event, this.#chance, ...args));
  }

  #shop<E extends ShopEvent>(event: E, at: Spot | undefined, ...args: ShopArgs<E>): void {
    this.#strike(event, args, at, () => composeShop(event, this.#chance, ...args));
  }

  #strike(event: FoleyEvent, numbers: readonly unknown[], at: Spot | undefined, score: () => Score): void {
    const spot = at ?? this.#place;
    this.#heard?.(event, numbers, spot);
    const now = this.#clock();
    // What nobody could hear must not all sound at once when the sound begins.
    if (this.#graph.state !== 'running') return;
    const seat = this.#hits.reduce((a, b) => (awkward(b, spot, now) < awkward(a, spot, now) ? b : a));
    this.#sit(seat, spot, now);
    seat.phrases = seat.phrases.filter(({ born }) => now - born < REPEAT);
    seat.phrases.push({ phrase: { id: ++this.#id, ...score() }, born: now });
    seat.voice.set({ phrases: seat.phrases.map(({ phrase }) => phrase) });
  }

  #rub(event: FoleyEvent, kind: RubId, params: Partial<RubParams>, numbers: readonly unknown[], at: Spot | undefined): void {
    const spot = at ?? this.#place;
    this.#heard?.(event, numbers, spot);
    if (this.#graph.state !== 'running') return;
    this.#steady(this.#rubs, kind, spot).voice.set({ kind, ...params });
  }

  #flow(kind: FlowId, params: Partial<LiquidParams>, numbers: readonly unknown[], at: Spot | undefined): void {
    const spot = at ?? this.#place;
    this.#heard?.(`liquid.${kind}`, numbers, spot);
    if (this.#graph.state === 'running') this.#steady(this.#liquids, kind, spot).voice.set({ kind, ...params });
  }

  #blow(kind: AirId, force: number, size: number, at: Spot | undefined): void {
    const spot = at ?? this.#place;
    this.#heard?.(`air.${kind}`, [force, size], spot);
    const params: Partial<AirParams> = { kind, force, size };
    if (this.#graph.state === 'running') this.#steady(this.#airs, kind, spot).voice.set(params);
  }

  #drop(event: FoleyEvent, drop: Omit<Drop, 'id'>, numbers: readonly unknown[], at: Spot | undefined): void {
    const spot = at ?? this.#place;
    this.#heard?.(event, numbers, spot);
    if (this.#graph.state !== 'running') return;
    const now = this.#clock();
    const seat = this.#liquids.reduce((a, b) => (awkward(b, spot, now) < awkward(a, spot, now) ? b : a));
    this.#sit(seat, spot, now);
    seat.drops = seat.drops.filter(({ born }) => now - born < REPEAT);
    seat.drops.push({ drop: { ...drop, id: ++this.#id }, born: now });
    seat.voice.set({ drops: seat.drops.map((one) => one.drop) });
  }

  /** The voice that does this already, or the one that has been idle longest. */
  #steady<S extends Steady<VoiceKind, unknown>>(seats: readonly S[], kind: S['kind'], spot: Spot | undefined): S {
    const seat = seats.find((one) => one.kind === kind) ?? seats.reduce((a, b) => (b.used < a.used ? b : a));
    seat.kind = kind;
    this.#sit(seat, spot, this.#clock());
    return seat;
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
function awkward(seat: Seat<'hit'> | Seat<'liquid'>, spot: Spot | undefined, now: number): number {
  const age = Math.min(10000, now - seat.used);
  const far = spot && seat.spot && apart(seat.spot, spot) > SAME;
  return (age < BUSY ? 4e4 : 0) + (far ? 2e4 : 0) - age;
}
