/** The directions light travels in: a fixed set, the same in all eight corners, so that nothing is left to chance. */

export interface Way {
  /** All positive; the solver mirrors them into the other seven corners. */
  x: number;
  y: number;
  z: number;
  /** Solid angle, so that all of them together, in all corners, make 4 π. */
  weight: number;
}

/** `count` directions for one eighth of the sphere, evenly spread. A white wall in even light sends back exactly that light. */
export function waysInCorner(count: number): Way[] {
  const ways: Way[] = [];
  for (let i = 0; i < count; i++) {
    const y = (i + 0.5) / count;
    const around = ((0.5 + (i + 1) * 0.6180339887) % 1) * (Math.PI / 2);
    const flat = Math.sqrt(1 - y * y);
    ways.push({ x: flat * Math.cos(around), y, z: flat * Math.sin(around), weight: Math.PI / 2 / count });
  }
  // Weights are bent a little until the sum and the flow along all three axes are right.
  const rows = [
    ways.map(({ weight }) => weight), ways.map(({ x, weight }) => x * weight), ways.map(({ y, weight }) => y * weight), ways.map(({ z, weight }) => z * weight),
  ];
  const wanted = [Math.PI / 2, Math.PI / 4, Math.PI / 4, Math.PI / 4];
  const values = [() => 1, ({ x }: Way) => x, ({ y }: Way) => y, ({ z }: Way) => z];
  const matrix = rows.map((row, i) => [...values.map((value) => row.reduce((sum, part, n) => sum + part * value(ways[n] as Way), 0)), wanted[i] as number]);
  const bend = solve(matrix);
  for (const way of ways) way.weight *= values.reduce((sum, value, i) => sum + (bend[i] as number) * value(way), 0);
  return ways;
}

/** Gauss, for a handful of equations with their right side as last column. */
export function solve(rows: number[][]): number[] {
  const n = rows.length;
  for (let i = 0; i < n; i++) {
    const best = rows.slice(i).reduce((most, row, k) => (Math.abs(row[i] as number) > Math.abs((rows[most] as number[])[i] as number) ? i + k : most), i);
    [rows[i], rows[best]] = [rows[best] as number[], rows[i] as number[]];
    const row = rows[i] as number[];
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const share = ((rows[k] as number[])[i] as number) / (row[i] as number);
      for (let m = i; m <= n; m++) (rows[k] as number[])[m] = ((rows[k] as number[])[m] as number) - share * (row[m] as number);
    }
  }
  return rows.map((row, i) => (row[n] as number) / (row[i] as number));
}
