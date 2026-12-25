import type { CityGlance, Command, Game, GameEvent, Refusal } from '../../core/index.ts';
import type { HandPose } from '../../render/hand.ts';
import type { Hand } from '../hand.ts';
import type { Spot, Stage } from '../stage.ts';
import type { Feel } from './feel.ts';
import type { Colossus } from './giant.ts';

/** What a press at a place does. `stamp` and `fold` only where the rule of the place knows them. */
export type Zone = 'shove' | 'stamp' | 'fold';

/** Seconds that the palm follows what it has shoved, and that a stamp or a fold takes. */
const FOLLOW = 0.26;
const BANG = 0.3;
const FOLD = 0.32;
/** So long the hand shows the cord after a shove at nobody, and so long nobody shoves at all until it does it by itself. */
const POINTS = 2.6;
const PATIENCE = 5;
/** Whoever stamps so near to an empty field means that one. */
const SNAP = 0.13;

/**
 * The hand of Act IV. It leans on a building instead of on somebody's back; in two districts it has something else to do before that. Wherever
 * one presses there is something at the door to be pressed, so that nobody has to look for the right place.
 */
export class Grip {
  /** Under the pointer, for its shape. */
  zone: Zone | null = null;
  /** Seconds since the last stamp, fold, shove. */
  private bang = 9;
  private fold = 9;
  private after = 9;
  /** Where the stamp came down, on the screen. */
  private readonly hit: Spot = { x: 0, y: 0 };
  /** By key there is no pointer that says where: the stamps go along the front. */
  private round = 0;
  private refused = 9;

  constructor(
    private readonly stage: Stage,
    private readonly hand: Hand,
    private readonly giant: Colossus,
    private readonly feel: Feel,
    private readonly give: (c: Command) => Refusal | null,
    private game: Game,
  ) {}

  reset(game: Game): void {
    this.game = game;
    this.bang = this.fold = this.after = this.refused = 9;
    this.zone = null;
    this.vain = 9;
    this.alone = 0;
  }

  /** The place on the giant, 0..1 from the end with the face to the end that goes in, and from the roof to the street; null = beside it. */
  private place(x: number, y: number): { u: number; v: number } | null {
    return this.giant.view && this.giant.there ? this.giant.under(x, y, 46) : null;
  }

  private zoneAt(x: number, y: number): Zone | null {
    const at = this.place(x, y);
    if (!at) return null;
    const rules = this.game.city?.rules ?? [];
    // Whoever takes hold of its end, where the hand has always been, wants to shove; unless a field of the form is there.
    if (rules.includes('stamps') && (at.u > 0.13 || this.fieldAt(at))) return 'stamp';
    // Of what is still outside, all but the ground floor.
    const door = this.giant.pose.door ?? 0;
    if (rules.includes('floors') && at.v < door + 0.66 * (1 - door)) return 'fold';
    return 'shove';
  }
  private fieldAt({ u, v }: { u: number; v: number }): { u: number; v: number } | null {
    return this.fields.find((f) => Math.hypot(f.u - u, f.v - v) < SNAP) ?? null;
  }
  move(x: number, y: number): void {
    this.zone = this.hand.held ? this.zone : this.zoneAt(x, y);
  }

