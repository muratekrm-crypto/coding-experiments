import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { afterAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { Client, setupApi } from './support.js';

const env = await setupApi({ listen: true });
const ORIGIN = 'http://localhost:3000';
const sockets: WebSocket[] = [];
afterAll(() => sockets.forEach((s) => s.terminate()));

type Msg = { type: string; [k: string]: unknown };

/** A WebSocket client that records every message and can await specific ones. */
class Socket {
  readonly messages: Msg[] = [];
  private waiters: { pred: (m: Msg) => boolean; resolve: (m: Msg) => void }[] = [];
  closed: { code: number; reason: string } | null = null;
  constructor(readonly ws: WebSocket) {
    ws.on('message', (data) => {
      const m = JSON.parse(data.toString()) as Msg;
      this.messages.push(m);
      this.waiters = this.waiters.filter((w) => {
        if (w.pred(m)) {
          w.resolve(m);
          return false;
        }
        return true;
      });
    });
    ws.on('close', (code, reason) => {
      this.closed = { code, reason: reason.toString() };
    });
  }
  send(m: unknown): void {
    this.ws.send(JSON.stringify(m));
  }
  next(pred: (m: Msg) => boolean, timeoutMs = 4000): Promise<Msg> {
    const found = this.messages.find(pred);
    if (found) {
      this.messages.splice(this.messages.indexOf(found), 1);
      return Promise.resolve(found);
    }
    return new Promise((resolve, reject) => {
      const t = setTimeout(
        () =>
          reject(
            new Error(`timed out waiting; got ${JSON.stringify(this.messages.map((x) => x.type))}`),
          ),
        timeoutMs,
      );
      this.waiters.push({
        pred,
        resolve: (m) => {
          clearTimeout(t);
          this.messages.splice(this.messages.indexOf(m), 1);
          resolve(m);
        },
      });
    });
  }
  async subscribe(topic: string): Promise<Msg> {
    const id = Math.random().toString(36).slice(2);
    this.send({ type: 'subscribe', id, topic });
    return this.next((m) => m.id === id);
  }
  waitClosed(timeoutMs = 4000): Promise<{ code: number; reason: string }> {
    return new Promise((resolve, reject) => {
      if (this.closed) return resolve(this.closed);
      const t = setTimeout(() => reject(new Error('socket did not close')), timeoutMs);
      this.ws.once('close', (code, reason) => {
        clearTimeout(t);
        resolve({ code, reason: reason.toString() });
      });
    });
  }
}

function wsUrl(query: string): string {
  return `${env.baseUrl.replace('http', 'ws')}/ws?${query}`;
}

function connect(
  client: Client,
  org: string,
  headers: Record<string, string> = { origin: ORIGIN },
): Promise<Socket> {
  const cookie = [...client.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  const ws = new WebSocket(wsUrl(`org=${org}`), { headers: { cookie, ...headers } });
  sockets.push(ws);
  const socket = new Socket(ws);
  return new Promise((resolve, reject) => {
    ws.once('open', () => resolve(socket));
    ws.once('unexpected-response', (_req, res) => reject(new Error(`HTTP ${res.statusCode}`)));
    ws.once('error', reject);
  });
}

async function api(
  client: Client,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
) {
  const res = await client.request(method, path, body ?? (method === 'GET' ? undefined : {}));
  if (res.statusCode >= 400) throw new Error(`${method} ${path} → ${res.statusCode} ${res.body}`);
  return res.statusCode === 204 ? null : res.json();
}

describe('realtime gateway', () => {
  it('rejects foreign origins, missing credentials and non-members', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    await expect(connect(owner, orgSlug, { origin: 'https://evil.example' })).rejects.toThrow(
      'HTTP 403',
    );
    await expect(connect(owner, orgSlug, {})).rejects.toThrow('HTTP 403');
    await expect(connect(new Client(env.app), orgSlug)).rejects.toThrow('HTTP 401');
    const stranger = new Client(env.app);
    await stranger.register();
    await expect(connect(stranger, orgSlug)).rejects.toThrow('HTTP 404');
  });

  it('delivers chat events to subscribers and typing to others only', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const channel = await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/channels`, {
      name: `rt-${Date.now()}`,
      type: 'PUBLIC',
    });
    const socket = await connect(owner, orgSlug);
    expect((await socket.next((m) => m.type === 'hello')).userId).toBeDefined();
    expect((await socket.subscribe(`channel:${channel.id}`)).type).toBe('ack');
    await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/channels/${channel.id}/messages`, {
      body: 'hello realtime',
      clientMessageId: `c-${Date.now()}`,
    });
    const event = await socket.next(
      (m) => m.type === 'event' && (m.event as { type: string }).type === 'message.created',
    );
    expect((event.event as { data: { message: { body: string } } }).data.message.body).toBe(
      'hello realtime',
    );
    socket.send({ type: 'typing', channelId: channel.id });
    await new Promise((r) => setTimeout(r, 300));
    expect(socket.messages.some((m) => m.type === 'typing')).toBe(false);
  });

  it('refuses subscriptions to private, foreign and malformed topics', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const other = new Client(env.app);
    const otherOrg = await other.register();
    const privateChannel = await api(other, 'POST', `/api/v1/orgs/${otherOrg.orgSlug}/channels`, {
      name: `p-${Date.now()}`,
      type: 'PRIVATE',
    });
    const socket = await connect(owner, orgSlug);
    await socket.next((m) => m.type === 'hello');
    expect((await socket.subscribe(`channel:${privateChannel.id}`)).code).toBe('NOT_FOUND');
    // Another user's personal stream.
    expect((await socket.subscribe(`user:${otherOrg.userId}`)).code).toBe('NOT_FOUND');
    expect((await socket.subscribe('channel:../../etc/passwd')).code).toBe('INVALID_TOPIC');
  });

  it('closes sockets of a session that logs out', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const socket = await connect(owner, orgSlug);
    await socket.next((m) => m.type === 'hello');
    await api(owner, 'POST', '/api/v1/auth/logout');
    const closed = await socket.waitClosed();
    expect(closed.code).toBe(4410);
  });

  it('revokes a private channel subscription when the member is removed', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const member = new Client(env.app);
    const reg = await member.register();
    const orgId = (await api(owner, 'GET', `/api/v1/orgs/${orgSlug}`)).id;
    await env.runtime.deps.db.membership.create({
      data: { organizationId: orgId, userId: reg.userId, role: 'MEMBER' },
    });
    const channel = await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/channels`, {
      name: `x-${Date.now()}`,
      type: 'PRIVATE',
      memberIds: [reg.userId],
    });
    const socket = await connect(member, orgSlug);
    await socket.next((m) => m.type === 'hello');
    expect((await socket.subscribe(`channel:${channel.id}`)).type).toBe('ack');
    await api(
      owner,
      'DELETE',
      `/api/v1/orgs/${orgSlug}/channels/${channel.id}/members/${reg.userId}`,
    );
    const revoked = await socket.next((m) => m.type === 'subscription.revoked');
    expect(revoked.topic).toBe(`channel:${channel.id}`);
  });

  it('never sends events about private-team issues to sockets that cannot read the team', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const member = new Client(env.app);
    const reg = await member.register();
    const orgId = (await api(owner, 'GET', `/api/v1/orgs/${orgSlug}`)).id;
    await env.runtime.deps.db.membership.create({
      data: { organizationId: orgId, userId: reg.userId, role: 'MEMBER' },
    });
    const secretTeam = await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/teams`, {
      name: 'Secret',
      key: `S${Date.now() % 100000}`.slice(0, 6),
      visibility: 'PRIVATE',
    });
    const project = await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/projects`, {
      name: 'Shared',
      status: 'PLANNED',
      memberIds: [reg.userId],
      teamIds: [],
    });
    const socket = await connect(member, orgSlug);
    await socket.next((m) => m.type === 'hello');
    expect((await socket.subscribe(`project:${project.id}`)).type).toBe('ack');
    await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/issues`, {
      teamId: secretTeam.id,
      title: 'classified',
      projectId: project.id,
    });
    await new Promise((r) => setTimeout(r, 500));
    expect(JSON.stringify(socket.messages)).not.toContain('classified');
  });

  it('collaborative editing converges and enforces read-only access', async () => {
    const owner = new Client(env.app);
    const { orgSlug } = await owner.register();
    const space = (await api(owner, 'GET', `/api/v1/orgs/${orgSlug}/spaces`))[0];
    const doc = await api(owner, 'POST', `/api/v1/orgs/${orgSlug}/documents`, {
      spaceId: space.id,
      title: 'Live',
    });
    const viewer = new Client(env.app);
    const viewerReg = await viewer.register();
    const orgId = (await api(owner, 'GET', `/api/v1/orgs/${orgSlug}`)).id;
    await env.runtime.deps.db.membership.create({
      data: { organizationId: orgId, userId: viewerReg.userId, role: 'VIEWER' },
    });
    const ownerUserId = (await api(owner, 'GET', '/api/v1/me')).id;

    const editors = await Promise.all([connect(owner, orgSlug), connect(owner, orgSlug)]);
    const ydocs = editors.map(() => new Y.Doc());
    for (const [i, socket] of editors.entries()) {
      await socket.next((m) => m.type === 'hello');
      expect((await socket.subscribe(`document:${doc.id}`)).type).toBe('ack');
      const ydoc = ydocs[i] as Y.Doc;
      // Apply incoming sync messages and reply like y-websocket does.
      socket.ws.on('message', (raw) => {
        const m = JSON.parse(raw.toString()) as Msg;
        if (m.type !== 'doc.sync') return;
        const decoder = decoding.createDecoder(
          new Uint8Array(Buffer.from(m.data as string, 'base64')),
        );
        const encoder = encoding.createEncoder();
        syncProtocol.readSyncMessage(decoder, encoder, ydoc, 'server');
        if (encoding.length(encoder) > 0)
          socket.send({
            type: 'doc.sync',
            documentId: doc.id,
            data: Buffer.from(encoding.toUint8Array(encoder)).toString('base64'),
          });
      });
      ydoc.on('update', (update: Uint8Array, origin: unknown) => {
        if (origin === 'server') return;
        const encoder = encoding.createEncoder();
        syncProtocol.writeUpdate(encoder, update);
        socket.send({
          type: 'doc.sync',
          documentId: doc.id,
          data: Buffer.from(encoding.toUint8Array(encoder)).toString('base64'),
        });
      });
      const encoder = encoding.createEncoder();
      syncProtocol.writeSyncStep1(encoder, ydoc);
      socket.send({
        type: 'doc.sync',
        documentId: doc.id,
        data: Buffer.from(encoding.toUint8Array(encoder)).toString('base64'),
      });
    }
    await new Promise((r) => setTimeout(r, 300));
    // Concurrent edits from both clients.
    const frag = (d: Y.Doc) => d.getXmlFragment('default');
    const p1 = new Y.XmlElement('paragraph');
    p1.insert(0, [new Y.XmlText('from editor one')]);
    const p2 = new Y.XmlElement('paragraph');
    p2.insert(0, [new Y.XmlText('from editor two')]);
    frag(ydocs[0] as Y.Doc).insert(0, [p1]);
    frag(ydocs[1] as Y.Doc).insert(0, [p2]);
    const deadline = Date.now() + 4000;
    while (
      Date.now() < deadline &&
      frag(ydocs[0] as Y.Doc).length + frag(ydocs[1] as Y.Doc).length < 4
    )
      await new Promise((r) => setTimeout(r, 50));
    expect(frag(ydocs[0] as Y.Doc).toString()).toBe(frag(ydocs[1] as Y.Doc).toString());
    expect(frag(ydocs[0] as Y.Doc).toString()).toContain('from editor one');
    expect(frag(ydocs[0] as Y.Doc).toString()).toContain('from editor two');

    // Awareness must carry the sender's identity.
    const aw = new awarenessProtocol.Awareness(new Y.Doc());
    aw.setLocalState({ user: { id: '00000000-0000-4000-8000-000000000000', name: 'Impostor' } });
    editors[0]?.send({
      type: 'doc.awareness',
      documentId: doc.id,
      data: Buffer.from(awarenessProtocol.encodeAwarenessUpdate(aw, [aw.clientID])).toString(
        'base64',
      ),
    });
    expect((await editors[0]!.next((m) => m.type === 'error')).code).toBe('AWARENESS_IDENTITY');
    aw.setLocalState({ user: { id: ownerUserId, name: 'Owner' } });
    editors[0]?.send({
      type: 'doc.awareness',
      documentId: doc.id,
      data: Buffer.from(awarenessProtocol.encodeAwarenessUpdate(aw, [aw.clientID])).toString(
        'base64',
      ),
    });
    const seen = await editors[1]!.next((m) => m.type === 'doc.awareness');
    expect(seen.documentId).toBe(doc.id);

    // A viewer can sync (read) but its updates are rejected.
    const viewerSocket = await connect(viewer, orgSlug);
    await viewerSocket.next((m) => m.type === 'hello');
    expect((await viewerSocket.subscribe(`document:${doc.id}`)).type).toBe('ack');
    const rogue = new Y.Doc();
    rogue.getXmlFragment('default').insert(0, [new Y.XmlElement('paragraph')]);
    const enc = encoding.createEncoder();
    syncProtocol.writeUpdate(enc, Y.encodeStateAsUpdate(rogue));
    viewerSocket.send({
      type: 'doc.sync',
      documentId: doc.id,
      data: Buffer.from(encoding.toUint8Array(enc)).toString('base64'),
    });
    expect((await viewerSocket.next((m) => m.type === 'error')).code).toBe('READ_ONLY');

    // Edits are persisted (debounced) and visible over REST.
    let content = '';
    const persistDeadline = Date.now() + 8000;
    while (Date.now() < persistDeadline && !content.includes('from editor two')) {
      await new Promise((r) => setTimeout(r, 300));
      content = JSON.stringify(
        (await api(owner, 'GET', `/api/v1/orgs/${orgSlug}/documents/${doc.id}`)).content,
      );
    }
    expect(content).toContain('from editor one');
    expect(content).toContain('from editor two');
  }, 30_000);
});
