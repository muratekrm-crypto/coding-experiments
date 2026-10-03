import type { AppContext } from '../../context';

/** Scheduled maintenance for the webhooks module (see jobs/maintenance.ts). Must be idempotent. */
export async function sweepWebhookDeliveries(
  _ctx: AppContext,
): Promise<{ affected: number } | void> {
  return undefined;
}
