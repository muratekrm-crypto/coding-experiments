/**
 * Putting on, in, through or round something whatever is at hand. Nobody has written down anywhere what goes
 * where: one takes a thing from the cloth, does to a part what one does with such a thing, and lets go. What comes
 * of it the rules say, and mostly later.
 *
 *     const patching = new Patching({ verbs, stage, pack, parts, patches: () => patches, head });
 *     patching.lay('tape');                 // somebody has fetched it: it lies on the cloth
 *     patching.hear(event);                 // whatever the game says about the car they are on
 */
import { Matrix4, Ray, Vector3 } from 'three';
import type { Press } from '../../input/gestures/types.ts';
import type { Fluid, GameEvent, Limit, MaterialId, SlotId } from '../../sim/index.ts';
import type { Patches } from '../../world/car/patches.ts';
import type { Handwork } from '../../world/car/patches/handwork.ts';
import { roundWheels } from '../../world/car/patches/strands.ts';
import type { Stage } from '../../world/render/stage.ts';
import { clamp } from '../ease.ts';
import type { Goal, Hint, Job } from '../job.ts';
import type { Limb, Side } from '../limb.ts';
import type { Model } from '../model.ts';
import { AHEAD, RIGHT } from '../stand.ts';
import type { Doing, Under, Verb } from '../verbs/verb.ts';
import type { Verbs } from '../verbs/verbs.ts';
import type { Head } from '../verbs/feel/head.ts';
import { Shakes } from '../verbs/feel/shakes.ts';
import type { Parts } from '../verbs/pull.ts';
import { Strand } from './between.ts';
import { Falls } from './falls.ts';
import { Lying, roomFor, shared } from './lying.ts';
import { neatOf } from './neat.ts';
import { Beside, Peeling } from './peel.ts';
import { Site } from './site.ts';
import { lyingAt, Smearing, strokeFor } from './strokes.ts';
import type { Stroke } from './strokes.ts';
import { STUFFS, toolOf, wayFor } from './stuffs.ts';

export interface PatchingOptions {
  readonly verbs: Verbs;
  readonly stage: Stage;
  /** The pack `materials`. */
  readonly pack: Model;
  readonly parts: Parts;
  /** Those of the car the hands are on. */
  readonly patches: () => Patches | null;
  readonly head?: Head;
  /** The last one of it is used up. */
  readonly used?: (stuff: MaterialId) => void;
}

const UP = new Vector3(0, 1, 0);
/** Metres from the eye to where a hand still gets, over what it holds something while nobody presses, and in front of it. */
const [FAR, HANGS, WAITS] = [1.45, 0.035, 0.04];
/** Metres by which a place counts as further away for each other one that such a thing would rather go to. */
const RATHER = 0.035;
/** Metres from where the pointer is to a place that is meant although something else is in front of it. */
const BESIDE = 0.032;
/** And by how much a place on another part has to be the better one. */
const OTHER = 0.05;
/** Metres a ray may go past a tear and still mean it, and past the part that has it, to be worth a closer look. */
const [GRAZES, ROUND] = [0.02, 0.12];
/** Seconds: the fingers close, they open again, and nobody waits any longer for a hand on its way. */
const [CLOSES, OPENS, LATE] = [0.13, 0.12, 0.6];
const THERE = 0.007;
/** Metres round the middle of an open filler that go in, and up and down from it. */
const [NECK, DEEP] = [0.035, 0.12];
/** Life above which nothing has happened to it yet. */
const FRESH = 0.97;
/** Metres to the right of the nose from which on the other hand takes it, and seconds until it has it. */
const [ASIDE, PASSES] = [{ left: -0.03, right: 0.03 }, 0.26];
/** Metres to its own side that a hand waits beside what the pointer is on. */
const BY = 0.025;
/** Metres from which one looks at what one does. Any nearer, and the dish is in the way. */
const CLOSE = 0.6;
/** Seconds between two times that somebody chews. */
const CHEWS = 0.36;
/** Metres from the eye to the mouth: down, and ahead. */
const MOUTH = [0.165, 0.2] as const;

const m = new Matrix4();

