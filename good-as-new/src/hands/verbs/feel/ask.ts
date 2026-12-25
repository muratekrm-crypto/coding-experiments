/**
 * What hands ask a car. Every answer is a number a skin could have got hold of: millimetres, degrees, how
 * rough. None of them says what is wrong, and whoever asks has a hand on the thing already.
 */
import { observe, runFor, signals } from '../../../sim/index.ts';
import type { CarRun, Game, Observation, Signals, SlotId, Test } from '../../../sim/index.ts';
import type { CarRules } from '../rules.ts';

/** Something a hand can do, without who does it to which car. */
export type Deed = Parameters<CarRules['act']>[0];

type Seen<K extends Observation['test']> = Extract<Observation, { test: K }>;

export class Ask {
  readonly rules: CarRules;
  #run: CarRun | null = null;
  #now: { readonly of: CarRun; readonly signals: Signals } | null = null;
  /** The game these hands have begun in. */
  #game: Game | null = null;

  constructor(rules: CarRules) {
    this.rules = rules;
  }

  /** Another car, or another game: from now on it is this one that hears what hands do. */
  recall(): void {
    this.#game = this.rules.game;
  }

  /** Whether it is still that game. If a save has been opened, nothing that was in the hand before it gets into it. */
  get ours(): boolean {
    return this.#game === this.rules.game;
  }

  get run(): CarRun {
    const { car, game } = this.rules;
    if (this.#run === null || this.#run.car !== car) this.#run = runFor(car, game.content);
    return this.#run;
  }

  /** What the machine gives off in this moment. Asked for once a step, however many hands want it. */
  get now(): Signals {
    const { run } = this;
    if (this.#now?.of !== run) this.#now = { of: run, signals: signals(run) };
    return this.#now.signals;
  }

  /** The next moment. */
  step(): void {
    this.#now = null;
  }

  #see<K extends Observation['test']>(test: Extract<Test, { kind: K }>): Seen<K> {
    const seen = observe(this.run, test);
    if (seen.test !== test.kind) throw new Error(`Asked for '${test.kind}' and got '${seen.test}'`);
    return seen as Seen<K>;
  }

  /** Whether anything on the belt goes round. */
  get turns(): boolean {
    return this.rules.car.live.rpm > 1;
  }

  /** Millimetres a belt gives, and what it still hangs on. */
  belt = (): Seen<'press'> => this.#see({ kind: 'press' });
  /** How rough a shaft turns by hand, 0 to 1, and how many turns it goes on for by itself. */
  spin = (slot: SlotId): Seen<'spin'> => this.#see({ kind: 'spin', slot });
  /** Millimetres of play. */
  play = (slot: SlotId): Seen<'play'> => this.#see({ kind: 'play', slot });
  /** Degrees, and how hard gas blows out there. */
  heat = (slot: SlotId): Seen<'heat'> => this.#see({ kind: 'heat', slot });
  buzz = (slot: SlotId): Seen<'buzz'> => this.#see({ kind: 'buzz', slot });
  wet = (slot: SlotId): Seen<'wet'> => this.#see({ kind: 'wet', slot });
  /** What a glass on it shows of how the engine shakes. */
  tea = (): Seen<'tea'> => this.#see({ kind: 'tea' });
  /** How hard a hose is from inside, how perished, and how hot. */
  hose = (slot: SlotId): Seen<'squeeze'> => this.#see({ kind: 'squeeze', slot });

  /** 0 for what its bolts hold as they should, 1 for what only hangs on them. */
  slack(slot: SlotId): number {
    const { rules } = this;
    const grips = rules.boltsOf(slot).map((id) => {
      const { turn, stripped, missing } = rules.bolt(id);
      return missing ? 0 : Math.min(1, turn) * (stripped ? 0.35 : 1);
    });
    return grips.length === 0 ? 0 : 1 - grips.reduce((sum, grip) => sum + grip, 0) / grips.length;
  }

  /** Whether a clamp turns under a hand: as `observe` would say, without turning the key for it. */
  turnsBy(slot: SlotId): boolean {
    return this.slack(slot) > 0.4;
  }

  /** The hand has done it: the clock and whoever keeps the book hear of it, and what it leaves behind stays. */
  did(test: Test, again = false): void {
    if (!this.ours) return;
    if (again) this.more({ type: 'car.test', test });
    else this.rules.act({ type: 'car.test', test });
  }

  /**
   * More of what has cost its minutes already: a jet that goes on running, the next push on the same wheel. The clock on
   * the wall counts what somebody does and not how often the rules hear of it, and a car lives through each of its minutes.
   */
  more(act: Deed): void {
    if (!this.ours) return;
    const { rules, rules: { game } } = this;
    // On a Sunday it is off already, and stays so.
    if (game.state.clock.aside === true) return void rules.act(act);
    game.dispatch({ type: 'clock.aside', on: true });
    try {
      rules.act(act);
    } finally {
      game.dispatch({ type: 'clock.aside', on: false });
    }
  }

  /** A hand on what the driver has. It takes the car over from whoever sat there, and asks for no minutes. */
  controls(set: Partial<CarRun['live']['controls']>): void {
    if (this.ours) this.rules.act({ type: 'car.controls', set });
  }

  /** Whoever sits inside gets a wish, and knows by themselves how to go about it. */
  wish(wish: CarRun['live']['wheel']['wish'], aim = 0): void {
    if (this.ours) this.rules.act({ type: 'car.wish', wish, aim });
  }

  /** A finger stays on something, or on nothing. The machine answers at once. */
  finger(on: SlotId | null): void {
    const { rules, rules: { game } } = this;
    if (!this.ours || rules.car.live.finger === on) return;
    game.dispatch({ type: 'car.finger', car: rules.id, on });
  }

  /** How hard air is drawn in through that part, 0 to 1. */
  draws(slot: SlotId): number {
    return this.now.noises.find(({ id }) => id === `sucks_${slot}`)?.loud ?? 0;
  }

  /**
   * Something that burns runs over it, or doesn't any more. As long as it does an engine that draws air there gets
   * what belongs with that air, and runs as if nothing were wrong. For the rules it is a finger on the hole.
   */
  drinks(on: ReadonlySet<SlotId> | null): void {
    if (!this.ours) return;
    const { rules: { car: { live } }, run: { spec: { engine } } } = this;
    const mouths = [engine.vacuum, engine.intake];
    if (on === null) {
      if (live.finger !== null && mouths.includes(live.finger)) this.finger(null);
      return;
    }
    // Of two that it runs over, the one that draws harder has it.
    const [slot] = mouths.filter((one) => on.has(one)).sort((a, b) => this.draws(b) - this.draws(a));
    if (slot !== undefined && live.finger === null) this.finger(slot);
  }
}
