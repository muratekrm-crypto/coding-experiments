import { schema, type Executor } from '@nexus/db';
import { redact } from '../lib/redact';
import type { EventActor } from './outbox';

export interface ActivityInput {
  organizationId: string;
  actor: EventActor;
  entityType: 'issue' | 'project' | 'document' | 'team' | 'milestone' | 'comment' | 'database';
  entityId: string;
  action: string;
  /** Only display-safe values. Large text fields should be summarized by the caller. */
  changes?: Record<string, { from: unknown; to: unknown }>;
  projectId?: string | null;
  teamId?: string | null;
}

/** Append an activity history entry (append-only table; UPDATE is blocked by a trigger). */
export async function recordActivity(tx: Executor, input: ActivityInput): Promise<void> {
  await tx.insert(schema.activities).values({
    organizationId: input.organizationId,
    actorType: input.actor.type,
    actorId: input.actor.type === 'user' || input.actor.type === 'api_key' ? input.actor.id : null,
    entityType: input.entityType,
    entityId: input.entityId,
    action: input.action,
    changes: redact(input.changes ?? {}),
    projectId: input.projectId ?? null,
    teamId: input.teamId ?? null,
  });
}

/** Diff two flat records, returning only fields whose values changed. */
export function diffFields<T extends Record<string, unknown>>(
  before: T,
  after: Partial<T>,
  fields: readonly (keyof T & string)[],
): Record<string, { from: unknown; to: unknown }> {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const f of fields) {
    if (!(f in after)) continue;
    const a = before[f];
    const b = after[f];
    if (JSON.stringify(a) !== JSON.stringify(b)) changes[f] = { from: a ?? null, to: b ?? null };
  }
  return changes;
}
