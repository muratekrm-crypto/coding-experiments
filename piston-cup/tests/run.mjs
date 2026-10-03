// Minimal test runner: imports every tests/*.test.mjs and runs exported `tests` ({name: fn}).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const only = process.argv[2];
let pass = 0, fail = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs')).sort()) {
  if (only && !f.includes(only)) continue;
  const mod = await import(pathToFileURL(path.join(dir, f)));
  for (const [name, fn] of Object.entries(mod.tests || {})) {
    try { await fn(); console.log('  ok  ', f, '-', name); pass++; }
    catch (e) { console.log('  FAIL', f, '-', name, '\n      ', e.message); fail++; }
  }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
