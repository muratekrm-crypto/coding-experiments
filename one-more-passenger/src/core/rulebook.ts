import type { Act } from './acts/act.ts';
import { ACTS } from './acts/index.ts';
import { REGULAR, type KindDef, type Milestone, type MoodDef, type PartDef } from './content.ts';
import { RULES, type Effect, type InForce, type Rule } from './effects.ts';
import { MOOD_RULES } from './stops.ts';

/** All data and rules, looked up by id. Fixed while a game runs; tests and bots may make their own from other acts. */
export interface Rulebook {
  readonly acts: readonly Act[];
  readonly kinds: ReadonlyMap<string, KindDef>;
  readonly parts: ReadonlyMap<string, PartDef>;
  /** What may be going on at a stop, of all acts. */
  readonly moods: ReadonlyMap<string, MoodDef>;
  /** Which act a part belongs to. */
  readonly actOf: ReadonlyMap<string, string>;
  /** By part, kind or mood: its effects tied to their rules. */
  readonly effects: ReadonlyMap<string, readonly InForce[]>;
  readonly milestones: readonly Milestone[];
  /** Ties one more effect to its rule, for acts that put rules in force by themselves. */
  tie(from: string, effect: Effect, i?: number): InForce;
}

/** Throws on data that could break a game later: better at the first start than after two hours. */
export function makeRulebook(acts: readonly Act[] = ACTS): Rulebook {
  const kinds = new Map<string, KindDef>();
  const parts = new Map<string, PartDef>();
  const moods = new Map<string, MoodDef>();
  const actOf = new Map<string, string>();
  const effects = new Map<string, readonly InForce[]>();
  const milestones: Milestone[] = [];
  const need = (ok: boolean, message: string): void => {
    if (!ok) throw new Error(`Rulebook: ${message}`);
  };

  const rules = new Map<string, Rule<Effect>>([...Object.entries(RULES), ...Object.entries(MOOD_RULES)] as [string, Rule<Effect>][]);
  for (const act of acts) for (const [type, rule] of Object.entries(act.rules ?? {})) rules.set(type, rule as Rule<Effect>);
  const tie = (from: string, effect: Effect, i = 0): InForce => {
    const rule = rules.get(effect.type);
    if (!rule) throw new Error(`Rulebook: '${from}' has an effect of unknown type '${effect.type}'`);
    return { from, key: `${from}.${effect.type}${i || ''}`, n: 1, effect, rule };
  };
  const tieAll = (from: string, list: readonly Effect[] = []): void => {
    need(!effects.has(from), `the id '${from}' is used twice`);
    effects.set(from, list.map((effect, i) => tie(from, effect, i)));
  };

  for (const act of acts) {
    for (const kind of act.content.kinds) {
      tieAll(kind.id, kind.effects);
      kinds.set(kind.id, kind);
    }
    for (const part of act.content.parts) {
      tieAll(part.id, part.effects);
      for (const { effect, rule } of effects.get(part.id)!) need(!rule.happen || 'on' in effect, `'${part.id}' must say what sets off its '${effect.type}'`);
      for (const id of part.needs ?? []) need(parts.has(id), `part '${part.id}' needs '${id}', which does not come before it`);
      need(part.price.length > 0 && part.price.every((p, i) => p > (part.price[i - 1] ?? 0)), `prices of '${part.id}' must rise`);
      need(part.more === undefined || part.more > 1, `'${part.id}' must get dearer`);
      parts.set(part.id, part);
      actOf.set(part.id, act.id);
    }
    for (const mood of act.content.moods ?? []) {
      tieAll(mood.id, mood.effects);
      moods.set(mood.id, mood);
    }
    for (const m of act.content.milestones) {
      need(m.at > (milestones[milestones.length - 1]?.at ?? 0), `milestone '${m.id}' must be higher than the one before`);
      milestones.push(m);
    }
    need(act.content.milestones.length > 0, `act '${act.id}' has no goal`);
  }
  for (const [id, list] of effects) for (const { effect } of list) need(!('with' in effect) || kinds.has(effect.with!), `'${id}' waits for somebody who does not exist`);
  need(acts.length > 0 && acts[0]!.content.openings.length > 0, 'the first act needs a door');
  need(kinds.has(REGULAR), `there must be a kind '${REGULAR}'`);
  for (const { id, effects: list } of moods.values()) for (const e of list) need(!('kind' in e) || kinds.has(e.kind), `'${id}' brings somebody who does not exist`);
  return { acts, kinds, parts, moods, actOf, effects, milestones, tie };
}
