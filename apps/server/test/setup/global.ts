import { dropWorkerDatabases, ensureTemplate } from './db';

/** Vitest global setup: build (or reuse) the migrated template database once per run. */
export default async function setup(): Promise<() => Promise<void>> {
  await dropWorkerDatabases();
  await ensureTemplate();
  return async () => {
    await dropWorkerDatabases();
  };
}
