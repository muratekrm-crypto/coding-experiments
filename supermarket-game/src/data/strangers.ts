/**
 * Who among the people of the pack is nobody in particular, by the kind of passers-by they can stand for: the names of
 * their recipes in specs/people. A new one gets its name here; tests/people/looks-pack.test.mjs compares it with
 * the pack. Nobody comes a second time before four others of their kind have been here, so there are at least five of each.
 */
import type { KindId } from './kinds';

export const strangers: Record<KindId, readonly string[]> = {
  commuter: ['commuter_bag', 'commuter_cape', 'commuter_case', 'commuter_clocks', 'commuter_crane', 'commuter_swing'],
  pensioner: ['pensioner_bag', 'pensioner_cook', 'pensioner_nets', 'pensioner_pilot', 'pensioner_stick', 'pensioner_swimmer'],
  parent: ['parent_duffle', 'parent_jumper', 'parent_launderette', 'parent_scarf', 'parent_wrap'],
  schoolchild: ['child_plaits', 'child_puddles', 'child_satchel', 'child_sister', 'child_swimbag'],
};
