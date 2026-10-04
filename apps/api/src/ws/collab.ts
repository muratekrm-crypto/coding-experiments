import {
  loadDocumentYDoc,
  loadPrincipal,
  persistDocumentState,
  recordEvent,
  services,
  type CoreDeps,
} from '@nexus/core';
import type { ServerMessage } from '@nexus/shared';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { randomUUID } from 'node:crypto';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import type { RedisBus } from '../realtime/redis-bus.js';

/*
 * Collaborative editing (Yjs CRDT over the realtime socket).
 *
 * Each instance keeps one in-memory Y.Doc per open document. Clients speak the standard
 * y-protocols sync and awareness messages (base64 in `doc.sync` / `doc.awareness`
 * frames). Updates are applied locally, forwarded to the other local editors and to
 * other instances via Redis, and persisted with merge semantics (debounced), so
 * instances never overwrite each other's edits.
 *
 * Authorization: read access is checked when subscribing to `document:<id>`; only
 * connections with edit permission may send state-changing sync messages (step 2 /
 * update). Awareness states must carry the sender's own user id — cursors cannot be
 * spoofed as someone else.
 */

export interface CollabConn {
  id: string;
  userId: string;
  orgId: string;
  send(message: ServerMessage): void;
}

const PERSIST_DEBOUNCE_MS = 1_500;
const PERSIST_MAX_WAIT_MS = 10_000;
const UNLOAD_AFTER_MS = 30_000;
const EVENT_THROTTLE_MS = 60_000;
const SNAPSHOT_EVERY_MS = 10 * 60_000;
const MAX_UPDATE_BYTES = 1024 * 1024;
const MAX_AWARENESS_BYTES = 16 * 1024;

interface Member {
  canWrite: boolean;
  clientIds: Set<number>;
}

class DocSession {
  readonly doc = new Y.Doc();
  readonly awareness: awarenessProtocol.Awareness;
  readonly members = new Map<CollabConn, Member>();
  dirty = false;
  firstDirtyAt = 0;
  lastEditorId: string | null = null;
  lastEventAt = 0;
  lastSnapshotAt = Date.now();
  persistTimer: NodeJS.Timeout | null = null;
  unloadTimer: NodeJS.Timeout | null = null;
  persisting: Promise<void> = Promise.resolve();
  remoteListener: ((channel: string, payload: string) => void) | null = null;

  constructor(
    readonly id: string,
    readonly orgId: string,
  ) {
    this.awareness = new awarenessProtocol.Awareness(this.doc);
    this.awareness.setLocalState(null);
  }
}

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
const fromB64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

/** Decodes an awareness update into (clientId, state) pairs without applying it. */
function awarenessEntries(update: Uint8Array): { clientId: number; state: unknown }[] {
  const decoder = decoding.createDecoder(update);
  const n = decoding.readVarUint(decoder);
  const out: { clientId: number; state: unknown }[] = [];
  for (let i = 0; i < n; i++) {
    const clientId = decoding.readVarUint(decoder);
    decoding.readVarUint(decoder); // clock
    const raw = decoding.readVarString(decoder);
    out.push({ clientId, state: raw === 'null' ? null : JSON.parse(raw) });
  }
  return out;
}

export class CollabHub {
  private readonly sessions = new Map<string, DocSession>();
  private readonly loading = new Map<string, Promise<DocSession | null>>();
  private readonly instanceId = randomUUID();

  constructor(
    private readonly deps: CoreDeps,
    private readonly bus: RedisBus,
  ) {}

  openDocuments(): number {
    return this.sessions.size;
  }

  private channel(docId: string): string {
    return `collab:${docId}`;
  }

  private async load(docId: string, orgId: string): Promise<DocSession | null> {
    const existing = this.sessions.get(docId);
    if (existing) return existing;
    let pending = this.loading.get(docId);
    if (!pending) {
      pending = (async () => {
        const loaded = await loadDocumentYDoc(this.deps.db, orgId, docId);
        if (!loaded) return null;
        const session = new DocSession(docId, orgId);
        Y.applyUpdate(session.doc, Y.encodeStateAsUpdate(loaded.ydoc), 'load');
        this.wire(session);
        this.sessions.set(docId, session);
        session.remoteListener = (_channel, payload) => this.onRemote(docId, payload);
        await this.bus.subscribeRaw(this.channel(docId), session.remoteListener);
        return session;
      })().finally(() => this.loading.delete(docId));
      this.loading.set(docId, pending);
    }
    return pending;
  }

