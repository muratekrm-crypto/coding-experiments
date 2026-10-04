import type { CoreDeps } from '../deps.js';
import type { OutboxEvent } from '../events.js';

export * from './relay.js';
export * from './notify.js';
export * from './emails.js';
export * from './maintenance.js';

/** Loads an outbox event for a consumer job; null when it was already purged. */
export async function loadOutboxEvent(
  deps: CoreDeps,
  eventId: string,
): Promise<{ event: OutboxEvent; metadata: Record<string, unknown> } | null> {
  const row = await deps.db.domainEvent.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      organizationId: true,
      type: true,
      entityType: true,
      entityId: true,
      payload: true,
      metadata: true,
      actorId: true,
      actorType: true,
      createdAt: true,
    },
  });
  if (!row) return null;
  const { metadata, payload, ...rest } = row;
  return {
    event: { ...rest, payload: (payload ?? {}) as Record<string, unknown> },
    metadata: (metadata ?? {}) as Record<string, unknown>,
  };
}
