import type { CityGlance, Game } from '../../core/index.ts';
import type { RuleGlance } from '../../core/acts/cityrules.ts';
import { approach, Spring } from '../../engine/spring.ts';
import type { GiantPose, Stamp } from '../../render/giants/index.ts';
import { beat } from '../stage.ts';

const EXHALE = 6 / 9;
const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);

/**
 * What the rule of a place looks like: the giant does it. Everything comes from `game.city.rule`, before anybody has shoved; and the lips of
 * the door light up when it is a good moment *there*, which is the one sign that is the same in all ten.
 */
export class Feel {
  /** How good this moment is to let go, 0..1. */
  light = 0;
  readonly stamps: (Stamp & { u: number; v: number; age: number })[] = [];
  /** Factory: how much of it is wedged between the lips, for the eye. */
  readonly stuffed = new Spring(0, { freq: 5, damping: 0.45 });
  /** Floors as they are shown: they fold with a snap and come back like a spring. */
  private readonly floors = new Spring(0, { freq: 7, damping: 0.42 });
  private whistle = 0;
  private carpet = 0;
  private wave = 0;
  private dice = 7;

  reset(): void {
    this.stamps.length = 0;
    this.floors.snap(0);
    this.stuffed.snap(0);
    this.whistle = this.carpet = this.wave = this.light = 0;
  }

  stamp(u: number, v: number, ok: boolean): void {
    this.dice = (Math.imul(this.dice, 1103515245) + 12345) & 0x7fffffff;
    this.stamps.push({ u, v, rot: ((this.dice % 1000) / 1000 - 0.5) * 0.7, age: 0, ok });
    if (this.stamps.length > 12) this.stamps.shift();
  }
  private rule: RuleGlance = {};
  private door = 0;
  /** The fields of the form that nobody has stamped yet, on the part of the house that is still outside: 0..1 of its box. `rule`, `door` = how far in it is. */
  free(rule: RuleGlance, door: number): { u: number; v: number }[] {
    const missing = (rule.needs ?? 0) - (rule.stamps ?? 0);
    if (missing <= 0) return [];
    const right = Math.max(0.12, 0.94 * (1 - door) - 0.06);
    const left = Math.max(0.09, right - 0.32);
    // Where there is little wall left they hang one under the other.
    const tight = 0.24 * (1 - Math.min(1, (right - left) / 0.32));
    const fields: { u: number; v: number }[] = [];
    for (let i = 0, last = (rule.needs ?? 0) - 1; i <= last; i++) fields.push({ u: left + ((right - left) * i) / Math.max(1, last), v: 0.48 + tight * (i - last / 2) });
    return fields.filter((f) => !this.stamps.some((s) => !s.used && Math.hypot(s.u - f.u, s.v - f.v) < 0.05)).slice(0, missing);
  }
  /** The clerk does one himself: in the next field, or somewhere. */
  clerk(): { u: number; v: number } {
    this.dice = (Math.imul(this.dice, 1103515245) + 12345) & 0x7fffffff;
    const at = this.free(this.rule, this.door)[0] ?? { u: 0.3 + 0.5 * ((this.dice % 997) / 997), v: 0.3 + 0.4 * ((this.dice % 613) / 613) };
    this.stamp(at.u, at.v, true);
    return at;
  }
  blow(): void {
    this.whistle = 1;
  }
  spring(): void {
    this.floors.kick(-60);
  }

  /** What goes into the pose of the giant. */
  pose(dt: number, game: Game, city: CityGlance): Partial<GiantPose> {
    const { rule, rules } = city;
    this.rule = rule;
    this.door = city.giant?.door ?? 0;
    const { breath, bus } = game;
    const held = bus.hand !== null && (bus.hand.held > 0 || bus.hand.reach <= 0);
    const out: Partial<GiantPose> = { press: held ? 0.25 + 0.75 * game.charge : 0, breath: breath.air };
    const window = game.state.options.window;
    const usual = beat(breath.phase, window);
    this.light = usual;
    for (const s of this.stamps) {
      s.age = Math.min(1, s.age + dt / 0.22);
      if (s.used) s.used = Math.min(1, s.used + dt / 0.5);
    }
    if (this.stamps[0]?.used === 1) this.stamps.shift();
    this.whistle = Math.max(0, this.whistle - dt / 0.9);
    for (const id of rules) this.one(id, rule, out, { dt, held, usual, window, game, guest: id !== rules[0] });
    if (bus.phase !== 'board') this.light = 0;
    return out;
  }

