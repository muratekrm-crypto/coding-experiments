import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAINTENANCE_TASKS } from '../../src/jobs/queues';
import {
  MAINTENANCE_SCHEDULES,
  registerMaintenanceSchedules,
  schedulerId,
} from '../../src/jobs/scheduler';
import { createLogger } from '../../src/lib/logger';
import { createBullTestEnv, type BullTestEnv } from './bull';

let bull: BullTestEnv;
beforeAll(() => {
  bull = createBullTestEnv(createLogger({ level: 'silent', pretty: false, service: 'test' }));
});
afterAll(async () => {
  await bull.cleanup();
});

describe('maintenance scheduler', () => {
  it('registers one job scheduler per maintenance task, idempotently', async () => {
    const queue = bull.queue('maintenance');
    expect(await registerMaintenanceSchedules(queue)).toEqual({
      registered: MAINTENANCE_TASKS.length,
      removed: 0,
    });
    await registerMaintenanceSchedules(queue);
    const schedulers = await queue.getJobSchedulers(0, -1);
    expect(schedulers).toHaveLength(MAINTENANCE_TASKS.length);
    for (const task of MAINTENANCE_TASKS) {
      const s = schedulers.find((x) => (x.id ?? x.key) === schedulerId(task));
      expect(s, task).toBeDefined();
      const expected = MAINTENANCE_SCHEDULES[task];
      if ('every' in expected) expect(Number(s!.every)).toBe(expected.every);
      else expect(s!.pattern).toBe(expected.pattern);
      expect(s!.template?.data).toEqual({ task });
      expect(s!.name).toBe('task');
    }
    // One upcoming (delayed) job per scheduler, never duplicated by re-registration.
    const counts = await queue.getJobCounts('delayed', 'wait');
    expect((counts.delayed ?? 0) + (counts.wait ?? 0)).toBe(MAINTENANCE_TASKS.length);
  });

  it('uses sensible intervals', () => {
    const minute = 60_000;
    const everyOf = (task: (typeof MAINTENANCE_TASKS)[number]) => {
      const s = MAINTENANCE_SCHEDULES[task];
      return 'every' in s ? s.every : null;
    };
    expect(everyOf('sweep-emails')).toBe(minute);
    expect(everyOf('compact-documents')).toBe(minute);
    expect(everyOf('recurring-issues')).toBe(15 * minute);
    expect(everyOf('cleanup-sessions')).toBe(60 * minute);
    expect(MAINTENANCE_SCHEDULES['notification-digests']).toEqual({ pattern: '3 * * * *' });
    expect(MAINTENANCE_SCHEDULES.retention).toEqual({ pattern: '20 3 * * *' });
  });

  it('removes schedulers of tasks that no longer exist', async () => {
    const queue = bull.queue('maintenance');
    await queue.upsertJobScheduler(
      'maintenance-obsolete-task',
      { every: 60_000 },
      { name: 'task', data: {} },
    );
    const res = await registerMaintenanceSchedules(queue);
    expect(res.removed).toBe(1);
    const ids = (await queue.getJobSchedulers(0, -1)).map((s) => s.id ?? s.key);
    expect(ids).not.toContain('maintenance-obsolete-task');
    expect(ids).toHaveLength(MAINTENANCE_TASKS.length);
  });
});
