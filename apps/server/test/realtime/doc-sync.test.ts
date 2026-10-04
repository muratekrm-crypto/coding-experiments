import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatRoom } from '@nexus/shared/realtime';
import type { DocPeer } from '../../src/realtime/doc-sync';
import { apiClient } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  closeAllClients,
  connect,
  createDocument,
  createSpace,
  settle,
  startRealtimeApp,
  type RealtimeTestApp,
} from './helpers';

/**
 * The collaborative engine (modules/documents/collab.ts) is owned by the documents module; here
 * it is replaced by a recording fake to verify the gateway's side of the DocSyncHandler contract:
 * authorization, canEdit, routing of frames and join/leave bookkeeping.
 */
const engine = vi.hoisted(() => ({
  joins: [] as Array<{ docId: string; peer: DocPeer }>,
  syncs: [] as Array<{ docId: string; connectionId: string; canEdit: boolean; data: string }>,
  awareness: [] as Array<{ docId: string; connectionId: string; data: string }>,
  leaves: [] as Array<{ docId: string; connectionId: string }>,
  closed: 0,
}));

vi.mock('../../src/modules/documents/collab', () => ({
  createCollabService: () => ({
    join: async (docId: string, peer: DocPeer) => {
      engine.joins.push({ docId, peer });
      peer.send({ type: 'doc.sync', docId, data: 'AAE=' }); // "sync step 1"
    },
    handleSync: async (docId: string, peer: DocPeer, data: string) => {
      engine.syncs.push({ docId, connectionId: peer.connectionId, canEdit: peer.canEdit, data });
    },
    handleAwareness: async (docId: string, peer: DocPeer, data: string) => {
      engine.awareness.push({ docId, connectionId: peer.connectionId, data });
    },
    leave: async (docId: string, connectionId: string) => {
      engine.leaves.push({ docId, connectionId });
    },
    close: async () => {
      engine.closed += 1;
    },
  }),
}));

let t: RealtimeTestApp;
let f: OrgFixture;
let docId: string;
let doc: string;
beforeAll(async () => {
  t = await startRealtimeApp();
  f = await createOrgFixture(t, 'RT Docs');
  docId = await createDocument(t, f.orgId, f.spaceId, f.owner.id);
  doc = formatRoom('doc', docId);
});
beforeEach(() => {
  engine.joins.length = 0;
  engine.syncs.length = 0;
  engine.awareness.length = 0;
  engine.leaves.length = 0;
});
afterEach(() => closeAllClients());

