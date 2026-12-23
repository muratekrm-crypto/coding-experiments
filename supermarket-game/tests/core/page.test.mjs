/** The built page in a real browser, through the tool everybody uses for pictures. The plan view needs no render slot. */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { ROOT } from '../../tools/lib/paths.mjs';

const folder = mkdtempSync(join(tmpdir(), 'page-'));
afterAll(() => rmSync(folder, { recursive: true }));

function hasBrowser() {
  try {
    return Boolean(createRequire(import.meta.url).resolve('playwright'));
  } catch {
    return false;
  }
}

function shoot(...args) {
  const tool = spawn(process.execPath, [join(ROOT, 'tools/shot.mjs'), '--plan', '--size', '640x400', ...args]);
  let complaints = '';
  tool.stderr.on('data', (data) => (complaints += data));
  return new Promise((resolve) => tool.on('close', (code) => resolve({ code, complaints })));
}

describe.skipIf(!hasBrowser())('the page', () => {
  it('starts, plays and draws without a word', { timeout: 30_000 }, async () => {
    const out = join(folder, 'slice.png');
    const play = `
      __sc.do({ type: 'shop.open' });
      await __sc.advance(41);
      const types = __sc.events().map(({ type }) => type);
      if (types.filter((type) => type === 'phase.changed' || type === 'hour.struck').length !== 2) throw new Error('It should have opened, and an hour should have struck');`;
    expect(await shoot('--preset', 'slice', '--run', play, '--out', out)).toEqual({ code: 0, complaints: '' });
    const picture = readFileSync(out);
    expect([picture.toString('latin1', 1, 4), picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual(['PNG', 640, 400]);
    // A sheet of plain paper would be much smaller.
    expect(picture.length).toBeGreaterThan(30_000);
  });

  it('does not get away with a warning', { timeout: 30_000 }, async () => {
    const { code, complaints } = await shoot('--run', 'console.warn("dusty")', '--out', join(folder, 'dusty.png'));
    expect([code, complaints]).toEqual([1, 'Console warning: dusty\n']);
  });
});
