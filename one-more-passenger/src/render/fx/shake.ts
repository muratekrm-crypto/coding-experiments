import type { Container } from 'pixi.js';
import { noise1 } from '../ink.ts';

/**
 * Screen shake by trauma: hits add up to 1, the picture moves with the square of it, and it drains away by itself. Smooth
 * noise, not random jumps. Everything it does fits inside `zoom`, so that no edge of the scenery shows.
 */
export class Shake {
  /** The player's setting, 0..1. */
  strength = 1;
  /** Design units and radians at full trauma. */
  readonly reach = { x: 26, y: 20, turn: 0.018 };
  x = 0;
  y = 0;
  turn = 0;
  zoom = 1;
  private level = 0;
  private time = 0;

  constructor(private readonly seed = 1) {}

  get trauma(): number {
    return this.level;
  }

  /** A pop 0.12, a dull thud 0.2, a stamp 0.35, a burst 0.9. */
  add(trauma: number): void {
    this.level = Math.min(1, this.level + Math.max(0, trauma));
  }

  /** Hold at least this much, for a bus that trembles: call it every frame. */
  hold(trauma: number): void {
    this.level = Math.max(this.level, Math.min(1, trauma));
  }

  update(dt: number): void {
    this.time += dt;
    this.level = Math.max(0, this.level - dt * 1.35);
    const k = this.level * this.level * Math.min(1, Math.max(0, this.strength));
    const t = this.time * 17;
    this.x = this.reach.x * k * noise1(t, this.seed);
    this.y = this.reach.y * k * noise1(t + 31.7, this.seed + 1);
    this.turn = this.reach.turn * k * noise1(t * 0.8 + 71.3, this.seed + 2);
    this.zoom = 1 + 0.05 * k;
  }

  /** Move a container that is otherwise not moved, about the middle of the screen. */
  apply(c: Container, cx = 960, cy = 540): void {
    c.pivot.set(cx, cy);
    c.position.set(cx + this.x, cy + this.y);
    c.rotation = this.turn;
    c.scale.set(this.zoom);
  }

  reset(): void {
    this.level = this.x = this.y = this.turn = 0;
    this.zoom = 1;
  }
}
