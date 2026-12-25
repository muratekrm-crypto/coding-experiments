/**
 * Taking it off again. What was wound comes off turn by turn, the last one first; what was smeared or stuffed comes
 * in one go. Glue, crumbs and stains stay.
 */
import { Mesh, Raycaster, Vector3 } from 'three';
import type { Intersection, Ray } from 'three';
import type { SlotId } from '../../sim/index.ts';
import type { Handwork } from '../../world/car/patches/handwork.ts';
import { turnsOf } from '../../world/car/patches/handwork.ts';
import { clamp } from '../../world/car/sums.ts';
import type { Goal, Hint, Job } from '../job.ts';
import { PINCH, STRAP } from '../holds.ts';
import type { Side } from '../limb.ts';
import { Arm } from '../verbs/feel/arm.ts';
import type { Doing, Under, Verb } from '../verbs/verb.ts';
import type { Strand } from './between.ts';
import type { Patching } from './patching.ts';
import { Site } from './site.ts';

/** Metres somebody pulls until all of it is off, and until what was stuck there gives. */
const [UNWINDS, GIVES] = [0.11, 0.05];
/** Metres beside it that still mean it. */
const NEAR = 0.006;
/** Metres beside it a hand waits. */
const BESIDE = 0.1;
const FINE = 1e-4;

const caster = new Raycaster();

/** Metres along a ray to a mesh that nobody can point at otherwise. */
function farTo(mesh: Mesh, ray: Ray): number | null {
  const found: Intersection[] = [];
  caster.ray.copy(ray);
  Mesh.prototype.raycast.call(mesh, caster, found);
  return found.length === 0 ? null : Math.min(...found.map(({ distance }) => distance));
}

interface Peels {
  readonly slot: SlotId;
  readonly work: Handwork;
  readonly site: Site;
  readonly from: Vector3;
  readonly to: Vector3;
  /** It was only begun, and the rules have never heard of it. */
  readonly begun: boolean;
  share: number;
  speed: number;
}

export class Peeling implements Verb {
  readonly id = 'peeling';
  readonly #host: Patching;
  readonly #strand: Strand;
  #now: Peels | null = null;

  constructor(host: Patching, strand: Strand) {
    [this.#host, this.#strand] = [host, strand];
  }

  get busy(): boolean {
    return this.#now !== null;
  }

  /** Whether the pointer is on what was put there, and not beside it on the part. */
  #meant({ slot: under, at, far, ray }: Under): { readonly slot: SlotId; readonly work: Handwork; readonly begun: boolean } | null {
    const { patches, verbs: { rules } } = this.#host;
    if (patches === null || far > 1.3) return null;
    const strung = this.#strung(ray, far + NEAR);
    const slot = strung ?? under;
    if (slot === null) return null;
    const begun = patches.begun.get(slot);
    const work = begun ?? (rules.part(slot).patch === null ? null : patches.workOn(slot));
    const mesh = patches.meshOn(slot);
    if (work == null || mesh === null) return null;
    if (strung !== null) return { slot, work, begun: begun !== undefined };
    const box = mesh.geometry.boundingBox?.clone().expandByScalar(NEAR);
    return box?.containsPoint(mesh.worldToLocal(at.clone())) === true ? { slot, work, begun: begun !== undefined } : null;
  }

