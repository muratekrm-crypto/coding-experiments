/**
 * A small bottle of water on the front of the car, with holes in its cap. A belt that slips screams
 * louder when it is wet, and one that is bad in another way goes quiet: the oldest test in the street.
 * One press: the left hand, on whose side it stands, takes it, tips it over the belt for as long as the button is down, and puts it back.
 */
import { Group, IcosahedronGeometry, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import type { Ray } from 'three';
import type { Foley } from '../../../audio/foley.ts';
import { palmAt } from '../../../hands/arm.ts';
import { leanBy } from '../../../hands/bay.ts';
import { Carried, clamp } from '../../../hands/ease.ts';
import type { Hands } from '../../../hands/hands.ts';
import { BOTTLE, HOLLOW } from '../../../hands/holds.ts';
import type { Goal, Job } from '../../../hands/job.ts';
import { dressed } from '../../../hands/things.ts';
import type { Player } from '../../camera/player.ts';
import { all, turned } from '../../corner/shape.ts';
import { Many } from '../../render/instances.ts';
import type { Stage } from '../../render/stage.ts';

const HOME = { x: 0.215, z: -1.79 } as const;
/** So much is in it when it is full, from its foot up. */
const FOOT = 0.0055;
const TALL = 0.128;
const WIDE = 0.026;
const DEGREE = Math.PI / 180;
/** The way it is held over the belt: mouth to the player's right and down. */
const TIPPED = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 118 * DEGREE);
const UPRIGHT = new Quaternion();
/** The mouth over the belt. */
const OVER = new Vector3(0.004, 0.062, -0.012);
const MOUTH = new Vector3(0, TALL * 0.6, 0);
/** Seconds water comes out at least and at most. */
const POURS = [0.45, 1.4] as const;
const DROPS = 72;
const GRAVITY = 9.8;

type Phase = 'go' | 'close' | 'over' | 'pour' | 'back' | 'leave';

interface Drop {
  readonly at: Vector3;
  readonly velocity: Vector3;
  size: number;
  left: number;
}

export interface Splashes {
  /** Water has reached the belt. */
  wet(): void;
}

export class Water {
  readonly object = new Group();
  readonly #stage: Stage;
  readonly #hands: Hands;
  readonly #player: Player;
  readonly #foley: Foley;
  readonly #rules: Splashes;
  readonly #home = new Vector3();
  readonly #inside: Mesh;
  readonly #way = new Carried();
  readonly #many: Many;
  readonly #drops: Drop[] = [];
  #next = 0;
  #chance = 7;
  #job: Pouring | null = null;
  #rests = 0;

