import type { AddressInfo } from 'node:net';
import { randomBytes } from 'node:crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import { expect } from 'vitest';
import WebSocket from 'ws';
import type { ServerMessage } from '@nexus/shared/realtime';
import { schema } from '@nexus/db';
import { createDefaultWorkflow } from '../../src/modules/organizations/provision';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';

export interface RealtimeTestApp extends TestApp {
  wsUrl: string;
}

/** A real listening server (WebSockets cannot go through app.inject). */
export async function startRealtimeApp(
  options: Parameters<typeof createTestApp>[0] = {},
): Promise<RealtimeTestApp> {
  const t = await createTestApp(options);
  await t.app.listen({ port: 0, host: '127.0.0.1' });
  const { port } = t.app.server.address() as AddressInfo;
  return { ...t, wsUrl: `ws://127.0.0.1:${port}/ws` };
}

export async function issueTicket(t: TestApp, user: TestUser): Promise<string> {
  const res = await apiClient(t.app).as(user).post('/api/v1/auth/ws-ticket');
  expect(res.statusCode).toBe(200);
  const body = res.json<{ ticket: string; url: string }>();
  expect(new URL(body.url).pathname).toBe('/ws');
  return body.ticket;
}

type Pred = (m: ServerMessage) => boolean;

const openClients = new Set<WsClient>();

/** Test WebSocket client: records every server message and lets tests await specific ones. */
export class WsClient {
  readonly messages: ServerMessage[] = [];
  readonly closed: Promise<{ code: number; reason: string }>;
  private readonly taken = new Set<number>();
  private waiters: Array<{ pred: Pred; resolve: (m: ServerMessage) => void }> = [];
  private seq = 0;

  constructor(readonly ws: WebSocket) {
    openClients.add(this);
    ws.on('message', (data) => {
      const msg = JSON.parse(String(data)) as ServerMessage;
      const index = this.messages.push(msg) - 1;
      for (const w of [...this.waiters]) {
        if (!this.taken.has(index) && w.pred(msg)) {
          this.taken.add(index);
          this.waiters = this.waiters.filter((x) => x !== w);
          w.resolve(msg);
        }
      }
    });
    ws.on('error', () => undefined);
    this.closed = new Promise((resolve) => {
      ws.on('close', (code, reason) => {
        openClients.delete(this);
        resolve({ code, reason: reason.toString() });
      });
    });
  }

  send(message: unknown): void {
    this.ws.send(typeof message === 'string' ? message : JSON.stringify(message));
  }

  /** Next not-yet-consumed message matching `pred` (already received or future). */
  next(pred: Pred, timeoutMs = 4000, label = 'message'): Promise<ServerMessage> {
    const found = this.messages.findIndex((m, i) => !this.taken.has(i) && pred(m));
    if (found >= 0) {
      this.taken.add(found);
      return Promise.resolve(this.messages[found]!);
    }
    return new Promise((resolve, reject) => {
      const waiter = {
        pred,
        resolve: (m: ServerMessage) => {
          clearTimeout(timer);
          resolve(m);
        },
      };
      const timer = setTimeout(() => {
        this.waiters = this.waiters.filter((x) => x !== waiter);
        reject(
          new Error(
            `timed out waiting for ${label}; received: ${JSON.stringify(this.messages).slice(0, 2000)}`,
          ),
        );
      }, timeoutMs);
      this.waiters.push(waiter);
    });
  }

  nextOfType<T extends ServerMessage['type']>(
    type: T,
    pred: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true,
    timeoutMs?: number,
  ): Promise<Extract<ServerMessage, { type: T }>> {
    return this.next(
      (m) => m.type === type && pred(m as Extract<ServerMessage, { type: T }>),
      timeoutMs,
      type,
    ) as Promise<Extract<ServerMessage, { type: T }>>;
  }

  /** Subscribe and resolve with the server's answer ('subscribed' or 'error'). */
  async subscribe(room: string): Promise<ServerMessage> {
    this.seq += 1;
    const id = `s${this.seq}`;
    this.send({ type: 'subscribe', id, room });
    return this.next(
      (m) => (m.type === 'subscribed' || m.type === 'error') && 'id' in m && m.id === id,
      4000,
      `answer to subscribe ${room}`,
    );
  }

  async expectSubscribed(room: string): Promise<void> {
    const answer = await this.subscribe(room);
    expect(answer, room).toMatchObject({ type: 'subscribed', room: room.toLowerCase() });
  }

  async expectDenied(room: string, code = 'not_found'): Promise<void> {
    const answer = await this.subscribe(room);
    expect(answer, room).toMatchObject({ type: 'error', code });
  }

  /** Index marker for `since()`. */
  mark(): number {
    return this.messages.length;
  }

  since(mark: number, pred: Pred = () => true): ServerMessage[] {
    return this.messages.slice(mark).filter(pred);
  }

  close(): void {
    if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
      this.ws.close(1000);
  }
}

export function openSocket(
  t: RealtimeTestApp,
  query: string,
  options: WebSocket.ClientOptions = {},
): WsClient {
  return new WsClient(new WebSocket(`${t.wsUrl}${query}`, options));
}

/** Authenticated connection that has received its 'ready' message. */
export async function connect(
  t: RealtimeTestApp,
  user: TestUser,
  options: WebSocket.ClientOptions = {},
): Promise<WsClient> {
  const ticket = await issueTicket(t, user);
  const client = openSocket(t, `?ticket=${encodeURIComponent(ticket)}`, options);
  await client.nextOfType('ready');
  return client;
}

