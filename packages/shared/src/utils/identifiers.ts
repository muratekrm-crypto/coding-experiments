/** Human-readable issue identifiers such as `ENG-142`. */

const IDENTIFIER_PATTERN = /^([A-Za-z][A-Za-z0-9]{1,6})-([1-9][0-9]{0,8})$/;

export function formatIssueIdentifier(teamKey: string, number: number): string {
  return `${teamKey}-${number}`;
}

export function parseIssueIdentifier(value: string): { teamKey: string; number: number } | null {
  const m = IDENTIFIER_PATTERN.exec(value.trim());
  if (!m) return null;
  return { teamKey: (m[1] as string).toUpperCase(), number: Number(m[2]) };
}

/** Finds identifiers mentioned in free text, e.g. branch names or commit messages. */
export function extractIssueIdentifiers(text: string): string[] {
  const found = new Set<string>();
  const re = /(?:^|[^A-Za-z0-9])([A-Za-z][A-Za-z0-9]{1,6}-[1-9][0-9]{0,8})(?![A-Za-z0-9])/g;
  for (const m of text.matchAll(re)) {
    const parsed = parseIssueIdentifier(m[1] as string);
    if (parsed) found.add(formatIssueIdentifier(parsed.teamKey, parsed.number));
  }
  return [...found];
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}
