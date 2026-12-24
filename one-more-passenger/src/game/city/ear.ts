import type { Game, GameEvent } from '../../core/index.ts';
import { ACT_4 } from '../../audio/music/index.ts';
import type { GiantKind as Voice, Sfx } from '../../audio/sfx/index.ts';
import type { MusicState } from '../../audio/music/index.ts';
import type { Sound } from '../sound.ts';

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));

/** Act IV, for the ear: what `Sound` is for the acts before. A hand in here holds a building, not a neighbour. */
export class CityEar {
  private hold: ReturnType<Sfx['giant']> | null = null;
  private game: Game;
  /** The band has stopped for good: the end of the game has its own sound. */
  over = false;

  constructor(private readonly sound: Sound, game: Game, private readonly at: () => { giant: number; door: number }) {
    this.game = game;
    sound.city = this;
  }

  reset(game: Game): void {
    this.game = game;
    this.hold = null;
    this.over = false;
  }
  get song(): typeof ACT_4 | null {
    return this.game.city ? ACT_4 : null;
  }

  /** The act has changed: another tune. */
  sing(): void {
    this.sound.music.play((this.sound.song = ACT_4));
  }
  private drop(gone: boolean): void {
    this.hold?.release(gone);
    this.hold = null;
  }

  /** What to tell the band besides the rest. */
  mood(): Partial<MusicState> {
    const { city, night } = this.game;
    // By night the brass has gone to bed, and the neighbours want the windows shut. Before dawn hardly anybody plays.
    if (city && night) return { district: city.district ?? city.next ?? undefined, gone: 0.46 + 0.24 * Math.sin((Math.PI * Math.min(5, night.clock)) / 5) };
    return city ? { district: city.district ?? undefined, gone: clamp(1 - city.outside / 950_000) } : {};
  }

  /** True: nobody else needs to make a sound of it. */
  note(e: GameEvent): boolean {
    if (this.over) return true;
    const { city } = this.game;
    if (!city || ('level' in e && e.level !== 0)) return false;
    const { sound } = this;
    const kind = (city.giant?.kind ?? 'ferry') as Voice;
    const { giant: x, door } = this.at();
    switch (e.type) {
      case 'took':
        this.drop(false);
        if (e.party.kind !== 'driver') this.hold = sound.play('giant', { kind: e.party.kind as Voice, force: 0.12, strain: clamp(this.game.strain()), door: city.giant?.door ?? 0, x }) as ReturnType<Sfx['giant']>;
        return true;
      case 'aimed':
        return true;
      case 'putBack':
        this.drop(false);
        return true;
      case 'shoved': {
        const { shove } = e;
        const you = shove.by === 'you';
        const from = (shove.parties[0]?.kind ?? kind) as Voice;
        const people = shove.parties.reduce((n, p) => n + p.people, 0);
        const unit = Math.max(1, this.game.live().unit);
        if (you) {
          this.drop(true);
          sound.music.streak(shove.streak);
        }
        if (people === 0) sound.play('rebound', { kind: from, x });
        else sound.play('bite', { kind: from, part: clamp(people / unit / 10), grade: shove.grade, streak: shove.streak, light: city.rules.includes('asleep'), x: door });
        if (shove.applause > 0) sound.play('coin', { step: 4 + (shove.streak % 8), value: clamp(shove.applause / 30), x: x + 260, delay: 0.16, gain: -4 });
        return true;
      }
      case 'swallowed':
        this.drop(true);
        sound.play('swallowed', { size: clamp(0.3 + (city.giant?.people ?? 20000) / 60000), x: door });
        sound.music.payout();
        return true;
      case 'packed':
        sound.play('packed', { size: e.size });
        return true;
      case 'jam':
        sound.play('jam', {});
        return true;
      case 'unjammed':
        sound.play('jam', { free: true });
        return true;
      case 'spatOut':
        this.drop(false);
        sound.play('spat', { kind, size: clamp(e.people / 40_000, 0.3, 1) });
        return true;
      case 'walkedBack':
        sound.play('spat', { kind, back: true });
        return true;
      case 'district':
        sound.play('district', { kind });
        return true;
      case 'emptied':
        sound.play('district', { what: 'emptied', kind });
        return true;
      case 'gesture':
        sound.play('gesture', { what: e.what as never, n: e.n, x });
        return true;
      case 'stamped':
        sound.play('stamp', { on: e.on, n: e.ready, x } as never);
        return true;
      default:
        return false;
    }
  }

  frame(): void {
    const { city, bus } = this.game;
    if (!city || this.over) return;
    const { giant: x } = this.at();
    const board = bus.phase === 'board';
    this.hold?.set({ force: 0.1 + 0.9 * this.game.charge, strain: clamp(this.game.strain()), door: city.giant?.door ?? 0, x });
    const { giant } = city;
    this.sound.sfx.rule({ kind: (giant?.kind ?? 'ferry') as Voice, held: this.hold !== null, x, ...city.rule, off: !board || !giant } as never);
  }
}