  /** The button goes down there; the signs have been asked before. */
  press(x: number, y: number): void {
    const zone = this.zoneAt(x, y);
    this.zone = zone;
    if (zone === 'stamp') return this.stamp(this.place(x, y)!);
    if (zone === 'fold') return this.pleat();
    this.shove(false);
  }
  shove(byKey: boolean): void {
    const { phase } = this.game.bus;
    if (phase === 'pull' || phase === 'ride') return void this.give({ type: 'rush' });
    if (phase === 'burst') return;
    this.zone = 'shove';
    this.hand.begin(undefined, 'door', byKey);
  }
  /** What there is to do here besides shoving, by key. True = there was something. */
  trick(): boolean {
    const rules = this.game.city?.rules ?? [];
    if (rules.includes('floors')) this.pleat();
    else if (rules.includes('stamps')) {
      const [field] = this.fields;
      if (field) return this.stamp(field), true;
      const n = this.round++;
      this.stamp({ u: 0.26 + 0.6 * ((n * 0.618034) % 1), v: 0.34 + 0.4 * ((n * 0.38197) % 1) });
    } else return false;
    return true;
  }
  private get fields(): { u: number; v: number }[] {
    const { city } = this.game;
    return city?.rules.includes('stamps') ? this.feel.free(city.rule, city.giant?.door ?? 0) : [];
  }
  /** Over the next empty field of the form, on the screen: nobody can shove before it is stamped. */
  get field(): Spot | null {
    const { hand, giant } = this;
    const [f] = this.game.bus.phase === 'board' && !hand.held && giant.state === 'stands' ? this.fields : [];
    return f ? giant.on(f.u, f.v) : null;
  }
  private stamp(at: { u: number; v: number }): void {
    const { u, v } = this.fieldAt(at) ?? at;
    if (this.give({ type: 'stamp', u: Math.max(0.02, Math.min(0.98, u)), v: Math.max(0.05, Math.min(0.95, v)) })) this.refused = 0;
  }
  private pleat(): void {
    if (this.give({ type: 'fold' })) this.refused = 0;
  }

  note(e: GameEvent): void {
    if (e.type === 'stamped') {
      this.bang = 0;
      const at = this.giant.on(e.u, e.v);
      if (at) Object.assign(this.hit, { x: at.x, y: at.y });
    } else if (e.type === 'gesture' && (e.what === 'folds' || e.what === 'puffs' || e.what === 'springs')) this.fold = 0;
    else if (e.type === 'shoved' && e.shove.by === 'you') this.after = 0;
  }

  /** Whether the hand has something to do with the stamp, for whoever draws it. `down` 0..1 = it is on the wall. */
  get stamping(): { x: number; y: number; down: number } | null {
    const { zone, hand } = this;
    if (this.bang < BANG) return { ...this.hit, down: Math.max(0, 1 - this.bang / BANG) };
    if (hand.rests) {
      // Nobody has told the hand anything yet. It shows what is wanted here.
      const { field } = this;
      return field && { x: field.x, y: field.y, down: 0.25 + 0.25 * Math.sin(this.game.state.time * 5) };
    }
    if (zone !== 'stamp' || hand.held || this.game.bus.phase !== 'board') return null;
    return { ...hand.at, down: 0 };
  }

  /** Nobody has folded a floor here yet, and somebody has to show how. */
  private shows(): boolean {
    const { city } = this.game;
    return !!city && city.rules.includes('floors') && (city.rule.floors ?? 0) === 0 && !this.known();
  }
  known: () => boolean = () => false;
  /** Nobody is left here: where the cord hangs, and the hand shows it (`City.nobody`). */
  cord: () => Spot | null = () => null;
  /** Seconds since it has shoved at nobody, and how long there has been nobody. */
  private vain = 9;
  private alone = 0;
  get waits(): number {
    return this.alone;
  }
  /** It has: from now on it shows the cord for a while. */
  empty(): void {
    this.vain = 0;
  }

  /** Before `pose`. */
  frame(dt: number): void {
    this.bang += dt;
    this.fold += dt;
    this.after += dt;
    this.refused += dt;
    this.vain += dt;
    this.alone = this.cord() ? this.alone + dt : 0;
  }
  private was = 0;
  private turn(what: number): void {
    if (what !== this.was) this.hand.turns++;
    this.was = what;
  }

