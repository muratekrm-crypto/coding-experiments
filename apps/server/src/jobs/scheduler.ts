import type { JobsOptions, Queue } from 'bullmq';
import type { Logger } from '../lib/logger';
import { MAINTENANCE_TASKS, type MaintenanceTask } from './queues';

/**
 * Maintenance schedules, registered as BullMQ job schedulers on the `maintenance` queue
 * (`maintenance:task` jobs). Registration is idempotent (upsertJobScheduler keyed by
 * `maintenance-<task>`), so every worker instance may call it at startup; BullMQ guarantees one
 * job per tick across instances. Cron patterns are evaluated in UTC.
 */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export type MaintenanceSchedule = { every: number } | { pattern: string };

export const MAINTENANCE_SCHEDULES: Record<MaintenanceTask, MaintenanceSchedule> = {
  // Sweeps: re-enqueue work whose queue item may have been lost.
  'sweep-emails': { every: MINUTE },
  'sweep-webhooks': { every: MINUTE },
  // Yjs update-log compaction keeps document loads cheap.
  'compact-documents': { every: MINUTE },
  'recurring-issues': { every: 15 * MINUTE },
  // Hourly, a few minutes past the hour: digests go out at the users' local digest hour
  // (also correct for :30 / :45 offset zones, whose local hour started before the run).
  'notification-digests': { pattern: '3 * * * *' },
  'expire-invitations': { every: HOUR },
  'cleanup-sessions': { every: HOUR },
  'cleanup-verification-tokens': { every: HOUR },
  'cleanup-attachments': { every: HOUR },
  // Daily, off-peak and staggered.
  retention: { pattern: '20 3 * * *' },
  'purge-deleted-orgs': { pattern: '40 3 * * *' },
};

export const SCHEDULER_ID_PREFIX = 'maintenance-';
export const schedulerId = (task: MaintenanceTask): string => `${SCHEDULER_ID_PREFIX}${task}`;

/** Periodic tasks: a few quick retries, short history (the next tick runs anyway). */
export const MAINTENANCE_JOB_OPTIONS: Omit<JobsOptions, 'jobId' | 'repeat' | 'delay'> = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { count: 200 },
  removeOnFail: { age: 7 * 24 * 3600 },
};

/** Upsert every maintenance scheduler and remove schedulers of tasks that no longer exist. */
export async function registerMaintenanceSchedules(
  queue: Queue,
  logger?: Pick<Logger, 'info' | 'warn'>,
): Promise<{ registered: number; removed: number }> {
  for (const task of MAINTENANCE_TASKS) {
    const schedule = MAINTENANCE_SCHEDULES[task];
    await queue.upsertJobScheduler(
      schedulerId(task),
      'pattern' in schedule ? { pattern: schedule.pattern, tz: 'UTC' } : { every: schedule.every },
      { name: 'task', data: { task }, opts: MAINTENANCE_JOB_OPTIONS },
    );
  }
  const known = new Set(MAINTENANCE_TASKS.map(schedulerId));
  let removed = 0;
  for (const s of await queue.getJobSchedulers(0, -1)) {
    const id = s.id ?? s.key;
    if (id.startsWith(SCHEDULER_ID_PREFIX) && !known.has(id)) {
      await queue.removeJobScheduler(id);
      removed += 1;
      logger?.warn({ scheduler: id }, 'removed obsolete maintenance scheduler');
    }
  }
  logger?.info(
    { registered: MAINTENANCE_TASKS.length, removed },
    'maintenance schedules registered',
  );
  return { registered: MAINTENANCE_TASKS.length, removed };
}
