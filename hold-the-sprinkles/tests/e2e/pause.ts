// Shared by the pause tests: whether the world is moving, read from the page.

import type { Page } from '@playwright/test';
import { expect } from './fixtures.ts';

export interface PauseState {
  tick: number;
  running: boolean;
  onBreak: boolean;
  overlay: string;
  context: string;
  locked: boolean;
  screen: string | null;
}

const read = (page: Page): Promise<PauseState> => page.evaluate(() => window.__hts!.state() as unknown as PauseState);

/** The world moves: the ticks go on in real time. */
export async function moving(page: Page): Promise<void> {
  const t0 = (await read(page)).tick;
  await expect.poll(async () => (await read(page)).tick, { timeout: 10_000 }).toBeGreaterThan(t0 + 10);
}

/** The world stands still: not a tick in half a second of real time. */
export async function still(page: Page): Promise<void> {
  const a = await read(page);
  expect(a.running, 'the world is stopped').toBe(false);
  await page.waitForTimeout(500);
  expect((await read(page)).tick).toBe(a.tick);
}