/** What somebody is at. */
interface AtWork {
  readonly stuff: MaterialId;
  readonly slot: SlotId;
  readonly stroke: Stroke;
  /** Seconds since the last thing one does to it began, or null while one still works at it. */
  ends: number | null;
  /** What was last shown of it. */
  seen: number;
}

/** Where one puts something, and what lies there already and only gets tied down. */
interface Place {
  readonly site: Site;
  readonly on: Handwork | null;
  /** Metres it is away from what the pointer is on, and more for places such a thing is no good for. */
  far: number;
}

export class Patching implements Verb {
  readonly id = 'patching';
  /** What lies in front of a part is meant before it. */
  readonly feels = true;
  readonly verbs: Verbs;
  readonly falls: Falls;
  readonly #stage: Stage;
  readonly #pack: Model;
  readonly #parts: Parts;
  readonly #patches: () => Patches | null;
  readonly #head: Head | null;
  readonly #used: (stuff: MaterialId) => void;
  readonly #strand: Strand;
  readonly #things = new Map<MaterialId, Lying>();
  readonly #peeling: Peeling;
  #at: AtWork | null = null;
  /** What is in the hand and wants something done to it first, and for how many more seconds. */
  #chews: { stuff: MaterialId; left: number } | null = null;
  #there = false;
  /** The hand that has it, and by how much it has come over from the other one. */
  #side: Side = 'right';
  #passes = 1;
  /** Which parts of the car lay on the cloth when somebody last looked for room there. */
  #crowd = '';
  #dt = 0;
  /** What gives up just now, where, and for how long already. */
  readonly #ends: { readonly at: Vector3; readonly why: Limit; readonly stuff: MaterialId; t: number }[] = [];

