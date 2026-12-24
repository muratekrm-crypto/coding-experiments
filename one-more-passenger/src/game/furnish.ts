import type { Sprite } from 'pixi.js';
import type { Game, GameEvent } from '../core/index.ts';
import { Spring } from '../engine/spring.ts';
import { LANE } from '../render/scene.ts';
import type { Hud } from '../ui/index.ts';
import type { Ground, Stage } from './stage.ts';

/** Where the parts for the small street stand in it, in units of its lane, and how large. */
const PLACES = [
  { id: 'slide', x: 412, y: LANE - 34, size: 2.5, swings: false },
  { id: 'parcel-press', x: 128, y: LANE - 326, size: 1.15, swings: false },
  { id: 'doorbell', x: 474, y: LANE - 452, size: 1.5, swings: true },
  { id: 'mattress', x: 566, y: LANE - 34, size: 1.7, swings: false },
  { id: 'stools', x: 1064, y: LANE - 6, size: 1.45, swings: false },
  { id: 'false-floor', x: 1010, y: LANE + 52, size: 1.7, swings: false },
  { id: 'tube', x: 1742, y: LANE - 560, size: 1.7, swings: true },
] as const;
type Id = (typeof PLACES)[number]['id'];

/** What the player has bought for in there, in its place in there, and at work: the bell rings, the press comes down, the mattress gives. */
export class Furnish {
  private readonly pieces: { place: (typeof PLACES)[number]; sprite: Sprite; own: number; hop: Spring; turn: Spring }[];
  private time = 0;

  constructor(private readonly stage: Stage<Ground>, hud: Hud, private game: Game) {
    this.pieces = PLACES.map((place) => {
      const sprite = hud.bolted.sprite(place.id, 'free');
      sprite.visible = false;
      // Behind the bus and all people, before the houses.
      stage.room.addChildAt(sprite, 0);
      return { place, sprite, own: sprite.scale.x, hop: new Spring(0, { freq: 5, damping: 0.2 }), turn: new Spring(0, { freq: 1.6, damping: 0.12 }) };
    });
  }

  reset(game: Game): void {
    this.game = game;
  }

  /** It does its work. */
  hop(id: Id, k = 1): void {
    const p = this.pieces.find((q) => q.place.id === id)!;
    p.hop.kick(9 * k);
    if (p.place.swings) p.turn.kick(5 * k);
  }

  note(e: GameEvent): void {
    if (e.type === 'bell') this.hop('doorbell', 3);
    else if (e.type === 'tube') this.hop('tube', 1.6);
    else if (e.type === 'folded' && e.level === 1) {
      this.hop('parcel-press', 1.6);
      this.hop('false-floor', 1);
    } else if (e.type === 'burst' && e.level === 1) {
      this.hop('mattress', 2.4);
      this.hop('stools', 1.4);
    } else if (e.type === 'shoved' && e.level === 1) this.hop('stools', 0.3);
    else if (e.type === 'dived' && e.to === 1) this.hop('slide', 1);
  }

  frame(dt: number): void {
    this.time += dt;
    const { parts } = this.game.state;
    for (const { place, sprite, own, hop, turn } of this.pieces) {
      sprite.visible = (parts[place.id] ?? 0) > 0;
      if (!sprite.visible) continue;
      hop.step(dt);
      turn.step(dt);
      const k = 1 + 0.1 * hop.value;
      sprite.position.set(place.x, place.y);
      sprite.rotation = place.swings ? 0.12 * turn.value + 0.012 * Math.sin(this.time * 1.3 + place.x) : 0;
      sprite.scale.set(own * place.size * (2 - k), own * place.size * k);
    }
  }
}