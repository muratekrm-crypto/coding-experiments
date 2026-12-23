import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const NOT_HERE = [
  /\bMath\.random\b/, /\bDate\b/, /\bperformance\b/, /\bset(Timeout|Interval)\b/, /\brequestAnimationFrame\b/, /\b(document|window|localStorage)\./, /\bfetch\(/,
  /from '(pixi|node:)/, /from '(\.\.\/)+(render|audio|ui|game|squeeze|proto)\//,
];

test('the core knows no clock, no dice of its own, no browser and no picture', () => {
  const files = globSync('src/core/**/*.ts').filter((f) => !f.endsWith('.test.ts'));
  assert.ok(files.length > 25, 'run from the folder of the project');
  for (const file of files) {
    const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    for (const bad of NOT_HERE) assert.doesNotMatch(code, bad, file);
  }
});
