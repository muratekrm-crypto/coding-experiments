/**
 * Skin is not one colour. The kit writes into the channel for oil, which skin never has, where it is
 * a lip, where two lips meet, where blood shows and where a beard was shaved (`head.py`: BEARD … LIP). Here that
 * becomes colours mixed out of the skin of this person, in slots the pack has left free. A colour
 * belongs to a point, and between two points one goes softly over into the other.
 */
import type { BufferGeometry } from 'three';
import { FIRST_SLOT, PALETTE, SLOTS } from '../render/palette.ts';
import type { Colour, ColourName, Slots } from '../render/palette.ts';
import type { Mould } from '../render/model.ts';
import { colourIndex, craftIndex } from '../render/vertex.ts';

/** What a pack says about somebody's skin, on the node of the head. */
export interface Complexion {
  /** How much redder lips are than the skin, 0..1. */
  red?: number;
  flush?: number;
  /** Shaven, and one sees it. */
  beard?: boolean;
  /** Sun or years, where the pack says so (`near.py`: STAIN): what is mixed into the skin, and how much of it. */
  stain?: readonly [hex: string, share: number] | null;
}

type Tone = 'lip' | 'flush' | 'warm' | 'beard' | 'stain';
/** What to mix in, and how much of it. In the order in which they get a slot. */
const MIXED: readonly (readonly [Tone, with_: string, share: (who: Required<Complexion>) => number])[] = [
  ['lip', '8A2C28', ({ red }) => 0.12 + 0.6 * red], ['flush', 'C0402E', ({ flush }) => 0.30 * flush],
  // Dark and hardly blue: what is paler than the skin looks like flour in the light of a lamp.
  ['beard', '332F36', () => 0.27], ['stain', '', () => 0], ['warm', 'C0402E', ({ flush }) => 0.15 * flush],
];
/** Where every slot is taken: the colour of the palette that is nearest to such lips. */
const NEAREST: Partial<Record<string, ColourName>> = { skin_1: 'skin_3', skin_2: 'skin_red', skin_3: 'rag_red', skin_4: 'rust' };

const hexOf = (colour: Colour): string => (colour.startsWith('#') ? colour.slice(1) : PALETTE[colour as ColourName]);
const mixed = (a: string, b: string, share: number): Colour => {
  const at = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[0, 2, 4].map((i) => Math.round(at(a, i) + (at(b, i) - at(a, i)) * share).toString(16).padStart(2, '0')).join('')}`;
};

export interface Skin {
  /** The slots with these colours in them. */
  readonly slots: Slots;
  readonly tones: Partial<Record<Tone, number>>;
}

/** The slots that these clothes and this hair are really made of. A pack for many people names them all. */
export function slotsIn(worn: Iterable<BufferGeometry>): ReadonlySet<string> {
  const found = new Set<string>();
  for (const geometry of worn) {
    const mat = geometry.getAttribute('mat');
    for (let i = 0; i < mat.count; i++) {
      const slot = SLOTS[mat.getY(i) - FIRST_SLOT];
      if (slot !== undefined) found.add(slot);
    }
  }
  return found;
}

export function skinOf(skin: Colour, taken: ReadonlySet<string>, { red = 0.32, flush = 1, beard = false, stain = null }: Complexion): Skin {
  const free = SLOTS.filter((slot) => !taken.has(slot) && slot !== 'skin');
  const slots: { -readonly [K in keyof Slots]: Slots[K] } = {};
  const tones: Partial<Record<Tone, number>> = {};
  if (free.length === 0) return { slots, tones: { lip: colourIndex(NEAREST[skin] ?? 'lip') } };
  for (const [tone, other, share] of MIXED) {
    if ((tone === 'beard' && !beard) || (tone === 'stain' && stain === null)) continue;
    const slot = free.shift();
    if (slot === undefined) break;
    slots[slot] = tone === 'stain' && stain !== null ? mixed(hexOf(skin), ...stain) : mixed(hexOf(skin), other, share({ red, flush, beard, stain }));
    tones[tone] = FIRST_SLOT + SLOTS.indexOf(slot);
  }
  return { slots, tones };
}

/** For a whole pack that is no `Puppet` but moves by its own poses: gives its skin its colours, and says which slots
 * they are in. `mould.make({ slots: toned(mould) })`. */
export function toned(mould: Mould): Slots {
  const { nodes, slots } = mould.pack;
  const all = nodes.flatMap((node) => mould.levels(node).map(({ geometry }) => geometry));
  const skin = skinOf(slots.skin ?? 'skin_2', slotsIn(all), (nodes.find(({ name }) => name === 'head')?.props ?? {}) as Complexion);
  for (const geometry of new Set(all)) coloured(geometry, skin);
  return skin.slots;
}

/** From what the kit wrote to colours. */
export function coloured(geometry: BufferGeometry, { tones }: Skin): void {
  const [mat, mask] = [geometry.getAttribute('mat'), geometry.getAttribute('mask')];
  const [clay, skin, between] = [craftIndex('clay'), colourIndex('skin'), colourIndex('bakelite_brown')];
  for (let i = 0; i < mat.count; i++) {
    if (mat.getX(i) !== clay) continue;
    const said = mask.getW(i);
    if (said === 0) continue;
    mask.setW(i, 0);
    if (said > 0.65 && said < 0.85) mat.setY(i, between);
    if (mat.getY(i) !== skin) continue;
    const tone = said > 0.85 ? tones.lip : said > 0.42 ? tones.flush : said > 0.25 ? tones.warm : said > 0.12 ? tones.beard : said > 0.04 ? tones.stain : undefined;
    if (tone !== undefined) mat.setY(i, tone);
  }
}

/** Metres above the floor up to which a street gets into a dress. */
const SPLASHED = 0.34;
const clean = new WeakMap<BufferGeometry, Uint8Array>();

/** Wet and grey along the hem, 0 to 1, and unevenly: it climbs higher where a foot has thrown it up. As modelled, whoever wears it stands. */
export function soiled(geometry: BufferGeometry, share: number): void {
  const [position, mask, craft] = [geometry.getAttribute('position'), geometry.getAttribute('mask'), geometry.getAttribute('mat')];
  let was = clean.get(geometry);
  if (was === undefined) clean.set(geometry, was = new Uint8Array(mask.array));
  const clay = craftIndex('clay');
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    if (y > SPLASHED || craft.getX(i) === clay) continue;
    const round = Math.atan2(x, z);
    const high = SPLASHED * share * (0.62 + 0.22 * Math.sin(round * 3 + 1) + 0.16 * Math.sin(round * 7 + 2));
    const much = Math.min(1, Math.max(0, (high - y) / 0.14)) * share;
    mask.array[i * 4 + 2] = Math.max(was[i * 4 + 2] as number, 215 * much);
  }
  mask.needsUpdate = true;
}
