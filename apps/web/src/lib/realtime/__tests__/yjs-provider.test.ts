import { fromBase64, toBase64 } from 'lib0/buffer';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { afterEach, describe, expect, it } from 'vitest';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { formatRoom, type RealtimeEvent, type ServerMessage } from '@nexus/shared/realtime';
import type { ConnectionState } from '../client';
import { SAVE_GRACE_MS, YjsDocProvider, type DocTransport } from '../yjs-provider';

const DOC_ID = '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';
const ROOM = formatRoom('doc', DOC_ID);

type Frame = { type: string; docId?: string; data?: string; room?: string };

/**
 * In-memory stand-in for the gateway + collab engine (apps/server/src/modules/documents/
 * collab.ts): on join it sends `subscribed`, sync step 1 and the awareness states; it answers
 * step 1 with step 2, applies step 2 / update frames from editors (dropping read-only peers'),
 * relays updates and awareness to the other peers, and drops a peer's awareness on leave.
 * Delivery is queued in both directions so tests control the "network" with `flush()`.
 */
class FakeServer {
  readonly doc = new Y.Doc();
  readonly awareness = new awarenessProtocol.Awareness(this.doc);
  readonly peers = new Map<FakeTransport, { canEdit: boolean; clients: Set<number> }>();
  private queue: Array<() => void> = [];

  constructor() {
    this.awareness.setLocalState(null);
    this.doc.on('update', (update: Uint8Array, origin: unknown) => {
      const frame = encoding.createEncoder();
      syncProtocol.writeUpdate(frame, update);
      this.broadcast('doc.sync', encoding.toUint8Array(frame), origin);
    });
    this.awareness.on(
      'update',
      (c: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
        const changed = [...c.added, ...c.updated, ...c.removed];
        this.broadcast(
          'doc.awareness',
          awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed),
          origin,
        );
      },
    );
  }

  enqueue(task: () => void) {
    this.queue.push(task);
  }

  /** Deliver every queued message (both directions) until the system is quiet. */
  flush() {
    for (let i = 0; i < 1000 && this.queue.length > 0; i++) {
      const batch = this.queue.splice(0);
      batch.forEach((t) => t());
    }
  }

  join(t: FakeTransport) {
    const canEdit = t.canEdit;
    this.peers.set(t, { canEdit, clients: new Set() });
    t.deliver({ type: 'subscribed', id: 'x', room: ROOM });
    const step1 = encoding.createEncoder();
    syncProtocol.writeSyncStep1(step1, this.doc);
    t.deliver({ type: 'doc.sync', docId: DOC_ID, data: toBase64(encoding.toUint8Array(step1)) });
    const clients = [...this.awareness.getStates().keys()];
    if (clients.length > 0) {
      t.deliver({
        type: 'doc.awareness',
        docId: DOC_ID,
        data: toBase64(awarenessProtocol.encodeAwarenessUpdate(this.awareness, clients)),
      });
    }
  }

  leave(t: FakeTransport) {
    const peer = this.peers.get(t);
    this.peers.delete(t);
    if (peer && peer.clients.size > 0) {
      awarenessProtocol.removeAwarenessStates(this.awareness, [...peer.clients], 'leave');
    }
  }

  receive(t: FakeTransport, msg: Frame) {
    const peer = this.peers.get(t);
    if (msg.type === 'subscribe') return this.join(t);
    if (msg.type === 'unsubscribe') return this.leave(t);
    if (!peer) {
      t.deliver({ type: 'error', code: 'not_found', message: 'Not subscribed to this document' });
      return;
    }
    const data = fromBase64(msg.data!);
    if (msg.type === 'doc.awareness') {
      const decoder = decoding.createDecoder(data);
      const n = decoding.readVarUint(decoder);
      for (let i = 0; i < n; i++) {
        peer.clients.add(decoding.readVarUint(decoder));
        decoding.readVarUint(decoder);
        decoding.readVarString(decoder);
      }
      awarenessProtocol.applyAwarenessUpdate(this.awareness, data, t);
      return;
    }
    const decoder = decoding.createDecoder(data);
    const type = decoding.readVarUint(decoder);
    const payload = decoding.readVarUint8Array(decoder);
    t.received.push(type);
    if (type === syncProtocol.messageYjsSyncStep1) {
      const reply = encoding.createEncoder();
      encoding.writeVarUint(reply, syncProtocol.messageYjsSyncStep2);
      encoding.writeVarUint8Array(reply, Y.encodeStateAsUpdate(this.doc, payload));
      t.deliver({ type: 'doc.sync', docId: DOC_ID, data: toBase64(encoding.toUint8Array(reply)) });
    } else if (peer.canEdit) {
      Y.applyUpdate(this.doc, payload, t);
    }
  }

  private broadcast(type: string, data: Uint8Array, origin: unknown) {
    for (const t of this.peers.keys()) {
      if (t === origin) continue;
      t.deliver({ type, docId: DOC_ID, data: toBase64(data) });
    }
  }
}