export function closeAllClients(): void {
  for (const c of openClients) c.close();
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Room ids are matched by the server only once Redis confirms; give fan-out a moment. */
export async function settle(ms = 150): Promise<void> {
  await sleep(ms);
}

// ------------------------------------------------------------------- fixture rows (direct DB)

function suffix(): string {
  return randomBytes(4).toString('hex');
}

function teamKey(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = randomBytes(5);
  return `R${[...bytes].map((b) => letters[b % letters.length]).join('')}`;
}

export async function createTeam(
  t: TestApp,
  orgId: string,
  opts: { visibility?: 'public' | 'private'; members?: Array<[string, 'lead' | 'member']> } = {},
): Promise<string> {
  const key = teamKey();
  const [team] = await t.ctx.db
    .insert(schema.teams)
    .values({ organizationId: orgId, name: `Team ${key}`, key, visibility: opts.visibility })
    .returning({ id: schema.teams.id });
  for (const [userId, role] of opts.members ?? [])
    await t.ctx.db
      .insert(schema.teamMembers)
      .values({ teamId: team!.id, userId, organizationId: orgId, role });
  await createDefaultWorkflow(t.ctx.db, orgId, team!.id);
  return team!.id;
}

export async function createIssue(
  t: TestApp,
  orgId: string,
  teamId: string,
  creatorId: string,
): Promise<string> {
  const [state] = await t.ctx.db
    .select({ id: schema.workflowStates.id })
    .from(schema.workflowStates)
    .where(eq(schema.workflowStates.teamId, teamId))
    .orderBy(asc(schema.workflowStates.position))
    .limit(1);
  const [counter] = await t.ctx.db
    .update(schema.teams)
    .set({ issueCounter: sql`${schema.teams.issueCounter} + 1` })
    .where(and(eq(schema.teams.id, teamId), eq(schema.teams.organizationId, orgId)))
    .returning({ n: schema.teams.issueCounter });
  const [issue] = await t.ctx.db
    .insert(schema.issues)
    .values({
      organizationId: orgId,
      teamId,
      number: counter!.n,
      title: 'Realtime test issue',
      stateId: state!.id,
      creatorId,
    })
    .returning({ id: schema.issues.id });
  return issue!.id;
}

export async function createChannel(
  t: TestApp,
  orgId: string,
  opts: {
    type: 'public' | 'private' | 'dm' | 'group_dm';
    members: string[];
    createdById?: string;
  },
): Promise<string> {
  const direct = opts.type === 'dm' || opts.type === 'group_dm';
  const [channel] = await t.ctx.db
    .insert(schema.channels)
    .values({
      organizationId: orgId,
      type: opts.type,
      name: direct ? null : `rt-${suffix()}`,
      dmKey: direct ? [...opts.members].sort().join(',') : null,
      createdById: opts.createdById ?? opts.members[0] ?? null,
    })
    .returning({ id: schema.channels.id });
  for (const userId of opts.members)
    await t.ctx.db
      .insert(schema.channelMembers)
      .values({ channelId: channel!.id, userId, organizationId: orgId });
  return channel!.id;
}

export async function addChannelMember(
  t: TestApp,
  orgId: string,
  channelId: string,
  userId: string,
): Promise<void> {
  await t.ctx.db
    .insert(schema.channelMembers)
    .values({ channelId, userId, organizationId: orgId })
    .onConflictDoNothing();
}

export async function createSpace(
  t: TestApp,
  orgId: string,
  opts: {
    visibility?: 'public' | 'private';
    members?: Array<[string, 'admin' | 'member']>;
  } = {},
): Promise<string> {
  const [space] = await t.ctx.db
    .insert(schema.spaces)
    .values({ organizationId: orgId, name: `Space ${suffix()}`, visibility: opts.visibility })
    .returning({ id: schema.spaces.id });
  for (const [userId, role] of opts.members ?? [])
    await t.ctx.db
      .insert(schema.spaceMembers)
      .values({ spaceId: space!.id, userId, organizationId: orgId, role });
  return space!.id;
}

export async function createDocument(
  t: TestApp,
  orgId: string,
  spaceId: string,
  createdById: string,
): Promise<string> {
  const [doc] = await t.ctx.db
    .insert(schema.documents)
    .values({ organizationId: orgId, spaceId, title: 'Realtime doc', createdById })
    .returning({ id: schema.documents.id });
  return doc!.id;
}

export async function createProject(
  t: TestApp,
  orgId: string,
  opts: { teamIds?: string[]; members?: string[] } = {},
): Promise<string> {
  const [project] = await t.ctx.db
    .insert(schema.projects)
    .values({ organizationId: orgId, name: `Project ${suffix()}` })
    .returning({ id: schema.projects.id });
  for (const teamId of opts.teamIds ?? [])
    await t.ctx.db
      .insert(schema.projectTeams)
      .values({ projectId: project!.id, teamId, organizationId: orgId });
  for (const userId of opts.members ?? [])
    await t.ctx.db
      .insert(schema.projectMembers)
      .values({ projectId: project!.id, userId, organizationId: orgId });
  return project!.id;
}

/** Publish through the application's real publisher (Redis), like any module would. */
export async function publish(t: TestApp, room: string, orgId: string, type = 'test.event') {
  const marker = suffix();
  await t.ctx.realtime.publish([room], { type, orgId, actorId: null, data: { marker } });
  return marker;
}

export function isEventWith(marker: string): (m: ServerMessage) => boolean {
  return (m) =>
    m.type === 'event' && (m.event.data as { marker?: string } | null)?.marker === marker;
}
