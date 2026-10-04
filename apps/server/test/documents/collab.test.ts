import { count, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { CollabEngine, collabFor, createCollabService } from '../../src/modules/documents/collab';
import {
  deriveContent,
  encodeAwarenessEntries,
  fromBase64,
  loadYDoc,
  toBase64,
} from '../../src/modules/documents/ydoc';
import { AppError } from '../../src/lib/errors';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { SimulatedPeer, createPage, orgContextFor, orgPath, paragraphs, waitFor } from './helpers';

let t: TestApp;
let f: OrgFixture;
let other: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  [f, other] = await Promise.all([createOrgFixture(t, 'Collab'), createOrgFixture(t, 'Other')]);
});

const api = () => apiClient(t.app);
const memberOrg = () => orgContextFor(f, f.member.id, 'member');
const adminOrg = () => orgContextFor(f, f.admin.id, 'admin');
const viewerOrg = () => orgContextFor(f, f.viewer.id, 'viewer');

const fastEngine = (instanceId: string) =>
  new CollabEngine(t.ctx, {
    instanceId,
    snapshotDebounceMs: 30,
    snapshotMaxWaitMs: 150,
    unloadDelayMs: 0,
  });

async function docRow(id: string) {
  const [row] = await t.ctx.db.select().from(schema.documents).where(eq(schema.documents.id, id));
  return row!;
}

async function pendingUpdates(id: string): Promise<number> {
  const [r] = await t.ctx.db
    .select({ n: count() })
    .from(schema.documentUpdates)
    .where(eq(schema.documentUpdates.documentId, id));
  return Number(r!.n);
}

async function withEngines(
  ids: string[],
  fn: (...engines: CollabEngine[]) => Promise<void>,
): Promise<void> {
  const engines = ids.map(fastEngine);
  try {
    await fn(...engines);
  } finally {
    await Promise.all(engines.map((e) => e.close()));
  }
}

