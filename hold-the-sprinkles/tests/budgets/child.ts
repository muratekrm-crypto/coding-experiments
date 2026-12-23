// Run a timed budget in plain Node (tests/budgets/time.ts) and read its JSON line.

import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./time.ts', import.meta.url));

/** How fast the child found this machine (tools/budgets.ts, machine): the fixed loop's time in ms, and the factor its budget is scaled by. */
export interface Speed {
  speed: { ms: number; factor: number };
}

export function timeInNode<T>(which: 'away' | 'awayWaiting' | 'tick' | 'flat' | 'runs' | 'saves' | 'savesWorst'): T & Speed {
  const out = execFileSync(process.execPath, [SCRIPT, which], { encoding: 'utf8', maxBuffer: 1 << 20, timeout: 900_000 });
  const lines = out.trim().split('\n');
  return JSON.parse(lines[lines.length - 1]) as T & Speed;
}
