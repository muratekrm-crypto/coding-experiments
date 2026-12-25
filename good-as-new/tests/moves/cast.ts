/** People who act, beside a car or in the shop, without a picture. */
import { Matrix4, Vector3 } from 'three';
import { MARKS } from '../../src/content/places/shop.ts';
import type { Solid } from '../../src/world/camera/floor.ts';
import { Person } from '../../src/world/people/act.ts';
import { KEKLIK, WALLS, placesOf } from '../../src/world/people/clips/places.ts';
import { maker } from '../../src/world/people/clips/things.ts';
import { FIRSTS } from '../../src/world/people/puppet-firsts.ts';
import type { ClipName } from '../../src/world/people/clips/index.ts';
import type { Seat } from '../../src/world/people/puppet-moves.ts';
import type { First } from '../../src/world/people/puppet-firsts.ts';
import { stranger } from '../../src/world/people/puppet-stranger.ts';
import { Ways, carSolid, doorSolid, solidsOf } from '../../src/world/people/walk.ts';
import type { Materials } from '../../src/world/render/materials.ts';
import { mouldOf } from '../puppet/people.ts';

export const POSE = 1 / 12;
export const THREE = ['hayri', 'fikret', 'sabri'] as const;
/** The three, and two whom nobody has written anything for. */
export const EVERYBODY = [...THREE, 'stranger:4', 'stranger:9'] as const;

const CAST: Readonly<Record<string, First>> = FIRSTS;
/** Nothing is drawn here. */
const NO_MATERIALS = new Proxy({}, { get: () => () => ({ dispose() {} }) }) as Materials;
const props = maker(NO_MATERIALS);

const THINGS: Readonly<Record<string, readonly [number, number, number]>> = {
  calendar: [1.43, 1.72, -7.38], clock: [2.898, 1.9, -6.13], tea: [2.443, 0.53, 0.75], compressor: [-3.3, 0.8, -1.86], wall: [2.86, 1.05, 0.35], street: [1.5, 1.3, 11],
  chain: [1.69, 1.35, 4.75],
};
const SEATS = { stool: { at: new Vector3(1.95, 0.282, 0.6), yaw: 42 }, guest: { at: new Vector3(2.5, 0.442, 1.412), yaw: 90 } };

let furniture: Solid[] | null = null;
/** What stands about in the real shop, taken from its packs. */
async function shopSolids(): Promise<readonly Solid[]> {
  if (furniture !== null) return furniture;
  furniture = [];
  for (const name of ['shop_building', 'shop_things', 'shop_small']) {
    const made = (await mouldOf(name)).make();
    made.updateMatrixWorld(true);
    furniture.push(...solidsOf(made));
  }
  return furniture;
}

/** A door as `car/hinges.ts` has it: what is wanted of it, and how far it stands open while it swings. */
class Swing {
  want = 0;
  now = 0;
  #goes = 0;

  pass(): void {
    for (let i = 0; i < 5; i++) {
      const w = 2 * Math.PI * 0.62;
      this.#goes += (w * w * (this.want - this.now) - 2 * 0.82 * w * this.#goes) / 60;
      this.now += this.#goes / 60;
      if (this.now <= 0 && this.want === 0) this.now = this.#goes = 0;
    }
  }
}

/** A shop with a car on the hook, its bonnet up, and ears that hear it. */
export class Corner {
  readonly ways: Ways;
  readonly people = new Map<string, Person>();
  readonly heard: { what: string; much: number; pose: number }[] = [];
  readonly you = new Vector3(-1.85, 1.6, -1.9);
  readonly solids: readonly Solid[];
  /** Whether you are somebody one can run into. */
  solidYou = false;
  readonly #front = new Swing();
  readonly #rear = new Swing();
  /** How far the glass has gone down. */
  window = 0;
  pose = 0;
  #turned = -1;
  #chirped = 0;
  readonly #places = placesOf(KEKLIK, new Matrix4());

  private constructor(solids: readonly Solid[]) {
    this.solids = solids;
    this.ways = new Ways({ solids, ground: [] });
    this.ways.block('car', carSolid(0, 0, 0));
    this.ways.meets('you', () => (this.solidYou ? this.you : null));
  }

  static async open(): Promise<Corner> {
    return new Corner([...WALLS, ...await shopSolids()]);
  }