  private wire(session: DocSession): void {
    session.doc.on('update', (update: Uint8Array, origin: unknown) => {
      const encoder = encoding.createEncoder();
      syncProtocol.writeUpdate(encoder, update);
      const message = b64(encoding.toUint8Array(encoder));
      for (const conn of session.members.keys()) {
        if (conn !== origin) conn.send({ type: 'doc.sync', documentId: session.id, data: message });
      }
      if (origin === 'load' || origin === 'remote') return;
      // Local edits (from a client or the server) go to the other instances and to disk.
      void this.bus
        .publishRaw(
          this.channel(session.id),
          JSON.stringify({ i: this.instanceId, t: 'u', d: b64(update) }),
        )
        .catch(() => undefined);
      if (typeof origin === 'object' && origin !== null && 'userId' in origin)
        session.lastEditorId = (origin as CollabConn).userId;
      this.markDirty(session);
    });
    session.awareness.on(
      'update',
      (
        { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
        origin: unknown,
      ) => {
        const changed = [...added, ...updated, ...removed];
        const update = awarenessProtocol.encodeAwarenessUpdate(session.awareness, changed);
        const message = b64(update);
        for (const conn of session.members.keys()) {
          if (conn !== origin)
            conn.send({ type: 'doc.awareness', documentId: session.id, data: message });
        }
        if (origin !== 'remote')
          void this.bus
            .publishRaw(
              this.channel(session.id),
              JSON.stringify({ i: this.instanceId, t: 'a', d: message }),
            )
            .catch(() => undefined);
      },
    );
  }

  private onRemote(docId: string, payload: string): void {
    const session = this.sessions.get(docId);
    if (!session) return;
    let msg: { i: string; t: 'u' | 'a'; d: string };
    try {
      msg = JSON.parse(payload) as typeof msg;
    } catch {
      return;
    }
    if (msg.i === this.instanceId) return;
    if (msg.t === 'u') Y.applyUpdate(session.doc, fromB64(msg.d), 'remote');
    else awarenessProtocol.applyAwarenessUpdate(session.awareness, fromB64(msg.d), 'remote');
  }

  /** Adds a connection to a document session and starts the sync handshake. */
  async join(conn: CollabConn, docId: string, canWrite: boolean): Promise<boolean> {
    const session = await this.load(docId, conn.orgId);
    if (!session) return false;
    if (session.unloadTimer) {
      clearTimeout(session.unloadTimer);
      session.unloadTimer = null;
    }
    session.members.set(conn, {
      canWrite,
      clientIds: session.members.get(conn)?.clientIds ?? new Set(),
    });
    // Server step 1: asks the client for anything the server lacks.
    const encoder = encoding.createEncoder();
    syncProtocol.writeSyncStep1(encoder, session.doc);
    conn.send({ type: 'doc.sync', documentId: docId, data: b64(encoding.toUint8Array(encoder)) });
    const states = [...session.awareness.getStates().keys()];
    if (states.length)
      conn.send({
        type: 'doc.awareness',
        documentId: docId,
        data: b64(awarenessProtocol.encodeAwarenessUpdate(session.awareness, states)),
      });
    return true;
  }

  setWritable(conn: CollabConn, docId: string, canWrite: boolean): void {
    const member = this.sessions.get(docId)?.members.get(conn);
    if (member) member.canWrite = canWrite;
  }

  isMember(conn: CollabConn, docId: string): boolean {
    return this.sessions.get(docId)?.members.has(conn) ?? false;
  }

  handleSync(conn: CollabConn, docId: string, data: string): { error?: string } {
    const session = this.sessions.get(docId);
    const member = session?.members.get(conn);
    if (!session || !member) return { error: 'NOT_SUBSCRIBED' };
    const bytes = fromB64(data);
    if (bytes.length > MAX_UPDATE_BYTES) return { error: 'UPDATE_TOO_LARGE' };
    const decoder = decoding.createDecoder(bytes);
    const type = decoding.peekVarUint(decoder);
    if (type !== syncProtocol.messageYjsSyncStep1 && !member.canWrite)
      return { error: 'READ_ONLY' };
    const encoder = encoding.createEncoder();
    try {
      syncProtocol.readSyncMessage(decoder, encoder, session.doc, conn);
    } catch {
      return { error: 'MALFORMED_UPDATE' };
    }
    if (encoding.length(encoder) > 0)
      conn.send({ type: 'doc.sync', documentId: docId, data: b64(encoding.toUint8Array(encoder)) });
    return {};
  }

  handleAwareness(conn: CollabConn, docId: string, data: string): { error?: string } {
    const session = this.sessions.get(docId);
    const member = session?.members.get(conn);
    if (!session || !member) return { error: 'NOT_SUBSCRIBED' };
    const bytes = fromB64(data);
    if (bytes.length > MAX_AWARENESS_BYTES) return { error: 'AWARENESS_TOO_LARGE' };
    let entries: { clientId: number; state: unknown }[];
    try {
      entries = awarenessEntries(bytes);
    } catch {
      return { error: 'MALFORMED_AWARENESS' };
    }
    for (const e of entries) {
      const owner = [...session.members.entries()].find(
        ([c, m]) => c !== conn && m.clientIds.has(e.clientId),
      );
      if (owner) return { error: 'AWARENESS_CLIENT_TAKEN' };
      const user = (e.state as { user?: { id?: unknown } } | null)?.user;
      if (e.state !== null && (!user || user.id !== conn.userId))
        return { error: 'AWARENESS_IDENTITY' };
    }
    for (const e of entries) {
      if (e.state === null) member.clientIds.delete(e.clientId);
      else member.clientIds.add(e.clientId);
    }
    awarenessProtocol.applyAwarenessUpdate(session.awareness, bytes, conn);
    return {};
  }

  /** A REST content replacement (or restore) produced this update: merge it live. */
  applyServerUpdate(docId: string, updateB64: string): void {
    const session = this.sessions.get(docId);
    if (!session) return;
    try {
      // 'remote': the server already persisted it; just converge local editors.
      Y.applyUpdate(session.doc, fromB64(updateB64), 'remote');
    } catch (err) {
      this.deps.logger.warn(
        { err: { message: (err as Error).message }, docId },
        'failed to apply server update',
      );
    }
  }

  leave(conn: CollabConn, docId: string): void {
    const session = this.sessions.get(docId);
    const member = session?.members.get(conn);
    if (!session || !member) return;
    session.members.delete(conn);
    if (member.clientIds.size)
      awarenessProtocol.removeAwarenessStates(session.awareness, [...member.clientIds], 'leave');
    if (session.members.size === 0) {
      void this.persist(session);
      session.unloadTimer = setTimeout(() => void this.unload(docId), UNLOAD_AFTER_MS);
      session.unloadTimer.unref();
    }
  }

  leaveAll(conn: CollabConn): void {
    for (const [docId, session] of this.sessions)
      if (session.members.has(conn)) this.leave(conn, docId);
  }

  private markDirty(session: DocSession): void {
    const now = Date.now();
    if (!session.dirty) session.firstDirtyAt = now;
    session.dirty = true;
    if (session.persistTimer) clearTimeout(session.persistTimer);
    const wait = Math.max(
      0,
      Math.min(PERSIST_DEBOUNCE_MS, session.firstDirtyAt + PERSIST_MAX_WAIT_MS - now),
    );
    session.persistTimer = setTimeout(() => void this.persist(session), wait);
    session.persistTimer.unref();
  }

  private persist(session: DocSession): Promise<void> {
    // Serialize persists of one document; merge semantics make each one idempotent.
    session.persisting = session.persisting.then(async () => {
      if (!session.dirty) return;
      session.dirty = false;
      if (session.persistTimer) {
        clearTimeout(session.persistTimer);
        session.persistTimer = null;
      }
      try {
        const result = await persistDocumentState(
          this.deps.db,
          session.orgId,
          session.id,
          Y.encodeStateAsUpdate(session.doc),
          session.lastEditorId,
        );
        if (result?.changed) await this.afterChange(session);
      } catch (err) {
        session.dirty = true;
        this.deps.logger.error({ err, documentId: session.id }, 'document persist failed');
        this.markDirty(session);
      }
    });
    return session.persisting;
  }

  private async afterChange(session: DocSession): Promise<void> {
    const now = Date.now();
    const editor = session.lastEditorId;
    if (now - session.lastEventAt >= EVENT_THROTTLE_MS) {
      session.lastEventAt = now;
      // Drives search indexing and outgoing webhooks (throttled: typing is continuous).
      await recordEvent(
        this.deps.db,
        session.orgId,
        { type: editor ? 'USER' : 'SYSTEM', userId: editor },
        {
          type: 'document.updated',
          entityType: 'document',
          entityId: session.id,
          payload: { fields: ['content'] },
        },
      );
    }
    if (editor && now - session.lastSnapshotAt >= SNAPSHOT_EVERY_MS) {
      session.lastSnapshotAt = now;
      const loaded = await loadPrincipal(this.deps.db, editor, session.orgId);
      if (loaded)
        await services.docs
          .snapshotVersion(
            this.deps,
            {
              orgId: session.orgId,
              principal: loaded.principal,
              actor: { type: 'USER', userId: editor },
            },
            session.id,
            'AUTOSAVE',
            null,
          )
          .catch(() => undefined);
    }
  }

  private async unload(docId: string): Promise<void> {
    const session = this.sessions.get(docId);
    if (!session || session.members.size > 0) return;
    await this.persist(session);
    if (session.members.size > 0) return;
    this.sessions.delete(docId);
    if (session.remoteListener)
      await this.bus
        .unsubscribeRaw(this.channel(docId), session.remoteListener)
        .catch(() => undefined);
    session.awareness.destroy();
    session.doc.destroy();
  }

  async shutdown(): Promise<void> {
    await Promise.allSettled([...this.sessions.values()].map((s) => this.persist(s)));
  }
}
