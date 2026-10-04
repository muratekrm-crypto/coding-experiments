import { randomUUID } from 'node:crypto';
import type { Redis } from 'ioredis';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { schema } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { isForeignKeyViolation } from '../../lib/db-errors';
import { AppError, NotFoundError } from '../../lib/errors';
import type { DocPeer, DocSyncHandler } from '../../realtime/doc-sync';
import { onContentSaved } from './events';
import {
  ensureYState,
  lockDocumentState,
  readDocumentState,
  readPendingUpdates,
  writeSnapshot,
} from './persistence';
import {
  decodeAwarenessUpdate,
  deriveContent,
  encodeAwarenessEntries,
  fromBase64,
  toBase64,
} from './ydoc';

/**
 * Collaborative editing engine (Yjs), behind the gateway's DocSyncHandler contract.
 *
 * Per open document an instance keeps one in-memory Y.Doc + Awareness:
 *  - join: the document is loaded from documents.ydoc_state + document_updates (initialized
 *    once from the content JSON for pre-Yjs rows), then the peer receives sync step 1 and the
 *    current awareness states.
 *  - sync: step 1 is answered with step 2; step 2 / update frames from editors are applied,
 *    relayed to the other local peers and to other API instances (Redis channel
 *    `collab:<docId>`, own messages ignored), and appended to document_updates. Frames that
 *    modify the document from read-only peers are dropped.
 *  - snapshots are debounced (≈2 s, at most every 10 s while typing continues): ydoc_state,
 *    the sanitized content projection, content_text, revision++ and updated_by are written and
 *    the folded increments deleted.
 *  - when the last local peer leaves, pending state is flushed and the document unloaded.
 *
 * REST writes (content replacement, version restore) are persisted by their own transaction
 * and handed to `applyCommitted`, which merges them into a live document and relays them.
 */

export const COLLAB_CHANNEL_PREFIX = 'collab:';

/** Awareness client ids a single connection may own (one per open editor tab is typical). */
const MAX_AWARENESS_CLIENTS_PER_PEER = 8;

type Origin =
  | { kind: 'peer'; connectionId: string; userId: string }
  | { kind: 'leave'; connectionId: string }
  | { kind: 'relay' }
  | { kind: 'db' }
  | { kind: 'committed' };

const ORIGIN_RELAY: Origin = { kind: 'relay' };
const ORIGIN_DB: Origin = { kind: 'db' };
const ORIGIN_COMMITTED: Origin = { kind: 'committed' };

function isOrigin(value: unknown): value is Origin {
  return typeof value === 'object' && value !== null && 'kind' in value;
}

interface PeerState {
  peer: DocPeer;
  clientIds: Set<number>;
}

interface Entry {
  docId: string;
  orgId: string;
  doc: Y.Doc;
  awareness: awarenessProtocol.Awareness;
  peers: Map<string, PeerState>;
  /** Awareness client id → owning local connection id, or 'remote' (another instance). */
  clientOwners: Map<number, string>;
  /** documents.revision this memory state is known to contain. */
  revision: number;
  /** Archived documents are read-only for everyone. */
  readOnly: boolean;
  deleted: boolean;
  dirty: boolean;
  firstDirtyAt: number | null;
  lastEditorId: string | null;
  pendingAppends: Array<{ update: Uint8Array; userId: string }>;
  appendScheduled: boolean;
  snapshotTimer: NodeJS.Timeout | null;
  unloadTimer: NodeJS.Timeout | null;
  /** Serializes persistence work (appends, snapshots, unload) per document. */
  queue: Promise<void>;
}

interface RelayMessage {
  /** Publishing instance. */
  i: string;
  /** u = document update, a = awareness update. */
  k: 'u' | 'a';
  d: string;
}

export interface CollabOptions {
  /** Quiet period before a snapshot is written. */
  snapshotDebounceMs?: number;
  /** Upper bound between the first unsaved edit and its snapshot while edits keep coming. */
  snapshotMaxWaitMs?: number;
  /** Grace period before an unused document is unloaded (a reload re-joins cheaply). */
  unloadDelayMs?: number;
  /** Identity on the Redis relay (defaults to a random id). */
  instanceId?: string;
}

export class CollabEngine implements DocSyncHandler {
  readonly instanceId: string;
  private readonly options: Required<Omit<CollabOptions, 'instanceId'>>;
  private readonly entries = new Map<string, Entry>();
  private readonly loading = new Map<string, Promise<Entry>>();
  /** Relay messages received while a document is still loading. */
  private readonly early = new Map<string, RelayMessage[]>();
  private subscriber: Redis | null = null;
  private closed = false;

