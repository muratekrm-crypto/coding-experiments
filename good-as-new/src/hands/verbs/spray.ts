/**
 * What is pointed and squeezed: soapy water, and cleaner from a can. Soap shows where air goes, and shuts the
 * way for it. Cleaner takes the dirt off, and burns where it is drawn in.
 */
import { Vector3 } from 'three';
import type { Stage } from '../../world/render/stage.ts';
import type { SlotId } from '../../sim/index.ts';
import { clamp } from '../ease.ts';
import type { Verbs } from './verbs.ts';
import type { Ask } from './feel/ask.ts';
import { Foam } from './feel/foam.ts';
import type { Hole } from './feel/foam.ts';
import type { Landing } from './feel/jet.ts';
import type { Kit } from './feel/kit.ts';
import { placeOn } from './feel/place.ts';
import { BOTTLES } from './feel/poses.ts';
import { Soaks } from './feel/soaks.ts';
import { VesselVerb } from './feel/vessel.ts';
import type { Vessel, VesselSpec } from './feel/vessel.ts';

/** Handfuls of foam a second. */
const FOAMS = 26;
/** Seconds of soap on a part until it is shut for good, and how long the rules let it stay so. */
const SHUTS = 0.25;
const SOAPED = 38;
/** Seconds between two places that are shut in one go. */
const ANEW = 0.5;
const NOTHING = { on: null, when: -Infinity } as const;
/** Metres from a gap at which foam lies over it, whatever it has landed on. */
const OVER_IT = 0.03;
/**
 * As loud as a joint may hiss without foam showing anything: the film closes a hair of a gap and lies still. The
 * best intake there is has one, up to 0.1. What anybody would call a leak begins at 0.37.
 */
const SEEPS = 0.2;
/** Seconds that what is drawn in burns after the last drop. */
const BURNS = 2;

export const SQUEEZED: Readonly<Record<'soapy_water' | 'cleaner', VesselSpec>> = {
  soapy_water: {
    name: 'soapy_water', hold: BOTTLES['soapy_water']!, tall: 0.215, wide: 0.034, sounds: 'plastic', squeezed: true,
    homes: { bay_front: [0.366, -1.13, 0], bay_left: [-0.73, -1.08, 0], bay_right: [0.735, -1.5, 0] },
    mouth: [0.0012, 0.2145, 0], out: [0, 1, 0], faces: [1, 0, 0],
    inside: [[0, 0.004], [0.034, 0.012], [0.03, 0.078], [0.033, 0.128], [0.022, 0.168], [0, 0.172]],
    lasts: 16, speed: 1.5, thick: 0, colour: 'cream', murk: 0.6,
  },
  cleaner: {
    name: 'cleaner', hold: BOTTLES['cleaner']!, tall: 0.187, wide: 0.0265, sounds: 'steel', squeezed: true,
    homes: { bay_front: [-0.366, -1.272, 0], bay_right: [0.64, -0.925, 0] },
    mouth: [0.0088, 0.1805, 0], out: [1, 0, 0], faces: [1, 0, 0],
    inside: [[0, 0.004], [0.0255, 0.004], [0.0255, 0.15], [0, 0.151]],
    lasts: 30, speed: 2.6, thick: 0, colour: 'cream', murk: 0.3,
  },
};

/** As the car calls the place where that cylinder blows out when the gasket has gone. */
const port = (cylinder: number): string => `port_${cylinder + 1}`;

export class Soaping extends VesselVerb {
  readonly id = 'spray soapy_water';
  readonly #ask: Ask;
  readonly foam: Foam;
  /** What was shut with it last, and when. */
  #shut: { readonly on: SlotId | null; readonly when: number } = NOTHING;
  /** How hard an exhaust blew when it was last heard, and where. */
  #blew = { much: 0, from: port(0) };
  /** Whether this go has been written down. */
  #asked = false;
  /** Seconds it has been running in this go. */
  #runs = 0;
  #clock = 0;
  #due = 0;

  constructor(verbs: Verbs, kit: Kit, vessel: Vessel, ask: Ask, stage: Stage) {
    super(verbs, kit, vessel);
    this.#ask = ask;
    this.foam = new Foam(stage);
  }

