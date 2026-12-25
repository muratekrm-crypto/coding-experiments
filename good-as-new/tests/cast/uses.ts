/** Every act the slice asks for, as it asks for it, and somebody to do it: no director, no game, only a car in the bay. */
import { ACTS } from '../../src/content/story/acts.ts';
import type { ActId } from '../../src/content/story/acts.ts';
import type { SpotId } from '../../src/content/story/places.ts';
import { slice } from '../../src/content/story/index.ts';
import type { Thing } from '../../src/content/story/index.ts';
import type { PersonId } from '../../src/sim/index.ts';
import type { Directs } from '../../src/world/scenes/cast/troupe.ts';
import { HOLDS } from '../../src/world/scenes/cast/movement.ts';
import { REACH } from '../../src/world/scenes/cast/reach.ts';
import { Stage } from '../../tools/story/stage.ts';
import { Bare, POSE } from './bare.ts';

export interface Use {
  readonly does: ActId;
  readonly at: SpotId;
  readonly with: Thing | null;
  readonly looks: string | null;
}

interface Asks {
  readonly does?: ActId;
  readonly at?: SpotId | readonly SpotId[];
  readonly with?: Thing;
  readonly looks?: string;
}

/** Each of them once for every place it is done at. Light and weather aren't anybody's. */
export function uses(): Use[] {
  const found = new Map<string, Use>();
  const looks = (one: unknown): void => {
    if (typeof one !== 'object' || one === null) return;
    const { does, at, with: thing = null, looks: about = null } = one as Asks;
    if (typeof does === 'string' && does in ACTS && ACTS[does].like !== 'world') {
      const spots = at === undefined ? [does.startsWith('sabri') ? 'his wing' : 'your side'] as const : typeof at === 'string' ? [at] : at;
      for (const spot of spots) found.set(`${does} ${spot}`, { does, at: spot, with: thing, looks: about });
    }
    for (const inner of Object.values(one)) looks(inner);
  };
  looks(slice);
  return [...found.values()];
}

/** Whose it is by its name. What is anybody's is done by somebody out of the crowd. */
export const whose = (does: ActId): PersonId => {
  const [who = ''] = does.split('.');
  return who === 'any' ? 'the beekeeper' : who;
};

export interface Played {
  /** Seconds from the moment he is asked until it is done, or until he is at it for as long as one likes. */
  readonly takes: number;
  /** What he did, in this order. */
  readonly clips: readonly string[];
}

/** The shop with a car in the bay, for one after the other. */
export async function parked(): Promise<Bare> {
  const bare = await Bare.on(new Stage(1));
  bare.parks();
  return bare;
}

/** Somebody stands or sits there, and is asked to do this. Null if it is never done. */
export function played(bare: Bare, { does, at, with: thing, looks }: Use, seen: () => void = () => {}, most = 70): Played | null {
  bare.troupe.load({ people: {} });
  const who = whose(does);
  /** Whoever goes away does that from somewhere. */
  const from = at === 'away' ? 'gate' : at;
  const story = { now: 1, bodies: {}, runs: [], mouth: { now: null } };
  let people: Directs['people'] = [{ who, does: REACH[from]?.seat !== undefined && at !== 'seat' ? 'any.sits' : 'any.stands', at: from, with: null, looks: null, says: null, since: 0 }];
  const directs = (): Directs => ({ people, story: story as unknown as Directs['story'], facts: { open: true, number: 1 } });
  const pass = (): void => {
    bare.troupe.pass(POSE, directs());
    story.now += POSE;
    seen();
  };
  pass();
  const { plays, person } = bare.troupe.all.get(who)!;
  if (at === 'seat' && ACTS[does].like !== 'gets_in' || ACTS[does].like === 'gets_out') plays.boards();
  for (let i = 0; i < 12; i++) pass();
  people = [{ ...people[0]!, does, at, with: thing, looks, since: story.now }];
  const clips: string[] = [];
  for (let t = 0; t < most; t += POSE) {
    pass();
    for (const clip of person.doing) if (!clips.includes(clip)) clips.push(clip);
    const { stage, time } = plays.now;
    if (!bare.troupe.all.has(who) || stage === 'rests' || (stage === 'does' && time > 6 && HOLDS.has(ACTS[does].like))) return { takes: t, clips };
  }
  return null;
}
