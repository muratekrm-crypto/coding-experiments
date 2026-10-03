import { ensureTemplate } from './db';

/** Vitest global setup: build (or reuse) the migrated template database once per run. */
export default async function setup(): Promise<void> {
  await ensureTemplate();
}