  /** What is strung where a part is missing has nothing behind it that would be called like it. */
  #strung(ray: Ray, far: number): SlotId | null {
    const { patches, verbs: { rules } } = this.#host;
    for (const [slot, { fitted, patch }] of Object.entries(rules.car.parts)) {
      const mesh = fitted || patch?.place !== 'link' ? null : patches!.meshOn(slot);
      const hit = mesh === null ? null : farTo(mesh, ray);
      if (hit !== null && hit < far) return slot;
    }
    return null;
  }

  grab(under: Under): Doing | null {
    const { patches, verbs: { player }, work: { foley } } = this.#host;
    const meant = this.#meant(under);
    if (patches === null || meant === null) return null;
    const where = patches.bed(meant.slot, meant.work.place, meant.work.way);
    if (where === null) return null;
    const site = new Site({ slot: meant.slot, place: meant.work.place }, patches.on(meant.slot, meant.work.place)!, where, player.pointer, player.rig.eye);
    this.#now = { ...meant, site, from: under.at.clone(), to: under.at.clone(), share: 0, speed: 0 };
    this.#host.work.start(new Pulls(this, this.#host, under.at, site.toEye(under.at)));
    foley.cloth(0.1, under.at.toArray());
    return {
      pull: {
        spec: { at: under.at },
        move: ({ moved, speed }) => this.#pulls(moved ?? new Vector3(), speed),
        end: () => this.#lets(), cancel: () => this.#lets(),
      },
    };
  }

  /** A hand that waits beside it, or nobody would ever see what they once did there: they point at it to have a look. */
  beside(under: Under): Hint | null {
    const meant = this.#meant(under);
    if (meant === null) return null;
    const { work, verbs: { player: { rig } } } = this.#host;
    const back = rig.eye.clone().sub(under.at).normalize();
    const { side } = new Arm(work, under.at, PINCH, back);
    const right = new Vector3(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
    const at = under.at.clone().addScaledVector(back, 0.02).addScaledVector(right, side === 'left' ? -BESIDE : BESIDE);
    const arm = new Arm(work, at, PINCH, back);
    return Object.assign((into: Goal) => arm.put(into, at, { hold: STRAP, closed: 0.2, where: `at patch ${meant.slot}` }), { side: arm.side });
  }

  #pulls(moved: Vector3, speed: number): void {
    const now = this.#now;
    if (now === null) return;
    now.to.copy(now.from).add(moved);
    now.speed = speed;
    const { work, slot } = now;
    const { patches } = this.#host;
    if (work.way === 'wrap' || work.way === 'tie') {
      const turns = Math.max(1, turnsOf(work));
      const share = clamp(moved.length() / (UNWINDS + 0.035 * turns));
      if (share <= now.share) return;
      now.share = share;
      // A knot has to go before anything else does.
      const { over: _, ...own } = work;
      const left = Math.max(2, 2 * Math.round((work.marks.length / 2) * (1 - share)));
      patches!.under(slot, { ...own, marks: work.marks.slice(0, left), end: null });
      if (share >= 1) this.#off();
    } else if (moved.length() > GIVES) this.#off();
  }

  #off(): void {
    const now = this.#now;
    if (now === null) return;
    const { slot, work, begun, from } = now;
    const { patches, verbs: { rules }, work: hands, falls } = this.#host;
    const mesh = patches!.meshOn(slot);
    if (mesh !== null && work.way !== 'wrap' && work.way !== 'tie') falls.from(mesh, work.stuff, new Vector3(0, 0.6, 0));
    this.#now = null;
    this.#strand.hide();
    patches!.under(slot, null);
    if (!begun) rules.act({ type: 'patch.off', slot });
    hands.foley.part.pop(0.04, work.stuff === 'tin' ? 'sheet' : 'rubber', from.toArray());
    if (work.way !== 'tie') hands.crumbs(from, work.way === 'wrap' ? 3 : 10, 1.2);
    hands.note('peeled', slot);
  }

  /** Halfway is as good as off: nobody winds that on again, but it hangs there. */
  #lets(): void {
    const now = this.#now;
    if (now === null) return;
    if (now.share > 0.6) return this.#off();
    if (!now.begun) this.#host.patches?.under(now.slot, null);
    this.#now = null;
    this.#strand.hide();
  }

  /** Where the fingers are. */
  goes(into: Goal, arm: Arm): boolean {
    const now = this.#now;
    if (now === null) return false;
    arm.put(into, now.to, { hold: STRAP, closed: 1, where: `peels ${now.slot}` });
    return true;
  }

  step(): void {
    const now = this.#now;
    if (now === null) return;
    const { foley } = this.#host.work;
    const speed = clamp(now.speed / 900);
    now.speed *= 0.8;
    if (speed < 0.03) return;
    if (now.work.stuff === 'tape') foley.tape.pull(speed);
    else foley.hose(speed * 0.5, 0.3);
  }

  show(): void {
    const now = this.#now;
    if (now === null || (now.work.way !== 'wrap' && now.work.way !== 'tie')) return;
    const left = Math.max(1, Math.round((now.work.marks.length / 2) * (1 - now.share)));
    const { site, work } = now;
    const out = new Vector3();
    const from = site.on(work.marks[(left - 1) * 2]! * FINE, (work.from * Math.PI) / 180 + (work.round * (left - 1) * Math.PI) / 6, 0.002, out);
    if (now.share > 0.02) this.#strand.show(work.stuff, work.way, { from, out, to: now.to, pull: 0.8 });
  }

  leaves(): void {
    this.#now = null;
  }

  recall(): void {
    this.#now = null;
  }

  putDown(): boolean {
    const busy = this.#now !== null;
    this.#lets();
    return busy;
  }
}

class Pulls implements Job {
  readonly side: Side;
  readonly #peeling: Peeling;
  readonly #arm: Arm;

  constructor(peeling: Peeling, { work }: Patching, at: Vector3, back: Vector3) {
    [this.#peeling, this.#arm] = [peeling, new Arm(work, at, PINCH, back)];
    this.side = this.#arm.side;
  }

  step(_dt: number, into: Goal): boolean {
    return this.#peeling.goes(into, this.#arm);
  }

  leave(): void {}
}

/** Whoever only feels is asked before anybody who does something. So the hand that waits there has to be one of those, or it lies on it. */
export class Beside implements Verb {
  readonly id = 'beside a patch';
  readonly feels = true;
  readonly #peeling: Peeling;

  constructor(peeling: Peeling) {
    this.#peeling = peeling;
  }

  grab(): null {
    return null;
  }

  hover(under: Under): Hint | null {
    return this.#peeling.beside(under);
  }
}
