'use client';

import { toBase64, fromBase64 } from 'lib0/buffer';
import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import * as Y from 'yjs';
import { formatRoom, type RealtimeEvent, type ServerMessage } from '@nexus/shared/realtime';
import type { ConnectionState } from './client';
import { useRealtime } from './provider';

/**
 * Yjs provider over the shared realtime WebSocket (`doc.sync` / `doc.awareness` frames carrying
 * base64 y-protocols messages, see packages/shared/src/realtime/protocol.ts).
 *
 * Handshake: the gateway joins the collab engine when the `doc:<id>` room is subscribed and the
 * engine sends sync step 1. We answer with step 2 (what the server lacks — this is also how
 * edits made while offline reach the server) and send our own step 1; the server's step 2
 * marks the document `synced`. Afterwards local Y.Doc updates go out as update frames and
 * remote frames are applied with this provider as the transaction origin (never echoed).
 *
 * Reconnects: the realtime client re-subscribes every room after a reconnect, which triggers a
 * fresh server step 1 and the same exchange. Yjs updates are idempotent (client id + clock), so
 * resyncing never duplicates content. Remote awareness states are dropped while disconnected
 * and our own state is re-announced after every (re)join.
 *
 * Read-only peers (viewers, archived documents) never send document updates; the server drops
 * them anyway, but not sending keeps the local document honest about what is persisted.
 *
 * "Unsaved changes": set when a local update is produced, cleared by the room's
 * `document.content_saved` event (a persisted snapshot) arriving at least SAVE_GRACE_MS after
 * our last frame — the engine snapshots ~2 s after the last edit, so an earlier event belongs
 * to a snapshot that may not contain our latest frame.
 */

/** The subset of RealtimeClient the provider needs (a fake implements it in tests). */
export interface DocTransport {
  getState(): ConnectionState;
  onState(fn: (s: ConnectionState) => void): () => void;
  onMessage(fn: (msg: ServerMessage) => void): () => void;
  subscribe(room: string, handler: (event: RealtimeEvent, room: string) => void): () => void;
  send(message: Record<string, unknown>): boolean;
}

export type DocSyncStatus = 'connecting' | 'syncing' | 'synced' | 'offline';

export interface CollabUser {
  id?: string;
  name: string;
  color: string;
}

export interface YjsDocProviderOptions {
  docId: string;
  doc: Y.Doc;
  transport: DocTransport;
  user: CollabUser;
  canEdit: boolean;
  /** Clock (tests). */
  now?: () => number;
}

export interface ProviderSnapshot {
  status: DocSyncStatus;
  synced: boolean;
  /** Synced at least once (the content is the server's, even while offline now). */
  hasSynced: boolean;
  /** Local edits not yet confirmed by a persisted snapshot. */
  unsaved: boolean;
  canEdit: boolean;
}

export const SAVE_GRACE_MS = 500;
const LOCAL = 'local';

/** Deterministic, readable caret color for a user id (works on light and dark backgrounds). */
const CARET_COLORS = [
  '#4f4fc4',
  '#0f766e',
  '#b45309',
  '#be185d',
  '#1d4ed8',
  '#7c3aed',
  '#15803d',
  '#c2410c',
];
export function colorForUser(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return CARET_COLORS[Math.abs(h) % CARET_COLORS.length]!;
}

export class YjsDocProvider {
  readonly awareness: awarenessProtocol.Awareness;
  readonly room: string;
  readonly docId: string;
  readonly doc: Y.Doc;
  private readonly transport: DocTransport;
  private readonly now: () => number;
  private snapshot: ProviderSnapshot;
  private readonly listeners = new Set<() => void>();
  private readonly cleanups: Array<() => void> = [];
  /** A step 1 was sent on the current connection (reset when the socket drops). */
  private step1Sent = false;
  private lastLocalSendAt = 0;
  private destroyed = false;

  constructor(options: YjsDocProviderOptions) {
    this.docId = options.docId.toLowerCase();
    this.doc = options.doc;
    this.room = formatRoom('doc', this.docId);
    this.transport = options.transport;
    this.now = options.now ?? Date.now;
    this.snapshot = {
      status: this.statusFor(options.transport.getState(), false),
      synced: false,
      hasSynced: false,
      unsaved: false,
      canEdit: options.canEdit,
    };
    this.awareness = new awarenessProtocol.Awareness(this.doc);
    this.awareness.setLocalStateField('user', options.user);

    this.doc.on('update', this.onDocUpdate);
    this.awareness.on('update', this.onAwarenessUpdate);
    this.cleanups.push(this.transport.onMessage(this.onMessage));
    this.cleanups.push(this.transport.onState(this.onTransportState));
    this.cleanups.push(this.transport.subscribe(this.room, this.onRoomEvent));
    // Already connected (possibly already joined through another subscriber of this room):
    // start the exchange now. If the join is still pending, the gateway processes this frame
    // after it (messages are handled in order per connection).
    if (this.transport.getState() === 'open') this.sendStep1();
  }