  constructor(stage: Stage, hands: Hands, player: Player, foley: Foley, rules: Splashes) {
    [this.#stage, this.#hands, this.#player, this.#foley, this.#rules] = [stage, hands, player, foley, rules];
    const { materials } = stage;
    const outline: [number, number][] = [[0, 0.004], [WIDE * 0.62, 0], [WIDE, 0.007], [WIDE, 0.03], [WIDE * 0.93, 0.034], [WIDE * 0.93, 0.05], [WIDE, 0.054], [WIDE, 0.074], [WIDE * 0.86, 0.09], [0.012, 0.104], [0.0115, 0.112]];
    const skin = new Mesh(turned(outline, { segments: 32 }).of('resin', 'cream').geometry(), materials.glass({ tint: 0.12, clean: 0.75 }));
    const cap = all(
      turned([[0.0135, 0.1055], [0.0138, 0.119], [0.006, 0.1235], [0.0042, TALL], [0, TALL]], { segments: 24, worn: 0.5 }).of('resin', 'tomato'),
      // A paper band somebody has never got off completely.
      turned([[WIDE * 0.935, 0.0345], [WIDE * 0.945, 0.035], [WIDE * 0.945, 0.0495], [WIDE * 0.935, 0.0498]], { segments: 32, round: 0 }).of('paper', 'turquoise'),
    );
    const water = new Mesh(turned([[0, 0.0055], [WIDE * 0.9, 0.0075], [WIDE * 0.9, 0.061], [0, 0.0612]], { segments: 28 }).of('resin', 'cream').geometry(), materials.liquid({ murk: 0.5, stir: 0.05 }));
    this.#inside = water;
    this.object.add(new Mesh(cap.geometry(), materials.set()), water, skin);
    this.object.name = 'water';
    for (const mesh of this.object.children) mesh.position.y = -TALL / 2;
    stage.join(this.object);
    this.stand({ aside: 0, full: 1 });

    const drop = dressed(new IcosahedronGeometry(1, 1), { craft: 'lens', colour: 'cream', shine: 250, grain: [0.01, 0.01] });
    this.#many = new Many(drop, materials.set(), DROPS, stage.book);
    this.#many.frustumCulled = false;
    for (let i = 0; i < DROPS; i++) {
      this.#many.put(new Matrix4().makeScale(0, 0, 0));
      this.#drops.push({ at: new Vector3(), velocity: new Vector3(), size: 0, left: 0 });
    }
    this.#many.visible = false;
    stage.join(this.#many, { casts: false });

    const { free } = hands.belting;
    hands.belting.free = (press) => !this.under(press.ray) && free(press);
    player.gestures.on('pull', {
      grab: (press) => {
        if (press.mode !== 'hand' || !hands.work.here || !this.under(press.ray)) return null;
        this.#job = new Pouring(this);
        hands.work.start(this.#job);
        return { at: this.object.position.clone() };
      },
    });
  }

  /** Somebody has put it down: so many metres to the right of where it usually stands, and so much is in it. */
  stand({ aside, full }: { readonly aside: number; readonly full: number }): void {
    const [x, top] = [HOME.x - aside, 1.25];
    const down = this.#hands.bay.tris.cast(new Vector3(x, top, HOME.z), new Vector3(0, -1, 0), 0.6) ?? 0.4;
    this.#home.set(x, top - down + TALL / 2, HOME.z);
    this.#inside.scale.y = full;
    this.#inside.position.y = FOOT * (1 - full) - TALL / 2;
    this.#way.put(this.#home, new Quaternion());
    this.#show();
  }

  under(ray: Ray): boolean {
    const near = ray.closestPointToPoint(this.object.position, new Vector3()).sub(this.object.position);
    return Math.abs(near.y) < TALL * 0.55 && Math.hypot(near.x, near.z) < WIDE * 1.5;
  }

  get busy(): boolean {
    return this.#job !== null;
  }

  /** The hand is round it. */
  get reached(): boolean {
    return this.#hands.work.there(0.008);
  }

  /** Once a frame, after the player. */
  frame(dt: number): void {
    const { gestures, pointer } = this.#player;
    const { work } = this.#hands;
    const meant = !gestures.busy && this.#job === null && work.here && pointer.mode === 'hand' && this.under(pointer.ray());
    this.#rests = meant ? this.#rests + dt : 0;
    if (this.#rests > 0.12) {
      work.hint = Object.assign((into: Goal) => {
        this.hold(into);
        into.at.addScaledVector(into.out, 0.04);
        Object.assign(into, { where: 'water', closed: 0 });
      }, { side: 'left' } as const);
    }
    if (!gestures.busy) this.#job?.release();
  }

  #show(): void {
    this.object.position.copy(this.#way.at);
    this.object.quaternion.copy(this.#way.turned);
  }

  // ---- For the job

  hold(into: Goal): void {
    // The arm comes from below where the bottle stands, and from the side over the engine.
    const share = this.object.quaternion.angleTo(UPRIGHT) / TIPPED.angleTo(UPRIGHT);
    leanBy([0.2, 0.1 * share, 0.1 * share - 0.2], into.lean);
    // Seen from the bottle the hand always goes round it the same way, and the arm comes from where the shoulder is.
    const back = new Vector3(1, 0.05, -0.15).applyQuaternion(this.object.quaternion);
    const fore = this.#hands.work.limbs.left.root(into.lean).sub(this.object.position).normalize();
    palmAt(this.object.position, HOLLOW, back, fore, into, -1);
    into.where = 'hold';
    into.hold = BOTTLE;
  }

  /** The bottle is on its way: over the belt, or home. */
  send(over: boolean): void {
    this.#way.send(over ? 0.26 : 0.3, new Vector3(0, 0.05, 0), new Vector3(0, over ? 0.02 : 0.06, 0));
  }

  /** Metres it still has to go. */
  carry(dt: number, over: boolean, swill: number): number {
    if (over) {
      const turned = TIPPED.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), swill));
      this.#way.step(dt, this.#hands.belting.spot.add(OVER).sub(MOUTH.clone().applyQuaternion(turned)), turned);
    } else this.#way.step(dt, this.#home, new Quaternion());
    this.#show();
    return this.#way.left;
  }

  pour(dt: number, share: number): void {
    const mouth = this.object.localToWorld(MOUTH.clone());
    const out = MOUTH.clone().normalize().applyQuaternion(this.object.quaternion);
    this.#foley.liquid.pour(0.35 * share, 0.7, 'engine', 0, mouth.toArray());
    for (let n = dt * 95 * share + this.#roll(); n >= 1; n--) {
      const jet = out.clone().multiplyScalar(0.32 + 0.12 * this.#roll());
      jet.add(new Vector3(this.#roll() - 0.5, this.#roll() - 0.5, this.#roll() - 0.5).multiplyScalar(0.1));
      this.#throw(mouth, jet, 0.0011 + this.#roll() * 0.0013, 0.22);
    }
  }

  splash(): void {
    const { spot } = this.#hands.belting;
    this.#foley.liquid.splash(0.12, spot.toArray());
    for (let i = 0; i < 14; i++) this.#spatter(spot, 0.5);
    this.#rules.wet();
  }

  taken(): void {
    this.#foley.cloth(0.12, this.object.position.toArray());
  }

  down(): void {
    this.#way.put(this.#home, new Quaternion());
    this.#show();
    this.#foley.part.set('car', 0.05, 'plastic', this.#home.toArray());
  }

  done(): void {
    this.#job = null;
  }

  /** Something else came first: it is simply back. */
  home(): void {
    this.#way.put(this.#home, new Quaternion());
    this.#show();
    this.#job = null;
  }

  // ---- Drops

  #roll(): number {
    this.#chance = (this.#chance * 16807) % 2147483647;
    return this.#chance / 2147483647;
  }

  #throw(from: Vector3, velocity: Vector3, size: number, seconds: number): void {
    const drop = this.#drops[this.#next]!;
    this.#next = (this.#next + 1) % DROPS;
    drop.at.copy(from);
    drop.velocity.copy(velocity);
    drop.size = size;
    drop.left = seconds;
  }

  #spatter(from: Vector3, force: number): void {
    const a = this.#roll() * Math.PI * 2;
    const way = new Vector3(Math.cos(a), 0.7 + this.#roll(), Math.sin(a) * 0.7 - 0.2).multiplyScalar(force * (0.4 + this.#roll()));
    this.#throw(from, way, 0.0007 + this.#roll() ** 2 * 0.0014, 0.25 + this.#roll() * 0.2);
  }

  /** A wet belt that runs throws the water about. `wet` and `runs` 0 to 1. */
  step(dt: number, wet: number, runs: number): void {
    if (this.#roll() < dt * 26 * wet * runs) this.#spatter(this.#hands.belting.spot, 0.9);
    const matrix = new Matrix4();
    let any = false;
    this.#drops.forEach((drop, i) => {
      if (drop.left <= 0) return;
      any = true;
      drop.left -= dt;
      drop.velocity.y -= GRAVITY * dt;
      drop.at.addScaledVector(drop.velocity, dt);
      const size = drop.left <= 0 ? 0 : drop.size;
      // Drawn out along its way, as anything that falls is for the eye.
      const long = 1 + clamp(drop.velocity.length() * 1.1, 0, 2.4);
      const turned = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), drop.velocity.clone().normalize());
      this.#many.move(i, matrix.compose(drop.at, turned, new Vector3(size, size * long, size)));
    });
    // Off the picture when nothing falls, so that dry work costs nothing.
    if (this.#many.visible !== any) {
      this.#many.visible = any;
      this.#stage.touch();
    }
  }
}

