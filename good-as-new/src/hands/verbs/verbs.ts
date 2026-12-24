/**
 * The hands on the car one sees. This is the ground all verbs stand on: it knows where somebody leans in,
 * what the pointer is on and what is in the hand, asks the verbs in turn at every press, and lets the
 * hands move. Bolts under a spanner are at home here (`work.ts`), everything else is a `Verb`.
 */
import { Matrix4, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Foley } from '../../audio/foley.ts';
import type { GestureHandler } from '../../input/gestures/gestures.ts';
import type { GestureKind, Press } from '../../input/gestures/types.ts';
import type { BoltId, SlotId } from '../../sim/index.ts';
import type { Dock } from '../../world/camera/docks.ts';
import type { Player } from '../../world/camera/player.ts';
import type { CarModels, CarView } from '../../world/car/view.ts';
import type { Stage } from '../../world/render/stage.ts';
import { alongAt } from '../bay.ts';
import type { Bolt } from '../bolts.ts';
import type { Elsewhere } from '../elsewhere.ts';
import { Flecks } from '../flecks.ts';
import { Limb } from '../limb.ts';
import type { Side } from '../limb.ts';
import { LivingHand } from '../living.ts';
import type { Model } from '../model.ts';
import { Pair } from '../pair.ts';
import { DRIVER, LONG } from '../spanner.ts';
import { STAND, standAt } from '../stand.ts';
import { toolsFor } from '../tools.ts';
import { whatIs } from '../touch.ts';
import { Ways } from '../ways.ts';
import { Work } from '../work.ts';
import { CarBench, toolFor } from './bench.ts';
import { STANDS, dockOf, eyeAt } from './places.ts';
import type { Stand } from './places.ts';
import type { CarRules } from './rules.ts';
import type { Doing, Under, Verb } from './verb.ts';

export interface VerbsOptions {
  readonly stage: Stage;
  readonly view: CarView;
  readonly models: CarModels;
  /** `hands`, `hand_first`, which has the spanner, and `tools`, the roll of the shop. */
  readonly packs: { readonly hands: Model; readonly things: Model; readonly tools: Model };
  readonly player: Player;
  readonly foley: Foley;
  readonly rules: CarRules;
}

const KINDS: readonly GestureKind[] = ['click', 'hold', 'pull', 'turn', 'sweep', 'rub', 'wrap'];
/** An eye sees a head when one of these is free, metres above it and to its sides. */
const HEAD = { above: 0.006, aside: 0.006 } as const;
/** Metres from the eye to the furthest bolt somebody gets a spanner on without going elsewhere. */
const FAR = 1.3;
/** Milliseconds a frame may spend on looking for grips nobody has asked for yet. */
const LOOKS = 2;
/** From this share of the way on nobody sees any more where dish and cloth were. */
const MOVES = 0.5;

export class Verbs {
  readonly bench: CarBench;
  readonly work: Work;
  readonly ways: Ways;
  readonly rules: CarRules;
  readonly view: CarView;
  readonly player: Player;
  /** The places to lean in, for whoever makes the room. */
  readonly docks: readonly Dock[];
  readonly #pair: Pair;
  readonly #root: Matrix4;
  /** The newest first. */
  readonly #verbs: Verb[] = [];
  #stand: Stand = STANDS[0]!;
  #laid: Stand = STANDS[0]!;
  /** What is in the hand, or null for a bare one, and for a spanner that comes by itself. */
  #tool: string | null = null;
  /** The press everybody is being asked about, and who has it. */
  #press: Press | null = null;
  #doing: Doing | null = null;
  #under: Under | null = null;

