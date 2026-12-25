/**
 * The hands on the car one sees. This is the ground all verbs stand on: it knows where somebody leans in,
 * what the pointer is on and what is in the hand, asks the verbs in turn at every press, and lets the
 * hands move. Bolts under a spanner are at home here (`work.ts`), everything else is a `Verb`.
 */
import { Matrix4, Ray, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { Foley } from '../../audio/foley.ts';
import type { GestureHandler } from '../../input/gestures/gestures.ts';
import type { GestureKind, Press, PullReport } from '../../input/gestures/types.ts';
import type { BoltId, CarId, Game, SlotId } from '../../sim/index.ts';
import type { Dock } from '../../world/camera/docks.ts';
import type { Player } from '../../world/camera/player.ts';
import type { CarModels, CarView } from '../../world/car/view.ts';
import type { Stage } from '../../world/render/stage.ts';
import { alongAt } from '../bay.ts';
import type { Bolt } from '../bolts.ts';
import { Craning } from '../craning.ts';
import type { Elsewhere } from '../elsewhere.ts';
import { Flecks } from '../flecks.ts';
import { Limb } from '../limb.ts';
import type { Side } from '../limb.ts';
import { LivingHand } from '../living.ts';
import type { Model } from '../model.ts';
import { Pair } from '../pair.ts';
import { BAR, DRIVER, LONG } from '../spanner.ts';
import { STAND, standAt, whereverIStand } from '../stand.ts';
import { toolsFor } from '../tools.ts';
import { whatIs } from '../touch.ts';
import type { Found, Stuff } from '../touch.ts';
import type { On } from '../tray.ts';
import { CROWDED, Ways } from '../ways.ts';
import { Work } from '../work.ts';
import { CarBench, toolFor } from './bench.ts';
import { Peeking } from './peeking.ts';
import { STANDS, dockOf, eyeAt } from './places.ts';
import type { Stand } from './places.ts';
import type { CarRules } from './rules.ts';
import type { Doing, Under, Verb } from './verb.ts';

export interface VerbsOptions {
  readonly stage: Stage;
  /** The car they are on first, or null if there is none yet. Then `on` says when there is. */
  readonly view: CarView | null;
  readonly models: CarModels;
  /** `hands`, `hand_first`, which has the spanner, and `tools`, the roll of the shop. */
  readonly packs: { readonly hands: Model; readonly things: Model; readonly tools: Model };
  readonly player: Player;
  readonly foley: Foley;
  readonly rules: CarRules;
}

const KINDS: readonly GestureKind[] = ['click', 'hold', 'pull', 'turn', 'sweep', 'rub', 'wrap'];
/** Metres above a head where an eye looks for it. */
const HEAD = 0.006;
/** Nobody sees these from anywhere. One can still feel them, no further away than this, if no more lines of hand and tool than that are in the metal. */
const BLIND = { far: 1.5, through: 5 } as const;
/** Metres from the eye to the furthest bolt somebody gets a spanner on without going elsewhere. */
const FAR = 1.42;
/** Metres somebody pulls who no longer only wants to feel something. */
const PULLS = 0.045;
/** Milliseconds a frame may spend on looking for grips nobody has asked for yet. */
const LOOKS = 2;
/** Metres from a place to lean in at within which it is the same one, whoever has made it. */
const SAME = 0.25;
/** From this share of the way on nobody sees any more where dish and cloth were. */
const MOVES = 0.5;
const NOWHERE = new Vector3();
/** Metres beside a ray, a metre from the eye, that still belong to a part whoever points at it. */
const EDGE = 0.002;
/** Metres beside a ray, a metre from the eye, at which something thin is looked for. */
const BESIDES = [0.006, 0.012];
/** Metres from the floor to the top of the trolley. */
const TROLLEY = 0.792;
/** And from its middle to what stands on the floor beside it. */
export const BESIDE = 0.5;

export class Verbs {
  readonly bench: CarBench;
  readonly work: Work;
  readonly ways: Ways;
  readonly rules: CarRules;
  /** What all cars of the kind are made of that is there just now. */
  models: CarModels;
  /** Where things are that have come off. */
  readonly scene: Object3D;
  readonly player: Player;
  /** The places to lean in, for whoever makes the room: others for every car that stands somewhere else, and none without a car. */
  docks: readonly Dock[] = [];
  /** The head that leans over for what hides. */
  readonly craning: Craning;
  readonly #peeking: Peeking;
  /** How far, as things are, for each bolt that somebody has asked about. */
  readonly #leans = new Map<BoltId, Vector3 | null>();
  readonly #found = new Set<BoltId>();
  #changes = -1;
  readonly #pair: Pair;
  #view: CarView | null = null;
  readonly #root = new Matrix4();
  /** The game they have looked at the car in. */
  #game: Game | null = null;
  /** The newest first. */
  readonly #verbs: Verb[] = [];
  #stand: Stand = STANDS[0]!;
  #laid: Stand = STANDS[0]!;
  /** What is in the hand, or null for a bare one, and for a spanner that comes by itself. */
  #tool: string | null = null;
  /** The press everybody is being asked about, who has it, and whom it goes to when that turns into a pull. */
  #press: Press | null = null;
  #doing: Doing | null = null;
  #then: { readonly under: Under; readonly verbs: readonly Verb[] } | null = null;
  #under: Under | null = null;

  constructor({ stage, view, models, packs, player, foley, rules }: VerbsOptions) {
    [this.models, this.scene, this.player, this.rules] = [models, stage.scene, player, rules];
    this.bench = new CarBench(stage);
    this.bench.know(models);
    rules.is = (id) => this.bench.ownOf(id);
    const [metal, spanner] = [stage.materials.set(), packs.things.geometry('spanner')];
    // For the bolts of every car there is, not only of this one.
    const bolts = Object.values(rules.game.content.cars).flatMap((spec) => Object.values(spec.bolts));
    const sizes = new Set([13, BAR, ...bolts.map(toolFor).map((tool) => (tool > LONG && tool < DRIVER ? tool - LONG : tool))]);
    const limb = (side: Side, caught: (size: number) => void) => {
      return new Limb(side, new LivingHand(packs.hands, side === 'left' ? 'l' : 'r', stage.materials.set()), toolsFor(sizes, { spanner, tools: packs.tools, material: metal, book: stage.book }), stage, this.bench.tris, foley, caught);
    };
    this.work = new Work(this.bench, limb, new Flecks(stage), foley, rules);
    this.work.away = (bolt) => !this.reaches(bolt);
    this.work.hides = (bolt) => this.hides(bolt);
    this.work.holds = (bolt) => this.#sets(bolt);
    this.#peeking = new Peeking(this.bench.tris);
    this.bench.leans = (at) => this.#peeking.by(at);
    this.craning = new Craning(this.work, player.rig, (bolt) => {
      const by = this.#lean(bolt);
      return by !== null && by.lengthSq() === 0 ? null : by ?? new Vector3();
    });
    whereverIStand(() => this.#leans.clear());
    this.#pair = new Pair(this.work, player.rig);
    for (const kind of KINDS) this.#listen(kind);
    // A bolt under the pointer comes before everything else, as long as nothing is in the hand.
    this.ways = new Ways(player, this.work, () => !this.work.here || this.#tool !== null);
    this.ways.crowded = (ray) => {
      const { tris } = this.bench;
      // What lies over a bolt is all one sees of it.
      if (this.lying(ray, tris.cast(ray.origin, ray.direction, FAR + 0.4) ?? FAR + 0.4) !== null) return () => 0;
      const on = tris.whose(ray.origin, ray.direction, FAR + 0.4);
      // And round a clip that is slack already one means the hose.
      return on === null ? null : (bolt) => {
        const { slot, holds } = rules.spec.bolts[bolt.spot.id]!;
        return (slot === on || holds.includes(on)) && !(bolt.part.keeps !== undefined && this.work.slack(bolt)) ? CROWDED.own : CROWDED.other;
      };
    };
    // What holds the same part comes off with it. Whatever else lies on the way is none of its business.
    this.ways.alike = ({ spot: first }, { spot: other }) => first.kind === other.kind && rules.spec.bolts[first.id]!.holds.some((slot) => rules.spec.bolts[other.id]!.holds.includes(slot));
    if (view === null) this.#pair.hide();
    else this.on(view, rules.id);
  }

  // ---- Which car ----------------------------------------------------------------------------------

  /**
   * The same hands on another car, or on none: what somebody was in the middle of they put down first, as Q
   * does, and from then on nothing of the last car is left. It may stand somewhere else, be in the body of the
   * last one, or of another kind: then say what that is made of. To be called while both cars are in the books.
   */
  on(view: null): void;
  on(view: CarView, id: CarId, models?: CarModels): void;
  on(view: CarView | null, id = this.rules.id, models = this.models): void {
    this.#leave();
    if (view === null) return;
    const { rules } = this;
    [this.#view, this.models, rules.id] = [view, models, id];
    view.root.updateWorldMatrix(true, false);
    this.#root.copy(view.root.matrixWorld);
    this.docks = STANDS.map((stand) => dockOf(stand, this.#root));
    // Everything about a car is said as one sees it from its front.
    standAt(eyeAt(STANDS[0]!.eye, this.#root));
    this.bench.take({ view, models, spec: rules.spec, fitted: (slot) => rules.part(slot)?.fitted ?? true });
    this.work.take();
    const wanted = this.#wanted;
    this.#stand = this.#laid = wanted ?? STANDS[0]!;
    standAt(eyeAt(this.#stand.eye, this.#root));
    this.bench.lay(this.#laid);
    this.#look();
    this.work.here = wanted !== null;
  }

  /** Where somebody leans in at this car, or is about to. Whoever still stands where the last one was isn't at this one, if that was somewhere else. */
  get #wanted(): Stand | null {
    const { dock } = this.player.rig;
    const i = this.docks.findIndex(({ id, at }) => id === dock?.id && new Vector3(...at).distanceTo(new Vector3(...dock.at)) < SAME);
    return STANDS[i] ?? null;
  }

  /** The car they are on. */
  get view(): CarView {
    if (this.#view === null) throw new Error('There is no car');
    return this.#view;
  }

  #leave(): void {
    if (this.#view === null) return;
    const { rules, work, player: { gestures } } = this;
    const ours = gestures.busy && (this.#doing !== null || this.ways.holding);
    // Whoever has opened a save has put nothing down: there everything is as it was then.
    if (rules.game === this.#game) {
      if (ours) gestures.cancel();
      this.putDown();
      work.settle();
    }
    work.forget();
    [this.#press, this.#doing, this.#then, this.#under, this.#tool] = [null, null, null, null, null];
    if (ours) gestures.cancel();
    this.craning.stop();
    for (const verb of this.#verbs) verb.leaves?.();
    this.bench.leave();
    work.take();
    this.#pair.leave();
    work.here = false;
    this.#found.clear();
    this.#leans.clear();
    this.#peeking.forget();
    this.docks = [];
    this.#view = null;
  }

  /** For what one does without leaning over the engine. */
  get elsewhere(): Elsewhere {
    return this.#pair.elsewhere;
  }

  // ---- Who does what ------------------------------------------------------------------------------

  /** From now on this can be done, too. Of two that want the same press the newer one gets it. */
  add(verb: Verb): void {
    this.#verbs.unshift(verb);
    if (this.#view !== null) verb.recall?.();
  }

  verb(id: string): Verb | null {
    return this.#verbs.find((verb) => verb.id === id) ?? null;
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

  /** Whom that is for, in turn. One feels something before one does anything to it, unless it lies there to be fetched. */
  #asked({ lies, gap }: Under): Verb[] {
    const all = this.#verbs.filter(({ tool = null }) => tool === this.#tool);
    const [feel, act] = [all.filter(({ feels }) => feels === true), all.filter(({ feels }) => feels !== true)];
    return lies || gap !== null ? [...act, ...feel] : [...feel, ...act];
  }

  /** The same press comes once for every gesture there is. The verbs are asked only the first time. */
  #claim(press: Press): Doing | null {
    if (this.#press === press) return this.#doing;
    this.#press = press;
    this.#doing = this.#then = null;
    if (!this.work.here || press.mode !== 'hand' || (this.#tool === null && this.ways.meant(press.ray) !== null)) return null;
    const under = this.under(press.ray);
    const verbs = this.#asked(under);
    for (const verb of verbs) {
      this.#doing = verb.grab(under, press);
      if (this.#doing === null) continue;
      if (verb.feels === true) this.#then = { under, verbs: verbs.filter(({ feels }) => feels !== true) };
      break;
    }
    return this.#doing;
  }

  /** Whoever only wanted to feel something has pulled on: from now on somebody has it in the hand. */
  #handOver(report: PullReport): void {
    const [felt, then] = [this.#doing, this.#then];
    if (felt === null || then === null || (report.moved?.length() ?? 0) < PULLS || felt.stays?.(report) === true) return;
    this.#then = null;
    for (const verb of then.verbs) {
      const doing = verb.grab(then.under, report.press);
      if (doing === null) continue;
      felt.pull?.cancel?.(report);
      this.#doing = doing;
      doing.pull?.begin?.(report.press);
      return;
    }
  }

  #listen<K extends GestureKind>(kind: K): void {
    const now = (): Doing[K] | undefined => this.#doing?.[kind];
    const handler: GestureHandler<K> = {
      grab: (press) => {
        const spec = (this.#claim(press)?.[kind] as { spec: ReturnType<GestureHandler<K>['grab']> } | undefined)?.spec ?? null;
        // Whoever gets it next wants to know how far, and not only that.
        return spec === null || kind !== 'pull' || this.#then === null ? spec : { at: this.#then.under.at, ...spec };
      },
      begin: (press) => now()?.begin?.(press),
      move: (report) => {
        if (kind === 'pull') this.#handOver(report as unknown as PullReport);
        (now() as GestureHandler<K> | undefined)?.move?.(report);
      },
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

  /** Whether one can get at a bolt from here at all: what it holds is there, and one sees it, leans over for it, or feels it. */
  reaches(bolt: Bolt): boolean {
    const { spot: { id } } = bolt;
    if (!this.#there(id) || this.rules.covered(this.rules.spec.bolts[id]!.slot)) return false;
    const [head, by] = [this.#head(bolt), this.#lean(bolt)];
    const far = head.distanceTo(new Vector3(...STAND.at).add(by ?? NOWHERE));
    // What is done up from below needs a car that stands higher.
    if (by === null ? far >= BLIND.far || bolt.out().y <= -0.5 : far >= FAR) return false;
    // Asking for the grips looks for them, if nobody has yet. Without room for a hand there are none, however well one sees it.
    const spot = this.bench.spots.get(id)!;
    return Object.keys(spot.grips).length > 0 && (by !== null || spot.through! <= BLIND.through);
  }

  /** A finger is on one, and the head goes after it. From now on one knows where it is, from every side of the car. */
  finds(bolt: Bolt): void {
    this.craning.after(bolt);
    this.#found.add(bolt.spot.id);
  }

  /** Whether nobody sees a bolt just now, and no finger has shown where it is. */
  hides(bolt: Bolt): boolean {
    return !this.#found.has(bolt.spot.id) && this.#peeking.sees(this.player.rig.eye, this.#head(bolt)) === 0;
  }

  #head({ part }: Bolt): Vector3 {
    part.hole.updateWorldMatrix(true, false);
    return new Vector3(0, part.head + HEAD, 0).applyMatrix4(part.hole.matrixWorld);
  }

  /** Metres the head goes to see one, nought if none, null if that doesn't help. */
  #lean(bolt: Bolt): Vector3 | null {
    const { changes } = this.bench.tris;
    if (changes !== this.#changes) this.#leans.clear();
    this.#changes = changes;
    let by = this.#leans.get(bolt.spot.id);
    if (by === undefined) this.#leans.set(bolt.spot.id, (by = this.#peeking.by(this.#head(bolt))));
    return by;
  }

  /** What something may lie on, as a place with its long side along x, the one who works there towards −z of the car's front. */
  surface(on: On): Matrix4 {
    if (on === 'cloth') return this.bench.cloth.matrixWorld;
    const { at: [x, z], turn } = this.#laid.trolley;
    const trolley = this.#root.clone().multiply(new Matrix4().makeTranslation(x, on === 'floor' ? 0 : TROLLEY, z)).multiply(new Matrix4().makeRotationY((turn * Math.PI) / 180));
    return on === 'floor' ? trolley.multiply(new Matrix4().makeTranslation(0, 0, -BESIDE)) : trolley;
  }

  /** Whether nothing hard is between the eye and a point. */
  sees(at: Vector3): boolean {
    return this.#peeking.sees(this.player.rig.eye, at) > 0;
  }

  /** The nearest part that lies somewhere under a ray, for whoever has put them there to say. */
  lying: (ray: Ray, most: number) => { readonly slot: SlotId; readonly far: number; readonly stuff: Stuff } | null = () => null;

  /** What lies somewhere and belongs where a ray goes that ends on something so far away, for the same one to say. */
  belongs: (ray: Ray, on: SlotId | null, far: number) => SlotId | null = () => null;

  /** What the pointer is on. */
  under(ray: Ray): Under {
    const found = whatIs(this.bench, ray);
    const far = found.at.distanceTo(ray.origin);
    const lies = this.lying(ray, far);
    if (lies !== null) return { ...lies, at: ray.at(lies.far, new Vector3()), ray: ray.clone(), lies: true, gap: null };
    const slot = this.bench.tris.whose(ray.origin, found.at.clone().sub(ray.origin).normalize(), far + 0.003);
    const beside = slot === null ? this.#beside(ray, far) : null;
    return { ...found, far, slot, ...beside, ray: ray.clone(), lies: false, gap: this.belongs(ray, beside?.slot ?? slot, beside?.far ?? far) };
  }

  /** A wire in front of a wide wing is meant a little beside it, too. */
  #beside(ray: Ray, far: number): Found & Pick<Under, 'far' | 'slot'> | null {
    const right = ray.direction.clone().cross(new Vector3(0, 1, 0)).normalize();
    const up = right.clone().cross(ray.direction);
    for (const r of BESIDES) for (let i = 0; i < 6; i++) {
      const a = (i / 3) * Math.PI;
      const way = new Ray(ray.origin.clone(), ray.direction.clone().addScaledVector(right, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).normalize());
      const slot = this.bench.tris.whose(way.origin, way.direction, far);
      if (slot === null) continue;
      const found = whatIs(this.bench, way);
      return { ...found, far: found.at.distanceTo(ray.origin), slot };
    }
    return null;
  }

  /**
   * Where something is that a script may point at: a bolt by its name, `alt_arm+0.1` ten centimetres along
   * the way that undoes it as the player sees it (`-` does it up), `alt_arm@30` on the circle of its handle;
   * `dish`, `cloth`; whatever a verb has a name for; or a part, where one sees it.
   */
  point(name: string): Vector3 | null {
    if (this.#view === null) return null;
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
    // Neither beside a bolt nor behind something else a press would mean, nor on its very edge, if that can be helped.
    const near: Vector3[] = [];
    for (let i = 0; i < 160; i++) {
      // Round and round, always a little further out.
      const [r, a] = [0.009 * Math.sqrt(i), i * 2.39996];
      const way = middle.clone().addScaledVector(right, r * Math.cos(a)).addScaledVector(up, r * Math.sin(a)).sub(eye).normalize();
      if (this.bench.tris.whose(eye, way, 1.8) !== slot) continue;
      const at = eye.clone().addScaledVector(way, this.bench.tris.cast(eye, way, 1.8)!);
      const ray = new Ray(eye.clone(), way);
      const under = this.under(ray);
      if (under.slot !== slot || under.lies || under.gap !== null) continue;
      if (this.ways.under(ray) !== null) {
        near[1] ??= at;
        continue;
      }
      const inside = [right, up].every((off) => [-EDGE, EDGE].every((much) => this.bench.tris.whose(eye, way.clone().addScaledVector(off, much).normalize(), 1.8) === slot));
      if (inside) return at;
      near[0] ??= at;
    }
    return near[0] ?? near[1] ?? null;
  }

  // ---- Every frame --------------------------------------------------------------------------------

  /** Reads everything anew: another game has begun or an old one was opened. */
  recall(): void {
    this.elsewhere.stop();
    if (this.#view !== null) this.#look();
  }

  /** The car as it is, and hands that hold nothing of it. */
  #look(): void {
    this.#game = this.rules.game;
    this.craning.stop();
    this.#found.clear();
    this.bench.read();
    this.work.recall(!this.elsewhere.out);
    // One that lies in the dish, or is on a part that has come off, somebody has had in their hands. About one that is missing nobody knows.
    for (const bolt of this.work.bolts) if (!bolt.lost && (!bolt.in || !this.#there(bolt.spot.id))) this.#found.add(bolt.spot.id);
    for (const verb of this.#verbs) verb.recall?.();
    this.#tool = null;
    this.#pair.leave();
    this.bench.hold([]);
  }

  /** Right after `player.frame`, so the hand answers in the frame of the input. */
  frame(dt: number): void {
    const { rig } = this.player;
    if (this.#view === null) return this.#pair.frame(dt, false);
    const wanted = this.#wanted;
    // Somebody who goes round the car takes hands, dish and cloth along, once nobody sees them any more.
    if (wanted !== null && wanted !== this.#stand && !this.#pair.shown) {
      this.#stand = wanted;
      this.craning.stop();
      standAt(eyeAt(wanted.eye, this.#root));
      this.work.pocket();
    }
    if (this.#laid !== this.#stand && (rig.way === null || rig.way > MOVES)) {
      this.bench.lay((this.#laid = this.#stand));
      for (const verb of this.#verbs) verb.moved?.();
    }
    this.#pair.frame(dt, wanted !== null && wanted === this.#stand);
    if (this.player.input.pressed('putdown') && this.work.here) this.putDown();
    this.#hover();
    this.ways.frame(dt);
    for (const verb of this.#verbs) verb.frame?.(dt);
  }

  /** Somewhere to wait for a hand with nothing to do. */
  #hover(): void {
    const { player: { gestures, pointer }, work } = this;
    work.hint = null;
    work.soon = false;
    if (!work.here || gestures.busy || work.busy) return;
    const ray = pointer.ray();
    if (this.#tool === null && this.ways.under(ray) !== null) return;
    this.#under = this.under(ray);
    for (const verb of this.#asked(this.#under)) {
      const hint = verb.hover?.(this.#under) ?? null;
      if (hint === null) continue;
      work.hint = hint;
      return;
    }
  }

  /** 60 times a second. */
  step(dt: number): void {
    if (this.#view === null) {
      this.work.step(dt);
      return this.#pair.step(dt);
    }
    this.bench.read();
    for (const verb of this.#verbs) verb.step?.(dt);
    this.work.step(dt);
    const { task } = this.work;
    const bolt = task === null ? undefined : this.work.bolts.find(({ spot }) => spot.id === task.bolt);
    // Not for one that a hand only gets ready for: under a cursor that waits nothing goes away.
    if (bolt !== undefined && this.ways.holding) this.craning.after(bolt);
    this.craning.step(dt, this.player.rig.settings.cuts);
    this.#pair.step(dt);
    this.bench.hold(this.work.bolts.filter(({ ours }) => ours));
    if (!this.work.busy) this.bench.prepare(LOOKS, this.#next);
  }

  /** Bolts somebody may want next from where they stand. */
  readonly #next = ({ spot: { id } }: { spot: { id: string } }): boolean => {
    const { slot } = this.rules.spec.bolts[id]!;
    if (!this.#there(id) || this.rules.covered(slot)) return false;
    return this.view.at(id, new Vector3()).distanceTo(new Vector3(...STAND.at)) < FAR;
  };

  /** Right after `view.update`: what the hands do to the car on top of what it does by itself. */
  show(): void {
    if (this.#view === null) return;
    this.bench.show();
    for (const verb of this.#verbs) verb.show?.();
  }
}