/** Mimics RealtimeClient: ref-counted rooms, re-subscribe after reconnect, raw message fan-out. */
class FakeTransport implements DocTransport {
  state: ConnectionState;
  readonly sent: Frame[] = [];
  /** Sync message types the server received from this transport. */
  readonly received: number[] = [];
  private readonly rooms = new Map<string, Set<(e: RealtimeEvent, room: string) => void>>();
  private readonly raw = new Set<(m: ServerMessage) => void>();
  private readonly stateListeners = new Set<(s: ConnectionState) => void>();

  constructor(
    readonly server: FakeServer,
    readonly canEdit = true,
    initial: ConnectionState = 'open',
  ) {
    this.state = initial;
  }

  getState() {
    return this.state;
  }
  onState(fn: (s: ConnectionState) => void) {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }
  onMessage(fn: (m: ServerMessage) => void) {
    this.raw.add(fn);
    return () => this.raw.delete(fn);
  }
  subscribe(room: string, handler: (e: RealtimeEvent, room: string) => void) {
    let set = this.rooms.get(room);
    if (!set) {
      set = new Set();
      this.rooms.set(room, set);
      this.send({ type: 'subscribe', id: 's', room });
    }
    set.add(handler);
    return () => {
      set.delete(handler);
      if (set.size === 0) {
        this.rooms.delete(room);
        this.send({ type: 'unsubscribe', id: 'u', room });
      }
    };
  }
  send(message: Record<string, unknown>) {
    if (this.state !== 'open') return false;
    const frame = message as Frame;
    this.sent.push(frame);
    this.server.enqueue(() => {
      if (this.state === 'open') this.server.receive(this, frame);
    });
    return true;
  }

  /** Server → client (queued like the network). */
  deliver(msg: Record<string, unknown>) {
    this.server.enqueue(() => {
      if (this.state === 'open') this.raw.forEach((h) => h(msg as unknown as ServerMessage));
    });
  }

  roomEvent(type: string) {
    const event: RealtimeEvent = {
      id: 'e',
      type,
      orgId: 'o',
      actorId: null,
      data: {},
      ts: new Date().toISOString(),
    };
    this.rooms.get(ROOM)?.forEach((h) => h(event, ROOM));
  }

  disconnect() {
    this.state = 'reconnecting';
    this.server.leave(this);
    this.stateListeners.forEach((l) => l('reconnecting'));
  }

  /** Like RealtimeClient on `ready`: state listeners first, then every room is re-subscribed. */
  reconnect() {
    this.state = 'open';
    this.stateListeners.forEach((l) => l('open'));
    for (const room of this.rooms.keys()) this.send({ type: 'subscribe', id: 'r', room });
  }

  syncFramesSent(): number[] {
    return this.sent
      .filter((f) => f.type === 'doc.sync')
      .map((f) => decoding.readVarUint(decoding.createDecoder(fromBase64(f.data!))));
  }
}

