/**
 * Who stands before whom. They fidget, and two who are equally far down would change places at every breath, for which the
 * whole street has to be put in order anew. Whoever stood in front stays there until somebody else is clearly further on.
 *
 * Puts `list`, from `from` on, in the order of `by`. `row` is the order of a moment ago: give the same array every time.
 */
export function settle<T>(list: T[], from: number, row: T[], by: (t: T) => number, slack: number): void {
  const now = new Set<T>();
  for (let i = from; i < list.length; i++) now.add(list[i]!);
  let n = 0;
  for (const t of row) if (now.delete(t)) row[n++] = t;
  row.length = n;
  // Whoever is new stands where they belong, without any slack.
  for (const t of now) {
    const at = by(t);
    let j = row.length;
    while (j > 0 && by(row[j - 1]!) > at) j--;
    row.splice(j, 0, t);
  }
  for (let i = 1; i < row.length; i++) {
    const t = row[i]!;
    const at = by(t) + slack;
    let j = i - 1;
    for (; j >= 0 && by(row[j]!) > at; j--) row[j + 1] = row[j]!;
    row[j + 1] = t;
  }
  for (let i = 0; i < row.length; i++) list[from + i] = row[i]!;
}
