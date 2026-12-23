/** Python with NumPy, which everything in art/ needs. Building and testing the game itself does not. */
import { spawnSync } from 'node:child_process';

/** The command, or null if there is none here. The variable UTW_PYTHON names one that is not in the PATH. */
export function findPython() {
  const works = (command) => spawnSync(command, ['-c', 'import numpy'], { stdio: 'ignore' }).status === 0;
  return [process.env.UTW_PYTHON, 'python3'].filter(Boolean).find(works) ?? null;
}