describe('collaborative editing engine', () => {
  it('converges two peers with concurrent edits and persists a snapshot', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {
      content: paragraphs('hello'),
    });
    await withEngines(['A'], async (engine) => {
      const a = new SimulatedPeer(engine, page.id, memberOrg(), true);
      const b = new SimulatedPeer(engine, page.id, adminOrg(), true);
      await a.connect();
      await b.connect();
      expect(a.text()).toBe('hello');
      expect(b.text()).toBe('hello');

      // Both edit the same paragraph before seeing each other's change.
      a.typeInParagraph(0, 'A:', 0);
      b.typeInParagraph(0, ' B', 5);
      await Promise.all([a.push(), b.push()]);
      await a.process();
      await b.process();
      expect(a.text()).toBe('A:hello B');
      expect(b.text()).toBe('A:hello B');
      expect(deriveContent(loadYDoc([engine.liveState(page.id)]))).toEqual(paragraphs('A:hello B'));

      await waitFor(async () => (await docRow(page.id)).revision > 0);
      await engine.flush(page.id);
      const row = await docRow(page.id);
      expect(row.content).toEqual(paragraphs('A:hello B'));
      expect(row.contentText).toBe('A:hello B');
      expect([f.member.id, f.admin.id]).toContain(row.updatedById);
      expect(await pendingUpdates(page.id)).toBe(0);
    });
  });

  it('drops edits from read-only peers but keeps them in sync', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {
      content: paragraphs('base'),
    });
    await withEngines(['RO'], async (engine) => {
      const editor = new SimulatedPeer(engine, page.id, memberOrg(), true);
      const viewer = new SimulatedPeer(engine, page.id, viewerOrg(), false);
      await editor.connect();
      await viewer.connect();
      const editorFrames = editor.received.length;

      viewer.typeInParagraph(0, 'vandalism ');
      await viewer.push();
      await editor.process();
      expect(editor.received.length).toBe(editorFrames);
      expect(deriveContent(loadYDoc([engine.liveState(page.id)]))).toEqual(paragraphs('base'));
      expect(await pendingUpdates(page.id)).toBe(0);

      editor.typeInParagraph(0, 'ok ');
      await editor.push();
      await viewer.process();
      // The viewer still receives edits (its own rejected change only exists locally).
      expect(viewer.text()).toContain('ok ');
      expect(editor.text()).toBe('ok base');
    });
    expect((await docRow(page.id)).content).toEqual(paragraphs('ok base'));
  });

  it('persists every accepted update immediately and reloads the same content', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, { content: paragraphs('one') });
    const slow = new CollabEngine(t.ctx, {
      instanceId: 'slow',
      snapshotDebounceMs: 60_000,
      snapshotMaxWaitMs: 60_000,
    });
    try {
      const peer = new SimulatedPeer(slow, page.id, memberOrg(), true);
      await peer.connect();
      peer.typeInParagraph(1, 'two');
      await peer.push();
      // No snapshot yet, but the increment is durable (as if this instance crashed now).
      await waitFor(async () => (await pendingUpdates(page.id)) > 0);
      expect((await docRow(page.id)).revision).toBe(0);
      await withEngines(['reload'], async (fresh) => {
        const reader = new SimulatedPeer(fresh, page.id, adminOrg(), true);
        await reader.connect();
        expect(reader.text()).toBe('one\ntwo');
        await reader.leave();
      });
    } finally {
      await slow.close();
    }
    // close() flushed the snapshot.
    expect((await docRow(page.id)).content).toEqual(paragraphs('one', 'two'));
  });

  it('flushes and unloads when the last peer leaves; a reload sees the same state', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, { content: paragraphs('x') });
    await withEngines(['U1', 'U2'], async (first, second) => {
      const peer = new SimulatedPeer(first, page.id, memberOrg(), true);
      await peer.connect();
      peer.typeInParagraph(0, 'y');
      await peer.push();
      const before = peer.text();
      await peer.leave();
      await waitFor(() => !first.isLoaded(page.id));
      expect(await pendingUpdates(page.id)).toBe(0);
      expect((await docRow(page.id)).content).toEqual(paragraphs(before));

      const again = new SimulatedPeer(second, page.id, memberOrg(), true);
      await again.connect();
      expect(again.text()).toBe(before);
      await again.leave();
    });
  });

  it('relays edits between API instances through Redis', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {
      content: paragraphs('relay'),
    });
    await withEngines(['R1', 'R2'], async (one, two) => {
      const a = new SimulatedPeer(one, page.id, memberOrg(), true);
      const b = new SimulatedPeer(two, page.id, adminOrg(), true);
      await a.connect();
      await b.connect();
      a.typeInParagraph(0, '>> ');
      await a.push();
      await waitFor(async () => {
        await b.process();
        return b.text() === '>> relay';
      });
      b.typeInParagraph(0, '!', 8);
      await b.push();
      await waitFor(async () => {
        await a.process();
        return a.text() === '>> relay!';
      });
    });
    expect((await docRow(page.id)).content).toEqual(paragraphs('>> relay!'));
  });

  it('relays awareness, rejects spoofed client ids and clears state on leave', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {});
    await withEngines(['AW'], async (engine) => {
      const a = new SimulatedPeer(engine, page.id, memberOrg(), true);
      const b = new SimulatedPeer(engine, page.id, viewerOrg(), false);
      await a.connect();
      await b.connect();
      await a.sendAwareness({ user: { name: 'Ada' }, cursor: 1 });
      await b.process();
      expect(b.awareness.getStates().get(a.doc.clientID)).toEqual({
        user: { name: 'Ada' },
        cursor: 1,
      });

      // Another connection forges an update for A's client id with a newer clock.
      const spoof = new SimulatedPeer(engine, page.id, viewerOrg(), false);
      await spoof.connect();
      const forged = encodeAwarenessEntries([
        {
          clientID: a.doc.clientID,
          clock: 1_000,
          state: JSON.stringify({ user: { name: 'Mallory' } }),
        },
      ]);
      const framesBefore = b.received.length;
      await engine.handleAwareness(page.id, spoof.peer, toBase64(forged));
      await b.process();
      expect(b.received.length).toBe(framesBefore);
      expect(b.awareness.getStates().get(a.doc.clientID)).toEqual({
        user: { name: 'Ada' },
        cursor: 1,
      });
      // Its own client id is accepted.
      await spoof.sendAwareness({ user: { name: 'Spoof' } });
      await b.process();
      expect(b.awareness.getStates().get(spoof.doc.clientID)).toEqual({ user: { name: 'Spoof' } });

      await a.leave();
      await b.process();
      expect(b.awareness.getStates().has(a.doc.clientID)).toBe(false);
      await spoof.leave();
      await b.leave();
    });
  });

  it('applies REST content replacement to live editors (local and remote instances)', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {
      content: paragraphs('live'),
    });
    const shared = collabFor(t.ctx);
    expect(createCollabService(t.ctx)).toBe(shared);
    try {
      await withEngines(['remote'], async (remote) => {
        const local = new SimulatedPeer(shared, page.id, memberOrg(), true);
        const far = new SimulatedPeer(remote, page.id, adminOrg(), true);
        await local.connect();
        await far.connect();
        local.typeInParagraph(0, 'typed ');
        await local.push();

        const res = await api()
          .as(f.member)
          .put(`${orgPath(f)}/documents/${page.id}/content`, {
            content: paragraphs('typed live', 'from REST'),
          });
        expect(res.statusCode).toBe(200);
        await local.process();
        expect(local.text()).toBe('typed live\nfrom REST');
        await waitFor(async () => {
          await far.process();
          return far.text() === 'typed live\nfrom REST';
        });

        // The persisted Yjs state matches what editors see.
        const row = await docRow(page.id);
        expect(deriveContent(loadYDoc([row.ydocState]))).toEqual(
          paragraphs('typed live', 'from REST'),
        );
        await local.leave();
        await far.leave();
      });
    } finally {
      await shared.close();
    }
    expect(collabFor(t.ctx)).not.toBe(shared);
    await collabFor(t.ctx).close();
  });

  it('restoring a version reaches live editors', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, { content: paragraphs('v1') });
    const version = await api()
      .as(f.member)
      .post(`${orgPath(f)}/documents/${page.id}/versions`);
    const shared = collabFor(t.ctx);
    try {
      const peer = new SimulatedPeer(shared, page.id, memberOrg(), true);
      await peer.connect();
      peer.typeInParagraph(0, 'changed ');
      await peer.push();
      await shared.flush(page.id);
      expect((await docRow(page.id)).content).toEqual(paragraphs('changed v1'));

      const res = await api()
        .as(f.member)
        .post(`${orgPath(f)}/documents/${page.id}/versions/${version.json().data.id}/restore`);
      expect(res.statusCode).toBe(200);
      await peer.process();
      expect(peer.text()).toBe('v1');
      await peer.leave();
    } finally {
      await shared.close();
    }
  });

  it('archived documents reject live edits', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {
      content: paragraphs('keep'),
    });
    const shared = collabFor(t.ctx);
    try {
      const peer = new SimulatedPeer(shared, page.id, memberOrg(), true);
      await peer.connect();
      await api()
        .as(f.member)
        .post(`${orgPath(f)}/documents/${page.id}/archive`);
      peer.typeInParagraph(0, 'late ');
      await peer.push();
      expect(deriveContent(loadYDoc([shared.liveState(page.id)]))).toEqual(paragraphs('keep'));
      await peer.leave();
    } finally {
      await shared.close();
    }
  });

  it('initializes legacy documents once even when two instances open them concurrently', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {});
    await t.ctx.db
      .update(schema.documents)
      .set({ ydocState: null, content: paragraphs('legacy body') })
      .where(eq(schema.documents.id, page.id));
    await withEngines(['L1', 'L2'], async (one, two) => {
      const a = new SimulatedPeer(one, page.id, memberOrg(), true);
      const b = new SimulatedPeer(two, page.id, adminOrg(), true);
      await Promise.all([a.connect(), b.connect()]);
      expect(a.text()).toBe('legacy body');
      expect(b.text()).toBe('legacy body');
      a.typeInParagraph(0, '+');
      await a.push();
      await waitFor(async () => {
        await b.process();
        return b.text() === '+legacy body';
      });
    });
    expect((await docRow(page.id)).content).toEqual(paragraphs('+legacy body'));
  });

  it('rejects peers of other organizations, unjoined sync and malformed frames', async () => {
    const page = await createPage(api().as(f.member), f, f.spaceId, {});
    await withEngines(['V'], async (engine) => {
      const outsider = new SimulatedPeer(
        engine,
        page.id,
        orgContextFor(other, other.owner.id, 'owner'),
        true,
      );
      await expect(outsider.connect()).rejects.toMatchObject({ status: 404 });

      const peer = new SimulatedPeer(engine, page.id, memberOrg(), true);
      await expect(engine.handleSync(page.id, peer.peer, 'AAA=')).rejects.toBeInstanceOf(AppError);
      await peer.connect();
      await expect(engine.handleSync(page.id, peer.peer, '////')).rejects.toMatchObject({
        status: 400,
      });
      await expect(engine.handleAwareness(page.id, peer.peer, 'AQ==')).rejects.toMatchObject({
        status: 400,
      });
      // The first frame a peer receives is sync step 1 (message type 0).
      expect(fromBase64(peer.received[0]!.data)[0]).toBe(0);
      await peer.leave();
    });
  });
});
