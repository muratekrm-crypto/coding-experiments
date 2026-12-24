import { CALLING, FOLDED, INSIDE_PROMPT } from '../core/data/text3.ts';
import type { Game, GameEvent } from '../core/index.ts';
import { approach } from '../engine/spring.ts';
import { InkBatch } from '../render/ink.ts';
import { mix, PAPER, SUNFLOWER } from '../render/palette.ts';
import type { Hud, HudModel } from '../ui/index.ts';
import type { Below } from './below.ts';
import type { Speech } from './speech.ts';
import type { Spot, Stage } from './stage.ts';

type Step = keyof typeof INSIDE_PROMPT;
/** Nobody is told before they had the time to find out: seconds of doing nothing about it, by step. */
const PATIENCE: Readonly<Record<Step, number>> = { dive: 6, shove: 7, leave: 4.5, watch: 99, surface: 5 };
const GLOW = mix(SUNFLOWER, PAPER, 0.4);

/**
 * The way in and out, for those who have never been there. The picture shows it: light falls out of the window and somebody calls; inside the cord
 * wants to be pulled when it is tight; and when the parcel lies on the pile the board of the big bus hops. Only who does nothing about it for a while
 * gets a line of chalk. What the next step is, the rules know (`Guide`).
 */
export class Usher {
  private game!: Game;
  /** Rays round the window. */
  private readonly rays = new InkBatch(null, 'rays');
  private light = 0;
  private time = 0;
  private step: Step | null = null;
  private waited = 0;
  private line: Step | null = null;
  /** Lines written so far. */
  written = 0;
  private readonly later: { at: number; fn: () => void }[] = [];
  private called = 0;