  private one(id: CityGlance['rules'][number], r: RuleGlance, out: Partial<GiantPose>, o: { dt: number; held: boolean; usual: number; window: number; game: Game; guest: boolean }): void {
    const { dt, held, usual, game } = o;
    const { phase } = game.breath;
    switch (id) {
      case 'slosh': {
        // The rules begin with a hint of a lean. For the eye it has to be one from the start.
        const sway = r.sway ?? 0;
        const lean = (r.lean ?? 0) / (0.3 + 0.7 * sway);
        out.slosh = lean * (0.75 + 0.25 * sway);
        // Those inside run, and the whole thing goes with them.
        out.lean = lean * (0.95 + 0.5 * sway);
        this.light *= clamp01((lean - 0.2) / 0.3);
        break;
      }
      case 'carpet': {
        const c = r.carpet ?? 0;
        this.carpet = approach(this.carpet, c > 0 ? 1 : c < 0 ? Math.max(0, 1 + c) * 0.8 : 0, c > 0 ? 0.03 : 0.05, dt);
        out.carpet = this.carpet;
        // The second one is now or never.
        this.light = c > 0 ? 0.65 + 0.35 * Math.sin(game.state.time * 30) : c < 0 ? 0 : usual;
        break;
      }
      case 'wave': {
        const at = r.wave ?? 0;
        const laps = r.laps ?? 0;
        // Every round is higher than the one before: the last one throws them out of their seats.
        this.wave = approach(this.wave, held ? Math.min(1.75, 0.5 + 0.36 * laps) : 0.3, 0.12, dt);
        // Round the ring: it goes away from the door on the far side, where nobody sees it, and comes along the front.
        out.wave = at < 0.28 ? null : { at: (at - 0.28) / 0.72, high: this.wave };
        this.light = usual * (held ? (laps >= 3 ? 1 : 0.12 + 0.24 * laps) : 0.12);
        break;
      }
      case 'asleep':
        out.awake = (r.awake ?? 0) > 0 ? 1 : 0.46 * clamp01(r.noise ?? 0);
        // While they still listen another tap would be one too many.
        this.light = (r.awake ?? 0) > 0 ? 0.25 * usual : r.listens ? 0.15 * usual : usual;
        break;
      case 'band':
        out.band = Math.max(0.12, r.band ?? 0);
        out.beat = phase;
        // Only the drum counts here, not the little beat after it.
        if (!o.guest) this.light = phase < 0.86 ? usual : 0;
        break;
      case 'soap':
        out.soap = 1 - (r.dry ?? 0);
        this.light = r.sticks ? 1 : 0;
        break;
      case 'whistle': {
        const bars = r.whistle ?? 3;
        // In the last bar it draws breath: three toots, each a little longer, and then everybody goes.
        const toot = bars < 0.67 ? (((0.67 - bars) * 9) % 2) / 2 : 1;
        out.whistle = Math.max(this.whistle, bars < 0.67 ? (0.2 + 0.4 * (1 - bars / 0.67)) * Math.max(0, 1 - toot * 1.6) : 0);
        // What has been shoved is wedged between the lips, and sticks there until it blows.
        const stack = r.stack ?? 0;
        this.stuffed.target = stack > 0 ? 0.05 + 0.2 * stack : 0;
        this.stuffed.step(dt);
        if (stack >= 1) this.light = 0;
        this.light = Math.max(this.light, this.whistle);
        break;
      }
      case 'stamps':
        const ready = r.stamps ?? 0;
        let fresh = this.stamps.reduce((n, s) => n + (s.used ? 0 : 1), 0);
        // One on the beat counts twice: then there are two.
        for (; fresh < ready; fresh++) {
          const last = this.stamps[this.stamps.length - 1];
          if (last && !last.used) this.stamp(0.25 + ((last.u - 0.25 + 0.11) % 0.6), 0.25 + ((last.v - 0.2 + 0.1) % 0.45), true);
          else this.clerk();
        }
        // They went in with those who have been shoved.
        for (const s of this.stamps) if (fresh > ready && !s.used) (s.used = 0.01), fresh--;
        out.stamps = this.stamps;
        this.light = ready >= (r.needs ?? 1) ? usual : 0;
        break;
      case 'jetlag': {
        const theirs = r.phase ?? phase;
        out.breath = airAt(theirs);
        this.light = beat(theirs, o.window);
        break;
      }
      case 'floors': {
        this.floors.target = r.floors ?? 0;
        this.floors.step(dt);
        out.folds = Math.max(0, Math.min(9, this.floors.value));
        // Flat enough to go in. When, is up to the breath, as everywhere.
        this.light = (r.floors ?? 0) > 0 ? 0.25 + 0.75 * usual : 0;
        break;
      }
    }
  }
}

/** The lungs at a place of the bar: in during the first six beats, out during the last three. As the breath of the bus does it. */
export function airAt(phase: number): number {
  return phase < EXHALE ? -Math.cos((Math.PI * phase) / EXHALE) : Math.cos((Math.PI * (phase - EXHALE)) / (1 - EXHALE));
}
