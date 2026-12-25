/**
 * The people of the street one talks to: which pack they come from, how they move, what their face does when
 * nothing happens, and what it does in their own way when something does. `new Puppet(mould, look)` takes an
 * entry as it is. How such numbers read: docs/people-kit.md.
 *
 * What somebody wears or holds is a node in the pack; `wearing` says which of them for an occasion.
 */
type Pair = readonly [his_right: number, his_left: number];
/** The part of an expression that is his own. The rest is as everybody does it. */
interface Own {
  readonly mouth?: 'closed' | 'small' | 'open' | 'wide' | 'round' | 'smile' | 'half' | 'pressed' | 'teeth' | 'ciyk' | 'tucked';
  readonly brows?: Pair;
  readonly knit?: Pair;
  readonly lids?: Pair;
  readonly under?: Pair;
  readonly cheeks?: Pair;
  readonly ears?: Pair;
  readonly jaw?: number;
  readonly avoids?: readonly [left: number, up: number, share: number];
  readonly head?: readonly [up: number, left: number, lean: number];
  readonly shoulders?: number;
  readonly near?: number;
  readonly restless?: number;
  readonly blinks?: number;
  readonly late?: number;
  readonly tremble?: number;
}

export interface Look {
  readonly pack: string;
  readonly seed: number;
  readonly arms: number;
  readonly idle?: string;
  readonly breath: { readonly every: number; readonly deep: number };
  readonly nap?: number;
  readonly gait: Readonly<Record<string, number>>;
  readonly temper: Own;
  readonly feelings: Readonly<Record<string, Own>>;
  readonly wears: (node: string) => boolean;
}

/** What is only there when somebody asks for it: in hands, in the rain, in autumn. */
const EXTRAS = ['cap.held', 'hat.held', 'hat.worn', 'notebook', 'notebook.held', 'pencil.held', 'chalk', 'chalk.held', 'tea', 'jacket', 'hanky', 'hanky.held', 'bouquet', 'veil.held'] as const;
export type Extra = (typeof EXTRAS)[number];

/** What a jacket leaves no room for. */
const UNDER: Readonly<Partial<Record<Extra, string>>> = { jacket: 'sleeves' };

/** Everything he always has on, and of the rest only these. */
export function wearing(...extras: readonly Extra[]): (node: string) => boolean {
  const all: ReadonlySet<string> = new Set(EXTRAS);
  const on: ReadonlySet<string> = new Set(extras);
  const away = new Set(extras.map((name) => UNDER[name]));
  return (node) => (!all.has(node) || on.has(node)) && !away.has(node);
}

/** What changes on the bride in the course of a day. `notes`: what the aunts have pinned to her, up to six. `spent`: how many of them she has taken off, the last one first. */
export interface Dressed {
  readonly veil?: boolean;
  readonly notes?: number;
  readonly spent?: number;
  /** The gloves that have your hand on them. */
  readonly black?: readonly ('r' | 'l')[];
}

/** For her pack: `wears: dressed({ veil: false, black: ['r'] })`, and `puppet.change(…)` with the same. */
export function dressed({ veil = true, notes = 5, spent = 0, black = [] }: Dressed = {}): (node: string) => boolean {
  const usual = wearing();
  return (node) => {
    const [, what, count] = /^(note|holes)_(\d)$/.exec(node) ?? [];
    if (count !== undefined) return Number(count) <= notes && Number(count) > notes - spent === (what === 'holes');
    const [, side, print] = /^glove\.([rl])(\.black)?$/.exec(node) ?? [];
    if (side !== undefined) return black.includes(side as 'r' | 'l') === (print !== undefined);
    return node === 'veil' ? veil : usual(node);
  };
}

