import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { and, eq, sql } from 'drizzle-orm';
import { afterAll } from 'vitest';
import type { DomainEventType } from '@nexus/shared';
import { formatIssueIdentifier } from '@nexus/shared';
import { schema } from '@nexus/db';
import { inTransaction } from '../../src/context';
import { emit, type EventPayloads, type OutboxEvent } from '../../src/events/catalog';
import type { EventActor } from '../../src/events/outbox';
import type { TestApp } from '../helpers/app';

export interface ReceivedRequest {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

export interface Reply {
  status: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
}

export interface Receiver {
  url: string;
  received: ReceivedRequest[];
  /** Decide the response for the n-th request (0-based). */
  respond: (fn: (req: ReceivedRequest, n: number) => Reply) => void;
  close: () => Promise<void>;
}

/** Local HTTP server standing in for a webhook consumer / Slack (127.0.0.1, random port). */
export async function startReceiver(path = '/hook'): Promise<Receiver> {
  const received: ReceivedRequest[] = [];
  let responder: (req: ReceivedRequest, n: number) => Reply = () => ({ status: 200, body: 'ok' });
  const server: Server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const entry: ReceivedRequest = {
        method: req.method ?? '',
        url: req.url ?? '',
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      };
      const n = received.length;
      received.push(entry);
      const reply = responder(entry, n);
      const send = () => {
        res.writeHead(reply.status, { 'content-type': 'text/plain', ...(reply.headers ?? {}) });
        res.end(reply.body ?? '');
      };
      if (reply.delayMs) setTimeout(send, reply.delayMs);
      else send();
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const close = () =>
    new Promise<void>((resolve) => {
      server.closeAllConnections();
      server.close(() => resolve());
    });
  afterAll(close);
  return {
    url: `http://127.0.0.1:${port}${path}`,
    received,
    respond: (fn) => {
      responder = fn;
    },
    close,
  };
}

/** Write a domain event to the outbox (as a producer would) and return it as consumers see it. */
export async function emitTestEvent<T extends DomainEventType>(
  t: TestApp,
  orgId: string,
  type: T,
  payload: EventPayloads[T],
  actor: EventActor = { type: 'system', id: null },
): Promise<OutboxEvent> {
  const id = await inTransaction(t.ctx, (tx) =>
    emit(tx, type, {
      organizationId: orgId,
      aggregateType: type.split('.')[0]!,
      aggregateId: orgId,
      actor,
      payload,
    }),
  );
  const [row] = await t.ctx.db
    .select()
    .from(schema.outboxEvents)
    .where(eq(schema.outboxEvents.id, id));
  return {
    id: row!.id,
    organizationId: row!.organizationId,
    type: row!.type as DomainEventType,
    aggregateType: row!.aggregateType,
    aggregateId: row!.aggregateId,
    actor: row!.actor,
    payload: row!.payload as unknown as OutboxEvent['payload'],
    causation: null,
    createdAt: row!.createdAt,
  };
}

/** Insert an issue directly (the issues module is not under test here). */
export async function createIssueDirect(
  t: TestApp,
  orgId: string,
  teamId: string,
  title = 'Test issue',
): Promise<{ id: string; identifier: string; stateId: string }> {
  return t.ctx.db.transaction(async (tx) => {
    const [team] = await tx
      .update(schema.teams)
      .set({ issueCounter: sql`${schema.teams.issueCounter} + 1` })
      .where(and(eq(schema.teams.id, teamId), eq(schema.teams.organizationId, orgId)))
      .returning({ number: schema.teams.issueCounter, key: schema.teams.key });
    const [state] = await tx
      .select({ id: schema.workflowStates.id })
      .from(schema.workflowStates)
      .where(
        and(eq(schema.workflowStates.teamId, teamId), eq(schema.workflowStates.type, 'started')),
      )
      .limit(1);
    const [issue] = await tx
      .insert(schema.issues)
      .values({ organizationId: orgId, teamId, number: team!.number, title, stateId: state!.id })
      .returning({ id: schema.issues.id });
    return {
      id: issue!.id,
      identifier: formatIssueIdentifier(team!.key, team!.number),
      stateId: state!.id,
    };
  });
}

/** Minimal issue snapshot for event payloads. */
export function issueSnapshotFixture(
  overrides: Partial<EventPayloads['issue.created']['issue']> = {},
): EventPayloads['issue.created']['issue'] {
  return {
    id: '0190f0e0-0000-7000-8000-0000000000aa',
    identifier: 'ENG-1',
    title: 'Snapshot issue',
    teamId: '0190f0e0-0000-7000-8000-0000000000bb',
    stateId: '0190f0e0-0000-7000-8000-0000000000cc',
    stateType: 'unstarted',
    stateName: 'Todo',
    priority: 0,
    assigneeId: null,
    creatorId: null,
    projectId: null,
    labelIds: [],
    estimate: null,
    dueDate: null,
    parentId: null,
    ...overrides,
  };
}
