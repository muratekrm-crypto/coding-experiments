// Shared runner for `npm run check` and `npm run verify`: runs named steps one
// after another, keeps going after a failure so the summary is complete, and
// exits non-zero if anything failed.

import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

export interface Step {
  layer: string;
  name: string;
  cmd: string;
  env?: Record<string, string>;
}

export function runPipeline(title: string, steps: Step[], reportPath?: string): never {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  const selected = only.length ? steps.filter((s) => only.some((o) => s.layer.toLowerCase().includes(o.toLowerCase()) || s.name.toLowerCase().includes(o.toLowerCase()))) : steps;
  const results: { step: Step; ok: boolean; sec: number }[] = [];
  // performance.now(), not the wall clock: a clock set back or forward meanwhile would misprint the times
  const t00 = performance.now();
  for (const step of selected) {
    console.log(`\n=== [${step.layer}] ${step.name}\n$ ${step.cmd}`);
    const t0 = performance.now();
    const r = spawnSync(step.cmd, { shell: true, stdio: 'inherit', env: { ...process.env, ...step.env } });
    const ok = r.status === 0;
    results.push({ step, ok, sec: (performance.now() - t0) / 1000 });
    console.log(ok ? `--- ok (${((performance.now() - t0) / 1000).toFixed(1)} s)` : `--- FAILED with exit code ${r.status} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  }
  const lines: string[] = [];
  lines.push(`${title}: ${results.every((r) => r.ok) ? 'PASS' : 'FAIL'}  (${results.filter((r) => r.ok).length}/${results.length} steps, ${((performance.now() - t00) / 1000).toFixed(0)} s)`);
  for (const r of results) lines.push(`  ${r.ok ? 'ok  ' : 'FAIL'}  ${r.step.layer.padEnd(22)} ${r.step.name.padEnd(44)} ${r.sec.toFixed(1).padStart(7)} s`);
  const summary = lines.join('\n');
  console.log('\n' + summary);
  if (reportPath) {
    mkdirSync(reportPath.replace(/\/[^/]*$/, ''), { recursive: true });
    writeFileSync(reportPath, summary + '\n');
  }
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
