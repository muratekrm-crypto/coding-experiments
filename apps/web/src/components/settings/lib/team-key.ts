import { isValidTeamKey, LIMITS } from '@nexus/shared';

export type TeamKeyProblem = 'required' | 'format' | 'taken';

/** Keys are accepted in any case and stored upper-case (mirrors `teamKeySchema`). */
export function normalizeTeamKey(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Characters allowed while typing: letters and digits only, capped at the maximum length. */
export function sanitizeTeamKeyInput(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, LIMITS.teamKeyMax);
}

/**
 * Live validation of a team key against the format rule and the keys the user can see.
 * `currentKey` is the team's own key when editing (keeping it is not a conflict). The server
 * stays authoritative: keys of private teams the user cannot see still produce a 409 on save.
 */
export function validateTeamKey(
  raw: string,
  existingKeys: Iterable<string>,
  currentKey?: string,
): TeamKeyProblem | null {
  const key = normalizeTeamKey(raw);
  if (key.length === 0) return 'required';
  if (!isValidTeamKey(key)) return 'format';
  if (currentKey !== undefined && normalizeTeamKey(currentKey) === key) return null;
  for (const existing of existingKeys) {
    if (normalizeTeamKey(existing) === key) return 'taken';
  }
  return null;
}