  constructor(
    private readonly ctx: AppContext,
    options: CollabOptions = {},
  ) {
    this.instanceId = options.instanceId ?? randomUUID();
    this.options = {
      snapshotDebounceMs: options.snapshotDebounceMs ?? 2_000,
      snapshotMaxWaitMs: options.snapshotMaxWaitMs ?? 10_000,
      unloadDelayMs: options.unloadDelayMs ?? 5_000,
    };
  }

  // ------------------------------------------------------------------- DocSyncHandler API

  async join(docId: string, peer: DocPeer): Promise<void> {
    if (this.closed) throw new AppError('service_unavailable', 'Collaboration is shutting down');
    const entry = await this.acquire(docId, peer.org.id);
    if (entry.unloadTimer) {
      clearTimeout(entry.unloadTimer);
      entry.unloadTimer = null;
    }
    entry.peers.set(peer.connectionId, { peer, clientIds: new Set() });

    const step1 = encoding.createEncoder();
    syncProtocol.writeSyncStep1(step1, entry.doc);
    this.send(peer, 'doc.sync', docId, encoding.toUint8Array(step1));

    const clients = [...entry.awareness.getStates().keys()];
    if (clients.length > 0) {
      this.send(
        peer,
        'doc.awareness',
        docId,
        awarenessProtocol.encodeAwarenessUpdate(entry.awareness, clients),
      );
    }
  }

  async handleSync(docId: string, peer: DocPeer, data: string): Promise<void> {
    const entry = this.joined(docId, peer);
    const decoder = decoding.createDecoder(fromBase64(data));
    let messageType: number;
    let payload: Uint8Array;
    try {
      messageType = decoding.readVarUint(decoder);
      payload = decoding.readVarUint8Array(decoder);
    } catch {
      throw new AppError('bad_request', 'Malformed sync message');
    }
    switch (messageType) {
      case syncProtocol.messageYjsSyncStep1: {
        const reply = encoding.createEncoder();
        encoding.writeVarUint(reply, syncProtocol.messageYjsSyncStep2);
        let diff: Uint8Array;
        try {
          diff = Y.encodeStateAsUpdate(entry.doc, payload);
        } catch {
          throw new AppError('bad_request', 'Malformed state vector');
        }
        encoding.writeVarUint8Array(reply, diff);
        this.send(peer, 'doc.sync', docId, encoding.toUint8Array(reply));
        return;
      }
      case syncProtocol.messageYjsSyncStep2:
      case syncProtocol.messageYjsUpdate: {
        if (!peer.canEdit || entry.readOnly || entry.deleted) {
          this.ctx.logger.debug(
            { docId, connectionId: peer.connectionId },
            'dropped update from read-only peer',
          );
          return;
        }
        try {
          Y.applyUpdate(entry.doc, payload, {
            kind: 'peer',
            connectionId: peer.connectionId,
            userId: peer.userId,
          } satisfies Origin);
        } catch (err) {
          if (err instanceof AppError) throw err;
          throw new AppError('bad_request', 'Malformed document update');
        }
        return;
      }
      default:
        throw new AppError('bad_request', 'Unknown sync message type');
    }
  }

  async handleAwareness(docId: string, peer: DocPeer, data: string): Promise<void> {
    const entry = this.joined(docId, peer);
    const state = entry.peers.get(peer.connectionId)!;
    let decoded;
    try {
      decoded = decodeAwarenessUpdate(fromBase64(data));
    } catch {
      throw new AppError('bad_request', 'Malformed awareness message');
    }
    // A peer may only speak for awareness clients it owns (no spoofing other cursors).
    const accepted = decoded.filter((e) => {
      const owner = entry.clientOwners.get(e.clientID);
      if (owner === peer.connectionId) return true;
      if (owner !== undefined && owner !== 'remote') return false;
      if (state.clientIds.size >= MAX_AWARENESS_CLIENTS_PER_PEER) return false;
      entry.clientOwners.set(e.clientID, peer.connectionId);
      state.clientIds.add(e.clientID);
      return true;
    });
    if (accepted.length === 0) return;
    awarenessProtocol.applyAwarenessUpdate(entry.awareness, encodeAwarenessEntries(accepted), {
      kind: 'peer',
      connectionId: peer.connectionId,
      userId: peer.userId,
    } satisfies Origin);
  }

