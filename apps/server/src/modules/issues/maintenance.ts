import type { AppContext } from '../../context';

/** Scheduled maintenance for the issues module (see jobs/maintenance.ts). Must be idempotent. */
export async function runRecurringIssues(_ctx: AppContext): Promise<{ affected: number } | void> {
  return undefined;
}