  constructor({ stage, view, models, packs, player, foley, rules }: VerbsOptions) {
    [this.view, this.player, this.rules] = [view, player, rules];
    view.root.updateWorldMatrix(true, false);
    this.#root = view.root.matrixWorld.clone();
    standAt(eyeAt(this.#stand.eye, this.#root));
    this.docks = STANDS.map((stand) => dockOf(stand, this.#root));
    this.bench = new CarBench({ stage, view, models, spec: rules.spec, fitted: (slot) => rules.part(slot)?.fitted ?? true });
    rules.is = (id) => this.bench.ownOf(id);
    const [metal, spanner] = [stage.materials.set(), packs.things.geometry('spanner')];
    const sizes = new Set([13, ...this.bench.bolts.map(({ spot: { id } }) => toolFor(rules.spec.bolts[id]!)).map((tool) => (tool > LONG && tool < DRIVER ? tool - LONG : tool))]);
    const limb = (side: Side, caught: (size: number) => void) => {
      return new Limb(side, new LivingHand(packs.hands, side === 'left' ? 'l' : 'r', stage.materials.set()), toolsFor(sizes, { spanner, tools: packs.tools, material: metal, book: stage.book }), stage, this.bench.tris, foley, caught);
    };
    this.work = new Work(this.bench, limb, new Flecks(stage), foley, rules);
    this.work.away = (bolt) => !this.reaches(bolt);
    this.work.holds = (bolt) => this.#sets(bolt);
    this.#pair = new Pair(this.work, player.rig);
    for (const kind of KINDS) this.#listen(kind);
    // A bolt under the pointer comes before everything else, as long as nothing is in the hand.
    this.ways = new Ways(player, this.work, () => !this.work.here || this.#tool !== null);
    this.recall();
  }

  /** For what one does without leaning over the engine. */
  get elsewhere(): Elsewhere {
    return this.#pair.elsewhere;
  }

  // ---- Who does what ------------------------------------------------------------------------------

  /** From now on this can be done, too. Of two that want the same press the newer one gets it. */
  add(verb: Verb): void {
    this.#verbs.unshift(verb);
    verb.recall?.();
  }

  /** What is in the hand, by its name. */
  get tool(): string | null {
    return this.#tool;
  }

  /** Takes something into the hand. Whatever was in it is put down first. */
  take(tool: string | null): void {
    if (tool === this.#tool) return;
    this.putDown();
    this.#tool = tool;
  }

  /** Q: everything that is in a hand goes where it makes sense. Nothing is ever dropped by it. */
  putDown(): void {
    for (const verb of this.#verbs) verb.putDown?.();
    this.work.drop();
    this.#tool = null;
  }

  #asked(): Verb[] {
    return this.#verbs.filter(({ tool = null }) => tool === this.#tool);
  }

  /** The same press comes once for every gesture there is. The verbs are asked only the first time. */
  #claim(press: Press): Doing | null {
    if (this.#press === press) return this.#doing;
    this.#press = press;
    this.#doing = null;
    if (!this.work.here || press.mode !== 'hand' || (this.#tool === null && this.ways.meant(press.ray) !== null)) return null;
    const under = this.under(press.ray);
    for (const verb of this.#asked()) {
      this.#doing = verb.grab(under, press);
      if (this.#doing !== null) break;
    }
    return this.#doing;
  }

  #listen<K extends GestureKind>(kind: K): void {
    const now = (): Doing[K] | undefined => this.#doing?.[kind];
    const handler: GestureHandler<K> = {
      grab: (press) => (this.#claim(press)?.[kind] as { spec: ReturnType<GestureHandler<K>['grab']> } | undefined)?.spec ?? null,
      begin: (press) => now()?.begin?.(press),
      move: (report) => (now() as GestureHandler<K> | undefined)?.move?.(report),
      end: (report) => (now() as GestureHandler<K> | undefined)?.end?.(report),
      cancel: (report) => (now() as GestureHandler<K> | undefined)?.cancel?.(report),
    };
    this.player.gestures.on(kind, handler);
  }

  // ---- What there is ------------------------------------------------------------------------------

  /** Whether a bolt goes with a part one sets by hand, and that part would fall if it came out: then it keeps its last threads. */
  #sets({ spot: { id } }: Bolt): boolean {
    const { slots, bolts } = this.rules.spec;
    const { slot } = bolts[id]!;
    return slots[slot]!.frees?.includes(id) === true && this.rules.part(slot).fitted;
  }

  /** Whether what a bolt goes into is there. A cap goes onto something that always is. */
  #there(id: BoltId): boolean {
    return this.rules.is(id) !== null || this.rules.part(this.rules.spec.bolts[id]!.slot).fitted;
  }

  /** Whether one can get at a bolt from here at all: what it holds is there, and an eye sees its head. */
  reaches({ spot: { id }, part }: Bolt): boolean {
    const { slot } = this.rules.spec.bolts[id]!;
    if (!this.#there(id) || this.rules.covered(slot)) return false;
    part.hole.updateWorldMatrix(true, false);
    const head = new Vector3(0, part.head + HEAD.above, 0).applyMatrix4(part.hole.matrixWorld);
    return head.distanceTo(new Vector3(...STAND.at)) < FAR && this.sees(head);
  }

  /** Whether nothing hard is between the eye and a point. */
  sees(at: Vector3): boolean {
    const { eye } = this.player.rig;
    if (!this.bench.tris.crosses(eye, at)) return true;
    const aside = at.clone().sub(eye).cross(new Vector3(0, 1, 0)).setLength(HEAD.aside);
    return !this.bench.tris.crosses(eye, at.clone().add(aside)) || !this.bench.tris.crosses(eye, at.clone().sub(aside));
  }

  /** What the pointer is on. */
  under(ray: Ray): Under {
    const found = whatIs(this.bench, ray);
    const far = found.at.distanceTo(ray.origin);
    const slot = this.bench.tris.whose(ray.origin, found.at.clone().sub(ray.origin).normalize(), far + 0.003);
    return { ...found, ray: ray.clone(), far, slot, lies: false };
  }

  /**
   * Where something is that a script may point at: a bolt by its name, `alt_arm+0.1` ten centimetres along
   * the way that undoes it as the player sees it (`-` does it up), `alt_arm@30` on the circle of its handle;
   * `dish`, `cloth`; whatever a verb has a name for; or a part, where one sees it.
   */
  point(name: string): Vector3 | null {
    if (name === 'dish') return this.bench.dish.position.clone();
    if (name === 'cloth') return this.bench.cloth.position.clone().setY(this.bench.dish.position.y);
    for (const verb of this.#verbs) {
      const at = verb.point?.(name) ?? null;
      if (at !== null) return at;
    }
    const [, id = '', how, much = ''] = /^(\w+?)(?:([@+-])(-?[\d.]+))?$/.exec(name) ?? [];
    const bolt = this.work.bolts.find(({ spot }) => spot.id === id);
    if (bolt === undefined) return this.rules.spec.slots[name] === undefined ? null : this.#shows(name);
    const [at, out] = [bolt.ring(0), bolt.out()];
    if (how === undefined) return at;
    if (how === '@') return at.addScaledVector(alongAt(out, Number(much)), 0.12);
    const ahead = at.clone().sub(this.player.rig.eye).normalize();
    const way = out.cross(this.work.middle(bolt));
    return at.addScaledVector(way.addScaledVector(ahead, -way.dot(ahead)).normalize(), how === '+' ? Number(much) : -Number(much));
  }

  /** A place on a part that one sees from here, as near to its middle as there is one. */
  #shows(slot: SlotId): Vector3 | null {
    const { eye } = this.player.rig;
    const middle = this.view.at(slot, new Vector3());
    const ahead = middle.clone().sub(eye).normalize();
    const right = ahead.clone().cross(new Vector3(0, 1, 0)).normalize();
    const up = right.clone().cross(ahead);
    for (let i = 0; i < 120; i++) {
      // Round and round, always a little further out.
      const [r, a] = [0.009 * Math.sqrt(i), i * 2.39996];
      const way = middle.clone().addScaledVector(right, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).sub(eye).normalize();
      if (this.bench.tris.whose(eye, way, 1.8) === slot) return eye.clone().addScaledVector(way, this.bench.tris.cast(eye, way, 1.8)!);
    }
    return null;
  }

  // ---- Every frame --------------------------------------------------------------------------------

  /** Reads everything anew: another game has begun or an old one was opened. */
  recall(): void {
    this.bench.read();
    this.work.recall();
    for (const verb of this.#verbs) verb.recall?.();
    this.#tool = null;
    this.#pair.hide();
    this.bench.hold([]);
  }

  /** Right after `player.frame`, so the hand answers in the frame of the input. */
  frame(dt: number): void {
    const { rig } = this.player;
    const wanted = STANDS.find(({ id }) => id === rig.dock?.id);
    // Somebody who goes round the car takes hands, dish and cloth along, once nobody sees them any more.
    if (wanted !== undefined && wanted !== this.#stand && !this.#pair.shown) {
      this.#stand = wanted;
      standAt(eyeAt(wanted.eye, this.#root));
      this.work.pocket();
    }
    if (this.#laid !== this.#stand && (rig.way === null || rig.way > MOVES)) this.bench.lay((this.#laid = this.#stand));
    this.#pair.frame(dt, wanted !== undefined && wanted === this.#stand);
    if (this.player.input.pressed('putdown') && this.work.here) this.putDown();
    this.#hover();
    this.ways.frame(dt);
    for (const verb of this.#verbs) verb.frame?.(dt);
  }

  /** Somewhere to wait for a hand with nothing to do. */
  #hover(): void {
    const { player: { gestures, pointer }, work } = this;
    this.work.hint = null;
    if (!work.here || gestures.busy || work.busy) return;
    const ray = pointer.ray();
    if (this.#tool === null && this.ways.under(ray) !== null) return;
    this.#under = this.under(ray);
    for (const verb of this.#asked()) {
      const hint = verb.hover?.(this.#under) ?? null;
      if (hint === null) continue;
      work.hint = hint;
      return;
    }
  }

  /** 60 times a second. */
  step(dt: number): void {
    this.bench.read();
    for (const verb of this.#verbs) verb.step?.(dt);
    this.work.step(dt);
    this.#pair.step(dt);
    this.bench.hold(this.work.bolts.filter(({ ours }) => ours));
    if (!this.work.busy) this.bench.prepare(LOOKS, this.#wanted);
  }

  /** Bolts somebody may want next from where they stand. */
  readonly #wanted = ({ spot: { id } }: { spot: { id: string } }): boolean => {
    const { slot } = this.rules.spec.bolts[id]!;
    if (!this.#there(id) || this.rules.covered(slot)) return false;
    return this.view.at(id, new Vector3()).distanceTo(new Vector3(...STAND.at)) < FAR;
  };

  /** Right after `view.update`: what the hands do to the car on top of what it does by itself. */
  show(): void {
    this.bench.show();
  }
}
