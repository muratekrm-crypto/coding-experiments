/** What a state is made of: every field with the kinds of values it had. Two builds that mean the same have the same shape. */
import { brands, departments, finishes, floors, fronts, furniture, groups, lines, products, rooms } from '../../src/data/index';
import { remarkKeys } from '../../src/data/text/remarks.keys';
import { misses } from '../../src/sim/state/looks';
import { CATEGORIES } from '../../src/sim/state/money';
import { systems } from '../../src/sim/systems/index';

export type Shape = Map<string, Set<string>>;

const rows = [brands, departments, finishes, floors, fronts, furniture, groups, lines, products, rooms].map((table) => (key: string) => table.has(key));
const systemIds = new Set(systems.map(({ id }) => id));
const fates = new Set<string>(['got', ...misses]);

/**
 * Objects that are tables: what differs from one shop to the next are their keys, and only their rows have a shape. An
 * object is taken for a table if all its keys are of one of these kinds. A new kind of table gets a line here.
 */
const KEYS: ((key: string) => boolean)[] = [
  // Numbers, and the names of slots: 12, 12:3:0.
  (key) => /^\d+(:\d+)*$/.test(key),
  (key) => key in CATEGORIES,
  (key) => systemIds.has(key.split('.')[0] ?? ''),
  // What became of the things on shopping lists, and what was said lately: too_low, dear fennimore_breakfast_tea.
  (key) => fates.has(key),
  (key) => (key.split(' ')[0] ?? '') in remarkKeys,
  ...rows,
];
/** Fields that say which of several kinds of thing it is. Each kind has a shape of its own. */
const KINDS = ['kind', 'where', 'to'] as const;

export function shapeOf(state: unknown): Shape {
  const shape: Shape = new Map();
  const visit = (value: unknown, at: string): void => {
    const kinds = shape.get(at) ?? new Set<string>();
    shape.set(at, kinds);
    if (typeof value !== 'object' || value === null) return void kinds.add(value === null ? 'null' : typeof value);
    if (Array.isArray(value)) {
      kinds.add('list');
      for (const item of value) visit(item, `${at}[]`);
      return;
    }
    const keys = Object.keys(value);
    if (keys.length === 0) return;
    const isTable = at !== '' && KEYS.some((isKey) => keys.every(isKey));
    kinds.add(isTable ? 'table' : 'object');
    const kind = KINDS.map((name) => (value as Record<string, unknown>)[name]).find((name) => typeof name === 'string');
    // Pieces of furniture have a kind, too, and are all alike.
    const inside = typeof kind === 'string' && !furniture.has(kind) ? `${at}<${kind}>` : at;
    if (inside !== at) shape.set(inside, new Set(['object']));
    for (const [key, item] of Object.entries(value)) visit(item, isTable ? `${at}.*` : at === '' ? key : `${inside}.${key}`);
  };
  visit(state, '');
  return shape;
}

/** One sentence for each field that `now` has and `old` cannot know, or that is something else by now. */
export function newInShape(old: Shape, now: Shape): string[] {
  const news: string[] = [];
  const kindsOf = (kinds: Set<string> | undefined) => [...(kinds ?? [])].filter((kind) => kind !== 'null');
  for (const [at, kinds] of now) {
    const before = old.get(at);
    const parent = at.replace(/(\.[^.<>[\]]+|\[\]|<[^<>]+>)$/, '');
    if (!before) {
      // Something that had not happened yet in the old shop says nothing about it.
      const isTopLevel = parent === at;
      if (isTopLevel || (at.startsWith(`${parent}.`) && !at.endsWith('.*') && old.get(parent)?.has('object'))) news.push(`${at} is new`);
      continue;
    }
    const [is, was] = [kindsOf(kinds), kindsOf(before)];
    const isEmpty = (list: string[]) => list.length === 0;
    if (!isEmpty(is) && !isEmpty(was) && !is.some((kind) => was.includes(kind))) news.push(`${at} was a ${was.join(' or ')} and is a ${is.join(' or ')} now`);
  }
  return news;
}
