/**
 * What leaves a bottle: a string that falls, thins as it gets faster, swings when the hand does and tears
 * into drops when there is little of it. Where it lands it jumps, and says so once.
 */
import { Vector3 } from 'three';
import { Threads } from '../../../world/fx/threads.ts';
import type { SceneMaterial } from '../../../world/render/materials.ts';
import type { Stage } from '../../../world/render/stage.ts';
import { colourIndex } from '../../../world/render/vertex.ts';
import type { ColourName } from '../../../world/render/vertex.ts';
import { clamp } from '../../ease.ts';
import type { Metal } from '../../tris.ts';

export const GRAVITY = 9.8;
const [RINGS, DROPS, LANDINGS] = [56, 60, 24];
/** Metres: as thick as it leaves the thickest neck, and as thin as a string can be. */
const THICK = 0.0032;
const THIN = 0.0004;
/** Below this flow it doesn't hold together. */
const TEARS = 0.3;
/** Metres below which it is on the floor, and nobody sees it any more. */
const FLOOR = 0;

interface Ring {
  readonly at: Vector3;
  readonly velocity: Vector3;
  pace: number;
  flow: number;
  /** Nothing hangs between it and the one that left before it. */
  torn: boolean;
  number: number;
}

interface Drop {
  readonly at: Vector3;
  readonly velocity: Vector3;
  size: number;
  left: number;
}

export interface Landing {
  readonly at: Vector3;
  /** The way it came. */
  readonly way: Vector3;
  /** Metres a second. */
  readonly hard: number;
  /** Share of a second's full flow. */
  readonly much: number;
}

export class Jet {
  /** It has landed on something, in the step that is just over. The next step uses these again. */
  readonly landed: { at: Vector3; way: Vector3; hard: number; much: number }[] = [];
  /** Of the car that stands there. */
  readonly #metal: () => Metal;
  readonly #threads: Threads;
  readonly #colour: number;
  /** The oldest first. Those that have landed wait behind for the next that leaves. */
  readonly #rings: Ring[] = [];
  readonly #spare: Ring[] = [];
  readonly #landings: { at: Vector3; way: Vector3; hard: number; much: number }[] = [];
  readonly #drops: Drop[] = [];
  #next = 0;
  #count = 0;
  #chance = 11;
  #clock = 0;
  /** Nothing came out in the last step. */
  #gap = true;

  /** `_material` was what a string was made of. Now it is the resin that all water of the game is made of (`src/world/fx/threads.ts`). */
  constructor(stage: Stage, metal: () => Metal, _material: SceneMaterial, colour: ColourName) {
    this.#metal = metal;
    this.#colour = colourIndex(colour);
    this.#threads = new Threads(stage, RINGS + DROPS);
    for (let i = 0; i < RINGS; i++) this.#spare.push({ at: new Vector3(), velocity: new Vector3(), pace: 0, flow: 0, torn: false, number: 0 });
    for (let i = 0; i < DROPS; i++) this.#drops.push({ at: new Vector3(), velocity: new Vector3(), size: 0, left: 0 });
    for (let i = 0; i < LANDINGS; i++) this.#landings.push({ at: new Vector3(), way: new Vector3(), hard: 0, much: 0 });
    this.show();
  }

  get flows(): boolean {
    return this.#rings.length > 0;
  }

