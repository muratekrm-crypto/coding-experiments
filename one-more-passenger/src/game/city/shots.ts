import { between, clamp01, type Shot, smooth } from '../../render/ending/camera.ts';
import { LANE } from '../../render/scene.ts';
import type { GiantKind } from '../../render/giants/index.ts';
import type { Frame } from '../camera.ts';
import type { Stage } from '../stage.ts';

/** How each of them fills the picture: pixels for each of its units, half of the door that it has to go through, and where that door is on the screen of 1080p. */
export interface Fit {
  unit: number;
  lips: number;
  door: number;
}
export const FITS: Readonly<Record<GiantKind, Fit>> = {
  ferry: { unit: 0.9, lips: 96, door: 1405 },
  market: { unit: 0.9, lips: 96, door: 1405 },
  stadium: { unit: 0.88, lips: 98, door: 1420 },
  campus: { unit: 1, lips: 98, door: 1390 },
  wedding: { unit: 0.9, lips: 96, door: 1340 },
  hamam: { unit: 0.96, lips: 98, door: 1395 },
  factory: { unit: 0.9, lips: 96, door: 1400 },
  ministry: { unit: 1.02, lips: 98, door: 1400 },
  airliner: { unit: 0.9, lips: 94, door: 1425 },
  tower: { unit: 0.66, lips: 88, door: 1330 },
};

/** The street behind it all: only a little nearer at the door. The houses of the district stay in sight. */
const STREET = { wide: 0.35, near: 0.52, still: 0.2 } as const;
/** A framing for street and bus, as `Stage.own` wants it. */
export interface Own {
  street: Frame;
  z: number;
  x: number;
}
/** Cab and nose before the joint, in units of the bus; and so wide they are at least in the picture of the whole bus: small enough to be a joke, large enough to look worried. */
const NOSE = 471;
const CAB = 150;
/** Half-lives of the way there and back, in seconds; and when somebody is at the door already. */
const PACE = { in: 0.05, out: 0.04, quick: 0.026 } as const;

/**
 * The camera of Act IV. At the door the giant fills the picture, and the bus runs out of it; as soon as there is something to be seen of the
 * whole bus it goes back until all of it is there, with its little cab. In between everything grows and shrinks about one still point. The
 * street behind keeps a framing of its own, which hardly moves: a town that shrank like the bus would be gone.
 */
export class Shots {
  /** 0 = all of the bus … 1 = at the door; and where it wants to be. */
  near = 0;
  want = 0;
  quick = false;
  /** Whoever leads the act away from the usual framings: into it, and out of it at the end. */
  lead: Own | null = null;
  fit: Fit = FITS.ferry;
  private speed = 0;
  private readonly at: Shot = { z: 0.1, x: 1700, y: LANE };

  constructor(private readonly stage: Stage) {}

  cut(near: number): void {
    this.near = this.want = near;
    this.speed = 0;
  }

  /** All of the bus, as large as the window allows. */
  get wide(): Shot {
    const { dough, app } = this.stage;
    const v = app.visible;
    const { m } = dough.belly!.body;
    const right = Math.min(v.x + v.width - 36, 1884 + Math.max(0, v.x + v.width - 1920) * 0.5);
    const z = Math.min((right - v.x - 560 - CAB) / m.w, (LANE - v.y - 74) / (m.h + 420));
    return { z, x: right - Math.max(CAB, NOSE * z), y: LANE };
  }
  /** How many times its own size the cab has to be drawn for that. */
  get cab(): number {
    return this.cabAt(this.wide.z);
  }
  cabAt(z: number): number {
    return Math.max(1, CAB / (NOSE * z));
  }
  /** Its door, and room for a giant on the left. */
  get door(): Shot {
    const { dough, app } = this.stage;
    const v = app.visible;
    const { door } = dough.belly!;
    const { fit } = this;
    const z = fit.lips / Math.max(80, door.half);
    // A wider window shows more on both sides.
    return { z, x: fit.door + (v.width - 1920) * 0.15 - door.x * z, y: LANE };
  }
  /** Units of the bus for each unit of the giant: as large as it should be in front of the door. */
  get scale(): number {
    return (this.fit.unit * Math.max(80, this.stage.dough.belly!.door.half)) / this.fit.lips;
  }

  /** Before `stage.update`. */
  frame(dt: number): void {
    const { stage } = this;
    // A spring without overshoot: it leaves gently, and arrives gently.
    const w = 0.35 / (this.quick ? PACE.quick : this.want > this.near ? PACE.in : PACE.out);
    const steps = Math.max(1, Math.ceil(dt / 0.01));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      this.speed += (w * w * (this.want - this.near) - 2 * w * this.speed) * h;
      this.near += this.speed * h;
    }
    const own: Own = (stage.own = this.lead ?? this.framing(clamp01(this.near)));
    this.at.z = own.z;
    this.at.x = own.x;
  }
  /** All of the bus, for whoever wants to get there. */
  get at0(): Own {
    return this.framing(0);
  }
  private framing(k: number): Own {
    const shot = between(this.wide, this.door, smooth(0, 1, k) * 0.35 + k * 0.65);
    const zoom = STREET.wide * Math.pow(STREET.near / STREET.wide, k);
    const v = this.stage.app.visible;
    // The street grows about a place at its left, where the houses of the district are.
    const still = v.x + v.width * STREET.still;
    const x0 = 1330 - (920 - 565 * STREET.wide) / STREET.wide;
    const x = x0 + (still - 960) / STREET.wide - (still - 960) / zoom;
    return { street: { x, y: LANE - (shot.y - 540) / zoom, zoom }, z: shot.z, x: shot.x };
  }

  /** As it is now, for whoever goes on from here. */
  get now(): Shot {
    return { ...this.at };
  }
  /** Units of the lane by which sign and pole of a stop stand further to the left. */
  static readonly TAIL = (1330 - 480) / STREET.wide - 560;
}