  // ------------------------------------------------------------------------- public API

  getSnapshot = (): ProviderSnapshot => this.snapshot;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  get synced(): boolean {
    return this.snapshot.synced;
  }

  /** Resolves once the document has been synced with the server (immediately when it is). */
  whenSynced(): Promise<void> {
    if (this.snapshot.synced) return Promise.resolve();
    return new Promise((resolve) => {
      const off = this.subscribe(() => {
        if (this.snapshot.synced) {
          off();
          resolve();
        }
      });
    });
  }

  setCanEdit(canEdit: boolean): void {
    if (canEdit === this.snapshot.canEdit) return;
    this.update({ canEdit, unsaved: canEdit ? this.snapshot.unsaved : false });
    if (canEdit && this.snapshot.synced) {
      // Local changes made while read-only were never sent and later updates depend on them:
      // hand the server our whole state once (idempotent for everything it already has).
      const encoder = encoding.createEncoder();
      syncProtocol.writeUpdate(encoder, Y.encodeStateAsUpdate(this.doc));
      this.sendFrame('doc.sync', encoding.toUint8Array(encoder));
    }
  }

  setUser(user: CollabUser): void {
    this.awareness.setLocalStateField('user', user);
  }

  destroy(): void {
    if (this.destroyed) return;
    // Tell the others we left (the server would also drop our state when we unsubscribe).
    if (this.awareness.getLocalState() !== null) {
      awarenessProtocol.removeAwarenessStates(this.awareness, [this.doc.clientID], LOCAL);
    }
    this.destroyed = true;
    this.doc.off('update', this.onDocUpdate);
    this.awareness.off('update', this.onAwarenessUpdate);
    for (const off of this.cleanups.splice(0)) off();
    this.awareness.destroy();
    this.listeners.clear();
  }

  // --------------------------------------------------------------------------- internals

  private update(patch: Partial<ProviderSnapshot>): void {
    const next = { ...this.snapshot, ...patch };
    if (
      next.status === this.snapshot.status &&
      next.synced === this.snapshot.synced &&
      next.hasSynced === this.snapshot.hasSynced &&
      next.unsaved === this.snapshot.unsaved &&
      next.canEdit === this.snapshot.canEdit
    )
      return;
    this.snapshot = next;
    this.listeners.forEach((l) => l());
  }

  private statusFor(state: ConnectionState, synced: boolean): DocSyncStatus {
    if (state === 'open') return synced ? 'synced' : 'syncing';
    if (state === 'idle' || state === 'connecting') return 'connecting';
    return 'offline';
  }

  private sendFrame(type: 'doc.sync' | 'doc.awareness', data: Uint8Array): boolean {
    if (this.destroyed) return false;
    return this.transport.send({ type, docId: this.docId, data: toBase64(data) });
  }

  private sendStep1(): void {
    const encoder = encoding.createEncoder();
    syncProtocol.writeSyncStep1(encoder, this.doc);
    if (!this.sendFrame('doc.sync', encoding.toUint8Array(encoder))) return;
    this.step1Sent = true;
    this.announce();
  }

  /**
   * (Re-)announce our awareness state. When we left, the server recorded the removal of our
   * client at clock c+1 and ignores states with a clock ≤ c+1, so the clock is advanced past
   * it before re-sending (setLocalState emits the 'update' that sends the frame).
   */
  private announce(): void {
    const state = this.awareness.getLocalState();
    if (state === null) return;
    const meta = this.awareness.meta.get(this.doc.clientID);
    if (meta) meta.clock += 1;
    this.awareness.setLocalState(state);
  }

  private readonly onTransportState = (state: ConnectionState): void => {
    if (state !== 'open') {
      this.step1Sent = false;
      // Peers we can no longer hear from: drop their carets until we rejoin.
      const remote = [...this.awareness.getStates().keys()].filter(
        (id) => id !== this.doc.clientID,
      );
      if (remote.length > 0) {
        awarenessProtocol.removeAwarenessStates(this.awareness, remote, this);
        // Forget their clocks too: after we rejoin, the server re-sends their current states,
        // which must not be mistaken for outdated ones.
        for (const id of remote) this.awareness.meta.delete(id);
      }
      this.update({ status: this.statusFor(state, false), synced: false });
    } else {
      // Do not send here: the realtime client re-subscribes rooms right after this callback;
      // the server's step 1 (sent on join) starts the exchange.
      this.update({ status: this.statusFor(state, this.snapshot.synced) });
    }
  };

  private readonly onMessage = (msg: ServerMessage): void => {
    if (this.destroyed) return;
    if (msg.type === 'doc.sync' && msg.docId.toLowerCase() === this.docId) {
      this.handleSync(msg.data);
    } else if (msg.type === 'doc.awareness' && msg.docId.toLowerCase() === this.docId) {
      try {
        awarenessProtocol.applyAwarenessUpdate(this.awareness, fromBase64(msg.data), this);
      } catch (err) {
        console.warn('[collab] ignored malformed awareness frame', err);
      }
    } else if (msg.type === 'unsubscribed' && msg.room === this.room && msg.reason === 'revoked') {
      this.update({ status: 'offline', synced: false, canEdit: false });
    }
  };

