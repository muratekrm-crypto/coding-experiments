import type { Game } from '../core/index.ts';
import { LOOSE } from '../squeeze/index.ts';
import type { Crowd } from './crowd.ts';
import type { Ground, Stage } from './stage.ts';

/** Who makes which face, and what they look at. */
export class Faces {
  constructor(private readonly crowd: Crowd) {}

  /** Somebody in the player's hand: what is done to them. Written by the hand. */
  update(dt: number, game: Game, stage: Stage<Ground>): void {
    const { crowd } = this;
    const { acting, guest, body, palm } = crowd;
    const { bus } = game;
    acting.step(dt);
    const board = bus.phase === 'board';
    const { phase, exhale } = game.breath;
    const air = { phase, hold: 4.4 / 9, out: exhale, strain: board ? stage.shown : 0 };
    const o = crowd.opening('door')!;
    const door = { x: o.cx, y: o.cy };
    const screaming = bus.scream !== null;
    const pointer = stage.pointer;
    // Fares go forward: first the rear, last the front.
    const paid = bus.phase === 'pull' ? bus.since : bus.phase === 'ride' ? 0.4 + bus.since : -1;
    for (const p of crowd.people.values()) {
      const b = p.bean;
      p.arms = undefined;
      p.lookAt = null;
      if (p.role === 'loose' || b.layer === LOOSE) {
        const flying = p.since < 0.9 || (p.since < 1.4 && Math.abs(b.vx) + Math.abs(b.vy) > 260);
        const sits = p.since > 1.5 + 0.5 * ((p.id * 0.618034) % 1);
        p.mood = flying ? 'flying' : sits ? 'annoyed' : 'dazed';
        p.lookAt = flying ? null : { x: 60, y: -300 };
      } else if (p.role === 'hand') {
        p.lookAt = crowd.stares ? { x: b.x, y: b.y + 8 } : { x: body.rear + 60, y: b.y };
      } else if (p.entry) {
        const { entry } = p;
        const wriggles = entry.t > 0.3 && entry.fly <= 0;
        p.mood = wriggles ? 'crushed' : 'flying';
        p.arms = wriggles ? 'flail' : undefined;
      } else if (p.role === 'aboard' || p.role === 'leaving') {
        if (paid >= 0 && paid < 2.6) {
          const mine = 0.05 + ((b.x + body.w) / body.w) * 0.9;
          p.mood = paid > mine && paid < mine + 0.7 ? 'paying' : paid < 0.5 ? 'shocked' : paid < 1.6 ? 'squeezed' : 'calm';
          continue;
        }
        if (p.role === 'leaving') {
          p.mood = 'calm';
          p.lookAt = { x: b.x + 900, y: b.y };
          continue;
        }
        p.mood = acting.aboard(b, p.look, air, door);
        const near = guest && guest.role === 'hand' && Math.hypot(guest.bean.x - b.x, guest.bean.y - b.y) < 270 ? guest.bean : null;
        p.lookAt = acting.gaze(b.id) ?? near;
      } else {
        if (p.act) {
          p.mood = p.act;
          p.lookAt = p.act === 'shocked' ? { x: b.x + 10, y: b.y + 600 } : null;
          continue;
        }
        const touched = palm.on && Math.hypot(palm.x - b.x, palm.y - b.y) < b.a + palm.radius + 8;
        const far = Math.abs(b.goal - b.x) > 60;
        const d = Math.hypot(pointer.x - b.x, pointer.y - b.y);
        const { star } = crowd;
        if (star?.on) {
          // Somebody makes an entrance: they play it, and the queue is the audience.
          p.mood = star.who === p ? star.own : (star.others ?? 'waiting');
          p.lookAt = star.who === p ? { x: body.rear, y: -330 } : star.who.bean;
          continue;
        }
        p.mood = bus.phase === 'burst' ? 'shocked' : touched ? 'annoyed' : screaming ? 'shocked' : p === guest ? (p.since < 0.3 ? 'flying' : 'waiting') : far ? 'calm' : p.look.seed < 0.5 ? 'waiting' : 'calm';
        p.lookAt = d < 330 ? pointer : { x: body.rear, y: -330 };
      }
    }
  }
}