  protected lands({ at, much }: Landing, hit: ReadonlySet<SlotId>, dt: number): void {
    // A joint has two sides, and foam that lies on the one is over the gap as well.
    const on = new Set(hit);
    const { engine, exhaust } = this.#ask.run.spec;
    for (const slot of [exhaust.gasket, engine.vacuum, engine.intake]) if ((this.#hole(slot)?.at.distanceTo(at) ?? Infinity) < OVER_IT) on.add(slot);
    this.#due += FOAMS * much * dt;
    for (; this.#due > 0; this.#due--) this.foam.add(at, on);
    this.#runs += dt;
    if (on.size === 0 || this.#runs < SHUTS) return;
    // It runs over all of them, and changes something only where air goes through. The rules keep one place in mind.
    const goes = (slot: SlotId): number => {
      const hole = this.#hole(slot);
      return hole === null ? 0 : hole.draws + hole.blows;
    };
    const [slot] = [...on].sort((a, b) => goes(b) - goes(a));
    const { on: last, when } = this.#shut;
    const since = this.#clock - when;
    // Once in a go is enough, unless it gets to where more goes through.
    const other = slot !== last && (!this.#asked || (since >= ANEW && goes(slot!) > goes(last!)));
    if (last === null || since >= SOAPED || other) this.#shuts(slot!);
  }

  #shuts(slot: SlotId): void {
    this.#shut = { on: slot, when: this.#clock };
    this.#asked = true;
    this.#ask.did({ kind: 'soap', slot });
    this.work.note('soaped', slot);
  }

  /** Where air goes through that part, and which way. Foam finds it by itself, whoever looks. */
  readonly #hole = (slot: SlotId): Hole | null => {
    const { run, now } = this.#ask;
    const { view } = this.verbs;
    const at = new Vector3();
    const draws = this.#ask.turns ? this.#ask.draws(slot) : 0;
    const { manifold, gasket } = run.spec.exhaust;
    const { gap } = now.engine;
    const widest = Math.max(0, ...gap);
    const burnt = slot === manifold || slot === gasket;
    // The rules take a soaped joint for a tight one, and let it close bit by bit. No film holds an exhaust: it goes on
    // blowing bubbles as hard as it did before.
    const { on, when } = this.#shut;
    const soaped = (on === manifold || on === gasket) && this.#clock - when < SOAPED;
    if (burnt && widest > 0 && !soaped) this.#blew = { much: this.#ask.heat(slot).puffs * clamp(widest * 1.6, 0, 1), from: port(gap.indexOf(widest)) };
    const blowing = burnt && this.#ask.turns && (widest > 0 || soaped);
    const blows = blowing ? this.#blew.much : 0;
    if (!view.leaksAt(blowing ? this.#blew.from : slot, at)) view.at(slot, at);
    return draws < SEEPS && blows < SEEPS ? null : { at, draws, blows };
  };

  protected override begins(): void {
    this.#runs = 0;
    this.#asked = false;
  }

  /** `port:4` is the gasket where the last cylinder blows out if it has gone there. */
  point(name: string): Vector3 | null {
    const at = new Vector3();
    if (!name.startsWith('port:') || !this.verbs.view.leaksAt(port(Number(name.slice(5)) - 1), at)) return null;
    return placeOn(this.verbs, this.#ask.run.spec.exhaust.gasket, ({ at: seen }) => seen.distanceTo(at) < OVER_IT, at) ?? at;
  }

  protected override after(dt: number): void {
    this.#clock += dt;
    this.foam.step(dt, this.#hole);
    const { foley } = this.work;
    for (const at of this.foam.pops) foley.knock('plastic', 0.12, at.toArray());
    for (const at of this.foam.gulps) foley.liquid.drip(2, 'water', at.toArray());
  }

  override recall(): void {
    super.recall();
    this.foam.clear();
    this.#shut = NOTHING;
    this.#blew = { much: 0, from: port(0) };
    this.#due = this.#runs = 0;
  }

  override shows(dt: number): void {
    super.shows(dt);
    this.foam.show();
  }
}

export class Cleaning extends VesselVerb {
  readonly id = 'spray cleaner';
  readonly #ask: Ask;
  readonly #soaks: Soaks;
  #burns: { readonly on: ReadonlySet<SlotId>; left: number } | null = null;

  constructor(verbs: Verbs, kit: Kit, vessel: Vessel, ask: Ask) {
    super(verbs, kit, vessel);
    [this.#ask, this.#soaks] = [ask, new Soaks(ask)];
  }

  protected lands({ at, much }: Landing, on: ReadonlySet<SlotId>, dt: number): void {
    this.work.foley.scrape(0.12 * much, 0.05, at.toArray());
    for (const slot of on) this.#soaks.wipe(slot, much * dt);
    this.#burns = { on, left: BURNS };
  }

  protected override begins(): void {
    this.#soaks.begins();
  }

  protected override after(dt: number): void {
    this.#soaks.step(dt);
    if (this.#burns === null) return;
    this.#burns.left -= dt;
    this.#ask.drinks(this.#burns.left > 0 ? this.#burns.on : null);
    if (this.#burns.left <= 0) this.#burns = null;
  }

  override recall(): void {
    super.recall();
    this.#soaks.clear();
    this.#burns = null;
  }
}
