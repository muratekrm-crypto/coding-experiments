/** Plain tables for a terminal. */
export function table(head: readonly string[], rows: readonly (readonly string[])[]): string {
  const wide = head.map((title, i) => Math.max(title.length, ...rows.map((row) => row[i]!.length)));
  // Words stand left, numbers stand right.
  const line = (cells: readonly string[]) =>
    cells.map((cell, i) => (i === 0 ? cell.padEnd(wide[i]!) : cell.padStart(wide[i]!))).join('  ').trimEnd();
  return [line(head), wide.map((n) => '-'.repeat(n)).join('  '), ...rows.map(line)].join('\n');
}