  /** The same row of accidents every time. */
  #roll(): number {
    this.#chance = (this.#chance * 16807) % 2147483647;
    return this.#chance / 2147483647;
  }

  /** `flow` 0 to 1 leaves at `mouth` with that velocity. */
  step(dt: number, mouth: Vector3, velocity: Vector3, flow: number): void {
    this.#clock += dt;
    this.landed.length = 0;
    if (flow > 0.01 && this.#spare.length > 0) {
      // Little of it comes in gulps.
      const holds = flow > TEARS || Math.sin(this.#clock * 47) + Math.sin(this.#clock * 29) > 1.1 - 2.6 * (flow / TEARS);
      if (holds) {
        const ring = this.#spare.pop()!;
        ring.at.copy(mouth);
        ring.velocity.copy(velocity);
        ring.pace = Math.max(0.1, velocity.length());
        ring.flow = flow;
        ring.torn = this.#rings.length === 0 || this.#gap;
        ring.number = this.#count++;
        this.#rings.push(ring);
      }
      this.#gap = !holds;
    } else this.#gap = true;
    let kept = 0;
    let cut = false;
    for (let i = 0; i < this.#rings.length; i++) {
      const ring = this.#rings[i]!;
      from.copy(ring.at);
      ring.velocity.y -= GRAVITY * dt;
      ring.at.addScaledVector(ring.velocity, dt);
      way.copy(ring.at).sub(from);
      const far = way.length();
      const hit = this.#metal().cast(from, way.divideScalar(Math.max(1e-9, far)), far);
      if (hit === null && ring.at.y > FLOOR) {
        // What hung on one that has landed is an end now.
        ring.torn ||= cut;
        cut = false;
        this.#rings[kept++] = ring;
        continue;
      }
      if (hit !== null) this.#lands(from.addScaledVector(way, hit), ring);
      cut = true;
      this.#spare.push(ring);
    }
    this.#rings.length = kept;
    for (const drop of this.#drops) {
      if (drop.left <= 0) continue;
      drop.left -= dt;
      drop.velocity.y -= GRAVITY * dt;
      drop.at.addScaledVector(drop.velocity, dt);
    }
  }

  #lands(at: Vector3, { velocity, flow }: Ring): void {
    const hard = velocity.length(), landing = this.#landings[this.landed.length];
    if (landing !== undefined) {
      landing.at.copy(at);
      landing.way.copy(velocity).normalize();
      landing.hard = hard;
      landing.much = flow;
      this.landed.push(landing);
    }
    for (let n = 0.6 + 1.6 * flow; n > this.#roll(); n--) this.spatter(at, 0.3 + 0.22 * hard, 0.0007 + 0.0011 * this.#roll());
  }

  /** One drop that jumps off. */
  spatter(at: Vector3, speed: number, size: number): void {
    const drop = this.#drops[this.#next++ % DROPS]!;
    const a = this.#roll() * Math.PI * 2;
    const up = 0.35 + 0.65 * this.#roll();
    drop.at.copy(at);
    drop.velocity.set(Math.cos(a) * (1 - up * up), up, Math.sin(a) * (1 - up * up)).multiplyScalar(speed * (0.5 + 0.7 * this.#roll()));
    drop.size = size;
    drop.left = 0.16 + 0.14 * this.#roll();
  }

  clear(): void {
    this.#spare.push(...this.#rings);
    this.#rings.length = 0;
    for (const drop of this.#drops) drop.left = 0;
    this.show();
  }

  /** Half its thickness at one of its points: the same water, faster and so thinner, with the beads that will tear it. */
  #wide({ velocity, pace, flow, number }: Ring): number {
    const faster = pace / Math.max(0.1, velocity.length());
    return Math.max(THIN, THICK * Math.sqrt(flow * faster) * (1 + (number % 2 === 0 ? 0.6 : -0.6) * (1 - faster) * (1.2 - flow)));
  }

  show(): void {
    const threads = this.#threads, rings = this.#rings;
    threads.begin();
    for (let i = 1; i < rings.length; i++) {
      const [ring, ahead] = [rings[i]!, rings[i - 1]!];
      if (ring.torn) continue;
      way.copy(ring.velocity).normalize();
      way2.copy(ahead.velocity).normalize();
      threads.span(ring.at, this.#wide(ring), ahead.at, ahead.torn ? THIN * 0.4 : this.#wide(ahead), way, way2, this.#colour);
    }
    for (const { at, velocity, size, left } of this.#drops) {
      if (left <= 0) continue;
      const speed = velocity.length();
      // What flies fast is a dash, not a ball.
      threads.drop(at, size, way.copy(velocity).divideScalar(Math.max(speed, 1e-3)), size * clamp(speed * 4, 0, 6), this.#colour);
    }
    threads.end();
  }
}

const [from, way, way2] = [new Vector3(), new Vector3(), new Vector3()];
