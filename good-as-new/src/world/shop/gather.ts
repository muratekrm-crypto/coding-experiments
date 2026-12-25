/**
 * Draws the still nodes of a pack as one mesh for each group of them, and leaves in the model what
 * moves, gives light, is glass or can be taken away.
 */
import { Bunch } from '../render/bunch.ts';
import type { Model, Mould, PackPart } from '../render/model.ts';
import type { Stage } from '../render/stage.ts';

export interface Gathered {
  readonly model: Model;
  readonly groups: ReadonlyMap<string, Bunch>;
}

/** What stays by itself, with everything that hangs on it. */
const OWN = /^(door|lamp|glow|bone|take|node):|-bulb$/;

/** `groupOf` may say null, for whatever isn't to be seen at all. `rest` comes between two groups: somebody may be playing meanwhile. */
export async function gather(mould: Mould, { book, materials }: Stage, groupOf: (part: PackPart) => string | null, rest?: () => Promise<void>): Promise<Gathered> {
  const model = mould.make();
  const lists = new Map<string, PackPart[]>();
  const own = (name: string, node: PackPart['node']): boolean => OWN.test(name) || 'slide' in node.props;
  for (const part of mould.still((name, above) => ![name, ...above].some((one) => OWN.test(one)))) {
    if (own(part.name, part.node)) continue;
    const mesh = model.meshOf(part.name)!;
    mesh.visible = false;
    mesh.removeFromParent();
    const group = groupOf(part);
    if (group !== null) lists.set(group, [...(lists.get(group) ?? []), part]);
  }
  const groups = new Map<string, Bunch>();
  for (const [name, parts] of lists) {
    await rest?.();
    const bunch = new Bunch(parts.map(({ node, matrix, slots }) => ({ levels: mould.levels(node), matrix, ...(slots && { slots }) })), book, materials.set({ still: true }));
    bunch.name = `${mould.pack.name} ${name}`;
    groups.set(name, bunch);
  }
  return { model, groups };
}