  constructor({ verbs, stage, pack, parts, patches, head, used = () => {} }: PatchingOptions) {
    [this.verbs, this.#stage, this.#pack, this.#parts, this.#patches, this.#head, this.#used] = [verbs, stage, pack, parts, patches, head ?? null, used];
    [this.#strand, this.falls] = [new Strand(stage), new Falls(stage, verbs)];
    // Nobody means a bolt through a roll of tape that lies in front of it.
    const { ways } = verbs;
    const [bolt, meant] = [ways.under.bind(ways), ways.meant.bind(ways)];
    ways.under = (ray, near, like = null) => (like === null && this.lying(ray) !== null ? null : bolt(ray, near, like));
    ways.meant = (ray) => (this.lying(ray) === null ? meant(ray) : null);
    for (const stuff of Object.keys(STUFFS)) verbs.add(new Putting(this, stuff));
    this.#peeling = new Peeling(this, this.#strand);
    verbs.add(this.#peeling);
    verbs.add(new Beside(this.#peeling));
    verbs.add(this);
  }

  get work(): Verbs['work'] {
    return this.verbs.work;
  }

  get patches(): Patches | null {
    return this.#patches();
  }

  // ---- What lies there

  /** Somebody has fetched it. */
  lay(stuff: MaterialId): void {
    if (this.#things.has(stuff) || STUFFS[stuff] === undefined) return;
    const thing = new Lying(stuff, this.#stage, this.#pack, this.verbs.player.pointer);
    this.#things.set(stuff, thing);
    this.#lays();
    thing.show(0, this.work.limbs.right, 1, this.verbs.bench.cloth);
  }

  /** Each where there is room for it. What is in the way of a part of the car that somebody lays there is shoved aside. */
  #lays(anew = false): void {
    if (!this.#there) return;
    const parts = this.#parts.layout.all.filter(({ on }) => on === 'cloth');
    this.#crowd = parts.map(({ what }) => what).join();
    const things = [...this.#things.values()].sort((a, b) => b.size[0] * b.size[1] - a.size[0] * a.size[1]);
    if (anew) for (const thing of things) thing.plot = null;
    for (const thing of things) {
      if (thing.plot !== null && !parts.some((one) => shared(one, thing.plot!) > 1e-5)) continue;
      const others = things.flatMap(({ plot }) => (plot === null || plot === thing.plot ? [] : [plot]));
      thing.lies(roomFor(thing.size, parts, others), [...parts, ...others], this.verbs);
    }
  }

  /** What has been fetched, for a save. */
  get fetched(): readonly MaterialId[] {
    return [...this.#things.keys()];
  }

  /** It goes back to where it came from. */
  clear(stuff?: MaterialId): void {
    for (const [name, thing] of this.#things) {
      if (stuff !== undefined && name !== stuff) continue;
      thing.gone();
      this.#things.delete(name);
    }
  }

  lying(ray: Ray, held = false): Lying | null {
    let [best, far] = [null as Lying | null, Infinity];
    for (const thing of this.#things.values()) {
      if (thing.piece.held && thing.rest === null && !held) continue;
      const at = thing.under(ray);
      if (at !== null && at < far) [best, far] = [thing, at];
    }
    return best;
  }

  /** What is in the hand. */
  get held(): Lying | null {
    for (const thing of this.#things.values()) if (thing.piece.held) return thing;
    return null;
  }

  /** A press on something that lies there: takes it, or puts back what came from there. */
  grab({ ray }: Under): Doing | null {
    const thing = this.lying(ray, true);
    if (thing === null) return null;
    if (thing.piece.held) this.verbs.take(null);
    else {
      if (this.verbs.tool !== null) this.verbs.take(null);
      this.work.start(new Fetches(this, thing, false));
    }
    return { click: { spec: { within: Infinity, slop: Infinity } } };
  }

  hover({ ray }: Under): Hint | null {
    const thing = this.lying(ray);
    if (thing === null) return null;
    return (into) => {
      const { piece } = thing;
      thing.hand(this.work.limbs.right, piece.home, into, { closed: 0, where: `at ${thing.stuff}` });
      into.at.addScaledVector(into.out, WAITS);
    };
  }

  /** The hand is round it. */
  has(thing: Lying): void {
    [this.#side, this.#passes] = ['right', 1];
    this.verbs.take(toolOf(thing.stuff));
    thing.piece.held = true;
    this.work.note('took', thing.stuff);
    const { first } = STUFFS[thing.stuff]!;
    if (first === undefined) return;
    this.#chews = { stuff: thing.stuff, left: first };
    this.work.then(new Chews(this, thing));
  }

  /** In the mouth. False when it is ready. */
  chew(dt: number): boolean {
    const chews = this.#chews;
    if (chews === null) return false;
    const before = chews.left;
    chews.left -= dt;
    if (Math.floor(before / CHEWS) !== Math.floor(chews.left / CHEWS)) this.work.foley.part.stick(0.03, 'rubber', this.mouth().toArray());
    if (chews.left <= 0) this.#chews = null;
    return this.#chews !== null;
  }

  mouth(): Vector3 {
    return this.verbs.player.rig.eye.clone().addScaledVector(UP, -MOUTH[0]).addScaledVector(AHEAD, MOUTH[1]);
  }

  // ---- What one does with it

  /** The one that has it. */
  get limb(): Limb {
    return this.work.limbs[this.#side];
  }

  /** Whoever works to the left of their nose does it with the left hand, or has an arm across all of it. */
  passes(at: Vector3 | null): Side {
    const { eye, crane } = this.verbs.player.rig;
    const aside = at === null ? 1 : at.clone().sub(eye).add(crane.by).dot(RIGHT);
    const side = this.#at !== null ? this.#side : aside < ASIDE.left ? 'left' : aside > ASIDE.right ? 'right' : this.#side;
    if (side !== this.#side) {
      this.#side = side;
      this.#passes = 0;
    }
    return side;
  }

  /** Where the hand has it while nobody presses. */
  hangs({ at, far, ray }: Under, higher: number, into: Goal): void {
    const thing = this.held;
    if (thing === null) return;
    const over = far < FAR ? at.clone() : ray.at(0.8, new Vector3());
    over.addScaledVector(UP, HANGS + higher).addScaledVector(RIGHT, this.#side === 'left' ? -BY : BY);
    thing.hand(this.limb, lyingAt(over, UP.clone().addScaledVector(AHEAD, -0.7), m), into, { closed: 1, where: `with ${thing.stuff}`, leans: false });
  }

  /** An open filler under the pointer. Whatever goes in there is gone. */
  #filler(at: Vector3): Fluid | null {
    const { spec, car, game: { content } } = this.verbs.rules;
    for (const [fluid, { filler }] of Object.entries(spec.fluids) as [Fluid, { filler: SlotId }][]) {
      // The tank is at the other end of the car.
      if (this.verbs.view.part(filler) === null || (car.parts[filler]!.fitted && content.kinds[car.parts[filler]!.kind]!.lid === true)) continue;
      const neck = this.verbs.view.at(filler, new Vector3());
      if (Math.hypot(at.x - neck.x, at.z - neck.z) < NECK && Math.abs(at.y - neck.y) < DEEP) return fluid;
    }
    return null;
  }

  /** The place that is meant: on that part, or one right beside where the pointer is, if such a thing would much rather go there. */
  #siteFor({ slot, at, far, ray }: Under, stuff: MaterialId): Place | null {
    const { patches, verbs: { view, rules } } = this;
    if (patches === null) return null;
    let best: Place | null = null;
    for (const [other, { places }] of Object.entries(rules.spec.slots)) {
      if (places.length === 0 || view.part(other) === null || ((other !== slot || far > FAR) && !this.#beside(other, at, patches) && !this.#grazed(other, ray, far, patches))) continue;
      const found = this.#bestOn(other, ray, stuff, patches);
      if (found === null) continue;
      if (other !== slot) found.far += OTHER;
      if (best === null || found.far < best.far) best = found;
    }
    return best;
  }

  /** Whether one of its places is there. A belt is wherever its wheels are. */
  #beside(slot: SlotId, at: Vector3, patches: Patches): boolean {
    return patches.spots(slot).some(({ place, at: spot }) => {
      const here = patches.on(slot, place)!.worldToLocal(at.clone());
      const wheels = place === 'link' ? patches.bed(slot, place, 'wrap')?.wheels ?? null : null;
      if (wheels !== null) return Math.abs(here.z) < BESIDE && wheels.some(({ x, y, r }) => Math.hypot(here.x - x, here.y - y) < r + 0.01);
      return spot.distanceTo(here) < BESIDE;
    });
  }

  /** Whether a ray goes past one of its places before it comes to anything else: a tear stands higher than the hose it is in, once that has fallen in. */
  #grazed(slot: SlotId, ray: Ray, far: number, patches: Patches): boolean {
    return patches.spots(slot).some(({ place, at }) => {
      const on = patches.on(slot, place)!;
      const meant = (spot: Vector3, within: number) => ray.distanceToPoint(on.localToWorld(spot)) < within && spot.distanceTo(ray.origin) < Math.min(far, FAR);
      if (!meant(at.clone(), ROUND)) return false;
      const { bed, hurt: { u, v } } = patches.bed(slot, place, 'wrap')!;
      const tear = new Vector3();
      bed.on(u, v, 0, tear, new Vector3());
      return meant(tear, GRAZES);
    });
  }

  #bestOn(slot: SlotId, ray: Ray, stuff: MaterialId, patches: Patches): Place | null {
    const { rules, player } = this.verbs;
    if (rules.covered(slot)) return null;
    const { likes, ties } = STUFFS[stuff]!;
    // Somebody ties down what is there already.
    const { patch } = rules.part(slot);
    const there = ties === true && patch !== null && patch.life > 0 && STUFFS[patch.material]?.ties !== true ? patches.workOn(slot) : null;
    const begun = patches.begun.get(slot);
    let best: Place | null = null;
    for (const { place } of patches.spots(slot)) {
      if (begun !== undefined && begun.stuff === stuff && place !== begun.place) continue;
      const where = patches.bed(slot, place, wayFor(stuff, place));
      if (where === null) continue;
      const site = new Site({ slot, place }, patches.on(slot, place)!, where, player.pointer, player.rig.eye);
      const { u, v } = site.touches(ray);
      const beside = where.wheels !== null && place === 'link' ? 0 : ray.distanceToPoint(site.on(u, v, 0));
      const far = beside + RATHER * (likes.includes(place) ? likes.indexOf(place) : likes.length) - (there?.place === place ? 1 : 0);
      if (best === null || far < best.far) best = { site, far, on: there !== null && there.place === place && where.bed.round ? there : null };
    }
    return best;
  }

  /** Somebody presses with it on something. */
  puts(stuff: MaterialId, under: Under, press: Press): Doing {
    const { work } = this;
    const nothing: Doing = { click: { spec: {} } };
    if (this.#chews !== null) return nothing;
    this.passes(under.at);
    const now = this.#at;
    // Whoever takes hold again goes on, wherever on that part they do.
    if (now !== null && now.ends === null && (now.slot === under.slot || now.stroke.site.on(0, 0, 0).distanceTo(under.at) < 0.09)) {
      const doing = now.stroke.press(press);
      if (!work.busy) work.start(new Puts(this));
      return doing;
    }
    if (now !== null) this.#concludes();
    const fluid = under.far < FAR ? this.#filler(under.at) : null;
    if (fluid !== null) {
      work.start(this.#shakes(under, () => {}));
      this.#stirs(fluid, stuff, under.at);
      return nothing;
    }
    const found = under.lies ? null : this.#siteFor(under, stuff);
    if (found === null) {
      work.start(this.#shakes(under, () => work.foley.cloth(0.07)));
      return nothing;
    }
    const { site, on } = found;
    const stroke = strokeFor(wayFor(stuff, site.place), stuff, site, work.foley, on);
    const begun = this.patches!.begun.get(site.slot);
    const own = on === null ? begun ?? this.#fresh(site.slot) : begun?.over;
    if (own?.stuff === stuff && own.place === site.place) stroke.goesOn(own);
    else if (stuff === 'egg' && stroke instanceof Smearing) {
      work.foley.knock('glass', 0.22, under.at.toArray());
      stroke.spills(press);
    }
    this.#at = { stuff, slot: site.slot, stroke, ends: null, seen: -1 };
    work.start(new Puts(this));
    return stroke.press(press);
  }

  /** What somebody has only just put there can have some more of the same. Whatever has got old is begun anew. */
  #fresh(slot: SlotId): Handwork | null {
    return (this.verbs.rules.part(slot).patch?.life ?? 0) > FRESH ? this.patches!.workOn(slot) : null;
  }

  #shakes(under: Under, sounds: () => void): Job {
    return Object.assign(new Shakes((higher, into) => this.hangs(under, higher, into), sounds), { side: this.#side });
  }

  #stirs(fluid: Fluid, stuff: MaterialId, at: Vector3): void {
    this.work.foley.liquid.splash(0.08, at.toArray());
    if (this.verbs.rules.act({ type: 'fluid.stir', fluid, material: stuff }) === null) this.#spends(stuff);
  }

  /** Where the hand is with it now. False when there is nothing more to do. */
  works(dt: number, into: Goal): boolean {
    const now = this.#at;
    const thing = this.held;
    if (now === null || thing === null) return false;
    const { stroke } = now;
    const { rig } = this.verbs.player;
    if (now.ends !== null) {
      now.ends += dt;
      if (!stroke.finish(now.ends, rig.eye)) {
        this.#concludes();
        return false;
      }
    } else {
      stroke.step(dt);
      if (!stroke.down && stroke.rests > stroke.lingers) now.ends = stroke.holds ? 0 : null;
      if (!stroke.down && stroke.rests > stroke.lingers && now.ends === null) {
        this.#concludes();
        return false;
      }
    }
    if (stroke.changes !== now.seen) {
      now.seen = stroke.changes;
      this.patches?.under(now.slot, stroke.work);
    }
    thing.hand(this.limb, stroke.hand(m), into, { closed: 1, where: `patch ${now.slot}` });
    return true;
  }

  /** It is as good as it gets, or it never was one. */
  #concludes(): void {
    const now = this.#at;
    if (now === null) return;
    this.#at = null;
    this.#strand.hide();
    const { stroke, slot, stuff } = now;
    const { patches, verbs: { rules }, work } = this;
    const { where: { bed, hurt } } = stroke.site;
    if (!stroke.holds) return this.#falls(now);
    const { on } = stroke;
    const own = on === null ? stroke.work : stroke.work.over!;
    const { care } = neatOf(own, { ...hurt, round: bed.round, radius: bed.radius });
    const before = rules.part(slot).patch;
    const refused = rules.act(on === null || before === null
      ? { type: 'patch.put', slot, material: stuff, place: stroke.site.place, care }
      // What was there before is no better for it, and no younger: it only stays where it is.
      : { type: 'patch.put', slot, material: before.material, place: before.place, tie: stuff, care: before.care * (0.4 + 0.6 * before.life) });
    if (refused !== null) return this.#falls(now);
    patches?.done(slot, stroke.work);
    work.note('patched', slot);
    this.#spends(stuff);
  }

  #falls({ slot, stroke, stuff }: AtWork): void {
    const mesh = this.patches?.meshOn(slot) ?? null;
    if (mesh !== null && stroke.marks.length > 0) this.falls.from(mesh, stuff);
    this.patches?.under(slot, null);
    this.work.note('falls off', slot);
  }

  /** So much of it is on the car now. A roll stays in the hand, and whoever took a piece has none any more. */
  #spends(stuff: MaterialId): void {
    const { takes, single } = STUFFS[stuff]!;
    const thing = this.#things.get(stuff);
    if (thing === undefined || (takes === 'take' && single !== true)) return;
    thing.piece.stays();
    if (single === true) {
      this.clear(stuff);
      this.#used(stuff);
    }
    if (this.verbs.tool === toolOf(stuff)) this.verbs.take(null);
  }

  // ---- What the car says

  hear(event: GameEvent): void {
    if (event.type !== 'patch.failed' || !this.#there) return;
    const at = this.#where(event.slot);
    this.#ends.push({ at, why: event.why, stuff: event.material, t: 0 });
    const { foley } = this.work;
    const spot = at.toArray();
    if (event.why === 'pressure') {
      foley.part.pop(0.12, 'rubber', spot);
      foley.liquid.splash(0.2, spot);
      this.work.crumbs(at, 14, 1.6);
      const mesh = this.patches?.meshOn(event.slot);
      if (mesh != null) this.falls.from(mesh, event.material, at.clone().sub(this.verbs.view.root.position).setY(0).normalize().multiplyScalar(0.5).setY(1.7));
    } else if (event.why === 'shaking') {
      foley.paper.snap(spot);
      this.work.crumbs(at, 8, 1.2);
    } else foley.liquid.splash(0.08, spot);
  }

  #where(slot: SlotId): Vector3 {
    const at = new Vector3();
    const { patches, verbs: { view } } = this;
    const mesh = patches?.meshOn(slot);
    if (mesh?.geometry.boundingSphere != null) return mesh.localToWorld(at.copy(mesh.geometry.boundingSphere.center));
    return view.leaksAt(slot, at, new Vector3()) ? at : view.at(slot, at);
  }

  /** What one hears of it as long as it takes. */
  #dies(dt: number): void {
    const { foley } = this.work;
    for (const end of [...this.#ends]) {
      const [before, spot] = [end.t, end.at.toArray()];
      end.t += dt;
      const every = (seconds: number): boolean => Math.floor(end.t / seconds) !== Math.floor(before / seconds);
      if (end.why === 'heat') {
        foley.air.hiss(0.25 * Math.max(0, 1 - end.t / 5), 1.2, spot);
        if (every(0.8)) foley.liquid.drip(4, 'concrete', spot);
      } else if (end.why === 'pressure') foley.air.steam(0.6 * Math.max(0, 1 - end.t / 1.4), spot);
      else if (end.why !== 'shaking' && every(0.45)) foley.liquid.drip(3, 'concrete', spot);
      if (end.t > 5) this.#ends.splice(this.#ends.indexOf(end), 1);
    }
  }

  // ---- Every frame

  frame(dt: number): void {
    this.#dt = dt;
    const now = this.#at;
    if (now === null || now.ends !== null || this.#head === null) return;
    // One looks at what one does.
    this.#head.wish(this.#head.closer(now.stroke.site.on(0, 0, 0), CLOSE));
  }

  step(dt: number): void {
    this.#dies(dt);
    this.falls.step(dt);
    // Somebody has gone away in the middle of it. It waits.
    if (this.#at !== null && !this.work.busy) this.#lets();
  }

  show(): void {
    const left = this.#at?.stroke.left ?? 1;
    this.#passes = Math.min(1, this.#passes + this.#dt / PASSES);
    const from = this.#passes < 1 ? { limb: this.work.limbs[this.#side === 'left' ? 'right' : 'left'], share: this.#passes } : null;
    const { cloth } = this.verbs.bench;
    if (this.#crowd !== this.#parts.layout.all.filter(({ on }) => on === 'cloth').map(({ what }) => what).join()) this.#lays();
    for (const thing of this.#things.values()) thing.show(this.#dt, this.limb, left, cloth, from);
    const now = this.#at;
    if (now !== null && now.stroke.between !== null) this.#strand.show(now.stuff, now.stroke.way, now.stroke.between);
    else if (!this.#peeling.busy) this.#strand.hide();
  }

  #lets(): void {
    const now = this.#at;
    this.#at = null;
    this.#strand.hide();
    if (now === null) return;
    if (now.stroke.marks.length > 2) this.patches?.under(now.slot, now.stroke.work);
    else this.patches?.under(now.slot, null);
  }

  // ---- Comings and goings

  /** What is begun hangs there until somebody goes on with it. */
  putDown(): boolean {
    if (this.#at !== null && this.#at.stroke.holds && this.#at.stroke.end !== null && !this.#at.stroke.down) this.#concludes();
    else this.#lets();
    this.#chews = null;
    const thing = this.held;
    if (thing === null) return false;
    this.passes(null);
    this.work.start(new Fetches(this, thing, true));
    return true;
  }

  moved(): void {
    this.#lays(true);
  }

  leaves(): void {
    this.#there = false;
    this.#at = null;
    this.#chews = null;
    this.#ends.length = 0;
    this.#strand.hide();
    this.falls.clear();
    this.clear();
  }

  recall(): void {
    this.#there = true;
    this.#at = null;
    this.#chews = null;
    this.#ends.length = 0;
    this.#strand.hide();
    this.falls.clear();
    for (const thing of this.#things.values()) thing.piece.stays();
    this.moved();
  }

  /** `on:tape` lies there, `patch:hose_top` is where something is put on it, `hurt:hose_top` where it needs that. */
  point(name: string): Vector3 | null {
    const [what, which = '', place] = name.split(':');
    if (what === 'on') {
      const thing = this.#things.get(which);
      if (thing === undefined) return null;
      const { eye } = this.verbs.player.rig;
      // Any corner of it that shows.
      return thing.places.find((at) => this.lying(new Ray(eye.clone(), at.clone().sub(eye).normalize()), true) === thing) ?? thing.places[0]!;
    }
    const { patches, verbs: { player } } = this;
    if ((what !== 'patch' && what !== 'hurt') || patches === null) return null;
    const spot = patches.spots(which).find((one) => place === undefined || one.place === place);
    const where = spot === undefined ? null : patches.bed(which, spot.place, 'smear');
    if (spot === undefined || where === null) return null;
    const site = new Site({ slot: which, place: spot.place }, patches.on(which, spot.place)!, where, player.pointer, player.rig.eye);
    const sees = (at: Vector3): Under => this.verbs.under(new Ray(player.rig.eye.clone(), at.clone().sub(player.rig.eye).normalize()));
    if (where.wheels !== null) {
      const round = Array.from({ length: 24 }, (_, i) => {
        const at = new Vector3();
        roundWheels(where.wheels!, i / 24, at, new Vector3());
        return site.part.localToWorld(at);
      });
      return round.find((at) => sees(at).far > at.distanceTo(player.rig.eye) - 0.01) ?? round[0]!;
    }
    const { u, v } = where.hurt;
    if (what === 'hurt') return site.on(u, where.bed.round ? site.facing(u, site.toEye(site.middle(u))) : v, 0);
    // As near to the middle of it as one sees that part, and nothing before it.
    const { bed } = where;
    const near = clamp(u, bed.low, bed.high);
    const places = [0, 0.006, -0.006, 0.012, -0.012, 0.02, -0.02, 0.035, -0.035].flatMap((du) => (bed.round ? [0, 1, -1, 2, -2, 3] : [0, 0.007, -0.007, 0.015, -0.015, 0.025, -0.025]).map((dv) => ({ u: near + du, v: (bed.round ? site.facing(near, site.toEye(site.middle(near))) : v) + dv })))
      .sort((a, b) => Math.hypot(a.u - near, (a.v - v) * (bed.round ? 0.01 : 1)) - Math.hypot(b.u - near, (b.v - v) * (bed.round ? 0.01 : 1))).map((one) => site.on(one.u, one.v, 0));
    return places.find((at) => {
      const under = sees(at);
      return under.slot === which && under.at.distanceTo(at) < 0.02;
    }) ?? site.on(near, v, 0);
  }

  /** For a test: what somebody is at, and how. */
  get now(): { readonly slot: SlotId; readonly stuff: MaterialId; readonly work: Handwork; readonly rests: number; readonly ends: boolean } | null {
    const now = this.#at;
    return now === null ? null : { slot: now.slot, stuff: now.stuff, work: now.stroke.work, rests: now.stroke.rests, ends: now.ends !== null };
  }
}

/** Goes and gets it, or puts it back. */
class Fetches implements Job {
  readonly side = 'right';
  readonly #host: Patching;
  readonly #thing: Lying;
  readonly #back: boolean;
  #time = 0;
  #there = false;

  constructor(host: Patching, thing: Lying, back: boolean) {
    [this.#host, this.#thing, this.#back] = [host, thing, back];
  }

  step(dt: number, into: Goal): boolean {
    const { work } = this.#host;
    const { piece, stuff } = this.#thing;
    this.#time += dt;
    const where = `${this.#back ? 'home' : 'take'} ${stuff}`;
    if (!this.#there) {
      this.#thing.hand(work.limbs.right, piece.home, into, { closed: this.#back ? 1 : 0, where });
      if (this.#back) this.#thing.settles(dt);
      if (!work.there(THERE) && this.#time < LATE) return true;
      [this.#there, this.#time] = [true, 0];
      const at = piece.home.elements.slice(12, 15) as [number, number, number];
      if (this.#back) {
        work.foley.part.set('car', 0.07, piece.spec.sounds, at);
        piece.held = false;
      } else work.foley.cloth(0.16, at);
    }
    this.#thing.hand(work.limbs.right, piece.home, into, { closed: this.#back ? 0 : 1, where });
    if (!this.#back) this.#thing.settles();
    if (this.#time < (this.#back ? OPENS : CLOSES)) return true;
    if (!this.#back) this.#host.has(this.#thing);
    return false;
  }

  leave(): void {
    if (this.#back) this.#thing.piece.drop();
  }
}

/** The hand waits before the mouth. */
class Chews implements Job {
  readonly side = 'right';
  readonly #host: Patching;
  readonly #thing: Lying;

  constructor(host: Patching, thing: Lying) {
    [this.#host, this.#thing] = [host, thing];
  }

  step(dt: number, into: Goal): boolean {
    const { work } = this.#host;
    this.#thing.hand(work.limbs.right, lyingAt(this.#host.mouth(), UP, m), into, { closed: 1, where: 'chews', leans: false });
    return this.#host.chew(dt);
  }

  leave(): void {}
}

class Puts implements Job {
  readonly side: Side;
  readonly #host: Patching;

  constructor(host: Patching) {
    [this.#host, this.side] = [host, host.limb.side];
  }

  step(dt: number, into: Goal): boolean {
    return this.#host.works(dt, into);
  }

  leave(): void {}
}

/** With one of these things in the hand. */
class Putting implements Verb {
  readonly id: string;
  readonly tool: string;
  readonly #host: Patching;
  readonly #stuff: MaterialId;
  #under: Under | null = null;

  constructor(host: Patching, stuff: MaterialId) {
    [this.#host, this.#stuff, this.id, this.tool] = [host, stuff, `put ${stuff}`, toolOf(stuff)];
  }

  grab(under: Under, press: Press): Doing | null {
    return this.#host.grab(under) ?? this.#host.puts(this.#stuff, under, press);
  }

  hover(under: Under): Hint {
    this.#under = under;
    const side = this.#host.passes(under.far < FAR ? under.at : null);
    return Object.assign((into: Goal) => this.#host.hangs(this.#under!, 0, into), { side });
  }
}

