import type { AppContext } from '../../context';

/** Scheduled maintenance for the attachments module (see jobs/maintenance.ts). Must be idempotent. */
export async function cleanupAttachments(_ctx: AppContext): Promise<{ affected: number } | void> {
  return undefined;
}
