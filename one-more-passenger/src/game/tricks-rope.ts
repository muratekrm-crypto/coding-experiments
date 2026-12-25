import { TRICK_SHOUT, TRICK_TALK } from '../core/data/text3.ts';
import type { GameEvent } from '../core/index.ts';
import { approach } from '../engine/spring.ts';
import { tieRope } from '../render/bunch-rope.ts';
import type { Spot } from './stage.ts';
import type { TrickSet } from './tricks-set.ts';

/** Half as thick as the cord itself. */
const THICK = 6.5;

/**
 * Trick two: a rope from the cord of this bus to the one that stands in it. It hangs as long as that one is not packed, fills with yellow as it gets
 * fuller, and then it is taut. Whoever pulls as they breathe out sends both away in one parcel; else it slips, and lies on the floor.
 */
export class Rope {
  /** It is there: 0..1, unrolls and rolls up. */
  private there = 0;
  private sag = 1;
  private full = 0;
  private hum = 0;
  private was = false;
  /** Both have left, or it has slipped: seconds since, and which of the two. */
  private gone: { t: number; well: boolean; from: Spot; to: Spot } | null = null;
  private depth = 0;
  doubles = 0;
  slips = 0;

  constructor(private readonly set: TrickSet) {}

  reset(): void {
    const { inside } = this.set.game;
    const r = inside?.rope;
    this.gone = null;
    this.was = r?.taut ?? false;
    this.sag = r?.taut ? 0 : 1;
    this.full = r?.full ?? 0;
    this.there = r && inside!.depth > 0 ? 1 : 0;
    this.depth = inside?.depth ?? 0;
    this.hum = 0;
  }

  /** From this cord to the one of the other bus: further in through the window, or back out to its board. null = one of them is not to be seen. */
  private ends(): [Spot, Spot] | null {
    const { below, house: { hud } } = this.set;
    if (below.dive.flying || below.depth === 0) return null;
    const { grip } = hud.cord;
    const from = { x: grip.x, y: grip.y + 6 };
    if (below.depth === 1) {
      const at = below.glass(2);
      return at && [from, { x: at.x - 70 * at.size, y: at.y - 96 * at.size }];
    }
    const { at } = hud.above.plates[1]!;
    return [{ x: at.x, y: at.y + 62 * at.scale }, from];
  }

  note(e: GameEvent): void {
    const { set } = this;
    if (e.type === 'trick' && e.id === 'rope') {
      this.there = 0;
      set.play('tied', { level: 1 });
      set.after(0.9, () => set.say('tied', set.line('rope', TRICK_TALK.rope['first']!), this.mouth, 2.3));
    } else if (e.type === 'roped') {
      const ends = this.ends();
      const at = this.mouth;
      if (ends) this.gone = { t: 0, well: e.well, from: ends[0], to: ends[1] };
      this.there = 0;
      if (e.well) {
        this.doubles++;
        set.play('double', { level: 1, x: at.x });
        const { home, hud } = set.house;
        home.fx.stamp(TRICK_SHOUT.rope, at.x + 40, Math.max(at.y - 40, 330 * hud.scale), { grade: 3, size: 0.8, hold: 0.75, tilt: -0.1 });
        set.after(2.3, () => set.driver(set.line('both', TRICK_TALK.rope['both']!), 2));
      } else {
        this.slips++;
        set.play('slips', { level: 1, x: at.x });
        set.after(0.35, () => set.driver(set.line('slips', TRICK_TALK.rope['slips']!), 2.2));
      }
    } else if (e.type === 'dived') this.there = 0;
  }
  /** Whoever stands at the other end. */
  private get mouth(): Spot {
    const { below } = this.set;
    const at = below.glass(2);
    return at ? { x: at.x, y: at.y - 20 * at.size } : { x: 960, y: 420 };
  }

  frame(dt: number): void {
    const { set } = this;
    const { mid } = set;
    const { inside } = set.game;
    const r = inside?.rope ?? null;
    const depth = inside?.depth ?? 0;
    if (depth !== this.depth) [this.depth, this.there] = [depth, 0];
    const taut = r?.taut ?? false;
    // The small one only comes when somebody goes down to it; until it has worked once, the rope hangs there all the same and shows where to.
    const last = inside?.buses[1];
    const ends = r && depth > 0 && last && (!last.away || inside!.trick?.step === 'pack') ? this.ends() : null;
    if (r) this.full = approach(this.full, r.full, 0.12, dt);
    // From below it is taut as soon as that one is packed: go up and pull.
    const tight = taut || (depth === 2 && (r?.full ?? 0) >= 1);
    if (tight && !this.was) {
      this.hum = 1;
      set.play('taut', { level: 1, x: ends?.[1].x });
    }
    this.was = tight;
    this.hum = approach(this.hum, 0, 0.25, dt);
    this.sag = approach(this.sag, tight ? 0 : 1 - 0.55 * this.full, tight ? 0.05 : 0.2, dt);
    this.there = approach(this.there, ends ? 1 : 0, 0.09, dt);
    if (!mid) return;
    const w = THICK * set.house.hud.scale;
    const g = this.gone;
    if (g) {
      g.t += dt;
      // Well: it is drawn into the window after them. Else it falls.
      const u = g.t / (g.well ? 0.3 : 0.62);
      if (u >= 1) this.gone = null;
      else if (g.well) tieRope(mid, { from: { x: g.from.x + (g.to.x - g.from.x) * u, y: g.from.y + (g.to.y - g.from.y) * u }, to: g.to, sag: 0, hum: 0, time: set.time, w, full: 1, glow: 1 });
      else {
        const down = 1500 * u * u;
        tieRope(mid, { from: { x: g.from.x + 60 * u, y: g.from.y + down }, to: { x: g.to.x - 30 * u, y: g.to.y + 0.55 * down }, sag: 260 * u, hum: 14 * (1 - u), time: set.time, w, full: 0, glow: 0 });
      }
      return;
    }
    if (!ends || this.there < 0.03) return;
    const [from, to] = ends;
    const now = tight && depth === 1 ? r!.now : 0;
    // It is thrown across from the other side.
    const at = { x: to.x + (from.x - to.x) * this.there, y: to.y + (from.y - to.y) * this.there };
    tieRope(mid, { from: at, to, sag: (40 + 190 * this.sag) * (this.sag > 0.02 ? 1 : 0) * this.there * set.house.hud.scale, hum: 16 * this.hum + 2.4 * now, time: set.time, w: w * (1 + 0.28 * now), full: this.full, glow: now });
  }

  state(): Record<string, unknown> {
    const ends = this.ends();
    return { there: Math.round(this.there * 100) / 100, sag: Math.round(this.sag * 100) / 100, full: Math.round(this.full * 100) / 100, taut: this.was, doubles: this.doubles, slips: this.slips, ends: ends?.map((p) => [Math.round(p.x), Math.round(p.y)]) ?? null };
  }
}