class Pouring implements Job {
  readonly side = 'left';
  readonly #water: Water;
  #phase: Phase = 'go';
  #time = 0;
  #held = true;
  #wet = false;

  constructor(water: Water) {
    this.#water = water;
  }

  release(): void {
    this.#held = false;
  }

  leave(): void {
    this.#water.home();
  }

  #next(phase: Phase): void {
    this.#phase = phase;
    this.#time = 0;
  }

  step(dt: number, into: Goal): boolean {
    const water = this.#water;
    this.#time += dt;
    into.closed = 1;
    switch (this.#phase) {
      case 'go':
        if (water.reached) {
          water.taken();
          this.#next('close');
        }
        into.closed = 0.3;
        break;
      case 'close':
        if (this.#time > 0.09) {
          water.send(true);
          this.#next('over');
        }
        break;
      case 'over':
        if (water.carry(dt, true, 0.5) < 0.012) this.#next('pour');
        break;
      case 'pour': {
        const ends = this.#time > POURS[1] || (!this.#held && this.#time > POURS[0]);
        // Shaken a little, or nothing comes through holes that small.
        water.carry(dt, true, 0.12 * Math.sin(this.#time * 26));
        water.pour(dt, clamp(this.#time / 0.08, 0, 1));
        if (!this.#wet && this.#time > 0.1) {
          this.#wet = true;
          water.splash();
        }
        if (ends) {
          water.send(false);
          this.#next('back');
        }
        break;
      }
      case 'back':
        if (water.carry(dt, false, 0) < 0.0016) {
          water.down();
          this.#next('leave');
        }
        break;
      case 'leave':
        into.closed = 0.3;
        if (this.#time > 0.1) {
          water.done();
          return false;
        }
        break;
    }
    water.hold(into);
    return true;
  }
}
