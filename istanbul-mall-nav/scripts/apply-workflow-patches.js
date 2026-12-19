#!/usr/bin/env node
/**
 * Apply a mall-floor-truth workflow result to the committed research data.
 *
 *   node scripts/apply-workflow-patches.js <result.json>
 *
 * Expects { verify: [...], multi: [...] } as returned by the workflow:
 * writes merge-format patches, runs merge + ingest, and emits the
 * anchor-hint updates for malls.config.ts as JSON on stdout.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const resultPath = process.argv[2];
if (!resultPath || !fs.existsSync(resultPath)) {
  console.error('usage: node scripts/apply-workflow-patches.js <result.json>');
  process.exit(1);
}
const { verify = [], multi = [] } = JSON.parse(fs.readFileSync(resultPath, 'utf8'));

const byId = new Map();
const entry = (id) => {
  if (!byId.has(id)) byId.set(id, { id, floors: null, verifiedFloors: [], newStores: [], multiFloor: [], sources: [] });
  return byId.get(id);
};

for (const m of verify) {
  const e = entry(m.id);
  if (Array.isArray(m.floors) && m.floors.length >= 2) e.floors = m.floors;
  e.verifiedFloors.push(...(m.verifiedFloors ?? []).map(({ name, floor }) => ({ name, floor })));
  e.newStores.push(
    ...(m.newStores ?? []).map((s) => ({
      name: s.name,
      floor: s.floor,
      category: s.category,
      anchor: s.anchor === true || undefined,
      verifiedFloor: Number.isInteger(s.floor) && Boolean(s.quote),
    })),
  );
  e.sources.push(...(m.sources ?? []));
}

const hints = {};
for (const m of multi) {
  const e = entry(m.id);
  e.multiFloor.push(...(m.multiFloor ?? []).map(({ name, floors }) => ({ name, floors })));
  e.sources.push(...(m.sources ?? []));
  for (const p of m.anchorPositions ?? []) {
    (hints[m.id] ??= {})[p.name] = p.position;
  }
}

// Stage merge-format patches and run the existing pipeline.
const stage = path.join(__dirname, '..', '.workflow-patches');
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
for (const [id, e] of byId) {
  fs.writeFileSync(path.join(stage, `${id}.json`), JSON.stringify(e, null, 2));
}

const rawDir = path.join(__dirname, '..', 'src', 'data', 'research');
execSync(`node ${path.join(__dirname, 'merge-floor-verification.js')} ${rawDir} ${stage}`, { stdio: 'inherit' });
execSync(`node ${path.join(__dirname, 'ingest-research.js')} ${rawDir}`, { stdio: 'inherit' });
fs.rmSync(stage, { recursive: true, force: true });

console.log('\nANCHOR_HINTS_JSON=' + JSON.stringify(hints));