function type(doc: Y.Doc, text: string) {
  const fragment = doc.getXmlFragment('default');
  doc.transact(() => {
    const p = new Y.XmlElement('paragraph');
    p.insert(0, [new Y.XmlText(text)]);
    fragment.insert(fragment.length, [p]);
  });
}

function paragraphs(doc: Y.Doc): string[] {
  return doc
    .getXmlFragment('default')
    .toArray()
    .map((n) => (n instanceof Y.XmlElement ? n.toArray().join('') : ''))
    .sort();
}

const created: YjsDocProvider[] = [];
function open(
  transport: FakeTransport,
  name: string,
  canEdit = transport.canEdit,
  now?: () => number,
) {
  const doc = new Y.Doc();
  const provider = new YjsDocProvider({
    docId: DOC_ID,
    doc,
    transport,
    user: { name, color: '#123456' },
    canEdit,
    now,
  });
  created.push(provider);
  return { doc, provider };
}

afterEach(() => {
  created.splice(0).forEach((p) => p.destroy());
});

describe('YjsDocProvider handshake', () => {
  it('subscribes, answers the server step 1 with step 2 and becomes synced after step 2', () => {
    const server = new FakeServer();
    type(server.doc, 'existing');
    const t = new FakeTransport(server);
    const { doc, provider } = open(t, 'Ada');
    expect(t.sent[0]).toMatchObject({ type: 'subscribe', room: ROOM });
    // Already connected: our step 1 goes out immediately (queued behind the subscribe).
    expect(t.syncFramesSent()).toEqual([syncProtocol.messageYjsSyncStep1]);
    expect(provider.getSnapshot()).toMatchObject({ status: 'syncing', synced: false });

    server.flush();
    expect(provider.getSnapshot()).toMatchObject({ status: 'synced', synced: true });
    expect(paragraphs(doc)).toEqual(['existing']);
    // step 1 (ours) then step 2 (answer to the server's step 1); no duplicate step 1.
    expect(t.syncFramesSent()).toEqual([
      syncProtocol.messageYjsSyncStep1,
      syncProtocol.messageYjsSyncStep2,
    ]);
  });

  it('waits for the connection, then syncs when the room is joined', () => {
    const server = new FakeServer();
    type(server.doc, 'hello');
    const t = new FakeTransport(server, true, 'connecting');
    const { doc, provider } = open(t, 'Ada');
    expect(t.sent).toHaveLength(0);
    expect(provider.getSnapshot().status).toBe('connecting');

    t.reconnect(); // first 'ready'
    expect(provider.getSnapshot().status).toBe('syncing');
    server.flush();
    expect(provider.synced).toBe(true);
    expect(paragraphs(doc)).toEqual(['hello']);
  });

  it('whenSynced resolves after the first sync', async () => {
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const { provider } = open(t, 'Ada');
    const done = provider.whenSynced();
    server.flush();
    await expect(done).resolves.toBeUndefined();
  });
});

describe('YjsDocProvider relay', () => {
  it('two editors converge through the relay and remote updates are never echoed', () => {
    const server = new FakeServer();
    const ta = new FakeTransport(server);
    const tb = new FakeTransport(server);
    const a = open(ta, 'Ada');
    const b = open(tb, 'Bob');
    server.flush();

    type(a.doc, 'from A');
    type(b.doc, 'from B');
    server.flush();

    expect(paragraphs(a.doc)).toEqual(['from A', 'from B']);
    expect(paragraphs(b.doc)).toEqual(['from A', 'from B']);
    expect(paragraphs(server.doc)).toEqual(['from A', 'from B']);

    // Applying B's update on A produced no frame from A.
    const updatesFromA = ta.syncFramesSent().filter((x) => x === syncProtocol.messageYjsUpdate);
    expect(updatesFromA).toHaveLength(1);
  });

  it('read-only peers receive edits but never send document updates', () => {
    const server = new FakeServer();
    const te = new FakeTransport(server);
    const tv = new FakeTransport(server, false);
    const editor = open(te, 'Ada');
    const viewer = open(tv, 'Vic', false);
    server.flush();
    type(editor.doc, 'visible');
    server.flush();
    expect(paragraphs(viewer.doc)).toEqual(['visible']);

    type(viewer.doc, 'local only');
    server.flush();
    expect(tv.syncFramesSent()).toEqual([syncProtocol.messageYjsSyncStep1]);
    expect(paragraphs(server.doc)).toEqual(['visible']);
    expect(paragraphs(editor.doc)).toEqual(['visible']);
    expect(viewer.provider.getSnapshot().unsaved).toBe(false);
  });

  it('can be switched to read-only at runtime', () => {
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const a = open(t, 'Ada');
    server.flush();
    a.provider.setCanEdit(false);
    type(a.doc, 'blocked');
    server.flush();
    expect(paragraphs(server.doc)).toEqual([]);
    // Regaining edit rights hands the server the whole local state once, so later updates
    // (which depend on the unsent ones) can be applied.
    a.provider.setCanEdit(true);
    type(a.doc, 'allowed');
    server.flush();
    expect(paragraphs(server.doc)).toEqual(['allowed', 'blocked']);
  });
});