describe('document sync delegation', () => {
  it('joins the engine on subscribe with edit rights from the document policy', async () => {
    const owner = await connect(t, f.owner);
    await owner.expectSubscribed(doc);
    expect(await owner.nextOfType('doc.sync')).toEqual({ type: 'doc.sync', docId, data: 'AAE=' });
    const viewer = await connect(t, f.viewer);
    await viewer.expectSubscribed(doc);
    await viewer.nextOfType('doc.sync');

    expect(
      engine.joins.map((j) => [j.docId, j.peer.userId, j.peer.canEdit, j.peer.org.id]),
    ).toEqual([
      [docId, f.owner.id, true, f.orgId],
      [docId, f.viewer.id, false, f.orgId],
    ]);
    // 'subscribed' is sent before the engine's first frame.
    const types = owner.messages.map((m) => m.type);
    expect(types.indexOf('subscribed')).toBeLessThan(types.indexOf('doc.sync'));
  });

  it('routes sync and awareness frames of subscribed peers to the engine', async () => {
    const owner = await connect(t, f.owner);
    const viewer = await connect(t, f.viewer);
    await owner.expectSubscribed(doc);
    await viewer.expectSubscribed(doc);
    owner.send({ type: 'doc.sync', docId, data: 'AQID' });
    viewer.send({ type: 'doc.sync', docId: docId.toUpperCase(), data: 'BAUG' });
    owner.send({ type: 'doc.awareness', docId, data: 'Bw==' });
    await expect.poll(() => engine.syncs.length).toBe(2);
    await expect.poll(() => engine.awareness.length).toBe(1);
    expect(engine.syncs.map((s) => [s.data, s.canEdit])).toEqual([
      ['AQID', true],
      ['BAUG', false], // read-only peers are flagged; the engine drops their updates
    ]);
  });

  it('refuses frames without an active document subscription', async () => {
    const member = await connect(t, f.member);
    member.send({ type: 'doc.sync', docId, data: 'AQID' });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'not_found' });
    const privateSpace = await createSpace(t, f.orgId, {
      visibility: 'private',
      members: [[f.owner.id, 'admin']],
    });
    const hidden = await createDocument(t, f.orgId, privateSpace, f.owner.id);
    await member.expectDenied(formatRoom('doc', hidden));
    member.send({ type: 'doc.awareness', docId: hidden, data: 'AQID' });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'not_found' });
    member.send({ type: 'doc.sync', docId, data: 'not base64!' });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'bad_request' });
    await settle();
    expect(engine.syncs).toEqual([]);
    expect(engine.awareness).toEqual([]);
  });

  it('leaves the engine on unsubscribe and on disconnect', async () => {
    const a = await connect(t, f.owner);
    const b = await connect(t, f.admin);
    await a.expectSubscribed(doc);
    await b.expectSubscribed(doc);
    const [ja, jb] = engine.joins;
    a.send({ type: 'unsubscribe', id: 'u', room: doc });
    await a.nextOfType('unsubscribed');
    b.close();
    await b.closed;
    await expect
      .poll(() => engine.leaves)
      .toEqual(
        expect.arrayContaining([
          { docId, connectionId: ja!.peer.connectionId },
          { docId, connectionId: jb!.peer.connectionId },
        ]),
      );
  });

  it('revocation leaves the engine and silences the peer; role changes refresh canEdit', async () => {
    const g = await createOrgFixture(t, 'RT Docs Revoke');
    const gDocId = await createDocument(t, g.orgId, g.spaceId, g.owner.id);
    const gDoc = formatRoom('doc', gDocId);
    const member = await connect(t, g.member);
    const viewer = await connect(t, g.viewer);
    await member.expectSubscribed(gDoc);
    await viewer.expectSubscribed(gDoc);
    const memberPeer = engine.joins.find((j) => j.peer.userId === g.member.id)!.peer;
    const viewerPeer = engine.joins.find((j) => j.peer.userId === g.viewer.id)!.peer;
    expect(viewerPeer.canEdit).toBe(false);

    const promote = await apiClient(t.app)
      .as(g.owner)
      .patch(`/api/v1/orgs/${g.orgId}/members/${g.viewer.id}`, { role: 'member' });
    expect(promote.statusCode).toBe(200);
    await expect.poll(() => viewerPeer.canEdit).toBe(true);

    const removal = await apiClient(t.app)
      .as(g.owner)
      .delete(`/api/v1/orgs/${g.orgId}/members/${g.member.id}`);
    expect(removal.statusCode).toBe(204);
    await member.nextOfType('unsubscribed', (m) => m.room === gDoc && m.reason === 'revoked');
    await expect
      .poll(() => engine.leaves)
      .toContainEqual({ docId: gDocId, connectionId: memberPeer.connectionId });
    const mark = member.mark();
    memberPeer.send({ type: 'doc.sync', docId: gDocId, data: 'AQID' });
    member.send({ type: 'doc.sync', docId: gDocId, data: 'AQID' });
    expect(await member.nextOfType('error')).toMatchObject({ code: 'not_found' });
    expect(member.since(mark, (m) => m.type === 'doc.sync')).toEqual([]);
  });

  it('flushes the engine on shutdown', async () => {
    const s = await startRealtimeApp();
    const before = engine.closed;
    await s.app.close();
    expect(engine.closed).toBe(before + 1);
  });
});
