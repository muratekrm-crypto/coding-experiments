import * as decoding from 'lib0/decoding';
import * as encoding from 'lib0/encoding';
import * as awarenessProtocol from 'y-protocols/awareness';
import * as syncProtocol from 'y-protocols/sync';
import type * as Y from 'yjs';
import type { RealtimeClient } from '../realtime/client';

/*
 * Yjs provider over the NEXUS realtime socket.
 *
 * Speaks standard y-protocols sync/awareness messages inside `doc.sync` and
 * `doc.awareness` frames (base64). On every (re)activation of the `document:<id>`
 * subscription it sends sync step 1, so the server answers with what this client is
 * missing; the server's own step 1 is answered with this client's local changes —
 * which is how edits made offline merge when the connection returns. Read-only
 * viewers never send document updates (the server would reject them anyway).
 */

export type CollabStatus = 'connecting' | 'syncing' | 'synced' | 'offline' | 'denied';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export class NexusCollabProvider {
  readonly awareness: awarenessProtocol.Awareness;
  private status: CollabStatus = 'connecting';
  private readonly statusListeners = new Set<(s: CollabStatus) => void>();
  private readonly cleanups: (() => void)[] = [];
  private destroyed = false;

  constructor(
    readonly doc: Y.Doc,
    private readonly client: RealtimeClient,
    readonly documentId: string,
    private canWrite: boolean,
  ) {
    this.awareness = new awarenessProtocol.Awareness(doc);
    doc.on('update', this.onDocUpdate);
    this.awareness.on('update', this.onAwarenessUpdate);
    this.cleanups.push(
      client.subscribe(`document:${documentId}`, () => undefined, {
        onActive: () => this.onActive(),
        onError: (code) => this.setStatus(code === 'REVOKED' ? 'offline' : 'denied'),
      }),
      client.on('doc.sync', (m) => {
        if (m.documentId === documentId) this.onSync(m.data);
      }),
      client.on('doc.awareness', (m) => {
        if (m.documentId === documentId) {
          awarenessProtocol.applyAwarenessUpdate(this.awareness, fromBase64(m.data), 'remote');
        }
      }),
      client.onStatus((s) => {
        if (s !== 'open') this.setStatus('offline');
      }),
    );
  }

  getStatus(): CollabStatus {
    return this.status;
  }

  onStatus(listener: (s: CollabStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  setWritable(canWrite: boolean): void {
    this.canWrite = canWrite;
  }

  private setStatus(next: CollabStatus): void {
    if (this.status === next) return;
    this.status = next;
    for (const l of this.statusListeners) l(next);
  }

  private send(type: 'doc.sync' | 'doc.awareness', bytes: Uint8Array): boolean {
    return this.client.send({ type, documentId: this.documentId, data: toBase64(bytes) });
  }

  private onActive(): void {
    this.setStatus('syncing');
    const encoder = encoding.createEncoder();
    syncProtocol.writeSyncStep1(encoder, this.doc);
    this.send('doc.sync', encoding.toUint8Array(encoder));
    // Re-announce presence after a reconnect (the server dropped our old state).
    if (this.awareness.getLocalState() !== null) {
      this.send(
        'doc.awareness',
        awarenessProtocol.encodeAwarenessUpdate(this.awareness, [this.doc.clientID]),
      );
    }
  }

  private onSync(data: string): void {
    const decoder = decoding.createDecoder(fromBase64(data));
    const encoder = encoding.createEncoder();
    const type = syncProtocol.readSyncMessage(decoder, encoder, this.doc, this);
    // A reply exists only for the server's step 1: our changes it lacks. Viewers have
    // nothing to contribute and must not send.
    if (encoding.length(encoder) > 0 && this.canWrite)
      this.send('doc.sync', encoding.toUint8Array(encoder));
    if (type === syncProtocol.messageYjsSyncStep2) this.setStatus('synced');
  }

  private readonly onDocUpdate = (update: Uint8Array, origin: unknown): void => {
    if (origin === this || !this.canWrite || this.destroyed) return;
    const encoder = encoding.createEncoder();
    syncProtocol.writeUpdate(encoder, update);
    // While offline the update stays in the local document and is sent with the
    // step-1 reply after reconnecting.
    this.send('doc.sync', encoding.toUint8Array(encoder));
  };

  private readonly onAwarenessUpdate = (
    { added, updated, removed }: { added: number[]; updated: number[]; removed: number[] },
    origin: unknown,
  ): void => {
    if (origin === 'remote') return;
    // Only our own state is ours to broadcast (the server rejects anything else).
    const own = [...added, ...updated, ...removed].filter((id) => id === this.doc.clientID);
    if (own.length)
      this.send('doc.awareness', awarenessProtocol.encodeAwarenessUpdate(this.awareness, own));
  };

  destroy(): void {
    if (this.destroyed) return;
    awarenessProtocol.removeAwarenessStates(this.awareness, [this.doc.clientID], 'local');
    this.destroyed = true;
    this.doc.off('update', this.onDocUpdate);
    this.awareness.off('update', this.onAwarenessUpdate);
    for (const c of this.cleanups) c();
    this.awareness.destroy();
    this.statusListeners.clear();
  }
}
