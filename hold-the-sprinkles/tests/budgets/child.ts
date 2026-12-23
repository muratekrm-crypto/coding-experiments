// Run a timed budget in plain Node (tests/budgets/time.ts) and read its JSON line.

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./time.ts', import.meta.url));

export function timeInNode<T>(which: 'away' | 'awayWaiting' | 'tick' | 'flat'): T {
  const out = execFileSync(process.execPath, [SCRIPT, which], { encoding: 'utf8', maxBuffer: 1 << 20, timeout: 600_000 });
  const lines = out.trim().split('\n');
  return JSON.parse(lines[lines.length - 1]) as T;
}