  async leave(docId: string, connectionId: string): Promise<void> {
    const entry = this.entries.get(docId);
    const state = entry?.peers.get(connectionId);
    if (!entry || !state) return;
    entry.peers.delete(connectionId);
    const owned = [...state.clientIds].filter((id) => entry.clientOwners.get(id) === connectionId);
    for (const id of owned) entry.clientOwners.delete(id);
    if (owned.length > 0) {
      awarenessProtocol.removeAwarenessStates(entry.awareness, owned, {
        kind: 'leave',
        connectionId,
      } satisfies Origin);
    }
    if (entry.peers.size === 0) this.scheduleUnload(entry);
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await Promise.allSettled([...this.loading.values()]);
    await Promise.allSettled(
      [...this.entries.values()].map((entry) =>
        this.enqueue(entry, async () => {
          await this.flushEntry(entry);
          this.destroyEntry(entry);
        }),
      ),
    );
    const sub = this.subscriber;
    this.subscriber = null;
    if (sub) {
      try {
        await sub.quit();
      } catch {
        sub.disconnect();
      }
    }
    if (shared.get(this.ctx) === this) shared.delete(this.ctx);
  }

  // ------------------------------------------------------------- module-internal API

  /** Is the document open on this instance? */
  isLoaded(docId: string): boolean {
    return this.entries.has(docId);
  }

  /** Encoded in-memory state of a live document (null when not loaded here). */
  liveState(docId: string): Uint8Array | null {
    const entry = this.entries.get(docId);
    return entry && !entry.deleted ? Y.encodeStateAsUpdate(entry.doc) : null;
  }

  /** Write pending edits of a live document now (before versioning / reading back). */
  async flush(docId: string): Promise<void> {
    const entry = this.entries.get(docId);
    if (!entry) return;
    await this.enqueue(entry, () => this.flushEntry(entry));
  }

  /**
   * A REST write already persisted `update` at `revision`: merge it into the live document
   * (broadcasting to local peers) and relay it to other instances.
   */
  async applyCommitted(docId: string, update: Uint8Array, revision: number): Promise<void> {
    if (update.byteLength === 0) return;
    const entry = this.entries.get(docId);
    if (entry && !entry.deleted) {
      Y.applyUpdate(entry.doc, update, ORIGIN_COMMITTED);
      if (entry.revision === revision - 1) entry.revision = revision;
    } else {
      // Loading right now: our own relay message would be ignored, so buffer it directly.
      this.early.get(docId)?.push({ i: 'local', k: 'u', d: toBase64(update) });
    }
    await this.publish(docId, 'u', update);
  }

  /** Archive / restore: archived documents accept no edits. */
  setReadOnly(docIds: readonly string[], readOnly: boolean): void {
    for (const id of docIds) {
      const entry = this.entries.get(id);
      if (entry) entry.readOnly = readOnly;
    }
  }

  /** Hard-deleted documents: stop persisting (the gateway removes the peers). */
  forget(docIds: readonly string[]): void {
    for (const id of docIds) {
      const entry = this.entries.get(id);
      if (entry) this.markDeleted(entry);
    }
  }

  // ------------------------------------------------------------------------- loading

  private joined(docId: string, peer: DocPeer): Entry {
    const entry = this.entries.get(docId);
    if (!entry || !entry.peers.has(peer.connectionId) || entry.orgId !== peer.org.id) {
      throw new AppError('bad_request', 'Join the document before syncing');
    }
    return entry;
  }

  private async acquire(docId: string, orgId: string): Promise<Entry> {
    const existing = this.entries.get(docId);
    if (existing) {
      if (existing.orgId !== orgId) throw new NotFoundError('Document');
      return existing;
    }
    const key = `${orgId}:${docId}`;
    let pending = this.loading.get(key);
    if (!pending) {
      pending = this.load(docId, orgId).finally(() => this.loading.delete(key));
      this.loading.set(key, pending);
    }
    return pending;
  }

