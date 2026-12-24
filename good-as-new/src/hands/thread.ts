/**
 * One bolt in its hole, as a hand feels it: how much it takes, when it lets go, when it has had
 * enough. Knows nothing of spanners or pictures.
 */
import { CRACK, LOAD, SEIZED, TIRED, TURN } from './feel.ts';

export interface Kind {
  readonly size: number;
  /** Rusted in: takes more, and longer. */
  readonly seized?: boolean;
  /** Not much thread left. */
  readonly tired?: boolean;
}

/** What a pull of so many metres would be, were there no end to what the bolt takes. */
export function loadOf(pull: number): number {
  const { quick, fine, last } = LOAD;
  const far = Math.abs(pull);
  let load = far < quick ? 0.8 * (far / quick) : 0.8 + (far - quick) / fine;
  if (pull < 0 && load > TURN.warning) load = TURN.warning + ((load - TURN.warning) * fine) / last;
  return Math.sign(pull) * Math.min(LOAD.most, load);
}

export class Thread {
  readonly kind: Kind;
  /** As the machine counts: 0 out, 1 right, 1.4 stripped. */
  turn: number;
  stripped = false;
  /** Load on the bolt now. Positive undoes. */
  load = 0;
  /** Seconds it has held on at full load. A pull that is broken off counts, so rust gives in bit by bit. */
  #held = 0;
  /** Radians it has crept since the last call of `crept`. */
  #creep = 0;
  /** It had gone past right during this pull. */
  #ticked = false;
  /** How tight it was when this pull began, and seconds somebody has hung on it since. */
  #began = 0;
  #hangs = 0;

  constructor(kind: Kind, turn: number) {
    this.kind = kind;
    this.turn = turn;
  }

  /** The load that breaks it loose. */
  get hold(): number {
    const { seized } = this.kind;
    const grip = this.stripped ? 0.3 : this.turn;
    if (grip <= TURN.loose + 0.05) return 0.16;
    return Math.max(0.35, grip * (seized ? SEIZED.hold : CRACK.hold));
  }

  /** How near it is to letting go, 0 to 1. */
  get strain(): number {
    return Math.min(1, this.#held / this.#patience);
  }

  get #patience(): number {
    const [least, more] = CRACK.stick;
    return this.kind.seized && this.turn > 0.6 ? SEIZED.stick : least + more * Math.min(1.2, this.turn);
  }

  /**
   * Pulls for `dt` seconds with a hand that would like to be `pull` metres further, and says what
   * happened. `quick` is below 1 for a practised hand.
   */
  step(dt: number, pull: number, quick = 1): 'crack' | 'right' | 'strip' | null {
    let wanted = loadOf(pull);
    const { kind } = this;
    if (this.load > -0.05) [this.#began, this.#hangs] = [this.turn, 0];
    // A pull that found it loose ends where it is tight. Whoever wants more than that pulls once more, and hangs on it.
    if (this.#began < LOAD.tight || this.#hangs < LOAD.hangs) wanted = Math.max(wanted, -LOAD.enough);
    if (wanted > 0) wanted = Math.min(wanted, this.hold * 1.04);
    else if (this.stripped) wanted = Math.max(wanted, -0.14);
    else if (kind.tired && wanted < -TIRED.soft) wanted = Math.max(-TIRED.most, -TIRED.soft + (wanted + TIRED.soft) * 0.25);

    const now = this.load;
    const [size, goal] = [Math.abs(now), Math.abs(wanted)];
    let load = now + (wanted - now) * (1 - Math.exp(-dt / (goal > size ? 0.035 : 0.02)));
    if (goal > size) {
      // The last stretch before it's ruined is slow, whatever the hand does.
      const climb = (from: number): number => (now < 0 && from >= TURN.warning ? LOAD.warning : LOAD.climb / quick);
      load = now + Math.sign(wanted - now) * Math.min(Math.abs(load - now), climb(size) * dt);
      if (wanted < 0 && size < TURN.warning && -load > TURN.warning) load = -TURN.warning - 1e-4;
    }
    this.load = load;
    if (load < -TURN.warning) this.#hangs += dt;
    return load >= 0 ? this.#undo(dt, quick) : this.#tighten(dt, -pull);
  }

  #undo(dt: number, quick: number): 'crack' | null {
    this.#ticked = false;
    if (this.turn <= TURN.loose + 0.05) return null;
    if (this.load < this.hold * 0.9) return null;
    this.#held += dt / quick;
    if (this.kind.seized) this.#creep += SEIZED.creep * dt;
    if (this.#held < this.#patience) return null;
    this.#held = 0;
    this.turn = TURN.loose;
    return 'crack';
  }

  #tighten(dt: number, pull: number): 'right' | 'strip' | null {
    if (this.stripped) {
      this.#creep -= dt * 6;
      return null;
    }
    const before = this.turn;
    if (this.kind.tired) {
      // It feels like almost there for ever, and the bolt goes on turning.
      const reached = -this.load < TIRED.soft ? -this.load : TIRED.soft + Math.max(0, pull - LOAD.quick) / LOAD.fine;
      this.turn = Math.max(before, Math.min(reached, before + TIRED.turns * dt));
      if (this.turn >= TIRED.gone) return this.#strip();
    } else this.turn = Math.max(before, Math.min(LOAD.most, -this.load));
    this.#creep -= (this.turn - before) * (this.turn > TURN.right ? 0.55 : 0.3);
    if (this.turn >= TURN.stripped) return this.#strip();
    if (!this.#ticked && before < TURN.right && this.turn >= TURN.right) {
      this.#ticked = true;
      // The washer beds in: the last hair of give before it is right.
      this.#creep -= 0.06;
      return 'right';
    }
    return null;
  }

  #strip(): 'strip' {
    this.stripped = true;
    this.turn = TURN.stripped;
    this.load = -0.14;
    return 'strip';
  }

  /** Radians it has turned while nobody saw it move, since the last call. */
  crept(): number {
    const by = this.#creep;
    this.#creep = 0;
    return by;
  }

  /** Nobody pulls any more. */
  rest(dt: number): void {
    this.load *= Math.exp(-dt / 0.03);
  }
}