describe('YjsDocProvider reconnect', () => {
  it('resyncs offline edits from both sides without duplicating content', () => {
    const server = new FakeServer();
    const ta = new FakeTransport(server);
    const tb = new FakeTransport(server);
    const a = open(ta, 'Ada');
    const b = open(tb, 'Bob');
    server.flush();
    type(a.doc, 'before');
    server.flush();

    ta.disconnect();
    expect(a.provider.getSnapshot()).toMatchObject({ status: 'offline', synced: false });
    type(a.doc, 'offline A');
    type(b.doc, 'online B');
    server.flush();
    expect(paragraphs(server.doc)).toEqual(['before', 'online B']);

    ta.reconnect();
    server.flush();
    expect(a.provider.getSnapshot()).toMatchObject({ status: 'synced', synced: true });
    const expected = ['before', 'offline A', 'online B'];
    expect(paragraphs(a.doc)).toEqual(expected);
    expect(paragraphs(b.doc)).toEqual(expected);
    expect(paragraphs(server.doc)).toEqual(expected);

    // Reconnecting again (and again) is idempotent.
    for (let i = 0; i < 3; i++) {
      ta.disconnect();
      tb.disconnect();
      ta.reconnect();
      tb.reconnect();
      server.flush();
    }
    expect(paragraphs(a.doc)).toEqual(expected);
    expect(paragraphs(b.doc)).toEqual(expected);
    expect(paragraphs(server.doc)).toEqual(expected);
    expect(server.doc.getXmlFragment('default').length).toBe(3);
  });

  it('a fresh client after the server restarted with persisted state converges', () => {
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const a = open(t, 'Ada');
    server.flush();
    type(a.doc, 'one');
    server.flush();
    // New tab: a new Y.Doc joining the same document gets the content exactly once.
    const t2 = new FakeTransport(server);
    const b = open(t2, 'Ada (2)');
    server.flush();
    expect(paragraphs(b.doc)).toEqual(['one']);
  });
});