  private async load(docId: string, orgId: string): Promise<Entry> {
    // Tenant check (and one-time Yjs initialization) before touching shared relay state.
    await ensureYState(this.ctx, orgId, docId);
    // Subscribe before reading the database so no relayed update can fall in between.
    this.early.set(docId, []);
    await this.subscribe(docId);
    try {
      const { row, pending } = await readDocumentState(this.ctx, orgId, docId);
      const doc = new Y.Doc();
      doc.transact(() => {
        if (row.ydocState) Y.applyUpdate(doc, row.ydocState);
        for (const u of pending.updates) Y.applyUpdate(doc, u);
      }, ORIGIN_DB);
      const awareness = new awarenessProtocol.Awareness(doc);
      awareness.setLocalState(null); // the server is not a participant
      const entry: Entry = {
        docId,
        orgId,
        doc,
        awareness,
        peers: new Map(),
        clientOwners: new Map(),
        revision: row.revision,
        readOnly: row.archivedAt !== null,
        deleted: false,
        dirty: false,
        firstDirtyAt: null,
        lastEditorId: null,
        pendingAppends: [],
        appendScheduled: false,
        snapshotTimer: null,
        unloadTimer: null,
        queue: Promise.resolve(),
      };
      doc.on('update', (update: Uint8Array, origin: unknown) =>
        this.onDocUpdate(entry, update, isOrigin(origin) ? origin : null),
      );
      awareness.on(
        'update',
        (changes: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) =>
          this.onAwarenessUpdate(entry, changes, isOrigin(origin) ? origin : null),
      );
      this.entries.set(docId, entry);
      for (const message of this.early.get(docId) ?? []) this.applyRelay(entry, message);
      return entry;
    } catch (err) {
      await this.unsubscribe(docId);
      throw err;
    } finally {
      this.early.delete(docId);
    }
  }

  // --------------------------------------------------------------------------- events

  private onDocUpdate(entry: Entry, update: Uint8Array, origin: Origin | null): void {
    const from = origin?.kind === 'peer' ? origin.connectionId : null;
    const frame = encoding.createEncoder();
    syncProtocol.writeUpdate(frame, update);
    this.broadcast(entry, 'doc.sync', encoding.toUint8Array(frame), from);
    if (origin?.kind !== 'peer') return;
    void this.publish(entry.docId, 'u', update);
    entry.pendingAppends.push({ update, userId: origin.userId });
    entry.lastEditorId = origin.userId;
    this.scheduleAppend(entry);
    this.markDirty(entry);
  }

  private onAwarenessUpdate(
    entry: Entry,
    changes: { added: number[]; updated: number[]; removed: number[] },
    origin: Origin | null,
  ): void {
    const changed = [...changes.added, ...changes.updated, ...changes.removed];
    if (changed.length === 0) return;
    for (const id of changes.removed) {
      if (entry.clientOwners.get(id) === 'remote') entry.clientOwners.delete(id);
    }
    const update = awarenessProtocol.encodeAwarenessUpdate(entry.awareness, changed);
    const from = origin?.kind === 'peer' ? origin.connectionId : null;
    this.broadcast(entry, 'doc.awareness', update, from);
    if (origin?.kind === 'peer' || origin?.kind === 'leave')
      void this.publish(entry.docId, 'a', update);
  }

  private broadcast(
    entry: Entry,
    type: 'doc.sync' | 'doc.awareness',
    data: Uint8Array,
    exceptConnectionId: string | null,
  ): void {
    if (entry.peers.size === 0) return;
    const encoded = toBase64(data);
    for (const [connectionId, { peer }] of entry.peers) {
      if (connectionId === exceptConnectionId) continue;
      try {
        peer.send({ type, docId: entry.docId, data: encoded });
      } catch (err) {
        this.ctx.logger.debug({ err, connectionId }, 'collab send failed');
      }
    }
  }

  private send(peer: DocPeer, type: 'doc.sync' | 'doc.awareness', docId: string, data: Uint8Array) {
    peer.send({ type, docId, data: toBase64(data) });
  }

  // ------------------------------------------------------------------ redis relay

  private ensureSubscriber(): Redis {
    if (this.subscriber) return this.subscriber;
    const sub = this.ctx.redis.duplicate();
    sub.on('error', (err: Error) =>
      this.ctx.logger.warn({ err: { message: err.message } }, 'redis(collab) error'),
    );
    sub.on('message', (channel: string, message: string) => this.onRelay(channel, message));
    this.subscriber = sub;
    return sub;
  }

  private async subscribe(docId: string): Promise<void> {
    try {
      await this.ensureSubscriber().subscribe(COLLAB_CHANNEL_PREFIX + docId);
    } catch (err) {
      // Degraded mode: local peers still collaborate; other instances converge via the DB.
      this.ctx.logger.warn({ err, docId }, 'collab subscribe failed');
    }
  }

