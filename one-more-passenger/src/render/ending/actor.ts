import { buildOf } from '../busrig.ts';
import { RAYS, type BeanPose } from '../../squeeze/types.ts';
import { restRing, type Arms, type Look, type Mood, type PersonDraw } from '../people.ts';

let ids = 5_000_000;

/** One person who plays a part: stands, walks, hops, is pressed. Feet at (x, y), in any units; `size` = the radius of the body at ease. */
export class Actor {
  readonly id = ids++;
  readonly draw: PersonDraw;
  readonly pose: { -readonly [K in keyof BeanPose]: BeanPose[K] } & { ray: Float32Array };
  x = 0;
  y = 0;
  size = 47;
  /** Up in the air, in bodies. */
  up = 0;
  /** > 0 = flat and wide, < 0 = tall and thin. */
  squash = 0;
  tilt = 0;
  /** How fast they walk, in bodies/s; < 0 to the left. Moves the legs, not the person. */
  pace = 0;
  mood: Mood = 'calm';
  arms: Arms = 'auto';
  legs = 1;
  lookAt: { x: number; y: number } | null = null;
  readonly build: { legs: number; tall: number; pear: number };
  private readonly ring: Float32Array;

  constructor(readonly look: Look) {
    this.ring = restRing(look, 1);
    this.build = buildOf(look, 1);
    this.pose = { id: this.id, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: 47, ray: new Float32Array(RAYS), squeeze: 0, wall: 0, midX: 0, midY: 0 };
    this.draw = { pose: this.pose, look, mood: 'calm', crowd: false, legs: 1, arms: 'auto', lookAt: null };
  }

  /** Middle of the body above the feet, in bodies. */
  get stand(): number {
    const { legs, tall, pear } = this.build;
    return legs * this.legs + 1 + tall - pear;
  }
  /** Where they speak from. */
  get mouth(): { x: number; y: number } {
    return { x: this.pose.x, y: this.pose.y - this.size * 0.5 };
  }

  /** Writes the pose. `scale` = pixels per unit, only for the speed of the legs. */
  write(): PersonDraw {
    const { pose, draw, ring, size, squash } = this;
    const [wide, high] = [1 + squash * 0.7, 1 - squash];
    pose.rest = size;
    pose.tilt = this.tilt;
    pose.x = this.x;
    pose.y = this.y - size * (this.stand - squash * 0.9 + this.up);
    pose.vx = this.pace * 47;
    const n = RAYS;
    for (let i = 0; i < n; i++) {
      // The free outline is upright, rays point where they point in the world.
      const j = (((i - (this.tilt / (Math.PI * 2)) * n) % n) + n) % n;
      const a = Math.floor(j);
      const f = j - a;
      const r = ring[a]! * (1 - f) + ring[(a + 1) % n]! * f;
      const w = (j / n) * Math.PI * 2;
      pose.ray[i] = r * size * Math.hypot(Math.cos(w) * wide, Math.sin(w) * high);
    }
    draw.mood = this.mood;
    draw.arms = this.arms;
    draw.legs = this.legs;
    draw.lookAt = this.lookAt;
    return draw;
  }
}
