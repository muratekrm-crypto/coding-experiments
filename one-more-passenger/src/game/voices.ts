import { APPRENTICE, FOLDED, INSIDE_BARKS, MUFFLED, NEPHEW, RESCUED, TUBE_TALK } from '../core/data/text3.ts';
import type { Game, GameEvent } from '../core/index.ts';
import type { Hud } from '../ui/index.ts';
import type { Below } from './below.ts';
import type { Speech } from './speech.ts';

/** Seconds of silence after somebody has called through a wall. */
const REST = 13;

/**
 * Who calls from one level to another, and what the nephew and the apprentice have to say. Through a wall one hears little: one voice at a time,
 * and long pauses. From out there it comes from the board of that bus, from in there out of the window.
 */
export class Voices {
  private game!: Game;
  private rest = 0;
  private time = 0;
  private readonly later: { at: number; fn: () => void }[] = [];
  /** He has been taken over from: who sat at the wheel in there before the player came. */
  private sat = false;
  private hurt = false;
  private thin = 0;

  constructor(private readonly hud: Hud, private readonly speech: Speech, private readonly below: Below) {}

  reset(game: Game): void {
    this.game = game;
    this.later.length = 0;
    this.rest = 6;
    this.hurt = false;
    this.thin = 8;
  }
  private after(seconds: number, fn: () => void): void {
    this.later.push({ at: this.time + seconds, fn });
  }
  private get depth(): number {
    return this.game.inside?.depth ?? 0;
  }

  /** Whoever drives the bus under the hand. */
  private driver(id: string, lines: readonly string[], hold = 1.9): void {
    const { speech } = this.below.focus ?? { speech: this.speech };
    speech.driver(speech.line(id, lines), { hold });
  }
  /** Whoever has learnt it from you, or their cousin. */
  private pupil(id: string, lines: readonly string[]): void {
    const { focus } = this.below;
    const at = focus?.apprentice.mouth();
    if (!at) return this.driver(id, lines);
    this.hud.say(focus!.speech.line(id, lines), at.x, at.y, { who: 'pupil', hold: 2.1, head: at.head, lean: 1 });
  }
  /** From the bus of this level, further out: the words hang under its board. */
  private out(level: number, id: string, lines: readonly string[], loud = false): void {
    const p = this.hud.above.plates[level];
    if (!p || this.speech.quiet || this.depth <= level || p.there.value < 0.6) return;
    const s = p.at.scale;
    this.hud.say(this.speech.line(id, lines), p.at.x - 124 * s, p.at.y + 56 * s, { who: `above${level}`, hold: loud ? 1.3 : 2.2, loud });
    this.rest = REST;
  }
  /** From behind the window to this level. */
  private in(level: number, id: string, lines: readonly string[]): void {
    const at = this.below.glass(level);
    if (!at || this.speech.quiet || this.rest > 0) return;
    this.hud.say(this.speech.line(id, lines), at.x + 6, at.y - 14 * at.size, { who: `window${level}`, hold: 2, head: 200 * at.size });
    this.rest = REST;
  }

  note(e: GameEvent): void {
    const { game, depth } = this;
    const glimpse = (level: number) => game.inside?.buses[level - 1];
    switch (e.type) {
      case 'dived': {
        this.later.length = 0;
        const { to, from } = e;
        this.hurt = false;
        if (to === 0 || e.by === 'burst') break;
        this.rest = Math.max(this.rest, 5);
        if (to < from) break;
        // Whoever has kept the seat warm gives it back.
        const sat = this.sat;
        this.after(e.seconds + 0.5, () => sat ? this.pupil('apprentice yours', APPRENTICE.yours) : this.driver('nephew hello', NEPHEW.hello));
        break;
      }
      case 'folding':
        if (e.by !== 'you' && depth < e.level && e.receipt.people > 0 && !game.state.bus.scream) this.in(e.level, 'apprentice away', APPRENTICE.away);
        break;
      case 'folded':
        // Somebody in there has something to say about it, as it rolls away.
        if (depth === e.level && this.time - this.packed > 24) {
          this.packed = this.time;
          this.after(0.75, () => {
            const { app } = this.below.house;
            const v = app.visible;
            this.hud.say(this.speech.line('parcel', FOLDED.parcel), v.x + v.width * 0.6, v.y + v.height * 0.62, { who: 'parcel', hold: 1.8, head: 150 });
          });
        }
        break;
      case 'burst':
        if (e.level === 0) {
          this.later.length = 0;
          break;
        }
        this.hurt = depth === e.level;
        if (depth < e.level && glimpse(e.level)) this.after(0.6, () => this.in(e.level, 'apprentice burst', APPRENTICE.burst));
        break;
      case 'phase':
        if (e.phase !== 'board') break;
        if (this.hurt && e.level === depth) {
          this.hurt = false;
          this.after(0.6, () => this.driver('nephew burst', NEPHEW.burst));
        }
        break;
      case 'scream':
        if (e.level < depth) this.out(e.level, 'muffled scream', MUFFLED.scream, true);
        break;
      case 'bell':
        this.after(0.4, () => this.out(0, 'muffled bell', MUFFLED.bell));
        break;
      case 'learnt':
        this.after(0.9, () => e.skill >= e.can && e.can >= 1 ? this.pupil('apprentice master', APPRENTICE.master) : this.pupil('apprentice learnt', APPRENTICE.learnt));
        break;
      case 'bought':
        if (e.part === 'apprentice' || e.part === 'cousin') this.after(1.1, () => this.driver('apprentice hired', APPRENTICE.hired));
        break;
      case 'tube':
        this.after(0.2, () => this.driver('tube', TUBE_TALK, 1.6));
        break;
      case 'rescuedParcels':
        if (e.parcels.length > 0) this.after(3.9, () => this.speech.driver(this.speech.line('rescued', RESCUED), { hold: 1.9 }));
        break;
      default:
    }
  }
  private packed = -99;

  frame(dt: number): void {
    this.time += dt;
    this.rest -= dt;
    this.thin -= dt;
    for (let i = this.later.length - 1; i >= 0; i--) if (this.time >= this.later[i]!.at) this.later.splice(i, 1)[0]!.fn();
    const { game, depth } = this;
    const { inside } = game;
    if (!inside) return;
    const [small] = inside.buses;
    this.sat = !!small && small.driver === 'apprentice';
    const street = game.state.bus;
    if (this.rest > 0 || this.speech.quiet || street.phase !== 'board' || street.scream !== null || this.below.dive.flying) return;
    if (depth === 0) {
      // Whoever travels by parcel is bored.
      if (small && small.parcels > 0 && this.speech.bored) {
        this.rest = REST * 1.6;
        const { dough } = this.below.house.home;
        const one = dough.parcels?.newest;
        const at = one && dough.see(one);
        if (at) this.hud.say(this.speech.line('parcels', INSIDE_BARKS.parcel), at.x, at.y, { who: 'parcel', hold: 2, head: 70 * this.hud.scale });
      }
      return;
    }
    const here = inside.buses[depth - 1];
    if (!here || here.bus.phase !== 'board') return;
    const { sky } = here;
    if (sky > 0.86) this.out(depth - 1, 'muffled tight', MUFFLED.tight);
    else if (sky > 0.68) {
      this.driver('nephew sky', NEPHEW.sky);
      this.rest = REST;
    } else if (here.dense < 0.16 && this.thin <= 0) {
      this.thin = 40;
      this.driver('nephew thin', NEPHEW.thin);
      this.rest = REST;
    } else if (sky > 0.25 && !inside.resting) this.out(depth - 1, 'muffled fills', MUFFLED.fills);
  }
}
