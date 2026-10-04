import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import type { OrgRole, RichTextDoc } from '@nexus/shared';
import type { OrgContext } from '../../src/http/route';
import type { DocPeer, DocSyncHandler } from '../../src/realtime/doc-sync';
import { deriveContent, fromBase64, toBase64 } from '../../src/modules/documents/ydoc';
import type { Api } from '../helpers/app';
import type { OrgFixture } from '../helpers/fixtures';

export const orgPath = (f: OrgFixture) => `/api/v1/orgs/${f.orgId}`;

export async function createPage(
  api: Api,
  f: OrgFixture,
  spaceId: string,
  body: Record<string, unknown> = {},
): Promise<{ id: string; title: string; revision: number; position: number }> {
  const res = await api.post(`${orgPath(f)}/spaces/${spaceId}/documents`, body);
  if (res.statusCode !== 201) throw new Error(`create page failed: ${res.statusCode} ${res.body}`);
  return res.json().data;
}

export async function createSpace(
  api: Api,
  f: OrgFixture,
  body: Record<string, unknown>,
): Promise<{ id: string }> {
  const res = await api.post(`${orgPath(f)}/spaces`, body);
  if (res.statusCode !== 201) throw new Error(`create space failed: ${res.statusCode} ${res.body}`);
  return res.json().data;
}

export const paragraphs = (...texts: string[]): RichTextDoc => ({
  type: 'doc',
  content: texts.map((text) => ({ type: 'paragraph', content: [{ type: 'text', text }] })),
});

export function orgContextFor(f: OrgFixture, userId: string, role: OrgRole): OrgContext {
  return { id: f.orgId, slug: f.slug, name: 'Fixture', role, subject: { userId, role } };
}

export async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 5_000) {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeoutMs) throw new Error('waitFor timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
}

let connectionSeq = 0;

/**
 * A simulated editor speaking y-protocols to the collab engine, like a browser tab with
 * Tiptap + a provider: it owns a Y.Doc, answers sync messages and sends its local edits.
 */
export class SimulatedPeer {
  readonly doc = new Y.Doc();
  readonly awareness = new awarenessProtocol.Awareness(this.doc);
  readonly peer: DocPeer;
  readonly received: Array<{ type: 'doc.sync' | 'doc.awareness'; data: string }> = [];
  private inbox: Array<{ type: 'doc.sync' | 'doc.awareness'; data: string }> = [];
  private outbox: Uint8Array[] = [];

  constructor(
    private readonly engine: DocSyncHandler,
    readonly docId: string,
    org: OrgContext,
    canEdit: boolean,
  ) {
    connectionSeq += 1;
    this.peer = {
      connectionId: `conn-${connectionSeq}`,
      userId: org.subject.userId,
      org,
      canEdit,
      send: (message) => {
        this.inbox.push({ type: message.type, data: message.data });
        this.received.push({ type: message.type, data: message.data });
      },
    };
    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      if (origin !== this) this.outbox.push(update);
    });
  }

  /** Join and complete the initial sync handshake (both directions). */
  async connect(): Promise<void> {
    await this.engine.join(this.docId, this.peer);
    const step1 = encoding.createEncoder();
    syncProtocol.writeSyncStep1(step1, this.doc);
    await this.engine.handleSync(this.docId, this.peer, toBase64(encoding.toUint8Array(step1)));
    await this.process();
  }

  /** Apply everything the server sent; answer step 1 with step 2. */
  async process(): Promise<void> {
    while (this.inbox.length > 0) {
      const message = this.inbox.shift()!;
      const data = fromBase64(message.data);
      if (message.type === 'doc.awareness') {
        awarenessProtocol.applyAwarenessUpdate(this.awareness, data, this);
        continue;
      }
      const reply = encoding.createEncoder();
      syncProtocol.readSyncMessage(decoding.createDecoder(data), reply, this.doc, this);
      if (encoding.length(reply) > 0) {
        await this.engine.handleSync(this.docId, this.peer, toBase64(encoding.toUint8Array(reply)));
      }
    }
  }

  /** Send local edits made since the last push. */
  async push(): Promise<void> {
    const pending = this.outbox.splice(0);
    for (const update of pending) {
      const frame = encoding.createEncoder();
      syncProtocol.writeUpdate(frame, update);
      await this.engine.handleSync(this.docId, this.peer, toBase64(encoding.toUint8Array(frame)));
    }
  }

  async sendAwareness(state: Record<string, unknown>, clientIds?: number[]): Promise<void> {
    this.awareness.setLocalState(state);
    const update = awarenessProtocol.encodeAwarenessUpdate(
      this.awareness,
      clientIds ?? [this.doc.clientID],
    );
    await this.engine.handleAwareness(this.docId, this.peer, toBase64(update));
  }

  /** Insert text at the start of paragraph `index` (creating paragraphs as needed). */
  typeInParagraph(index: number, text: string, at = 0): void {
    const fragment = this.doc.getXmlFragment('default');
    this.doc.transact(() => {
      while (fragment.length <= index) {
        const p = new Y.XmlElement('paragraph');
        p.insert(0, [new Y.XmlText('')]);
        fragment.insert(fragment.length, [p]);
      }
      const paragraph = fragment.get(index) as Y.XmlElement;
      let textNode = paragraph.get(0) as Y.XmlText | undefined;
      if (!(textNode instanceof Y.XmlText)) {
        textNode = new Y.XmlText('');
        paragraph.insert(0, [textNode]);
      }
      textNode.insert(at, text);
    });
  }

  text(): string {
    return deriveContent(this.doc)
      .content.map((n) => (n.content ?? []).map((c) => c.text ?? '').join(''))
      .join('\n');
  }

  async leave(): Promise<void> {
    await this.engine.leave(this.docId, this.peer.connectionId);
    this.awareness.destroy();
  }
}
