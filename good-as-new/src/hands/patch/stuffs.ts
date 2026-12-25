/** The fourteen things as a hand has them: how it holds them, what it can do with them, and what they say. */
import type { MaterialId, PlaceKind } from '../../sim/index.ts';
import type { MaterialId as Sounds } from '../../audio/foley.ts';
import type { Way } from '../../world/car/patches/handwork.ts';

export const TOOL = 'patch:';
export const toolOf = (stuff: MaterialId): string => `${TOOL}${stuff}`;

export interface Stuff {
  /** What the hand takes: all of it, or a piece, and the rest stays where it lies. */
  readonly takes: 'take' | 'piece';
  /** There is no second one after this. */
  readonly single?: true;
  /** What it says when it is put down. */
  readonly sounds: Sounds;
  /** What one does with it, by the place. The rest isn't forbidden: it is only silly. */
  readonly ways: Readonly<Partial<Record<PlaceKind, Way>>>;
  /** What one does with it anywhere else. */
  readonly else: Way;
  /** Places it goes to first, of several that are near. */
  readonly likes: readonly PlaceKind[];
  /** Can be tied over something else. */
  readonly ties?: true;
  /** Seconds that somebody has to chew it first. */
  readonly first?: number;
}

export const STUFFS: Readonly<Record<MaterialId, Stuff>> = {
  tape: { takes: 'take', sounds: 'wood', ways: { tube: 'wrap', link: 'tie' }, else: 'smear', likes: ['tube'] },
  tube: { takes: 'piece', sounds: 'rubber', ways: { tube: 'wrap', link: 'tie' }, else: 'stuff', likes: ['tube', 'gap'] },
  wire: { takes: 'piece', sounds: 'steel', ways: { tube: 'tie', link: 'tie' }, else: 'stuff', likes: ['link', 'tube'], ties: true },
  tie: { takes: 'piece', sounds: 'plastic', ways: { tube: 'tie', link: 'tie' }, else: 'stuff', likes: ['link', 'tube'], ties: true },
  tights: { takes: 'piece', single: true, sounds: 'cloth', ways: { tube: 'tie', link: 'tie' }, else: 'stuff', likes: ['link', 'tube'], ties: true },
  rope: { takes: 'piece', sounds: 'cloth', ways: { tube: 'tie', link: 'tie' }, else: 'stuff', likes: ['link', 'tube'], ties: true },
  soap: { takes: 'piece', sounds: 'plastic', ways: {}, else: 'smear', likes: ['hole', 'tube'] },
  gum: { takes: 'piece', sounds: 'cloth', ways: {}, else: 'smear', likes: ['hole', 'tube'], first: 2.6 },
  tin: { takes: 'piece', single: true, sounds: 'sheet', ways: {}, else: 'tap', likes: ['tube', 'hole'] },
  card: { takes: 'piece', single: true, sounds: 'wood', ways: { tube: 'wrap' }, else: 'stuff', likes: ['joint', 'gap', 'hole'] },
  foil: { takes: 'piece', sounds: 'sheet', ways: { tube: 'wrap', link: 'wrap' }, else: 'stuff', likes: ['contact', 'tube'] },
  egg: { takes: 'take', single: true, sounds: 'cloth', ways: {}, else: 'smear', likes: ['hole', 'tube'] },
  putty: { takes: 'piece', sounds: 'rubber', ways: {}, else: 'smear', likes: ['hole', 'joint', 'tube'] },
  honey: { takes: 'piece', sounds: 'glass', ways: {}, else: 'smear', likes: ['hole', 'joint', 'tube'] },
};

export const wayFor = (stuff: MaterialId, place: PlaceKind): Way => STUFFS[stuff]!.ways[place] ?? STUFFS[stuff]!.else;
