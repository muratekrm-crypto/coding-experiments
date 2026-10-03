import type { AppContext } from '../context';
import type { MaintenanceTask } from './queues';
import { cleanupAttachments } from '../modules/attachments/maintenance';
import { compactDocuments } from '../modules/documents/maintenance';
import { runRecurringIssues } from '../modules/issues/maintenance';
import { sendNotificationDigests } from '../modules/notifications/maintenance';
import { sweepWebhookDeliveries } from '../modules/webhooks/maintenance';
import { coreMaintenance } from './core-maintenance';

/**
 * Scheduled maintenance tasks, keyed by name. Each task must be idempotent and safe to run
 * concurrently on several workers (use SKIP LOCKED / conditional updates).
 * Schedules live in jobs/scheduler.ts.
 */
export type MaintenanceHandler = (ctx: AppContext) => Promise<{ affected: number } | void>;

export const MAINTENANCE_HANDLERS: Record<MaintenanceTask, MaintenanceHandler> = {
  'expire-invitations': coreMaintenance.expireInvitations,
  'cleanup-sessions': coreMaintenance.cleanupSessions,
  'cleanup-verification-tokens': coreMaintenance.cleanupVerificationTokens,
  retention: coreMaintenance.retention,
  'purge-deleted-orgs': coreMaintenance.purgeDeletedOrgs,
  'sweep-emails': coreMaintenance.sweepEmails,
  'notification-digests': sendNotificationDigests,
  'recurring-issues': runRecurringIssues,
  'cleanup-attachments': cleanupAttachments,
  'sweep-webhooks': sweepWebhookDeliveries,
  'compact-documents': compactDocuments,
};