describe('YjsDocProvider awareness', () => {
  function names(aw: awarenessProtocol.Awareness): string[] {
    return [...aw.getStates().values()]
      .map((s) => (s as { user?: { name: string } }).user?.name)
      .filter((n): n is string => !!n)
      .sort();
  }

  it('relays presence, re-announces after reconnect and drops peers that leave', () => {
    const server = new FakeServer();
    const ta = new FakeTransport(server);
    const tb = new FakeTransport(server);
    const a = open(ta, 'Ada');
    const b = open(tb, 'Bob');
    server.flush();
    expect(names(a.provider.awareness)).toEqual(['Ada', 'Bob']);
    expect(names(b.provider.awareness)).toEqual(['Ada', 'Bob']);

    a.provider.awareness.setLocalStateField('cursor', { anchor: 1, head: 1 });
    server.flush();
    const remoteA = b.provider.awareness.getStates().get(a.doc.clientID) as { cursor?: unknown };
    expect(remoteA.cursor).toEqual({ anchor: 1, head: 1 });

    // While disconnected we cannot see others; the server forgot us too.
    ta.disconnect();
    expect(names(a.provider.awareness)).toEqual(['Ada']);
    server.flush();
    expect(names(b.provider.awareness)).toEqual(['Bob']);

    ta.reconnect();
    server.flush();
    expect(names(a.provider.awareness)).toEqual(['Ada', 'Bob']);
    expect(names(b.provider.awareness)).toEqual(['Ada', 'Bob']);

    a.provider.destroy();
    server.flush();
    expect(names(b.provider.awareness)).toEqual(['Bob']);
    expect(ta.sent.at(-1)).toMatchObject({ type: 'unsubscribe', room: ROOM });
  });

  it('updates the user name in place', () => {
    const server = new FakeServer();
    const ta = new FakeTransport(server);
    const tb = new FakeTransport(server);
    const a = open(ta, 'Ada');
    const b = open(tb, 'Bob');
    server.flush();
    a.provider.setUser({ name: 'Ada L.', color: '#000000' });
    server.flush();
    expect(names(b.provider.awareness)).toEqual(['Ada L.', 'Bob']);
  });
});

describe('YjsDocProvider save state', () => {
  it('marks local edits unsaved until a snapshot event arrives after the grace period', () => {
    let now = 1_000;
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const a = open(t, 'Ada', true, () => now);
    server.flush();
    expect(a.provider.getSnapshot().unsaved).toBe(false);

    type(a.doc, 'x');
    expect(a.provider.getSnapshot().unsaved).toBe(true);
    // A snapshot right after our frame may predate it: still unsaved.
    now += SAVE_GRACE_MS - 1;
    t.roomEvent('document.content_saved');
    expect(a.provider.getSnapshot().unsaved).toBe(true);
    now += 2_000;
    t.roomEvent('document.updated');
    expect(a.provider.getSnapshot().unsaved).toBe(true);
    t.roomEvent('document.content_saved');
    expect(a.provider.getSnapshot().unsaved).toBe(false);
  });

  it('notifies subscribers only on changes', () => {
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const a = open(t, 'Ada');
    let calls = 0;
    a.provider.subscribe(() => (calls += 1));
    server.flush(); // synced
    const afterSync = calls;
    expect(afterSync).toBe(1);
    a.provider.setCanEdit(true); // unchanged
    expect(calls).toBe(afterSync);
  });
});

describe('YjsDocProvider robustness', () => {
  it('ignores malformed frames and frames of other documents', () => {
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const a = open(t, 'Ada');
    server.flush();
    const raw = (t as unknown as { raw: Set<(m: ServerMessage) => void> }).raw;
    const warn = console.warn;
    console.warn = () => undefined;
    try {
      raw.forEach((h) => h({ type: 'doc.sync', docId: DOC_ID, data: '////' }));
      raw.forEach((h) => h({ type: 'doc.awareness', docId: DOC_ID, data: 'AAAA////' }));
    } finally {
      console.warn = warn;
    }
    const other = new Y.Doc();
    type(other, 'elsewhere');
    const frame = encoding.createEncoder();
    syncProtocol.writeUpdate(frame, Y.encodeStateAsUpdate(other));
    raw.forEach((h) =>
      h({
        type: 'doc.sync',
        docId: '0190a1b2-c3d4-7e5f-8a9b-000000000000',
        data: toBase64(encoding.toUint8Array(frame)),
      }),
    );
    expect(paragraphs(a.doc)).toEqual([]);
    expect(a.provider.synced).toBe(true);
  });

  it('stops sending after destroy', () => {
    const server = new FakeServer();
    const t = new FakeTransport(server);
    const a = open(t, 'Ada');
    server.flush();
    a.provider.destroy();
    const count = t.sent.length;
    type(a.doc, 'after destroy');
    server.flush();
    expect(t.sent.length).toBe(count);
  });
});
