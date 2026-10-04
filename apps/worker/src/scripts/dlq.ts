import { createRuntime, loadConfig, QUEUE_NAMES, type QueueName } from '@nexus/core';

/*
 * Dead-letter queue tool for operators:
 *   pnpm --filter @nexus/worker dlq list            unresolved failures (newest first)
 *   pnpm --filter @nexus/worker dlq retry <id>      re-run one failed job
 *   pnpm --filter @nexus/worker dlq retry-all       re-run every unresolved failure
 *   pnpm --filter @nexus/worker dlq resolve <id>    mark as handled without re-running
 * Jobs are idempotent, so retrying one that partially succeeded is safe.
 */

const [command, arg] = process.argv.slice(2);
const runtime = createRuntime(loadConfig(), { service: 'script' });
const { deps } = runtime;
const queueNames = new Set<string>(Object.values(QUEUE_NAMES));

async function retry(id: string): Promise<void> {
  const failure = await deps.db.jobFailure.findUnique({ where: { id } });
  if (!failure || failure.resolvedAt) throw new Error(`No unresolved failure ${id}`);
  if (!queueNames.has(failure.queue)) throw new Error(`Unknown queue ${failure.queue}`);
  const queue = deps.queues.get(failure.queue as QueueName);
  const job = await queue.getJob(failure.jobId);
  if (job && (await job.isFailed())) await job.retry('failed');
  else
    await queue.add(failure.name, failure.data, { jobId: `${failure.jobId}__retry${Date.now()}` });
  await deps.db.jobFailure.update({ where: { id }, data: { resolvedAt: deps.now() } });
  console.log(`re-queued ${failure.queue}/${failure.name} (${failure.jobId})`);
}

try {
  switch (command) {
    case 'list': {
      const rows = await deps.db.jobFailure.findMany({
        where: { resolvedAt: null },
        orderBy: { failedAt: 'desc' },
        take: 100,
      });
      for (const r of rows)
        console.log(
          `${r.id}  ${r.failedAt.toISOString()}  ${r.queue}/${r.name}  attempts=${r.attempts}  ${r.error}`,
        );
      if (rows.length === 0) console.log('No unresolved job failures.');
      break;
    }
    case 'retry':
      if (!arg) throw new Error('Usage: dlq retry <failure id>');
      await retry(arg);
      break;
    case 'retry-all': {
      const rows = await deps.db.jobFailure.findMany({
        where: { resolvedAt: null },
        select: { id: true },
      });
      for (const r of rows) await retry(r.id);
      console.log(`${rows.length} job(s) re-queued`);
      break;
    }
    case 'resolve':
      if (!arg) throw new Error('Usage: dlq resolve <failure id>');
      await deps.db.jobFailure.update({ where: { id: arg }, data: { resolvedAt: deps.now() } });
      break;
    default:
      console.log('Usage: dlq list | retry <id> | retry-all | resolve <id>');
  }
} finally {
  await runtime.shutdown();
}