  private async unsubscribe(docId: string): Promise<void> {
    const sub = this.subscriber;
    if (!sub) return;
    try {
      await sub.unsubscribe(COLLAB_CHANNEL_PREFIX + docId);
    } catch (err) {
      this.ctx.logger.debug({ err, docId }, 'collab unsubscribe failed');
    }
  }

  private async publish(docId: string, kind: 'u' | 'a', data: Uint8Array): Promise<void> {
    const message: RelayMessage = { i: this.instanceId, k: kind, d: toBase64(data) };
    try {
      await this.ctx.redis.publish(COLLAB_CHANNEL_PREFIX + docId, JSON.stringify(message));
    } catch (err) {
      this.ctx.logger.warn({ err, docId }, 'collab relay publish failed');
    }
  }

  private onRelay(channel: string, raw: string): void {
    if (!channel.startsWith(COLLAB_CHANNEL_PREFIX)) return;
    const docId = channel.slice(COLLAB_CHANNEL_PREFIX.length);
    let message: RelayMessage;
    try {
      const parsed = JSON.parse(raw) as Partial<RelayMessage>;
      if (typeof parsed.i !== 'string' || typeof parsed.d !== 'string') return;
      if (parsed.k !== 'u' && parsed.k !== 'a') return;
      message = { i: parsed.i, k: parsed.k, d: parsed.d };
    } catch {
      return;
    }
    if (message.i === this.instanceId) return;
    const entry = this.entries.get(docId);
    if (entry) this.applyRelay(entry, message);
    else this.early.get(docId)?.push(message);
  }

  private applyRelay(entry: Entry, message: RelayMessage): void {
    try {
      const data = fromBase64(message.d);
      if (message.k === 'u') {
        Y.applyUpdate(entry.doc, data, ORIGIN_RELAY);
      } else {
        for (const e of decodeAwarenessUpdate(data)) {
          if (!entry.clientOwners.has(e.clientID)) entry.clientOwners.set(e.clientID, 'remote');
        }
        awarenessProtocol.applyAwarenessUpdate(entry.awareness, data, ORIGIN_RELAY);
      }
    } catch (err) {
      this.ctx.logger.warn({ err, docId: entry.docId }, 'invalid collab relay message');
    }
  }

  // ------------------------------------------------------------------ persistence

  private enqueue(entry: Entry, task: () => Promise<void>): Promise<void> {
    const run = entry.queue.then(task).catch((err: unknown) => {
      this.ctx.logger.warn({ err, docId: entry.docId }, 'collab persistence task failed');
    });
    entry.queue = run;
    return run;
  }

  private scheduleAppend(entry: Entry): void {
    if (entry.appendScheduled) return;
    entry.appendScheduled = true;
    void this.enqueue(entry, async () => {
      entry.appendScheduled = false;
      await this.drainAppends(entry);
    });
  }

  private async drainAppends(entry: Entry): Promise<void> {
    const batch = entry.pendingAppends.splice(0);
    if (batch.length === 0 || entry.deleted) return;
    try {
      await this.ctx.db.insert(schema.documentUpdates).values(
        batch.map((b) => ({
          documentId: entry.docId,
          organizationId: entry.orgId,
          update: b.update,
          userId: b.userId,
        })),
      );
    } catch (err) {
      if (isForeignKeyViolation(err)) {
        this.markDeleted(entry);
        return;
      }
      // The next snapshot persists the full in-memory state, which includes this batch.
      this.ctx.logger.warn({ err, docId: entry.docId }, 'collab append failed');
      this.markDirty(entry);
    }
  }

  private markDirty(entry: Entry): void {
    if (entry.deleted || this.closed) {
      entry.dirty = !entry.deleted;
      return;
    }
    entry.dirty = true;
    const now = Date.now();
    entry.firstDirtyAt ??= now;
    if (entry.snapshotTimer) clearTimeout(entry.snapshotTimer);
    const wait = Math.max(
      0,
      Math.min(
        this.options.snapshotDebounceMs,
        entry.firstDirtyAt + this.options.snapshotMaxWaitMs - now,
      ),
    );
    entry.snapshotTimer = setTimeout(() => {
      entry.snapshotTimer = null;
      void this.enqueue(entry, () => this.snapshot(entry));
    }, wait);
    entry.snapshotTimer.unref();
  }

  private async flushEntry(entry: Entry): Promise<void> {
    if (entry.snapshotTimer) {
      clearTimeout(entry.snapshotTimer);
      entry.snapshotTimer = null;
    }
    await this.snapshot(entry);
  }

