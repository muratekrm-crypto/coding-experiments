import type { OrgContext } from '../http/route';

/**
 * Contract between the WebSocket gateway (transport) and the collaborative-document engine
 * (modules/documents/collab.ts, Yjs). The gateway authenticates the socket, authorizes access
 * to the document (read → may receive; update → may send edits), then delegates the y-protocols
 * messages here. Messages are base64-encoded y-protocols frames.
 */
export interface DocPeer {
  /** Unique per socket. */
  connectionId: string;
  userId: string;
  org: OrgContext;
  /** Whether this peer may apply edits (document 'update' permission). Read-only peers' updates are dropped. */
  canEdit: boolean;
  /** Send a frame to this peer. */
  send(message: { type: 'doc.sync' | 'doc.awareness'; docId: string; data: string }): void;
}

export interface DocSyncHandler {
  /** Peer opened the document: reply with sync step 1/2 as needed. */
  join(docId: string, peer: DocPeer): Promise<void>;
  /** Incoming y-protocols sync frame from a peer. */
  handleSync(docId: string, peer: DocPeer, data: string): Promise<void>;
  /** Incoming awareness (cursor/presence) frame. */
  handleAwareness(docId: string, peer: DocPeer, data: string): Promise<void>;
  /** Peer left (unsubscribe, disconnect, revocation). */
  leave(docId: string, connectionId: string): Promise<void>;
  /** Flush pending state (graceful shutdown). */
  close(): Promise<void>;
}
