import type { AppContext } from '../../context';

/** Scheduled maintenance for the notifications module (see jobs/maintenance.ts). Must be idempotent. */
export async function sendNotificationDigests(
  _ctx: AppContext,
): Promise<{ affected: number } | void> {
  return undefined;
}
