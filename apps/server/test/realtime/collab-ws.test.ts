import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formatRoom } from '@nexus/shared/realtime';
import { collabFor } from '../../src/modules/documents/collab';
import { fromBase64, toBase64 } from '../../src/modules/documents/ydoc';
import { apiClient, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  closeAllClients,
  connect,
  createDocument,
  settle,
  startRealtimeApp,
  type RealtimeTestApp,
  type WsClient,
} from './helpers';

/**
 * End-to-end collaborative editing: real WebSocket gateway + real Yjs engine (no mocks).
 * Each "browser" owns a Y.Doc and speaks y-protocols through `doc.sync` frames.
 */
class WsEditor {
  readonly doc = new Y.Doc();
  private seen = 0;

  private constructor(
    readonly client: WsClient,
    readonly docId: string,
  ) {
    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin === this) return;
      const frame = encoding.createEncoder();
      syncProtocol.writeUpdate(frame, update);
      this.client.send({ type: 'doc.sync', docId, data: toBase64(encoding.toUint8Array(frame)) });
    });
  }

  static async open(t: RealtimeTestApp, user: TestUser, docId: string): Promise<WsEditor> {
    const client = await connect(t, user);
    await client.expectSubscribed(formatRoom('doc', docId));
    const editor = new WsEditor(client, docId);
    const step1 = encoding.createEncoder();
    syncProtocol.writeSyncStep1(step1, editor.doc);
    client.send({ type: 'doc.sync', docId, data: toBase64(encoding.toUint8Array(step1)) });
    return editor;
  }

  /** Apply every doc.sync frame received so far, answering sync step 1 with step 2. */
  pump(): void {
    const frames = this.client.messages.slice(this.seen);
    this.seen = this.client.messages.length;
    for (const m of frames) {
      if (m.type !== 'doc.sync') continue;
      const reply = encoding.createEncoder();
      syncProtocol.readSyncMessage(
        decoding.createDecoder(fromBase64(m.data)),
        reply,
        this.doc,
        this,
      );
      if (encoding.length(reply) > 0) {
        this.client.send({
          type: 'doc.sync',
          docId: this.docId,
          data: toBase64(encoding.toUint8Array(reply)),
        });
      }
    }
  }

  type(text: string): void {
    const fragment = this.doc.getXmlFragment('default');
    this.doc.transact(() => {
      const p = new Y.XmlElement('paragraph');
      p.insert(0, [new Y.XmlText(text)]);
      fragment.insert(fragment.length, [p]);
    });
  }

  paragraphs(): string[] {
    return this.doc
      .getXmlFragment('default')
      .toArray()
      .map((n) =>
        n instanceof Y.XmlElement
          ? n
              .toArray()
              .map((c) => c.toString())
              .join('')
          : '',
      )
      .filter((p) => p.length > 0) // new documents start with one empty paragraph
      .sort();
  }
}

async function until(check: () => boolean, label: string, timeoutMs = 5_000): Promise<void> {
  const start = Date.now();
  while (!check()) {
    if (Date.now() - start > timeoutMs) throw new Error(`timed out waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

let t: RealtimeTestApp;
let f: OrgFixture;
beforeAll(async () => {
  t = await startRealtimeApp();
  f = await createOrgFixture(t, 'Collab WS');
});
afterEach(() => closeAllClients());
afterAll(async () => {
  await collabFor(t.ctx).close();
});

describe('collaborative editing over WebSocket', () => {
  it('two editors converge, a viewer receives edits but cannot write, and content persists', async () => {
    const docId = await createDocument(t, f.orgId, f.spaceId, f.owner.id);
    const a = await WsEditor.open(t, f.owner, docId);
    const b = await WsEditor.open(t, f.member, docId);
    const viewer = await WsEditor.open(t, f.viewer, docId);
    await settle();
    [a, b, viewer].forEach((e) => e.pump());

    a.type('from A');
    b.type('from B');
    await until(() => {
      [a, b, viewer].forEach((e) => e.pump());
      return [a, b, viewer].every((e) => e.paragraphs().length === 2);
    }, 'convergence');
    expect(a.paragraphs()).toEqual(['from A', 'from B']);
    expect(b.paragraphs()).toEqual(a.paragraphs());
    expect(viewer.paragraphs()).toEqual(a.paragraphs());

    // A read-only peer's local edit is dropped by the engine and never reaches others.
    viewer.type('viewer edit');
    await settle(300);
    a.pump();
    b.pump();
    expect(a.paragraphs()).toEqual(['from A', 'from B']);
    expect(b.paragraphs()).toEqual(['from A', 'from B']);

    // Flushed snapshot is visible to REST readers.
    await collabFor(t.ctx).flush(docId);
    const res = await apiClient(t.app)
      .as(f.member)
      .get(`/api/v1/orgs/${f.orgId}/documents/${docId}/content`);
    expect(res.statusCode).toBe(200);
    const text = JSON.stringify(res.json().data.content);
    expect(text).toContain('from A');
    expect(text).toContain('from B');
    expect(text).not.toContain('viewer edit');
  });
});
