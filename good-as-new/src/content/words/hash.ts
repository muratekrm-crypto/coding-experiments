/** A number for a text, the same today and tomorrow. */
export function hash(text: string): number {
  let sum = 2166136261;
  for (const letter of text) sum = Math.imul(sum ^ letter.codePointAt(0)!, 16777619) >>> 0;
  // The last letters have hardly been stirred yet, and a small remainder would always be the same.
  sum = Math.imul(sum ^ (sum >>> 15), 2246822507) >>> 0;
  return (sum ^ (sum >>> 13)) >>> 0;
}
