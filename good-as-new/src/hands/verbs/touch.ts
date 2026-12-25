/**
 * What a bare hand does with a thing that is where it belongs: it feels it. A belt, a wheel, a hose, a pipe, a
 * clamp and a sheet of tin each have their own way of being asked, and everything else gets a flat hand.
 *
 * It is the same hand, with the same patience, whatever the car has. What it finds is in how it moves.
 */
import { Ray, Vector3 } from 'three';
import type { PullReport } from '../../input/gestures/types.ts';
import type { SlotId } from '../../sim/index.ts';
import { FLAT, PINCH, TIPS } from '../holds.ts';
import type { Goal, Hint } from '../job.ts';
import { AHEAD } from '../stand.ts';
import { sideFor } from './feel/arm.ts';
import type { Ask } from './feel/ask.ts';
import { OnClamp } from './feel/clamp.ts';
import { Fingertip } from './feel/finger.ts';
import type { Head } from './feel/head.ts';
import type { Held } from './feel/held.ts';
import { OnHose, over } from './feel/hose.ts';
import type { Kit } from './feel/kit.ts';
import type { Lines } from './feel/lines.ts';
import { placeOn } from './feel/place.ts';
import type { OnTop } from './feel/on-top.ts';
import { OnSurface } from './feel/palm.ts';
import { PIPE } from './feel/poses.ts';
import { OnStrap, Strap } from './feel/strap.ts';
import { OnWheel, Wheels } from './feel/wheel.ts';
import { Hurt } from './hurt.ts';
import type { Doing, Under, Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

/** How a kind of part wants to be asked. What isn't here is nobody's business but a knuckle's. */
type How = 'belt' | 'wheel' | 'hose' | 'pipe' | 'clamp' | 'tin' | 'palm';
const HOW: Readonly<Record<string, How>> = {
  belt: 'belt', fan: 'wheel', water_pump: 'wheel', alternator: 'wheel', hose: 'hose', vac_pipe: 'pipe', fuel_hose: 'pipe', clamp: 'clamp', shield: 'tin',
  ...Object.fromEntries(['starter', 'coil', 'dist_cap', 'cover', 'head', 'block', 'radiator', 'manifold', 'gasket', 'pipe', 'housing', 'battery', 'air_box', 'carburettor',
    'fuel_pump', 'intake', 'sump', 'bottle', 'fuses', 'brake_master', 'oil_filter', 'horn', 'mount'].map((kind) => [kind, 'palm' as const])),
};
/** Which bearing something sits on. */
const BEARING: Readonly<Record<string, SlotId>> = { fan: 'water_pump', water_pump: 'water_pump', alternator: 'alternator' };
/** Metres behind the face of a wheel, and past its rim, where it is still the wheel that is meant. */
const [DEEP, WIDE] = [0.022, 0.012];
/** Radius of the wheel on each nose, in metres. A fan is as wide as it is. */
const RIM: Readonly<Record<SlotId, number>> = { alternator: 0.036, water_pump: 0.058, fan: 0.17 };
/** Metres the pointer may stray before a waiting hand thinks about it anew. */
const STRAYS = 0.016;

type Waits = Held & { waits?(into: Goal): void };

export class Touching implements Verb {
  readonly id = 'touch';
  readonly feels = true;
  readonly #verbs: Verbs;
  readonly #ask: Ask;
  readonly #kit: Kit;
  readonly #top: OnTop;
  readonly #head: Head;
  readonly #strap: Strap;
  readonly #wheels: Wheels;
  readonly #lines: Lines;
  #held: Held | null = null;
  /** What is being felt: there one looks. */
  readonly #at = new Vector3();
  #ready: { readonly slot: SlotId; readonly at: Vector3; readonly hint: Hint | null } | null = null;

  constructor(verbs: Verbs, ask: Ask, kit: Kit, top: OnTop, head: Head, lines: Lines) {
    [this.#verbs, this.#ask, this.#kit, this.#top, this.#head, this.#lines] = [verbs, ask, kit, top, head, lines];
    this.#strap = new Strap(top);
    this.#wheels = new Wheels(verbs.work, ask, top);
    // A belt that is off belongs round the wheels as well. But whoever has taken it off wants to turn them, and there
    // is enough left between them to put it back.
    const { belongs } = verbs;
    verbs.belongs = (ray, on, far) => {
      const gap = belongs(ray, on, far);
      return gap === ask.rules.spec.belt.slot && on !== null && this.#onWheel(on, ray.at(far, new Vector3())) ? null : gap;
    };
  }

  /** What kind of asking a place wants. */
  #how(under: Under): How | null {
    const { slot, at, lies } = under;
    if (slot === null || lies) return null;
    // One whose nuts are slack is there to be pulled, and a bar goes behind it.
    if (slot === this.#ask.rules.spec.belt.arm && (this.#verbs.verb('lever')?.hover?.(under) ?? null) !== null) return null;
    const { kind } = this.#ask.rules.spec.slots[slot]!;
    const how = HOW[kind] ?? null;
    return how !== 'wheel' || this.#onWheel(slot, at) ? how : 'palm';
  }

  /** Whether that is a wheel, and not the housing behind it. */
  #onWheel(slot: SlotId, at: Vector3): boolean {
    const { kind } = this.#ask.rules.spec.slots[slot]!;
    const wheel = this.#top.wheel(BEARING[kind] ?? '');
    if (wheel === null) return false;
    const from = at.clone().sub(wheel.at);
    const deep = from.dot(wheel.axis);
    const r = from.addScaledVector(wheel.axis, -deep).length();
    return kind === 'fan' || (Math.abs(deep) < DEEP && r < RIM[slot]! + WIDE);
  }

  /** The hand for that place, or null if there is nothing there to be felt. */
  #job(how: How, { slot, at, stuff }: Under): Waits | null {
    const { work } = this.#verbs;
    const [ask, top] = [this.#ask, this.#top];
    if (slot === null) return null;
    switch (how) {
      case 'belt': {
        const on = top.onBelt(at);
        return on === null ? null : new OnStrap(work, ask, this.#strap, on);
      }
      case 'wheel': return new OnWheel(work, ask, top, this.#wheels, BEARING[ask.rules.spec.slots[slot]!.kind]!, at);
      case 'hose': return new OnHose(work, ask, slot, this.#lines.of(slot), at);
      case 'pipe': {
        const { at: middle, way } = this.#lines.of(slot).at(at);
        return new Fingertip(work, ask, top, { slot, at: middle, part: PINCH, back: over(way), round: way, hold: PIPE, across: way.clone().cross(AHEAD).normalize(), sounds: 'rubber' });
      }
      case 'clamp': return new OnClamp(work, ask, top, slot, at);
      case 'tin': return new Fingertip(work, ask, top, { slot, at, part: TIPS, back: new Vector3(0, 1, 0).addScaledVector(AHEAD, -0.6).normalize(), hold: FLAT, across: new Vector3(0, 1, 0), sounds: 'sheet' });
      case 'palm': return new OnSurface(work, ask, slot, at, stuff);
    }
  }

  /** Nobody puts a finger into something that goes round. Those who do learn it in one lesson. */
  #raps(how: How): boolean {
    return this.#ask.turns && (how === 'belt' || how === 'wheel');
  }

  grab(under: Under): Doing | null {
    const how = this.#how(under);
    if (how === null) return null;
    const { work } = this.#verbs;
    this.#held = null;
    if (this.#raps(how)) {
      work.start(new Hurt(work, sideFor(under.at), 'rapped', under.ray.direction.clone().negate().add(new Vector3(0, 0.6, 0))));
      return { click: { spec: {} } };
    }
    const job = this.#job(how, under);
    if (job === null) return null;
    this.#held = job;
    this.#at.copy(under.at);
    work.start(job);
    const { slot } = under;
    return {
      pull: { spec: { at: under.at }, move: (report: PullReport) => job.pulled(report), cancel: () => { this.#held = null; } },
      // It takes a long way to turn a wheel, or to rock it. One that nothing holds comes off instead.
      stays: () => how === 'wheel' && this.#ask.rules.stops(slot!) !== null,
    };
  }

  hover(under: Under): Hint | null {
    const how = this.#how(under);
    const { slot, at } = under;
    // Over something that turns the hand stays where it is.
    if (how === null || slot === null || this.#raps(how)) return (this.#ready = null);
    if (this.#ready !== null && this.#ready.slot === slot && this.#ready.at.distanceTo(at) < STRAYS) return this.#ready.hint;
    const job = this.#job(how, under);
    const hint = job?.waits === undefined ? null : Object.assign((into: Goal) => job.waits!(into), { side: job.side });
    this.#ready = { slot, at: at.clone(), hint };
    return hint;
  }

  /**
   * `rim:fan` is a place on the rim of a wheel that one sees from here, `rim:fan+0.05` five centimetres on the way
   * round from there, `rim:fan^0.02` two outwards. `run:belt` is the run of the belt between pump and alternator.
   * `on:heat_shield` is a place on a part where no bolt is meant.
   */
  point(name: string): Vector3 | null {
    if (name === 'run:belt') {
      const [pump, other] = [this.#top.wheel('water_pump'), this.#top.wheel('alternator')];
      if (pump === null || other === null) return null;
      const { eye } = this.#verbs.player.rig;
      // Not where a bolt is as near: that would be meant first.
      const runs = [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74].flatMap((t) => this.#top.onBelt(pump.at.clone().lerp(other.at, t).add(new Vector3(0, 0.05, 0)))?.at ?? []);
      return runs.find((at) => this.#verbs.ways.meant(new Ray(eye.clone(), at.clone().sub(eye).normalize())) === null) ?? runs[0] ?? null;
    }
    if (name.startsWith('on:')) {
      const free = ({ ray }: Under): boolean => this.#kit.under(ray) === null;
      // With something in the hand nobody means a bolt.
      const bare = this.#verbs.tool === null ? placeOn(this.#verbs, name.slice(3), (under) => free(under) && this.#verbs.ways.meant(under.ray) === null) : null;
      return bare ?? placeOn(this.#verbs, name.slice(3), free);
    }
    const [, slot, how, much = ''] = /^rim:(\w+?)(?:([+^])(-?[\d.]+))?$/.exec(name) ?? [];
    const kind = this.#ask.rules.spec.slots[slot ?? '']?.kind ?? '';
    const wheel = this.#top.wheel(BEARING[kind] ?? '');
    if (slot === undefined || wheel === null) return null;
    const { eye } = this.#verbs.player.rig;
    // From the top round to both sides: where a hand would go first.
    for (let i = 0; i < 24; i++) {
      const angle = Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1) * (Math.PI / 12);
      const out = new Vector3(0, 1, 0).applyAxisAngle(wheel.axis, angle);
      const at = wheel.at.clone().addScaledVector(out, RIM[slot]! * 0.86);
      const under = this.#verbs.under(new Ray(eye.clone(), at.clone().sub(eye).normalize()));
      if (under.slot !== slot || this.#how(under) !== 'wheel') continue;
      if (how === '+') return under.at.addScaledVector(wheel.axis.clone().cross(out), Number(much));
      return how === '^' ? under.at.addScaledVector(out, Number(much)) : under.at;
    }
    return null;
  }

  frame(): void {
    if (this.#held === null) return;
    if (this.#verbs.player.gestures.busy) return this.#head.wish(this.#head.closer(this.#at));
    this.#held.down = false;
    this.#held = null;
  }

  step(dt: number): void {
    this.#strap.step(dt);
    this.#wheels.step(dt);
  }

  putDown(): boolean {
    this.#held = null;
    return false;
  }

  leaves(): void {
    this.recall();
  }

  recall(): void {
    this.#held = this.#ready = null;
    this.#strap.clear();
    this.#wheels.clear();
    this.#top.clear();
    // Whoever saved with a finger on something has it back in their pocket.
    this.#ask.finger(null);
  }
}
