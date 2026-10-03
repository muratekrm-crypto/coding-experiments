import type { AppContext } from '../../context';

/** Scheduled maintenance for the documents module (see jobs/maintenance.ts). Must be idempotent. */
export async function compactDocuments(_ctx: AppContext): Promise<{ affected: number } | void> {
  return undefined;
}
