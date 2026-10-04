import { AsyncLocalStorage } from 'node:async_hooks';
import type { ActorType, AutomationCausation } from '@nexus/shared';
import type { Principal } from '@nexus/shared/authz';
import type { Logger } from './logger.js';

/**
 * Who is performing an operation. Recorded on activity history, audit entries and
 * outbox events. `userId` is the human the action is attributed to (the key owner for
 * API keys, null for system jobs).
 */
export interface Actor {
  type: ActorType;
  userId: string | null;
  apiKeyId?: string;
  automationRuleId?: string;
  integrationId?: string;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string;
  /** Present on actions performed by automations — used for loop prevention. */
  causation?: AutomationCausation;
}

export const SYSTEM_ACTOR: Actor = { type: 'SYSTEM', userId: null };

/** An authenticated caller acting within one organization. */
export interface OrgContext {
  orgId: string;
  principal: Principal;
  actor: Actor;
}

export interface RequestStore {
  requestId: string;
  logger: Logger;
  actor?: Actor;
}

const storage = new AsyncLocalStorage<RequestStore>();

export function runWithRequestStore<T>(store: RequestStore, fn: () => T): T {
  return storage.run(store, fn);
}

export function currentRequestStore(): RequestStore | undefined {
  return storage.getStore();
}

/** The request-scoped logger (with requestId) or the fallback. */
export function contextLogger(fallback: Logger): Logger {
  return storage.getStore()?.logger ?? fallback;
}