  private async snapshot(entry: Entry): Promise<void> {
    if (!entry.dirty || entry.deleted) return;
    const actorId = entry.lastEditorId;
    // The full state written below covers queued increments.
    const appends = entry.pendingAppends.splice(0);
    entry.dirty = false;
    entry.firstDirtyAt = null;
    try {
      const revision = await inTransaction(this.ctx, async (tx, hooks) => {
        const row = await lockDocumentState(tx, entry.docId, entry.orgId);
        if (!row) return null;
        // Another writer (REST, another instance) persisted state we may not have seen yet.
        if (row.revision !== entry.revision && row.ydocState) {
          Y.applyUpdate(entry.doc, row.ydocState, ORIGIN_DB);
        }
        const pending = await readPendingUpdates(tx, entry.docId);
        if (pending.updates.length > 0) {
          entry.doc.transact(() => {
            for (const u of pending.updates) Y.applyUpdate(entry.doc, u);
          }, ORIGIN_DB);
        }
        const content = deriveContent(entry.doc);
        const snap = await writeSnapshot(tx, {
          row,
          state: Y.encodeStateAsUpdate(entry.doc),
          content,
          foldedIds: pending.ids,
          actorId,
          now: this.ctx.clock.now(),
        });
        await onContentSaved(this.ctx, tx, hooks, {
          orgId: entry.orgId,
          doc: { id: row.id, title: row.title, spaceId: row.spaceId },
          actor: actorId ? { type: 'user', id: actorId } : { type: 'system', id: null },
          snapshot: snap,
          always: false,
        });
        return snap.revision;
      });
      if (revision === null) {
        this.markDeleted(entry);
        return;
      }
      entry.revision = revision;
    } catch (err) {
      this.ctx.logger.warn({ err, docId: entry.docId }, 'collab snapshot failed');
      entry.pendingAppends.unshift(...appends);
      entry.lastEditorId ??= actorId;
      if (appends.length > 0) this.scheduleAppend(entry);
      this.markDirty(entry);
    }
  }

  private scheduleUnload(entry: Entry): void {
    if (entry.unloadTimer) clearTimeout(entry.unloadTimer);
    const unload = () => {
      entry.unloadTimer = null;
      void this.enqueue(entry, async () => {
        if (entry.peers.size > 0 || this.entries.get(entry.docId) !== entry) return;
        await this.flushEntry(entry);
        if (entry.peers.size > 0) return;
        this.destroyEntry(entry);
      });
    };
    if (this.options.unloadDelayMs <= 0) {
      unload();
      return;
    }
    entry.unloadTimer = setTimeout(unload, this.options.unloadDelayMs);
    entry.unloadTimer.unref();
  }

  private markDeleted(entry: Entry): void {
    entry.deleted = true;
    entry.dirty = false;
    entry.pendingAppends.length = 0;
    if (entry.snapshotTimer) {
      clearTimeout(entry.snapshotTimer);
      entry.snapshotTimer = null;
    }
  }

  private destroyEntry(entry: Entry): void {
    if (entry.snapshotTimer) clearTimeout(entry.snapshotTimer);
    if (entry.unloadTimer) clearTimeout(entry.unloadTimer);
    entry.snapshotTimer = null;
    entry.unloadTimer = null;
    if (this.entries.get(entry.docId) === entry) this.entries.delete(entry.docId);
    entry.awareness.destroy();
    entry.doc.destroy();
    void this.unsubscribe(entry.docId);
  }
}

const shared = new WeakMap<AppContext, CollabEngine>();

/**
 * The collaboration engine of this process (one per AppContext). The WebSocket gateway and
 * the REST content endpoints share it, so REST writes reach live editors on this instance
 * directly and other instances through the Redis relay. A closed engine is replaced on the
 * next call.
 */
export function collabFor(ctx: AppContext): CollabEngine {
  let engine = shared.get(ctx);
  if (!engine) {
    engine = new CollabEngine(ctx);
    shared.set(ctx, engine);
  }
  return engine;
}

/**
 * Collaborative editing engine (Yjs). Implemented by the documents module; the WebSocket
 * gateway calls it through the DocSyncHandler contract. Returns the process-wide engine bound
 * to `ctx` (see collabFor); call `close()` on shutdown to flush pending edits.
 */
export function createCollabService(ctx: AppContext): DocSyncHandler {
  return collabFor(ctx);
}
