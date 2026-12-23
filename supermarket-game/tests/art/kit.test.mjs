/** The tests of the art kit are written in Python, like the kit. They need Blender as a Python module (art/requirements.txt). */
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { ROOT } from '../../tools/lib/paths.mjs';
import { findPython } from '../../tools/lib/python.mjs';
import { describeOnce } from '../lib/once.mjs';

const python = findPython();
const hasBlender = python !== null && spawnSync(python, ['-c', 'import importlib.util as u, sys; sys.exit(not u.find_spec("bpy"))']).status === 0;

describeOnce('the art kit', ['art/kit', 'art/requirements.txt', 'src/data/specs', 'tests/art'], () => {
  it.skipIf(!hasBlender)('builds sound pieces, finds planted mistakes, and rebuilds only what changed', { timeout: 300_000 }, () => {
    const { status, stdout, stderr } = spawnSync(python, [join(ROOT, 'tests/art/test_kit.py')], {
      encoding: 'utf8',
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    });
    expect(status, stdout + stderr).toBe(0);
  });
});
