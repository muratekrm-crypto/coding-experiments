/*
 * Chat messages are plain text in which user mentions are encoded as `<@uuid>` tokens
 * (the composer inserts them; clients render them as @Name). Encoding ids rather than
 * names keeps mentions stable across renames and unambiguous between same-named users.
 */

const MENTION_RE = /<@([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})>/gi;

/** User ids mentioned in a message body: lowercased, de-duplicated, in order, capped. */
export function extractMessageMentions(body: string, max = 50): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const match of body.matchAll(MENTION_RE)) {
    const id = (match[1] as string).toLowerCase();
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

/** Plain-text rendering (emails, search, notifications): `<@uuid>` → `@Name`. */
export function renderMessageText(
  body: string,
  names: ReadonlyMap<string, string>,
  unknownName = 'unknown',
): string {
  return body.replace(
    MENTION_RE,
    (_token, id: string) => `@${names.get(id.toLowerCase()) ?? unknownName}`,
  );
}

export function mentionToken(userId: string): string {
  return `<@${userId}>`;
}
