import type { BeanPose } from '../../squeeze/types.ts';
import type { Look } from './look.ts';
import type { Mood } from './view.ts';

/** What everybody lives through at the same time. */
export interface Air {
  /** Place in the bar of the breath, 0..1. */
  phase: number;
  /** When they hold their breath, when they let go, and when that is over (parts of the bar). */
  hold: number;
  out: number;
  /** 0..1: how near the bus is to bursting. */
  strain: number;
}

interface Role {
  mood: Mood;
  since: number;
  /** Something happened: this mood from `from` to `until`. */
  shock: Mood | null;
  from: number;
  until: number;
  look: { x: number; y: number } | null;
  lookUntil: number;
}

/**
 * Who makes which face. Everybody breathes in time (a wave runs through them from the door), everybody has their own way to
 * bear a squeeze, and whatever happens is seen first by those next to it: `happen` spreads like a ring in water.
 */
export class Acting {
  private readonly roles = new Map<number, Role>();
  private time = 0;

  step(dt: number): void {
    this.time += dt;
  }

  forget(id: number): void {
    this.roles.delete(id);
  }

  clear(): void {
    this.roles.clear();
  }

  private role(id: number): Role {
    let r = this.roles.get(id);
    if (!r) this.roles.set(id, (r = { mood: 'calm', since: 9, shock: null, from: 0, until: 0, look: null, lookUntil: 0 }));
    return r;
  }

  /** Something at (x, y): those within `reach` make this face for a while, the near ones first and longest. All of them look. */
  happen(people: Iterable<BeanPose>, x: number, y: number, reach: number, mood: Mood | null, seconds: number, speed = 1500): void {
    for (const p of people) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d > reach * 1.7) continue;
      const r = this.role(p.id);
      const at = this.time + d / speed;
      r.look = { x, y };
      r.lookUntil = at + seconds * 1.6;
      if (d > reach || !mood) continue;
      if (r.shock && this.time < r.until && this.time >= r.from && r.shock === mood) {
        r.until = Math.max(r.until, at + seconds * (1.2 - d / reach));
        continue;
      }
      r.shock = mood;
      r.from = at;
      r.until = at + seconds * (1.2 - d / reach);
    }
  }

  /** Where they look because of what happened, or null. */
  gaze(id: number): { x: number; y: number } | null {
    const r = this.roles.get(id);
    return r && this.time < r.lookUntil ? r.look : null;
  }

  /** The face of somebody aboard. `door` = where the wave of the breath begins. */
  aboard(p: BeanPose, look: Look, air: Air, door: { x: number; y: number }): Mood {
    const r = this.role(p.id);
    const s = p.squeeze;
    const own = look.seed;
    let want: Mood;
    // The wave: those at the front of the bus are a moment later.
    const late = Math.min(0.055, Math.hypot(p.x - door.x, p.y - door.y) / 14000) + own * 0.02;
    const at = air.phase - late;
    const breathes = air.strain > 0.12 && (own * 7.3) % 1 < 0.86;
    if (r.shock && this.time >= r.from && this.time < r.until) want = r.shock;
    else if (look.kind === 'sleeper' && air.strain < 0.93) want = 'asleep';
    else if (air.strain > 0.97) want = own < 0.55 ? 'shocked' : 'crushed';
    else if (breathes && at > air.out && at < 0.985) want = 'exhale';
    else if (breathes && at > air.hold && at <= air.out) want = 'hold';
    else if (s > 0.86 || air.strain > 0.8) want = own < 0.5 ? 'crushed' : 'squeezed';
    else if (s > 0.55) want = own < 0.62 ? 'squeezed' : own < 0.82 ? 'annoyed' : 'waiting';
    else want = own < 0.6 ? 'calm' : 'waiting';
    const breath = want === 'exhale' || want === 'hold' || r.mood === 'hold' || r.mood === 'exhale';
    if (want !== r.mood && (breath || r.shock || this.time - r.since > 0.4)) {
      r.mood = want;
      r.since = this.time;
    }
    if (r.shock && this.time >= r.until) r.shock = null;
    return r.mood;
  }
}
