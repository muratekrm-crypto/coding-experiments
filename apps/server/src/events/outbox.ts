import type { DomainEventType } from '@nexus/shared';
import type { Causation } from '@nexus/shared/automation';
import { schema, uuidv7, type Executor } from '@nexus/db';

export type EventActor = {
  type: 'user' | 'system' | 'automation' | 'api_key' | 'integration';
  id: string | null;
  /**
   * Causal chain carried by automation actors ({ type: 'automation', id: <automationId> }).
   * Every event emitted with this actor inherits it, so services that pass the actor through
   * (issues, comments, …) propagate the recursion guard without knowing about automations.
   */
  causation?: Causation | null;
};

export interface DomainEventInput {
  organizationId: string;
  type: DomainEventType;
  aggregateType: string;
  aggregateId: string;
  actor: EventActor;
  payload: Record<string, unknown>;
  causation?: Causation | null;
}

/**
 * Write a domain event to the transactional outbox. MUST be called with the same transaction
 * as the state change, so the event exists if and only if the change committed.
 * Returns the event id (consumers' idempotency key).
 */
export async function emitDomainEvent(tx: Executor, input: DomainEventInput): Promise<string> {
  const id = uuidv7();
  const causation = input.causation ?? input.actor.causation ?? null;
  await tx.insert(schema.outboxEvents).values({
    id,
    organizationId: input.organizationId,
    type: input.type,
    aggregateType: input.aggregateType,
    aggregateId: input.aggregateId,
    // The causal chain is stored in its own column, never inside the actor.
    actor: { type: input.actor.type, id: input.actor.id },
    payload: input.payload,
    causation: causation
      ? { depth: causation.depth, automationIds: [...causation.automationIds] }
      : null,
  });
  return id;
}
