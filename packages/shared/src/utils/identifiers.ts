import { LIMITS } from '../domain/constants';

export const TEAM_KEY_RE = new RegExp(
  `^[A-Z][A-Z0-9]{${LIMITS.teamKeyMin - 1},${LIMITS.teamKeyMax - 1}}$`,
);
const ISSUE_IDENTIFIER_RE = new RegExp(
  `^([A-Za-z][A-Za-z0-9]{${LIMITS.teamKeyMin - 1},${LIMITS.teamKeyMax - 1}})-(\\d{1,9})$`,
);
export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function isValidTeamKey(key: string): boolean {
  return TEAM_KEY_RE.test(key);
}

export function formatIssueIdentifier(teamKey: string, number: number): string {
  return `${teamKey}-${number}`;
}

export function parseIssueIdentifier(value: string): { teamKey: string; number: number } | null {
  const m = ISSUE_IDENTIFIER_RE.exec(value.trim());
  if (!m || m[1] === undefined || m[2] === undefined) return null;
  const number = Number(m[2]);
  if (!Number.isSafeInteger(number) || number < 1) return null;
  return { teamKey: m[1].toUpperCase(), number };
}

/** Find every issue identifier mentioned in free text (commit messages, branch names, PR titles). */
export function findIssueIdentifiers(text: string): string[] {
  const out = new Set<string>();
  const re = /\b([A-Za-z][A-Za-z0-9]{1,5})-(\d{1,9})\b/g;
  for (const m of text.matchAll(re)) {
    const parsed = parseIssueIdentifier(`${m[1]}-${m[2]}`);
    if (parsed) out.add(formatIssueIdentifier(parsed.teamKey, parsed.number));
  }
  return [...out];
}

/** Suggest a team key from a team name: "Platform Engineering" → "PE", "Design" → "DES". */
export function suggestTeamKey(name: string): string {
  const words = name
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9 ]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let key =
    words.length >= 2
      ? words
          .map((w) => w[0])
          .join('')
          .slice(0, LIMITS.teamKeyMax)
      : (words[0] ?? '').slice(0, 3);
  key = key.toUpperCase().replace(/^[0-9]+/, '');
  if (key.length < LIMITS.teamKeyMin) key = (key + 'TEAM').slice(0, Math.max(LIMITS.teamKeyMin, 3));
  return key;
}