  constructor(private readonly stage: Stage, private readonly hud: Hud, private readonly speech: Speech, private readonly below: Below) {
    this.rays.boil = 0.4;
    this.rays.view.blendMode = 'add';
  }

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.light = 0;
    this.waited = 0;
    this.step = null;
    this.wipe();
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }
  private wipe(): void {
    if (this.line) this.hud.chalk.wipe(this.line);
    this.line = null;
  }

  note(e: GameEvent): void {
    const { below, speech } = this;
    if (e.type === 'calls') {
      const { level, first } = e;
      this.called = 9;
      this.after(0.1, () => below.dive.hiccup(level, 0.3));
      // Whoever teaches something is not to be talked over.
      speech.hush(3);
      this.after(0.7, () => this.say(level, level > 1 ? CALLING.third[0]! : first ? CALLING.first[0]! : speech.line('calling', CALLING.again)));
    } else if (e.type === 'dived') {
      this.later.length = 0;
      this.called = 0;
      this.wipe();
    } else if (e.type === 'folded' && e.level === 1 && this.game.inside?.depth === 0 && this.time - this.sighed > 14) {
      this.sighed = this.time;
      this.after(0.7, () => speech.driver(speech.line('sigh', FOLDED.outside), { hold: 1.7 }));
    }
  }
  private sighed = -99;

  /** Somebody behind the window to this level. */
  private say(level: number, text: string): void {
    const at = this.below.glass(level);
    if (at) this.hud.say(text, at.x + 6, at.y - 14 * at.size, { who: `window${level}`, hold: 2.6, head: 200 * at.size });
  }

  /** What the signs do about it. */
  shape(m: HudModel): HudModel {
    if (this.step === 'leave' && this.game.inside!.depth > 0 && m.mayPullAway) m.invite = 1;
    return m;
  }

  private write(step: Step, x: number, y: number, to: Spot, bow = 0.2): void {
    if (this.line !== step) {
      this.wipe();
      this.line = step;
      this.written++;
    }
    this.hud.chalk.write(step, INSIDE_PROMPT[step], x, y, { size: 50 * this.hud.scale, to, bow });
  }

  /** In the city something jams now and then, and it is the same way in and out: see `JAM`. */
  private get jam(): Step | null {
    const { city, inside } = this.game;
    if (!city?.jam || !inside) return null;
    if (inside.depth === 0) return 'dive';
    const small = inside.buses[0]?.bus;
    const shoves = small?.trip.shoves ?? 0;
    // The apprentice may have left it nearly full.
    return small && (shoves >= 5 || (shoves > 0 && this.game.live(small).fill > 0.8)) ? 'leave' : 'shove';
  }

  frame(dt: number, busy: boolean): void {
    this.time += dt;
    this.called -= dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
    const { game, below, hud, stage } = this;
    const { inside, bus } = game;
    const step = this.jam ?? inside?.guide ?? null;
    if (step !== this.step) {
      this.step = step;
      this.waited = 0;
      this.wipe();
    }
    const still = !busy && !below.dive.flying && bus.phase === 'board';
    if (still) this.waited += dt;
    const late = step !== null && this.waited > PATIENCE[step];
    const v = stage.app.visible;
    const s = hud.scale;
    const depth = inside?.depth ?? 0;
    if (late && still) {
      if (step === 'dive' && depth === 0) {
        const at = below.glass(1);
        if (at) this.write(step, at.x - 330 * s, at.y - 190 * s, { x: at.x - 316 * at.size, y: at.y - 90 * at.size }, -0.2);
      } else if (step === 'shove' && depth > 0) this.write(step, v.x + 380 * s, v.y + v.height - 40 * s, { x: hud.places.door.x + 40, y: hud.places.door.y + hud.places.door.height + 40 }, 0.2);
      else if (step === 'leave' && depth > 0) {
        const { x, y } = hud.cord.grip;
        this.write(step, x - 150 * s, y + 205 * s, { x: x - 30 * s, y: y + 48 * s }, 0.24);
      } else if (step === 'surface' && depth > 0) {
        const p = hud.above.plates[depth - 1]!.at;
        this.write(step, p.x + 40 * s, p.y + 170 * s, { x: p.x, y: p.y + 74 * s }, -0.2);
      }
    } else if (this.line && (!still || this.line !== step)) this.wipe();
    this.shine(dt, step);
  }

  /** Light falls out of the window over the hats of the others. */
  private shine(dt: number, step: Step | null): void {
    const { rays: b, stage, below, game } = this;
    const { dough } = stage;
    const calls = game.inside?.depth === 0 && below.open && game.state.bus.phase === 'board' && (step === 'dive' || this.called > 0);
    this.light = approach(this.light, calls ? 1 : 0, 0.15, dt);
    b.view.visible = dough.on && below.street && this.light > 0.02;
    if (!b.view.visible) return;
    if (b.view.parent !== dough.over) dough.over.addChildAt(b.view, 0);
    const p = below.spot;
    const { x, y } = dough.toRoom(p);
    const k = this.light / stage.scale;
    const t = this.time;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    b.begin(x, y);
    // Two wheels of rays that turn against each other, thin at the window and wide outside.
    for (const [n, turn, far, color, alpha] of [[9, 0.22, 340, SUNFLOWER, 0.3], [7, -0.3, 270, GLOW, 0.24]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + t * turn;
      const long = far * (0.86 + 0.14 * Math.sin(i * 2.3 + t * 1.7) + 0.08 * pulse);
      const at = (r: number, w: number): [number, number] => [x + Math.cos(a + w) * r * k, y + Math.sin(a + w) * r * 0.76 * k];
      b.area([...at(70, -0.05), ...at(long, -0.11), ...at(long * 1.05, 0), ...at(long, 0.11), ...at(70, 0.05)], color, undefined, (alpha + 0.1 * pulse) * this.light);
    }
    b.end(t);
  }

  state(): Record<string, unknown> {
    return { step: this.step, line: this.line, written: this.written, waited: Math.round(this.waited * 10) / 10, light: Math.round(this.light * 100) / 100 };
  }
}
