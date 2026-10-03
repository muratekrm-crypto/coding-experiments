import type { teamsContract } from '@nexus/shared/contracts';

type CustomFieldOption = teamsContract.CustomFieldOption;

export interface OptionInput {
  id?: string;
  name: string;
  color?: string;
}

export type MergeResult =
  | { ok: true; options: CustomFieldOption[]; removedIds: string[] }
  | { ok: false; unknownIds: string[] };

/**
 * Replace a select field's option list. Inputs carrying an `id` keep that option's identity
 * (issue values reference option ids, so renames and recolors never invalidate them); inputs
 * without one become new options. Ids that do not belong to the field are rejected rather than
 * silently minted, and options left out are reported so their stored values can be cleared.
 */
export function mergeOptions(
  current: readonly CustomFieldOption[],
  incoming: readonly OptionInput[],
  newId: () => string,
): MergeResult {
  const known = new Set(current.map((o) => o.id));
  const unknownIds = incoming.flatMap((o) =>
    o.id !== undefined && !known.has(o.id) ? [o.id] : [],
  );
  if (unknownIds.length > 0) return { ok: false, unknownIds };
  const options = incoming.map((o) => ({
    id: o.id ?? newId(),
    name: o.name,
    ...(o.color !== undefined ? { color: o.color.toLowerCase() } : {}),
  }));
  const kept = new Set(options.map((o) => o.id));
  return { ok: true, options, removedIds: current.filter((o) => !kept.has(o.id)).map((o) => o.id) };
}