  async comes(name: string, seed?: number): Promise<Person> {
    const [who, number] = name.split(':') as [string, string | undefined];
    const { pack, ...options } = who === 'stranger' ? stranger(Number(number)) : CAST[who] as First;
    const person = new Person(await mouldOf(pack), {
      ...options, who, props, ...(seed !== undefined && { seed }),
      around: {
        ways: this.ways,
        you: () => this.you.clone(),
        where: (what) => {
          const at = this.#places.where(what) ?? null;
          const mark = THINGS[what] ?? (MARKS as Readonly<Record<string, { at: readonly number[] }>>)[what]?.at;
          return at ?? (mark === undefined ? null : new Vector3(...mark as [number, number, number]));
        },
        seat: (what) => this.#places.seat(what) ?? (SEATS as Readonly<Record<string, typeof SEATS.stool>>)[what] ?? null,
        tell: (what, much) => {
          this.heard.push({ what, much, pose: this.pose });
          if (what === 'door') this.opens(much);
          if (what === 'door rear') this.#rear.want = much;
          if (what === 'window') this.window = much;
          if (what === 'key') this.#turned = much === 0 ? -1 : 0;
        },
      },
    });
    const key = `${name} ${this.people.size}`;
    this.people.set(key, person);
    this.ways.meets(person, () => person.puppet.position);
    return person;
  }

  /** How far the driver's door stands open, and the one behind it. */
  get doorNow(): number {
    return this.#front.now;
  }

  get rearNow(): number {
    return this.#rear.now;
  }

  /** What is wanted of the driver's door. */
  get door(): number {
    return this.#front.want;
  }

  opens(share: number): void {
    this.#front.want = share;
    this.ways.block('door', share > 0.5 ? doorSolid(0, 0, 0) : null);
  }

  /** Somebody has turned the key. */
  starts(): void {
    this.#turned = 0;
  }

  /** One pose of everybody. */
  pass(): void {
    this.pose++;
    this.#front.pass();
    this.#rear.pass();
    if (this.#turned >= 0) this.#turned += POSE;
    const chirps = this.#turned < 2.6 ? 0 : 1 + Math.floor((this.#turned - 2.6) / 1.75);
    for (const { ears } of this.people.values()) {
      ears.engine = this.#turned < 0 ? 0 : this.#turned < 1.1 ? 1 : 2;
      if (ears.noise === 'chirps' && ears.engine === 2 && chirps > this.#chirped) ears.chirps++;
    }
    this.#chirped = chirps;
    for (const person of this.people.values()) person.pass(POSE);
  }
}

const FLOOR_OF_THE_CAR = 0.27;
type Begin = { readonly at: readonly [number, number, number]; readonly yaw: number } | 'stool';
const WING: Begin = { at: [-1.35, 0, -1.2], yaw: -80 };
const BEHIND: Begin = { at: [-1.6, 0, 1.6], yaw: 0 };
/** Where somebody has to be for it to make sense. Everything else is done beside the engine. */
const BEGINS: Readonly<Partial<Record<ClipName, Begin>>> = {
  gets_up: 'stool', nods_off: 'stool', nearer: 'stool', tea_watched: 'stool', feels_wall: 'stool', chalk: 'stool',
  gets_in: BEHIND, tries: BEHIND, gets_in_behind: { at: [-1.6, 0, 2.6], yaw: 0 }, pushes_back: { at: [0, 0, 3.1], yaw: 0 }, steps_over: { at: [-1.6, 0, 3], yaw: 0 }, looks_into: { at: [0, 0, -2.45], yaw: 180 }, calendar: { at: [1, 0, -5.2], yaw: 0 }, pushes: { at: [0, 0, 3], yaw: 0 },
  shutter: { at: [1.75, 0, 4.6], yaw: 160 },
};
/** Puts him where a clip begins, and lets him begin. */
export function begins(person: Person, clip: ClipName, corner: Corner | null = null): void {
  const from = BEGINS[clip] ?? WING;
  const seat = clip === 'gets_out' || clip === 'turns_off' || clip === 'waves_out' ? 'car.seat' : clip === 'gets_out_behind' ? 'rear.seat' : from === 'stool' ? 'stool' : null;
  person.stands(seat === 'car.seat' || seat === 'rear.seat' ? FLOOR_OF_THE_CAR : null);
  if (seat !== null) person.placeSeated(person.around.seat?.(seat) as Seat);
  else if (from !== 'stool') person.place(new Vector3(...from.at), from.yaw);
  // Whoever has only just come needs a moment to stand there.
  if (corner !== null) for (let i = 0; i < 30; i++) corner.pass();
  person.do(clip, clip === 'takes' || clip === 'puts' ? { at: 'car.wing l' } : {});
}
