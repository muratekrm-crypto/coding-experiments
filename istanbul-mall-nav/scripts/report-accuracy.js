#!/usr/bin/env node
/**
 * Emit the per-mall data-accuracy table (markdown) from src/data/research/.
 * Paste into docs/DATA-ACCURACY.md after re-running the pipeline.
 */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'src', 'data', 'research');
const rows = [];
let tStores = 0;
let tVerified = 0;

for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const verified = m.stores.filter((s) => s.floorVerified).length;
  tStores += m.stores.length;
  tVerified += verified;
  rows.push({
    id: m.id,
    name: m.name,
    stores: m.stores.length,
    verified,
    pct: m.stores.length ? Math.round((verified / m.stores.length) * 100) : 0,
    floors: m.floors ? `${m.floors.length} (sourced)` : 'default',
    confidence: m.confidence,
    sources: m.sources.length,
  });
}

console.log('| Mall | Stores | Floor-verified | Floor list | Sources |');
console.log('| --- | ---: | ---: | --- | ---: |');
for (const r of rows) {
  console.log(`| ${r.name} | ${r.stores} | ${r.verified} (${r.pct}%) | ${r.floors} | ${r.sources} |`);
}
console.log(`| **Total** | **${tStores}** | **${tVerified} (${Math.round((tVerified / tStores) * 100)}%)** | | |`);
