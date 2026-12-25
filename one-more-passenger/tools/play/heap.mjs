// What grows while somebody plays: the heap every minute of game, after the rubbish has been taken out, and which kinds of things there are more of at the end than after the warm-up.
// REACH=300 people first, WARM=3 and MINUTES=10 of game, DRAW=0 leaves the pictures out, TOP=25 kinds. Names need a build with `--names` (GAME=...).
import { bring } from './bots.mjs';

/** Per constructor: how many, and how many bytes they hold themselves. */
async function census(cdp) {
  const parts = [];
  const add = ({ chunk }) => parts.push(chunk);
  cdp.on('HeapProfiler.addHeapSnapshotChunk', add);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', add);
  const { snapshot: { meta }, nodes, edges, strings } = JSON.parse(parts.join(''));
  const F = meta.node_fields, E = meta.edge_fields, n = F.length, e = E.length;
  const [type, name, size, count] = ['type', 'name', 'self_size', 'edge_count'].map((k) => F.indexOf(k));
  const types = meta.node_types[type], links = meta.edge_types[0];
  const all = new Map();
  // Arrays and closures say little by themselves: named after who holds them.
  const held = new Map();
  let at = 0;
  for (let i = 0; i < nodes.length; i += n) for (let k = 0; k < nodes[i + count]; k++, at += e) {
    const to = edges[at + 2];
    if (held.has(to) || links[edges[at]] === 'weak') continue;
    const label = links[edges[at]] === 'element' || links[edges[at]] === 'hidden' ? '[]' : strings[edges[at + 1]];
    held.set(to, [i, label]);
  }
  const who = (i) => `${strings[nodes[i + name]].slice(0, 40)}`;
  for (let i = 0; i < nodes.length; i += n) {
    const t = types[nodes[i + type]];
    let key = `${t} ${t.includes('string') ? '' : who(i)}`;
    const h = held.get(i);
    if (h && !(t === 'object' && who(i) !== 'Object')) key += ` < ${who(h[0])}.${h[1]}`;
    const c = all.get(key) ?? [0, 0];
    c[0]++;
    c[1] += nodes[i + size];
    all.set(key, c);
  }
  return all;
}

export default async (page, h) => {
  const { REACH = '300', WARM = '3', MINUTES = '10', DRAW = '1', TOP = '25' } = process.env;
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576;
  };
  await h.do('reach', Number(REACH), 5);
  await bring(h, 'average', 3);
  const minutes = async (n, from) => {
    for (let m = 1; m <= n; m++) {
      for (let s = 0; s < 60; s++) await h.eval((draw) => { for (let i = 0; i < 60; i++) window.__omp.step(1000 / 60, 1000 / 60, draw && i % 6 === 0); }, DRAW !== '0');
      const s = await h.state();
      console.log(`${from + m} min  ${(await heap()).toFixed(2)} MB  best ${s.game.best}, ${s.game.trips} trips, ${s.game.bursts} bursts`);
    }
  };
  await minutes(Number(WARM), 0);
  const before = await census(cdp);
  await minutes(Number(MINUTES), Number(WARM));
  const after = await census(cdp);
  const more = [...after].map(([k, [n, b]]) => [k, n - (before.get(k)?.[0] ?? 0), b - (before.get(k)?.[1] ?? 0)]).filter(([, , b]) => b > 0).sort((a, b) => b[2] - a[2]);
  console.log(`more than after ${WARM} min, kB and how many:`);
  for (const [k, n, b] of more.slice(0, Number(TOP))) console.log(`  ${(b / 1024).toFixed(1).padStart(8)}  ${String(n).padStart(6)}  ${k}`);
};
