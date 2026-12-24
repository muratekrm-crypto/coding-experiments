/** Doors that come as models: whoever builds one called like its opening in rooms.json sees it hang there. */
import { walls } from '../../data/index';
import type { Ink } from '../../data/types';
import { headingOfTurn } from '../../shared/heading';
import { secondsTo } from '../hands/timing';
import { ease } from '../hands/work/work';
import type { Solid, Solids } from '../solids/solids';
import { fromOutside, gapsOf, outwards, type Gap, type House } from './house';

export interface Doors {
  /** Openings that have a model, so that the building leaves them free. */
  readonly models: ReadonlySet<string>;
  /** After the building was built anew. */
  hang(house: House): void;
  /** Turns the sign of the shop to OPEN or CLOSED: the same word on both faces, so that it also says so to those inside. */
  follow(isOpen: boolean, dt: number): void;
  /** Another game: its sign hangs as it hangs, and nobody turns it. */
  reset(): void;
  /** The handle of a door by the name of its opening. Its leaf is the moving part `door`. null if there is none. */
  get(opening: string): Solid | null;
}

/** Metres from the outer face of the wall to the middle of the frame. */
const DEPTH = 0.23;
const INKS: Record<string, readonly Ink[]> = { back_door: ['bottle'], stairs_door: ['milk'] };
/** Metres by which the parts `words` and `words_behind` slide through the board, and it says CLOSED: art/building/shop_door.py. */
const SUNK = 0.002;
/** The sign turns when a hand is at it, and as quickly as the hand: see `flip` in hands/timing.ts. */
const [GRIPS, LANDS] = [secondsTo('flip', 'grips'), secondsTo('flip', 'lands')];

export function createDoors(solids: Solids): Doors {
  const models = new Set(walls.all.flatMap(({ openings }) => openings).filter(({ kind, id }) => kind === 'door' && solids.has(id)).map(({ id }) => id));
  const shown = new Map<string, Solid>();
  /** 0 is OPEN, 1 is CLOSED. It goes from the second to the third, for so many seconds already. */
  let [sign, from, wanted, since] = [1, 1, 1, LANDS];
  let isNew = true;

  /** Its word changes in the middle of the turn, when one sees only the edge of it. */
  function turnSign(): void {
    const door = shown.get('shop_door');
    door?.move('sign', sign * Math.PI);
    for (const word of ['words', 'words_behind']) door?.move(word, sign > 0.5 ? SUNK : 0);
  }

  return {
    models,
    hang(house) {
      const gaps = gapsOf(house.owned).filter(({ opening }) => models.has(opening.id));
      for (const [id, solid] of shown) {
        if (gaps.some(({ opening }) => opening.id === id)) continue;
        solid.remove();
        shown.delete(id);
      }
      for (const gap of gaps) {
        // Towards the street a door wears the colour of the front, elsewhere its own.
        const inks = gap.sides.some((side) => side === 'street' || side === 'side_street') ? [house.front.ink] : (INKS[gap.opening.id] ?? []);
        const there = shown.get(gap.opening.id);
        if (there) there.paint(inks);
        else shown.set(gap.opening.id, solids.add(gap.opening.id, placeOf(gap), { inks }));
      }
      turnSign();
    },
    follow(isOpen, dt) {
      const goal = isOpen ? 0 : 1;
      if (goal !== wanted) [from, wanted, since] = [sign, goal, isNew ? LANDS : 0];
      isNew = false;
      if (sign === wanted) return;
      since += dt;
      sign = from + (wanted - from) * ease((since - GRIPS) / (LANDS - GRIPS));
      turnSign();
    },
    reset() {
      isNew = true;
    },
    get: (opening) => shown.get(opening) ?? null,
  };
}

/** Models look out of the house with their +z side. */
function placeOf(gap: Gap): { x: number; z: number; heading: number } {
  const { axis, sign } = outwards(gap);
  const middle = (gap.span[0] + gap.span[1]) / 2;
  const [depth] = fromOutside(gap, DEPTH, DEPTH);
  if (axis === 2) return { x: middle, z: depth, heading: headingOfTurn(sign === 1 ? 0 : 2) };
  return { x: depth, z: middle, heading: (sign * Math.PI) / 2 };
}
