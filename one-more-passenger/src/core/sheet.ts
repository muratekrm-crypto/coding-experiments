/** The numbers of a bus. Parts, the people aboard, patches and acts change them; the rules read them from here only. */
export interface Sheet {
  /** How many regulars it holds. Beyond that it is a matter of nerve. */
  room: number;
  /** Parties that go in with one shove. */
  hands: number;
  /** Size of an ordinary party. 1 = single people. */
  bundle: number;
  /** Whole groups come so many at a time: from Act III on a team is a league. */
  groups: number;
  /** How far back in the queue you may choose. */
  reach: number;
  /** Coins for one regular fare. */
  fare: number;
  /** Speed of the breath. */
  tempo: number;
  /** Length of the exhale. */
  exhale: number;
  /** Length of the good moment for a shove. */
  window: number;
  /** Shock of a shove. */
  shock: number;
  /** How fast shocks fade. */
  settle: number;
  /** How much the strain comes and goes with the breath. */
  swing: number;
  /** How crowded it gets behind an opening. */
  sore: number;
  /** How fast a hold presses them flat. */
  press: number;
  /** How fast the next one steps up. */
  pace: number;
  /** Seconds of the last chance. */
  scream: number;
  /** Share of the crowd that falls out at the back when one pulls away in the scream. */
  spill: number;
  /** Share of the fares that a burst leaves. */
  salvage: number;
  /** The applause for a streak grows up to this many perfect shoves. */
  cheer: number;
  /** About how many shoves a stop leaves to the hand. Whoever is more than that walks on. */
  work: number;
  /** How much air a shove drags in, from Act II on. */
  draft: number;
  /** What there is to win at a stop with a mood, in full loads of plain fares: a trip brings more of those from act to act. */
  stake: number;
}
export type Stat = keyof Sheet;

/** What a number may be at most and at least, whatever is bolted on. */
const LIMITS: Partial<Record<Stat, readonly [number, number]>> = {
  room: [1, 1e9], hands: [1, 12], bundle: [1, 1e7], groups: [1, 1e6], reach: [1, 8], tempo: [0.25, 4], exhale: [0.3, 5], window: [0.3, 3], settle: [0.1, 20],
  shock: [0, 10], swing: [0, 4], sore: [0, 4], press: [0.2, 20], pace: [0.2, 20], scream: [0.2, 5], salvage: [0, 1], spill: [0, 1], cheer: [0, 100],
  work: [4, 60], draft: [0, 5], stake: [0, 100],
};
const WHOLE: readonly Stat[] = ['hands', 'bundle', 'groups', 'reach'];

/** Adds up what changes the numbers: first everything that adds, then everything that multiplies. */
export class Tally {
  readonly openings: string[] = [];
  /** `aboard`: how many of each kind are there, wherever in the bus. */
  constructor(readonly aboard: ReadonlyMap<string, number> = new Map()) {}

  private readonly plus: Partial<Sheet> = {};
  private readonly by: Partial<Sheet> = {};
  private readonly fixed: Partial<Sheet> = {};
  private readonly follows: Partial<Record<Stat, number>> = {};

  add(stat: Stat, x: number): void {
    this.plus[stat] = (this.plus[stat] ?? 0) + x;
  }
  times(stat: Stat, x: number): void {
    this.by[stat] = (this.by[stat] ?? 1) * x;
  }
  /** This number and no other. For acts, such as the room of a bus inside the bus. */
  fix(stat: Stat, x: number): void {
    this.fixed[stat] = x;
  }
  /** Grows as the room does, from so much room on: where people come by the load, a bigger bus gets bigger ones. */
  follow(stat: Stat, room: number): void {
    this.follows[stat] = room;
  }
  open(opening: string): void {
    if (!this.openings.includes(opening)) this.openings.push(opening);
  }

  total(base: Sheet): Sheet {
    const sheet = { ...base };
    const sum = (stat: Stat): number => this.fixed[stat] ?? (base[stat] + (this.plus[stat] ?? 0)) * (this.by[stat] ?? 1);
    for (const stat of Object.keys(base) as Stat[]) {
      const x = sum(stat) * Math.max(1, sum('room') / (this.follows[stat] ?? Infinity));
      const [least, most] = LIMITS[stat] ?? [0, Number.MAX_VALUE];
      const kept = Math.min(most, Math.max(least, x));
      sheet[stat] = WHOLE.includes(stat) ? Math.round(kept) : kept;
    }
    return sheet;
  }
}