  private handleSync(data: string): void {
    let messageType: number;
    const reply = encoding.createEncoder();
    try {
      const decoder = decoding.createDecoder(fromBase64(data));
      messageType = syncProtocol.readSyncMessage(decoder, reply, this.doc, this);
    } catch (err) {
      console.warn('[collab] ignored malformed sync frame', err);
      return;
    }
    if (messageType === syncProtocol.messageYjsSyncStep1) {
      // The server (re)joined us: give it what it lacks, then ask for what we lack.
      if (this.snapshot.canEdit && encoding.length(reply) > 0) {
        this.sendFrame('doc.sync', encoding.toUint8Array(reply));
      }
      if (!this.step1Sent) this.sendStep1();
    } else if (messageType === syncProtocol.messageYjsSyncStep2) {
      this.update({
        synced: true,
        hasSynced: true,
        status: this.statusFor(this.transport.getState(), true),
      });
    }
  }

  private readonly onDocUpdate = (update: Uint8Array, origin: unknown): void => {
    if (origin === this || this.destroyed || !this.snapshot.canEdit) return;
    const encoder = encoding.createEncoder();
    syncProtocol.writeUpdate(encoder, update);
    // Offline: the frame is dropped here and delivered by the step 2 of the next resync.
    this.sendFrame('doc.sync', encoding.toUint8Array(encoder));
    this.lastLocalSendAt = this.now();
    this.update({ unsaved: true });
  };

  private readonly onAwarenessUpdate = (
    changes: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ): void => {
    if (origin !== LOCAL) return;
    const changed = [...changes.added, ...changes.updated, ...changes.removed];
    if (changed.length === 0) return;
    this.sendFrame(
      'doc.awareness',
      awarenessProtocol.encodeAwarenessUpdate(this.awareness, changed),
    );
  };

  private readonly onRoomEvent = (event: RealtimeEvent): void => {
    if (event.type !== 'document.content_saved' || !this.snapshot.unsaved) return;
    if (this.now() - this.lastLocalSendAt >= SAVE_GRACE_MS) this.update({ unsaved: false });
  };
}

// ------------------------------------------------------------------------------ React hook

export interface Collaboration {
  doc: Y.Doc;
  provider: YjsDocProvider;
}

/** Owns the Y.Doc + provider of one open document (recreated when the id changes). */
class CollabSession {
  current: Collaboration | null = null;
  private readonly listeners = new Set<() => void>();

  open(docId: string, transport: DocTransport, user: CollabUser, canEdit: boolean): void {
    const doc = new Y.Doc();
    const provider = new YjsDocProvider({ docId, doc, transport, user, canEdit });
    this.current = { doc, provider };
    this.emit();
  }

  close(): void {
    const c = this.current;
    this.current = null;
    if (c) {
      c.provider.destroy();
      c.doc.destroy();
    }
    this.emit();
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getSnapshot = () => this.current;

  private emit() {
    this.listeners.forEach((l) => l());
  }
}

const OFFLINE: ProviderSnapshot = {
  status: 'connecting',
  synced: false,
  hasSynced: false,
  unsaved: false,
  canEdit: false,
};
const noopSubscribe = () => () => undefined;

/**
 * Collaborative Y.Doc + provider for `docId` over the app's realtime connection.
 * Returns null until created (client only) and the provider's live snapshot.
 */
export function useYjsCollaboration(
  docId: string | null,
  options: { canEdit: boolean; user: CollabUser },
): { collab: Collaboration | null; state: ProviderSnapshot } {
  const client = useRealtime();
  const [session] = useState(() => new CollabSession());
  const { canEdit } = options;
  const { id: userId, name: userName, color: userColor } = options.user;
  // Latest options for (re)creating the provider; changes are applied in place below.
  const latest = useRef({ canEdit, user: options.user });
  useEffect(() => {
    latest.current = { canEdit, user: { id: userId, name: userName, color: userColor } };
  });

  useEffect(() => {
    if (!docId) return;
    session.open(docId, client, latest.current.user, latest.current.canEdit);
    return () => session.close();
  }, [session, client, docId]);

  const collab = useSyncExternalStore(session.subscribe, session.getSnapshot, () => null);

  useEffect(() => {
    collab?.provider.setCanEdit(canEdit);
  }, [collab, canEdit]);
  useEffect(() => {
    collab?.provider.setUser({ id: userId, name: userName, color: userColor });
  }, [collab, userId, userName, userColor]);

  const state = useSyncExternalStore(
    collab ? collab.provider.subscribe : noopSubscribe,
    collab ? collab.provider.getSnapshot : () => OFFLINE,
    () => OFFLINE,
  );
  return { collab, state };
}
