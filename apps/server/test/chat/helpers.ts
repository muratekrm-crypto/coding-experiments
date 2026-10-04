import { and, asc, eq } from 'drizzle-orm';
import { expect } from 'vitest';
import { chatContract, dataOf, pageOf } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, type TestApp, type TestUser } from '../helpers/app';
import type { OrgFixture } from '../helpers/fixtures';

/** Small typed helpers over the chat REST API, validating response contracts. */

export type Channel = chatContract.Channel;
export type Message = chatContract.Message;

let nameSeq = 0;
export const uniqueChannelName = (prefix = 'ch'): string =>
  `${prefix}-${process.env.VITEST_POOL_ID ?? 0}-${Date.now().toString(36)}-${++nameSeq}`;

export function chatApi(t: TestApp, f: OrgFixture) {
  const base = `/api/v1/orgs/${f.orgId}/channels`;
  const as = (u: TestUser) => apiClient(t.app).as(u);
  return {
    base,
    as,
    async createChannel(
      u: TestUser,
      body: Partial<{
        type: 'public' | 'private';
        name: string;
        topic: string;
        memberIds: string[];
      }> = {},
    ): Promise<Channel> {
      const res = await as(u).post(base, { name: uniqueChannelName(), ...body });
      expect(res.statusCode, res.body).toBe(201);
      return dataOf(chatContract.channelSchema).parse(res.json()).data;
    },
    async openDm(u: TestUser, others: TestUser[]): Promise<Channel> {
      const res = await as(u).post(`${base}/direct`, { userIds: others.map((o) => o.id) });
      expect([200, 201], res.body).toContain(res.statusCode);
      return chatContract.openDirectResponse.parse(res.json()).data;
    },
    async post(
      u: TestUser,
      channelId: string,
      body: string,
      extra: { threadRootId?: string; attachmentIds?: string[] } = {},
    ): Promise<Message> {
      const res = await as(u).post(`${base}/${channelId}/messages`, { body, ...extra });
      expect(res.statusCode, res.body).toBe(201);
      return dataOf(chatContract.messageSchema).parse(res.json()).data;
    },
    async join(u: TestUser, channelId: string) {
      const res = await as(u).post(`${base}/${channelId}/join`);
      expect(res.statusCode, res.body).toBe(200);
    },
    async addMembers(u: TestUser, channelId: string, users: TestUser[]) {
      const res = await as(u).post(`${base}/${channelId}/members`, {
        userIds: users.map((x) => x.id),
      });
      expect(res.statusCode, res.body).toBe(200);
    },
    async history(u: TestUser, channelId: string, qs = '') {
      const res = await as(u).get(`${base}/${channelId}/messages${qs}`);
      expect(res.statusCode, res.body).toBe(200);
      return chatContract.messagePageSchema.parse(res.json());
    },
    async channel(u: TestUser, channelId: string): Promise<Channel> {
      const res = await as(u).get(`${base}/${channelId}`);
      expect(res.statusCode, res.body).toBe(200);
      return dataOf(chatContract.channelSchema).parse(res.json()).data;
    },
    async myChannels(u: TestUser, qs = ''): Promise<Channel[]> {
      const res = await as(u).get(`${base}${qs}`);
      expect(res.statusCode, res.body).toBe(200);
      return pageOf(chatContract.channelSchema).parse(res.json()).data;
    },
  };
}

export async function outboxEventsFor(t: TestApp, aggregateId: string) {
  return t.ctx.db
    .select()
    .from(schema.outboxEvents)
    .where(eq(schema.outboxEvents.aggregateId, aggregateId))
    .orderBy(asc(schema.outboxEvents.createdAt));
}

export async function auditFor(t: TestApp, orgId: string, action: string) {
  return t.ctx.db
    .select()
    .from(schema.auditLogs)
    .where(and(eq(schema.auditLogs.organizationId, orgId), eq(schema.auditLogs.action, action)));
}
