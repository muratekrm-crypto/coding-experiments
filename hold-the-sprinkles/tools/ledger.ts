// Requirements ledger helper for docs/requirements.json.
//
//   node tools/ledger.ts                       summary by status and by prefix
//   node tools/ledger.ts list [status] [PREFIX]  list entries
//   node tools/ledger.ts set <ID> <status> "<evidence or reason>"
//   node tools/ledger.ts gate                  exit 1 unless every entry is done (with evidence) or cut (with a reason), and no fixed point is cut
//
// The file keeps one requirement per line so that diffs stay readable.

import { readFileSync, writeFileSync } from 'node:fs';

interface Req {
  id: string;
  section: string;
  tier: string;
  kind: string;
  text: string;
  status: 'todo' | 'doing' | 'done' | 'cut';
  evidence: string;
}
interface Ledger {
  version: number;
  source: string;
  statuses: string[];
  requirements: Req[];
}

const PATH = new URL('../docs/requirements.json', import.meta.url);

function load(): Ledger {
  return JSON.parse(readFileSync(PATH, 'utf8')) as Ledger;
}

function save(l: Ledger): void {
  const head = `{\n  "version": ${l.version},\n  "source": ${JSON.stringify(l.source)},\n  "statuses": ${JSON.stringify(l.statuses)},\n  "requirements": [\n`;
  const body = l.requirements
    .map((r) => '    ' + JSON.stringify({ id: r.id, section: r.section, tier: r.tier, kind: r.kind, text: r.text, status: r.status, evidence: r.evidence }))
    .join(',\n');
  writeFileSync(PATH, head + body + '\n  ]\n}\n');
}

const [cmd, a, b, ...rest] = process.argv.slice(2);
const ledger = load();

if (!cmd || cmd === 'summary') {
  const byStatus: Record<string, number> = {};
  const byPrefix: Record<string, Record<string, number>> = {};
  for (const r of ledger.requirements) {
    byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    const p = r.id.split('-')[0];
    byPrefix[p] ??= {};
    byPrefix[p][r.status] = (byPrefix[p][r.status] ?? 0) + 1;
  }
  console.log(`${ledger.requirements.length} requirements:`, JSON.stringify(byStatus));
  for (const [p, c] of Object.entries(byPrefix)) console.log(`  ${p.padEnd(6)} ${JSON.stringify(c)}`);
} else if (cmd === 'list') {
  for (const r of ledger.requirements) {
    if (a && a !== 'all' && r.status !== a) continue;
    if (b && !r.id.startsWith(b)) continue;
    console.log(`${r.id.padEnd(9)} ${r.status.padEnd(5)} [${r.tier}] ${r.text}${r.evidence ? '\n          -> ' + r.evidence : ''}`);
  }
} else if (cmd === 'set') {
  const ids = a.split(',');
  const evidence = rest.join(' ');
  if (!['todo', 'doing', 'done', 'cut'].includes(b)) throw new Error('status must be todo, doing, done or cut');
  if ((b === 'done' || b === 'cut') && !evidence) throw new Error(`"${b}" needs evidence or a reason`);
  for (const id of ids) {
    const r = ledger.requirements.find((q) => q.id === id);
    if (!r) throw new Error('no requirement ' + id);
    if (b === 'cut' && r.tier === 'fixed') throw new Error(`${id} is part of a fixed point and cannot be cut`);
    r.status = b as Req['status'];
    r.evidence = evidence;
  }
  save(ledger);
  console.log(`set ${ids.length} requirement(s) to ${b}`);
} else if (cmd === 'gate') {
  const open = ledger.requirements.filter((r) => r.status === 'todo' || r.status === 'doing');
  const noEvidence = ledger.requirements.filter((r) => (r.status === 'done' || r.status === 'cut') && !r.evidence.trim());
  const fixedCut = ledger.requirements.filter((r) => r.status === 'cut' && r.tier === 'fixed');
  for (const r of open) console.log(`OPEN        ${r.id} ${r.text}`);
  for (const r of noEvidence) console.log(`NO EVIDENCE ${r.id} ${r.text}`);
  for (const r of fixedCut) console.log(`FIXED CUT   ${r.id} ${r.text}`);
  const bad = open.length + noEvidence.length + fixedCut.length;
  console.log(bad === 0 ? `ledger gate: PASS (${ledger.requirements.length} requirements)` : `ledger gate: FAIL (${open.length} open, ${noEvidence.length} without evidence, ${fixedCut.length} fixed points cut)`);
  process.exit(bad === 0 ? 0 : 1);
} else {
  console.log('usage: node tools/ledger.ts [summary | list [status] [PREFIX] | set <ID[,ID]> <status> "<evidence>" | gate]');
  process.exit(2);
}