export const LOOKS = {
  /**
   * His eyes do the listening now, so they are wide and hardly ever leave you. The ears haven't been told: they
   * still go there first. He never praises: when he believes you, the ears come down and the eyes close for a moment.
   */
  sabri: {
    pack: 'sabri', seed: 3, arms: 5, idle: 'behind', breath: { every: 52, deep: 1.5 },
    gait: { step: 0.5, poses: 9, sway: 2.6, bob: 1.2, twist: 3, swing: 8, lean: 3, stoop: 5, turnout: 11, lift: 2.4, roll: 0.6, wide: 1.1, stand: 1.05, loose: -2, sit: 20 },
    temper: { brows: [0.1, 0.3], knit: [-0.1, 0], lids: [1.04, 1.1], head: [3, 0, 2], shoulders: 0 },
    feelings: {
      listening: { mouth: 'closed', brows: [0.35, 0.75], knit: [0.15, 0], lids: [1.26, 1.36], ears: [1, 1], head: [1, 9, 10], near: 11, restless: 0.12, blinks: 0.3 },
      trusting: { mouth: 'half', brows: [0.35, 0.45], knit: [-0.65, -0.6], lids: [0.66, 0.62], under: [0.5, 0.55], cheeks: [0.75, 0.85], ears: [-0.8, -0.8], head: [-8, 0, 4], shoulders: -2, near: 4, restless: 0.1, late: 6 },
      seeing: { mouth: 'pressed', brows: [-0.85, -0.2], knit: [0.45, 0.2], lids: [0.94, 1.12], under: [0.5, 0.35], ears: [-0.6, 1], head: [-2, 0, -3], near: 5, restless: 0, blinks: 0.12 },
      amused: { mouth: 'half', brows: [0.3, 0.6], knit: [-0.2, -0.1], lids: [0.8, 0.86], under: [0.65, 0.6], cheeks: [0.7, 0.95], ears: [0.6, 0.6], head: [2, 0, -5] },
      doubting: { mouth: 'pressed', brows: [-0.7, 0.9], knit: [0.6, 0], lids: [0.72, 1.24], under: [0.5, 0], cheeks: [0.4, 0], ears: [-0.4, 0.8], head: [-3, 12, -6] },
      hurt: { mouth: 'pressed', brows: [0.2, 0.1], knit: [-1, -0.95], lids: [0.7, 0.62], under: [0.3, 0.35], ears: [-1, -1], avoids: [16, -18, 0.75], head: [-5, -7, 4], shoulders: -2.5 },
      furious: { mouth: 'pressed', brows: [-0.95, -1], knit: [0.62, 0.52], lids: [1.24, 1.28], under: [0.5, 0.45], ears: [-1, -1], head: [2, 0, 0], shoulders: 2.5, near: 3, restless: 0, blinks: 0.12 },
      astonished: { mouth: 'small', brows: [1, 0.95], lids: [1.4, 1.4], ears: [1, 1], head: [6, 0, 0], blinks: 0.2 },
    },
    wears: wearing('chalk'),
  },
  /**
   * He would rather believe you, and it shows. The smile is one he has to go and fetch: the eyes are there long before
   * the mouth. When he has been lied to he looks at you and is ashamed, for you. He can be angry too: quietly, with his
   * chin up, and then he doesn't blink.
   */
  hayri: {
    pack: 'hayri', seed: 11, arms: -3, idle: 'brim', breath: { every: 44, deep: 1.0 },
    gait: { step: 0.52, poses: 8, sway: 1.4, bob: 0.8, twist: 3, swing: 9, lean: 1, stoop: -1, turnout: -3, lift: 2.6, roll: 0.75, wide: 0.7, stand: 0.62, loose: 0, sit: 22 },
    temper: { knit: [-0.1, -0.1], brows: [0.12, 0], lids: [1.12, 1.08], head: [-1, 0, 2], shoulders: -1.4 },
    feelings: {
      listening: { mouth: 'tucked', brows: [0.6, 0.75], knit: [-0.3, -0.35], lids: [1.46, 1.46], under: [0.05, 0.05], cheeks: [0.1, 0.25], head: [2, 0, 10], near: 7, restless: 0.4 },
      trusting: { mouth: 'smile', brows: [0.5, 0.55], knit: [-0.6, -0.65], lids: [0.92, 0.9], under: [0.65, 0.7], cheeks: [0.85, 0.95], head: [-2, 0, 7], shoulders: -2, near: 4, late: 9 },
      seeing: { mouth: 'half', brows: [0.4, -0.25], knit: [-0.5, 0.05], lids: [1.1, 1.02], under: [0.25, 0.35], head: [-3, 0, -3], shoulders: -2.5, near: 3, restless: 0, blinks: 0.12 },
      amused: { mouth: 'smile', brows: [0.7, 0.55], knit: [-0.3, -0.3], lids: [0.78, 0.76], under: [0.85, 0.9], cheeks: [1, 1], head: [3, 0, -5], shoulders: 1, late: 7 },
      doubting: { mouth: 'tucked', brows: [0.85, -0.55], knit: [-0.2, 0.5], lids: [1.12, 0.72], under: [0, 0.6], cheeks: [0, 0.5], head: [-2, -8, -7], restless: 1.4 },
      hurt: { mouth: 'half', brows: [0.45, 0.4], knit: [-1, -1], lids: [0.7, 0.64], under: [0.55, 0.6], cheeks: [-0.2, -0.2], avoids: [-9, -20, 0.6], head: [-8, 4, 6], shoulders: -2.5, blinks: 2, tremble: 1 },
      furious: { mouth: 'pressed', brows: [-0.95, -1], knit: [0.62, 0.66], lids: [1.04, 1.1], under: [0.45, 0.45], cheeks: [0.3, 0.3], head: [8, 0, 0], shoulders: 2, near: 3, restless: 0, blinks: 0.12 },
      polite: { mouth: 'tucked', brows: [0.35, 0.4], knit: [-0.25, -0.25], under: [0.3, 0.35], cheeks: [0.4, 0.5], head: [-6, 0, 2], late: 6 },
      lying: { mouth: 'tucked' },
    },
    wears: wearing('hat.held', 'notebook'),
  },
  /**
   * One brow always knows better. He enjoys a lie as others do a good meal: he looks at it from all sides before he
   * says what it costs. Whoever tells him the truth gets the gold tooth.
   */
  fikret: {
    pack: 'fikret', seed: 23, arms: 9, idle: 'akimbo', breath: { every: 34, deep: 1.8 },
    gait: { step: 0.62, poses: 7, sway: 4.4, bob: 1.8, twist: 8, swing: 17, lean: -4, stoop: -2, turnout: 24, lift: 3, roll: 0.8, wide: 1.0, stand: 1.45, loose: 0.5, sit: 13 },
    temper: { brows: [-0.1, 0.35], lids: [0.94, 1.04], cheeks: [0, 0.3], head: [3, 0, -2.5], shoulders: -0.8 },
    feelings: {
      listening: { mouth: 'tucked', brows: [-0.2, 0.7], knit: [0.2, 0], lids: [1.18, 1.4], under: [0.3, 0.1], cheeks: [0.1, 0.35], head: [4, -10, -7], near: 5.5, restless: 0.5 },
      trusting: { mouth: 'wide', jaw: 2, brows: [0.95, 0.3], knit: [-0.4, -0.35], lids: [1.06, 1], under: [0.5, 0.5], cheeks: [0.9, 0.9], head: [-2, 0, 4], shoulders: 1, near: 4, restless: 0.2, late: 2 },
      seeing: { mouth: 'half', brows: [-0.5, 1], knit: [0.4, -0.1], lids: [0.7, 0.9], under: [0.65, 0.45], cheeks: [0.2, 0.75], head: [6, 14, -8], near: 5, restless: 0.1, blinks: 0.2 },
      amused: { mouth: 'smile', brows: [-0.3, 0.9], knit: [0.15, 0], lids: [0.72, 0.84], under: [0.75, 0.6], cheeks: [0.7, 1], head: [9, 9, -9], shoulders: 1.5 },
      doubting: { mouth: 'ciyk', brows: [-0.8, 1], knit: [0.5, 0], lids: [0.8, 1.06], under: [0.4, 0.1], cheeks: [0.3, 0.2], head: [8, 12, -6] },
      furious: { mouth: 'teeth', brows: [-1, -0.7], knit: [1, 1], lids: [1.15, 1.25], under: [0.55, 0.5], cheeks: [0.6, 0.5], jaw: 4, head: [-6, 0, 3], shoulders: 3, near: 8, blinks: 0.3 },
      hurt: { mouth: 'pressed', brows: [0.6, -0.4], knit: [-0.95, -0.9], lids: [0.74, 0.7], under: [0.3, 0.3], cheeks: [-0.1, -0.2], avoids: [-24, -7, 0.6], head: [-6, -9, 3], shoulders: -1 },
    },
    wears: wearing(),
  },
  /**
   * Eight hours a day she looks at people through a hole in a pane: she leans in, the brows go up, and she waits until
   * they have said it. The mouth is ahead of everything else. When it's quiet round her, one sees that she's tired.
   */
  bride: {
    // Felt that has been pressed, and pressed again: with any more hair on it, it is a jumper, and the stitches are gone.
    pack: 'bride', nap: 0.14, seed: 26, arms: 10, idle: 'before_me', breath: { every: 38, deep: 1.7 },
    gait: { step: 0.56, poses: 6, sway: 3.2, bob: 2.1, twist: 6, swing: 14, lean: 5, stoop: 1, turnout: 4, lift: 4.4, roll: 0.9, wide: 1.0, stand: 1.1, loose: 0, sit: 8 },
    temper: { brows: [-0.2, -0.05], knit: [0.12, 0.12], lids: [0.94, 0.98], cheeks: [0.1, 0.2], head: [0, 0, 0], shoulders: 0.2 },
    feelings: {
      listening: { mouth: 'tucked', brows: [0.45, 0.8], knit: [0, 0], lids: [1.2, 1.26], cheeks: [0.1, 0.3], head: [-4, -6, 15], near: 15, restless: 0.3 },
      trusting: { mouth: 'smile', brows: [0.45, 0.6], knit: [-0.5, -0.5], lids: [0.96, 0.98], under: [0.55, 0.6], cheeks: [0.85, 0.95], head: [-2, 0, 6], near: 6, late: 2 },
      amused: { mouth: 'wide', jaw: 3, brows: [0.5, 0.7], knit: [-0.3, -0.3], lids: [0.62, 0.6], under: [0.9, 0.95], cheeks: [1.1, 1.15], head: [8, 0, -5], shoulders: 1.5, late: 1 },
      doubting: { mouth: 'pressed', brows: [-0.6, 1], knit: [0.35, 0], lids: [0.86, 1.2], under: [0.35, 0], cheeks: [0.35, 0], head: [-4, 9, -8] },
      hurt: { mouth: 'pressed', brows: [0.4, 0.3], knit: [-1, -1], lids: [0.86, 0.82], under: [0.5, 0.5], cheeks: [-0.1, -0.1], avoids: [14, -20, 0.6], head: [-6, 0, 4], shoulders: -1.5, blinks: 2.2 },
      furious: { mouth: 'teeth', brows: [-1, -0.95], knit: [0.9, 0.9], lids: [1.2, 1.24], under: [0.5, 0.5], cheeks: [0.4, 0.4], jaw: 2, head: [-3, 0, 2], shoulders: 2, near: 13, restless: 0.1, blinks: 0.3 },
      seeing: { mouth: 'small', jaw: 1, brows: [1, 1], knit: [-0.3, -0.3], lids: [1.4, 1.4], cheeks: [-0.1, -0.1], head: [8, 0, -2], near: -4, shoulders: 1, restless: 0, blinks: 0.1 },
    },
    wears: dressed(),
  },
  /**
   * He has practised a stern face at the mirror, and it lasts as long as he thinks of it. The brows were never in on it:
   * they stand like a roof over everything he feels, and underneath it runs.
   */
  bride_father: {
    pack: 'bride_father', nap: 0.7, seed: 61, arms: 12, idle: 'belly', breath: { every: 48, deep: 1.9 },
    gait: { step: 0.44, poses: 9, sway: 3.8, bob: 1.1, twist: 3, swing: 7, lean: 1, stoop: 4, turnout: 17, lift: 2.2, roll: 0.6, wide: 1.2, stand: 1.2, loose: -1, sit: 24 },
    temper: { brows: [0.1, 0.2], knit: [-0.55, -0.6], lids: [0.9, 0.86], under: [0.25, 0.3], head: [2, 0, 1.5], shoulders: 0.6 },
    feelings: {
      listening: { mouth: 'closed', brows: [0.75, 0.95], knit: [-0.2, -0.3], lids: [1.3, 1.34], under: [0.1, 0.1], head: [0, 21, 9], near: 7, restless: 0.2 },
      trusting: { mouth: 'half', brows: [0.5, 0.55], knit: [-0.85, -0.85], lids: [0.8, 0.76], under: [0.6, 0.65], cheeks: [0.6, 0.7], head: [-3, 0, 5], shoulders: -1.5, late: 7, blinks: 1.8 },
      amused: { mouth: 'smile', brows: [0.6, 0.6], knit: [-0.5, -0.5], lids: [0.7, 0.66], under: [0.85, 0.9], cheeks: [1, 1.1], head: [5, 0, -5], shoulders: 1, late: 5 },
      hurt: { mouth: 'pressed', brows: [0.35, 0.3], knit: [-1.1, -1.1], lids: [0.52, 0.46], under: [0.75, 0.8], cheeks: [0.25, 0.3], avoids: [-10, -16, 0.5], head: [-7, 0, 4], shoulders: 1, blinks: 2.6, tremble: 1 },
      furious: { mouth: 'teeth', brows: [-1, -1], knit: [1.5, 1.5], lids: [0.86, 0.84], under: [0.6, 0.6], cheeks: [0.3, 0.3], head: [-3, 0, 0], shoulders: 2, near: 6, restless: 0, blinks: 0.3 },
      seeing: { mouth: 'small', jaw: 1, brows: [1, 1], knit: [-0.5, -0.5], lids: [1.4, 1.4], head: [6, 0, 0], near: -3, shoulders: 1.5, restless: 0, blinks: 0.1 },
    },
    wears: wearing('hanky'),
  },
} as const satisfies Readonly<Record<string, Look>>;
export type LookName = keyof typeof LOOKS;
