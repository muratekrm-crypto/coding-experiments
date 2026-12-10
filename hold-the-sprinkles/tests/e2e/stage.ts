// Staging helpers shared by the browser specs: buying what a moment needs
// through the rules, worked out from the catalog table so that the specs follow
// every retune.

import { CATALOG as ROWS, CATALOG_INDEX, priceMc } from '../../src/content/catalog.ts';

/** Buy through the rules, failing the stage if a purchase is refused. Runs in the page. */
export const BUY = `
  const buy = (id, n = 1) => {
    for (let i = 0; i < n; i++) if (!h.command({ t: 'buy', item: id })) throw new Error('purchase refused: ' + id);
  };
`;

/**
 * Every purchase needed to own each target at its level, requirements first,
 * and what they cost in all (mc).
 */
export function plan(targets: readonly (readonly [string, number])[]): { ids: string[]; mc: number } {
  const have = new Map<string, number>();
  const ids: string[] = [];
  let mc = 0;
  const need = (id: string, level: number): void => {
    const i = CATALOG_INDEX.get(id);
    if (i === undefined) throw new Error('no catalog row ' + id);
    const item = ROWS[i];
    for (const [r, l] of item.requires ?? []) need(r, l);
    while ((have.get(id) ?? 0) < level) {
      const next = (have.get(id) ?? 0) + 1;
      mc += priceMc(item, next);
      have.set(id, next);
      ids.push(id);
    }
  };
  for (const [id, l] of targets) need(id, l);
  return { ids, mc };
}

/** Every zone's certificate: area tools and the crew only work where a zone is certified. */
export const ALL_CERTS = ['paper.cert', ROWS[CATALOG_INDEX.get('paper.cert')!].price.length] as const;

/** Buy everything the targets need, in order, with the money for it granted first. Runs in the page (h is the hooks). */
export function own(targets: readonly (readonly [string, number])[]): string {
  const p = plan(targets);
  return `${BUY}
  h.grant(${p.mc + 10_000_000});
  for (const id of ${JSON.stringify(p.ids)}) buy(id);`;
}