  /** On the screen; null = it is only the pointer. */
  pose(city: CityGlance | null): HandPose | null {
    const { giant, hand, game } = this;
    const { view } = giant;
    this.turn(0);
    if (!view || !city) return null;
    const { held } = hand;
    const board = game.bus.phase === 'board';
    const k = Math.min(1.25, Math.max(0.5, giant.unit * 1.34));
    const lean = held && board && game.bus.hand !== null;
    const follow = this.after < FOLLOW;
    if (lean || (follow && !view.gone && giant.state !== 'gone')) {
      this.turn(1);
      const p = giant.see(view.palm);
      const charge = lean ? game.charge : 0.2;
      const effort = charge * (0.35 + 0.65 * Math.min(1, game.live().fill));
      const slip = city.rules.includes('soap') && city.rule.sticks === false ? 1 - (city.rule.dry ?? 0) : 0;
      const t = game.state.time;
      // Nobody can lean on a building for ever: in the last quarter of its strength the arm shakes more and more.
      const { tired } = game.live();
      const weak = lean ? Math.max(0, ((game.bus.hand?.held ?? 0) / tired - 0.72) / 0.28) : 0;
      return {
        x: p.x + 7 * slip * Math.sin(t * 13) + 8 * weak * Math.sin(t * 41), y: p.y + 20 * slip * Math.sin(t * 9) + 6 * weak * Math.sin(t * 53), gesture: effort > 0.42 || weak > 0 ? 'strain' : 'push', press: lean ? 0.4 + 0.6 * charge : 0.2,
        strain: Math.max(effort, weak), angle: Math.max(-0.9, Math.min(0.5, view.palm.angle * 0.8)) + 0.04, scale: k,
      };
    }
    const cord = held ? null : this.cord();
    if (cord && (this.vain < POINTS || (hand.rests && this.alone > PATIENCE))) {
      // There is only one thing to do here, and it does it in the air.
      this.turn(7);
      const pump = Math.max(0, Math.sin(game.state.time * 5.2));
      return { x: cord.x + 26, y: cord.y + 78 + 30 * pump, gesture: pump > 0.25 ? 'pull' : 'point', angle: -0.6, scale: 0.92 };
    }
    const no = this.refused < 0.3 ? 9 * Math.sin(this.refused * 60) * (1 - this.refused / 0.3) : 0;
    const stamp = this.stamping;
    if (stamp) {
      this.turn(2);
      const up = 60 * (1 - stamp.down) * (this.bang < BANG ? 1 : 0.55);
      return { x: stamp.x - 6 + no, y: stamp.y - up - 74, gesture: 'pull', angle: 0.5, scale: 0.86 };
    }
    if (this.fold < FOLD) {
      this.turn(3);
      const u = this.fold / FOLD;
      return { x: hand.at.x, y: hand.at.y + 74 * Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.5) * (1 - u * u), gesture: 'grab', angle: 0.9, scale: 0.95, press: 0.5 };
    }
    if (this.zone === 'fold' && !hand.rests && !held && board) {
      // It takes hold of a floor when it can be folded: while the house breathes out.
      const now = game.breath.phase > 0.63;
      this.turn(now ? 5 : 6);
      return { x: hand.at.x, y: hand.at.y + 14 * (1 - game.breath.air), gesture: now ? 'grab' : 'open', angle: 0.9, scale: 0.95 };
    }
    if (hand.rests && board && giant.state === 'stands' && this.shows()) {
      // It takes the roof and pulls, whenever the house breathes out.
      const at = giant.roof();
      if (at) {
        const now = game.breath.phase > 0.63;
        this.turn(now ? 5 : 6);
        const far = now ? 90 * Math.sin(Math.min(1, (game.breath.phase - 0.63) / 0.3) * Math.PI * 0.5) : 0;
        return { x: at.x + far * Math.cos(at.angle) - 170 * giant.unit, y: at.y + 90 * giant.unit + far * Math.sin(at.angle), gesture: now ? 'grab' : 'open', angle: 0.9, scale: 0.95 };
      }
    }
    if (hand.rests && board && (giant.state === 'stands' || giant.state === 'comes')) {
      // It waits behind it, ready.
      this.turn(4);
      const p = giant.see(view.palm);
      return { x: p.x - 58, y: p.y + 6 * game.breath.air, gesture: 'open', angle: 0.05, scale: k };
    }
    if (hand.rests && (game.bus.phase === 'burst' || game.bus.phase === 'recover' || board)) {
      // Out of the way of what flies about.
      this.turn(5);
      const { visible } = this.stage.app;
      return { x: visible.x + 170, y: 640 + 8 * Math.sin(game.state.time * 3), gesture: 'open', angle: -0.35, scale: k };
    }
    if (this.zone === 'fold' && board) return { x: hand.at.x + no, y: hand.at.y, gesture: 'open', angle: 1.15, scale: 0.95 };
    if (this.zone === 'shove' && board) return { x: hand.at.x + no, y: hand.at.y, gesture: 'push', angle: 0.04, press: 0.08, scale: 0.95 };
    return null;
  }
}
